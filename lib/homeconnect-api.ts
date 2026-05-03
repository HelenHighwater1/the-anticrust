import {
  getAuthConfig,
  getValidAccessToken,
  clearTokens,
  refreshAccessToken,
  InvalidGrantError,
} from './auth';

export const SESSION_EXPIRED_MESSAGE = 'Session expired. Please sign in again.';

export class RateLimitError extends Error {
  retryAfterSeconds: number | null;

  constructor(description: string, retryAfter: number | null) {
    const msg = retryAfter
      ? `Rate limit reached. Try again in ${retryAfter}s.`
      : description || 'Too many requests. Please wait a moment.';
    super(msg);
    this.name = 'RateLimitError';
    this.retryAfterSeconds = retryAfter;
  }
}

/** Thrown when the oven state no longer matches the request (e.g. external change). Caller should refetch status/active program. */
export class ConflictError extends Error {
  status: number;
  apiKey: string | null;

  constructor(description: string, apiKey: string | null, status = 409) {
    super(description || 'Oven state has changed.');
    this.name = 'ConflictError';
    this.status = status;
    this.apiKey = apiKey;
  }
}

function parseApiErrorBody(errorText: string): { key: string | null; description: string } {
  try {
    const parsed = JSON.parse(errorText) as { error?: { key?: string; description?: string } };
    const err = parsed?.error;
    if (err && typeof err === 'object') {
      return {
        key: typeof err.key === 'string' ? err.key : null,
        description: typeof err.description === 'string' ? err.description : '',
      };
    }
  } catch {
    /* use defaults */
  }
  return { key: null, description: '' };
}

function isActiveProgramMutationConflict(path: string, method: string, status: number): boolean {
  if (status !== 404) return false;
  if (method === 'DELETE' && path.includes('/programs/active') && !path.includes('/options/')) {
    return true;
  }
  if (method === 'PUT' && path.includes('/programs/active/options/')) {
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Response types
// ---------------------------------------------------------------------------

export interface Appliance {
  haId: string;
  name: string;
  type: string;
  brand: string;
  vib: string;
  connected: boolean;
  enumber: string;
}

export interface StatusItem {
  key: string;
  value: string | number | boolean;
  name?: string;
  unit?: string;
  displayvalue?: string;
}

export interface ProgramOption {
  key: string;
  value: number | string | boolean;
  unit?: string;
  name?: string;
}

export interface Program {
  key: string;
  name?: string;
  constraints?: {
    available?: boolean;
    execution?: string;
  };
}

export interface ActiveProgram {
  key: string;
  name?: string;
  options: ProgramOption[];
}

// Envelope shapes returned by the API
interface AppliancesResponse {
  data: { homeappliances: Appliance[] };
}

interface StatusResponse {
  data: { status: StatusItem[] };
}

interface ProgramsResponse {
  data: { programs: Program[] };
}

interface ActiveProgramResponse {
  data: ActiveProgram;
}

// Payload for starting a program
export interface StartProgramPayload {
  data: {
    key: string;
    options: ProgramOption[];
  };
}

// ---------------------------------------------------------------------------
// Internal helper
// ---------------------------------------------------------------------------

async function apiRequest<T>(
  method: string,
  path: string,
  body?: unknown,
  retriedAfter401 = false
): Promise<T> {
  const { baseUrl } = getAuthConfig();
  const token = await getValidAccessToken();

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.bsh.sdk.v1+json',
  };

  const init: RequestInit = { method, headers };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/vnd.bsh.sdk.v1+json';
    init.body = JSON.stringify(body);
  }

  const response = await fetch(`${baseUrl}${path}`, init);

  if (!response.ok) {
    const errorText = await response.text();
    if (response.status === 401 && !retriedAfter401) {
      try {
        await refreshAccessToken();
      } catch (e) {
        if (e instanceof InvalidGrantError) {
          await clearTokens();
          throw new Error(SESSION_EXPIRED_MESSAGE);
        }
        throw e;
      }
      return apiRequest(method, path, body, true);
    }
    if (response.status === 401) {
      await clearTokens();
      throw new Error(SESSION_EXPIRED_MESSAGE);
    }
    if (response.status === 429) {
      const retryHeader = response.headers.get('Retry-After');
      const retryAfter = retryHeader ? parseInt(retryHeader, 10) : null;
      let description = 'Too many requests. Please wait a moment.';
      try {
        const parsed = JSON.parse(errorText);
        if (parsed?.error?.description) description = parsed.error.description;
      } catch { /* use default */ }
      throw new RateLimitError(description, Number.isFinite(retryAfter) ? retryAfter : null);
    }
    if (response.status === 409) {
      const { key, description } = parseApiErrorBody(errorText);
      throw new ConflictError(description || 'Oven state has changed.', key, 409);
    }
    if (isActiveProgramMutationConflict(path, method, response.status)) {
      const { key, description } = parseApiErrorBody(errorText);
      throw new ConflictError(description || 'No active program.', key, 404);
    }
    throw new Error(`API ${method} ${path} failed (${response.status}): ${errorText}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

// ---------------------------------------------------------------------------
// Public API functions
// ---------------------------------------------------------------------------

export async function getAppliances(): Promise<Appliance[]> {
  const res = await apiRequest<AppliancesResponse>('GET', '/api/homeappliances');
  return res.data.homeappliances;
}

export async function getStatus(haId: string): Promise<StatusItem[]> {
  const res = await apiRequest<StatusResponse>(
    'GET',
    `/api/homeappliances/${haId}/status`
  );
  return res.data.status;
}

export async function getAvailablePrograms(haId: string): Promise<Program[]> {
  const res = await apiRequest<ProgramsResponse>(
    'GET',
    `/api/homeappliances/${haId}/programs/available`
  );
  return res.data.programs;
}

export async function getActiveProgram(haId: string): Promise<ActiveProgram | null> {
  try {
    const res = await apiRequest<ActiveProgramResponse>(
      'GET',
      `/api/homeappliances/${haId}/programs/active`
    );
    return res.data;
  } catch (err) {
    if (err instanceof Error && err.message.includes('(404)')) {
      return null;
    }
    throw err;
  }
}

export async function startProgram(
  haId: string,
  programKey: string,
  options: ProgramOption[]
): Promise<void> {
  const payload: StartProgramPayload = {
    data: { key: programKey, options },
  };
  await apiRequest<void>('PUT', `/api/homeappliances/${haId}/programs/active`, payload);
}

export async function setActiveProgramOption(
  haId: string,
  optionKey: string,
  value: number | string | boolean,
  unit?: string
): Promise<void> {
  const payload = { data: { key: optionKey, value, ...(unit ? { unit } : {}) } };
  await apiRequest<void>(
    'PUT',
    `/api/homeappliances/${haId}/programs/active/options/${encodeURIComponent(optionKey)}`,
    payload
  );
}

export async function stopProgram(haId: string): Promise<void> {
  await apiRequest<void>('DELETE', `/api/homeappliances/${haId}/programs/active`);
}
