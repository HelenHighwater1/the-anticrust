// ---------------------------------------------------------------------------
// Mock lib/auth so we don't need SecureStore / Constants
// ---------------------------------------------------------------------------
jest.mock('../../lib/auth', () => {
  class InvalidGrantError extends Error {
    constructor() {
      super('Session expired. Please sign in again.');
      this.name = 'InvalidGrantError';
    }
  }
  return {
    InvalidGrantError,
    getAuthConfig: jest.fn(() => ({
      clientId: 'test-id',
      clientSecret: 'test-secret',
      redirectUri: 'thermadorapp://oauth/callback',
      useSimulator: false,
      baseUrl: 'https://api.home-connect.com',
    })),
    getValidAccessToken: jest.fn(() => Promise.resolve('test-access-token')),
    refreshAccessToken: jest.fn(() =>
      Promise.resolve({
        accessToken: 'refreshed-access',
        refreshToken: 'r',
        tokenExpiry: Date.now() + 86400000,
      })
    ),
    clearTokens: jest.fn(() => Promise.resolve()),
  };
});

import {
  getAppliances,
  getStatus,
  getAvailablePrograms,
  getActiveProgram,
  startProgram,
  stopProgram,
  setActiveProgramOption,
  SESSION_EXPIRED_MESSAGE,
  ConflictError,
} from '../../lib/homeconnect-api';
import * as auth from '../../lib/auth';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

const BASE = 'https://api.home-connect.com';
const HA_ID = 'BOSCH-HCS06COM1-0123456789AB';

function okJson(data: unknown, status = 200) {
  return {
    ok: true,
    status,
    json: async () => data,
    text: async () => JSON.stringify(data),
  };
}

function failResponse(status: number, body: string) {
  return {
    ok: false,
    status,
    text: async () => body,
  };
}

beforeEach(() => {
  mockFetch.mockReset();
  (auth.getValidAccessToken as jest.Mock).mockReset();
  (auth.getValidAccessToken as jest.Mock).mockResolvedValue('test-access-token');
  (auth.refreshAccessToken as jest.Mock).mockReset();
  (auth.refreshAccessToken as jest.Mock).mockResolvedValue({
    accessToken: 'refreshed-access',
    refreshToken: 'r',
    tokenExpiry: Date.now() + 86400000,
  });
  (auth.clearTokens as jest.Mock).mockClear();
});

// ---------------------------------------------------------------------------
// Shared header assertions
// ---------------------------------------------------------------------------
function expectAuthHeader() {
  const [, options] = mockFetch.mock.calls[0];
  expect(options.headers.Authorization).toBe('Bearer test-access-token');
  expect(options.headers.Accept).toBe('application/vnd.bsh.sdk.v1+json');
}

// ===========================================================================
// getAppliances
// ===========================================================================
describe('getAppliances', () => {
  it('GETs /api/homeappliances and returns the appliance list', async () => {
    const appliances = [
      { haId: HA_ID, name: 'My Oven', type: 'Oven', brand: 'Thermador', connected: true },
    ];
    mockFetch.mockResolvedValueOnce(okJson({ data: { homeappliances: appliances } }));

    const result = await getAppliances();

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe(`${BASE}/api/homeappliances`);
    expect(options.method).toBe('GET');
    expectAuthHeader();
    expect(result).toEqual(appliances);
  });

  it('throws on non-OK response', async () => {
    mockFetch.mockResolvedValueOnce(failResponse(500, 'Internal Server Error'));
    await expect(getAppliances()).rejects.toThrow('failed (500)');
  });

  it('refreshes and retries once on 401 then succeeds', async () => {
    const appliances = [
      { haId: HA_ID, name: 'My Oven', type: 'Oven', brand: 'Thermador', connected: true },
    ];
    (auth.getValidAccessToken as jest.Mock)
      .mockResolvedValueOnce('stale-token')
      .mockResolvedValue('fresh-token');

    mockFetch
      .mockResolvedValueOnce(failResponse(401, 'Unauthorized'))
      .mockResolvedValueOnce(okJson({ data: { homeappliances: appliances } }));

    const result = await getAppliances();

    expect(auth.refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    const [, opts2] = mockFetch.mock.calls[1];
    expect(opts2.headers.Authorization).toBe('Bearer fresh-token');
    expect(result).toEqual(appliances);
    expect(auth.clearTokens).not.toHaveBeenCalled();
  });

  it('clears tokens when refresh fails with InvalidGrantError after 401', async () => {
    (auth.getValidAccessToken as jest.Mock).mockResolvedValue('stale-token');
    mockFetch.mockResolvedValueOnce(failResponse(401, 'Unauthorized'));
    (auth.refreshAccessToken as jest.Mock).mockRejectedValueOnce(new auth.InvalidGrantError());

    await expect(getAppliances()).rejects.toThrow(SESSION_EXPIRED_MESSAGE);
    expect(auth.clearTokens).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('rethrows when refresh fails with a transient error after 401', async () => {
    (auth.getValidAccessToken as jest.Mock).mockResolvedValue('stale-token');
    mockFetch.mockResolvedValueOnce(failResponse(401, 'Unauthorized'));
    (auth.refreshAccessToken as jest.Mock).mockRejectedValueOnce(new Error('Token refresh failed (503)'));

    await expect(getAppliances()).rejects.toThrow('Token refresh failed (503)');
    expect(auth.clearTokens).not.toHaveBeenCalled();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('clears tokens when API still returns 401 after successful refresh', async () => {
    (auth.getValidAccessToken as jest.Mock).mockResolvedValue('token');
    mockFetch
      .mockResolvedValueOnce(failResponse(401, 'Unauthorized'))
      .mockResolvedValueOnce(failResponse(401, 'Still unauthorized'));

    await expect(getAppliances()).rejects.toThrow(SESSION_EXPIRED_MESSAGE);
    expect(auth.refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(auth.clearTokens).toHaveBeenCalledTimes(1);
  });
});

// ===========================================================================
// getStatus
// ===========================================================================
describe('getStatus', () => {
  it('GETs status for the appliance and returns status items', async () => {
    const statusItems = [
      { key: 'BSH.Common.Status.DoorState', value: 'BSH.Common.EnumType.DoorState.Closed' },
      { key: 'BSH.Common.Status.OperationState', value: 'BSH.Common.EnumType.OperationState.Inactive' },
    ];
    mockFetch.mockResolvedValueOnce(okJson({ data: { status: statusItems } }));

    const result = await getStatus(HA_ID);

    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe(`${BASE}/api/homeappliances/${HA_ID}/status`);
    expect(options.method).toBe('GET');
    expectAuthHeader();
    expect(result).toEqual(statusItems);
  });
});

// ===========================================================================
// getAvailablePrograms
// ===========================================================================
describe('getAvailablePrograms', () => {
  it('GETs available programs and returns the list', async () => {
    const programs = [
      { key: 'Cooking.Oven.Program.HeatingMode.HotAir' },
      { key: 'Cooking.Oven.Program.HeatingMode.TopBottomHeating' },
    ];
    mockFetch.mockResolvedValueOnce(okJson({ data: { programs } }));

    const result = await getAvailablePrograms(HA_ID);

    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe(`${BASE}/api/homeappliances/${HA_ID}/programs/available`);
    expect(options.method).toBe('GET');
    expect(result).toEqual(programs);
  });
});

// ===========================================================================
// getActiveProgram
// ===========================================================================
describe('getActiveProgram', () => {
  it('returns the active program when one is running', async () => {
    const active = {
      key: 'Cooking.Oven.Program.HeatingMode.HotAir',
      options: [{ key: 'Cooking.Oven.Option.SetpointTemperature', value: 375, unit: '°F' }],
    };
    mockFetch.mockResolvedValueOnce(okJson({ data: active }));

    const result = await getActiveProgram(HA_ID);

    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe(`${BASE}/api/homeappliances/${HA_ID}/programs/active`);
    expect(options.method).toBe('GET');
    expect(result).toEqual(active);
  });

  it('returns null when no program is active (404)', async () => {
    mockFetch.mockResolvedValueOnce(failResponse(404, 'SDK.Error.NoProgramActive'));

    const result = await getActiveProgram(HA_ID);
    expect(result).toBeNull();
  });

  it('throws on other errors', async () => {
    mockFetch.mockResolvedValueOnce(failResponse(500, 'Internal Server Error'));
    await expect(getActiveProgram(HA_ID)).rejects.toThrow('failed (500)');
  });
});

// ===========================================================================
// startProgram
// ===========================================================================
describe('startProgram', () => {
  it('PUTs the program with correct body', async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, status: 204, json: async () => undefined });

    const programKey = 'Cooking.Oven.Program.HeatingMode.HotAir';
    const programOptions = [
      { key: 'Cooking.Oven.Option.SetpointTemperature', value: 375, unit: '°F' },
    ];

    await startProgram(HA_ID, programKey, programOptions);

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe(`${BASE}/api/homeappliances/${HA_ID}/programs/active`);
    expect(options.method).toBe('PUT');
    expect(options.headers['Content-Type']).toBe('application/vnd.bsh.sdk.v1+json');
    expectAuthHeader();

    const body = JSON.parse(options.body);
    expect(body).toEqual({
      data: {
        key: programKey,
        options: programOptions,
      },
    });
  });

  it('throws ConflictError on 409 response', async () => {
    const body = JSON.stringify({
      error: { key: 'SDK.Error.WrongOperationState', description: 'Not allowed in current state' },
    });
    mockFetch.mockResolvedValueOnce(failResponse(409, body));
    try {
      await startProgram(HA_ID, 'Cooking.Oven.Program.HeatingMode.HotAir', []);
      expect.fail('expected rejection');
    } catch (e) {
      expect(e).toBeInstanceOf(ConflictError);
      const ce = e as ConflictError;
      expect(ce.status).toBe(409);
      expect(ce.apiKey).toBe('SDK.Error.WrongOperationState');
      expect(ce.message).toBe('Not allowed in current state');
    }
  });
});

// ===========================================================================
// stopProgram
// ===========================================================================
describe('stopProgram', () => {
  it('DELETEs the active program', async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, status: 204, json: async () => undefined });

    await stopProgram(HA_ID);

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe(`${BASE}/api/homeappliances/${HA_ID}/programs/active`);
    expect(options.method).toBe('DELETE');
    expectAuthHeader();
  });

  it('throws on failure', async () => {
    mockFetch.mockResolvedValueOnce(failResponse(403, 'Forbidden'));
    await expect(stopProgram(HA_ID)).rejects.toThrow('failed (403)');
  });

  it('throws ConflictError when DELETE returns 404 (no active program)', async () => {
    const body = JSON.stringify({ error: { key: 'SDK.Error.NoProgramActive', description: 'No program' } });
    mockFetch.mockResolvedValueOnce(failResponse(404, body));
    try {
      await stopProgram(HA_ID);
      expect.fail('expected rejection');
    } catch (e) {
      expect(e).toBeInstanceOf(ConflictError);
      expect((e as ConflictError).status).toBe(404);
    }
  });
});

// ===========================================================================
// setActiveProgramOption
// ===========================================================================
describe('setActiveProgramOption', () => {
  it('throws ConflictError when PUT returns 404', async () => {
    const body = JSON.stringify({ error: { key: 'SDK.Error.NoProgramActive', description: 'No program' } });
    mockFetch.mockResolvedValueOnce(failResponse(404, body));
    try {
      await setActiveProgramOption(HA_ID, 'Cooking.Oven.Option.SetpointTemperature', 350, '°F');
      expect.fail('expected rejection');
    } catch (e) {
      expect(e).toBeInstanceOf(ConflictError);
    }
  });
});
