import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';
import { AUTH_TOKEN_URL, API_BASE_URL, SIMULATOR_BASE_URL } from '../constants/api';

const STORE_KEYS = {
  accessToken: 'hc_access_token',
  refreshToken: 'hc_refresh_token',
  tokenExpiry: 'hc_token_expiry',
  applianceId: 'hc_appliance_id',
} as const;

const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000; // refresh 5 min before expiry

/** Same text as `SESSION_EXPIRED_MESSAGE` in homeconnect-api (avoid circular import). */
const SESSION_EXPIRED_USER_MESSAGE = 'Session expired. Please sign in again.';

export class InvalidGrantError extends Error {
  constructor() {
    super(SESSION_EXPIRED_USER_MESSAGE);
    this.name = 'InvalidGrantError';
  }
}

export interface AuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  useSimulator: boolean;
  baseUrl: string;
}

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
  tokenExpiry: number;
}

export function getAuthConfig(): AuthConfig {
  const extra = Constants.expoConfig?.extra ?? {};
  const clientId = extra.HOME_CONNECT_CLIENT_ID;
  const clientSecret = extra.HOME_CONNECT_CLIENT_SECRET;
  const redirectUri = extra.HOME_CONNECT_REDIRECT_URI ?? 'thermadorapp://oauth/callback';
  const useSimulator = extra.HOME_CONNECT_USE_SIMULATOR === 'true';

  if (!clientId || !clientSecret) {
    throw new Error(
      'Missing HOME_CONNECT_CLIENT_ID or HOME_CONNECT_CLIENT_SECRET in environment variables'
    );
  }

  return {
    clientId,
    clientSecret,
    redirectUri,
    useSimulator,
    baseUrl: useSimulator ? SIMULATOR_BASE_URL : API_BASE_URL,
  };
}

export async function storeTokens(
  accessToken: string,
  refreshToken: string,
  expiresIn: number
): Promise<void> {
  const expiry = Date.now() + expiresIn * 1000;
  await Promise.all([
    SecureStore.setItemAsync(STORE_KEYS.accessToken, accessToken),
    SecureStore.setItemAsync(STORE_KEYS.refreshToken, refreshToken),
    SecureStore.setItemAsync(STORE_KEYS.tokenExpiry, String(expiry)),
  ]);
}

export async function getStoredTokens(): Promise<StoredTokens | null> {
  const [accessToken, refreshToken, expiryStr] = await Promise.all([
    SecureStore.getItemAsync(STORE_KEYS.accessToken),
    SecureStore.getItemAsync(STORE_KEYS.refreshToken),
    SecureStore.getItemAsync(STORE_KEYS.tokenExpiry),
  ]);

  if (!accessToken || !refreshToken || !expiryStr) {
    return null;
  }

  return {
    accessToken,
    refreshToken,
    tokenExpiry: Number(expiryStr),
  };
}

export async function clearTokens(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(STORE_KEYS.accessToken),
    SecureStore.deleteItemAsync(STORE_KEYS.refreshToken),
    SecureStore.deleteItemAsync(STORE_KEYS.tokenExpiry),
    SecureStore.deleteItemAsync(STORE_KEYS.applianceId),
  ]);
}

export async function storeApplianceId(haId: string): Promise<void> {
  await SecureStore.setItemAsync(STORE_KEYS.applianceId, haId);
}

export async function getApplianceId(): Promise<string | null> {
  return SecureStore.getItemAsync(STORE_KEYS.applianceId);
}

export async function exchangeCodeForTokens(code: string): Promise<StoredTokens> {
  const { clientId, clientSecret, redirectUri } = getAuthConfig();

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
  });

  const response = await fetch(AUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Token exchange failed (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const { access_token, refresh_token, expires_in } = data;

  if (!access_token || !refresh_token) {
    throw new Error('Token exchange response missing required fields');
  }

  await storeTokens(access_token, refresh_token, expires_in);

  return {
    accessToken: access_token,
    refreshToken: refresh_token,
    tokenExpiry: Date.now() + expires_in * 1000,
  };
}

let inflightRefresh: Promise<StoredTokens> | null = null;

async function performRefresh(): Promise<StoredTokens> {
  const tokens = await getStoredTokens();
  if (!tokens) {
    throw new Error('No stored tokens to refresh');
  }

  const { clientSecret } = getAuthConfig();

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: tokens.refreshToken,
    client_secret: clientSecret,
  });

  const response = await fetch(AUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const errorText = await response.text();

  if (!response.ok) {
    let oauthError: string | null = null;
    try {
      const parsed = JSON.parse(errorText) as { error?: string };
      if (parsed && typeof parsed.error === 'string') {
        oauthError = parsed.error;
      }
    } catch {
      /* body not JSON */
    }
    if (oauthError === 'invalid_grant') {
      await clearTokens();
      throw new InvalidGrantError();
    }
    throw new Error(`Token refresh failed (${response.status}): ${errorText}`);
  }

  let data: { access_token?: string; refresh_token?: string; expires_in?: number };
  try {
    data = JSON.parse(errorText) as typeof data;
  } catch {
    throw new Error('Token refresh response was not valid JSON');
  }

  const { access_token, refresh_token, expires_in } = data;

  if (!access_token) {
    throw new Error('Token refresh response missing access_token');
  }

  const newRefreshToken = refresh_token ?? tokens.refreshToken;
  await storeTokens(access_token, newRefreshToken, expires_in ?? 86400);

  return {
    accessToken: access_token,
    refreshToken: newRefreshToken,
    tokenExpiry: Date.now() + (expires_in ?? 86400) * 1000,
  };
}

export async function refreshAccessToken(): Promise<StoredTokens> {
  if (inflightRefresh) {
    return inflightRefresh;
  }
  inflightRefresh = performRefresh().finally(() => {
    inflightRefresh = null;
  });
  return inflightRefresh;
}

export async function getValidAccessToken(): Promise<string> {
  const tokens = await getStoredTokens();
  if (!tokens) {
    throw new Error('Not authenticated');
  }

  const isNearExpiry = tokens.tokenExpiry - Date.now() < TOKEN_REFRESH_BUFFER_MS;
  if (!isNearExpiry) {
    return tokens.accessToken;
  }

  try {
    const refreshed = await refreshAccessToken();
    return refreshed.accessToken;
  } catch (err) {
    if (err instanceof InvalidGrantError) {
      throw err;
    }
    if (Date.now() < tokens.tokenExpiry) {
      return tokens.accessToken;
    }
    throw err instanceof Error ? err : new Error(String(err));
  }
}
