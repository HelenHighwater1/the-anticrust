import { AUTH_TOKEN_URL } from '../../constants/api';

// ---------------------------------------------------------------------------
// Mock expo-secure-store with an in-memory map
// ---------------------------------------------------------------------------
const mockStoreMap = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  setItemAsync: jest.fn((key: string, value: string) => {
    mockStoreMap.set(key, value);
    return Promise.resolve();
  }),
  getItemAsync: jest.fn((key: string) => {
    return Promise.resolve(mockStoreMap.get(key) ?? null);
  }),
  deleteItemAsync: jest.fn((key: string) => {
    mockStoreMap.delete(key);
    return Promise.resolve();
  }),
}));

// ---------------------------------------------------------------------------
// Mock expo-constants
// ---------------------------------------------------------------------------
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    expoConfig: {
      extra: {
        HOME_CONNECT_CLIENT_ID: 'test-client-id',
        HOME_CONNECT_CLIENT_SECRET: 'test-client-secret',
        HOME_CONNECT_REDIRECT_URI: 'thermadorapp://oauth/callback',
        HOME_CONNECT_USE_SIMULATOR: 'false',
      },
    },
  },
}));

// ---------------------------------------------------------------------------
// Import after mocks are in place
// ---------------------------------------------------------------------------
import {
  getAuthConfig,
  exchangeCodeForTokens,
  storeTokens,
  getStoredTokens,
  clearTokens,
  refreshAccessToken,
  getValidAccessToken,
  storeApplianceId,
  getApplianceId,
  InvalidGrantError,
} from '../../lib/auth';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

function makeTokenResponse(overrides: Record<string, unknown> = {}) {
  return {
    access_token: 'new-access-token',
    refresh_token: 'new-refresh-token',
    expires_in: 86400,
    ...overrides,
  };
}

function okTokenFetchJson(data: Record<string, unknown>) {
  const body = JSON.stringify(data);
  return {
    ok: true,
    status: 200,
    text: async () => body,
  };
}

// ---------------------------------------------------------------------------
// Setup / Teardown
// ---------------------------------------------------------------------------
beforeEach(() => {
  mockStoreMap.clear();
  mockFetch.mockReset();
});

// ===========================================================================
// getAuthConfig
// ===========================================================================
describe('getAuthConfig', () => {
  it('returns config from Constants.expoConfig.extra', () => {
    const config = getAuthConfig();
    expect(config.clientId).toBe('test-client-id');
    expect(config.clientSecret).toBe('test-client-secret');
    expect(config.redirectUri).toBe('thermadorapp://oauth/callback');
    expect(config.useSimulator).toBe(false);
    expect(config.baseUrl).toBe('https://api.home-connect.com');
  });
});

// ===========================================================================
// storeTokens / getStoredTokens / clearTokens
// ===========================================================================
describe('token storage', () => {
  it('stores and retrieves tokens', async () => {
    await storeTokens('access-123', 'refresh-456', 3600);
    const tokens = await getStoredTokens();

    expect(tokens).not.toBeNull();
    expect(tokens!.accessToken).toBe('access-123');
    expect(tokens!.refreshToken).toBe('refresh-456');
    expect(tokens!.tokenExpiry).toBeGreaterThan(Date.now());
  });

  it('returns null when no tokens are stored', async () => {
    const tokens = await getStoredTokens();
    expect(tokens).toBeNull();
  });

  it('clears all tokens', async () => {
    await storeTokens('a', 'b', 3600);
    await clearTokens();
    const tokens = await getStoredTokens();
    expect(tokens).toBeNull();
  });
});

// ===========================================================================
// exchangeCodeForTokens
// ===========================================================================
describe('exchangeCodeForTokens', () => {
  it('sends correct request and stores returned tokens', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => makeTokenResponse(),
    });

    const result = await exchangeCodeForTokens('auth-code-xyz');

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe(AUTH_TOKEN_URL);
    expect(options.method).toBe('POST');
    expect(options.headers['Content-Type']).toBe('application/x-www-form-urlencoded');

    const body = new URLSearchParams(options.body);
    expect(body.get('grant_type')).toBe('authorization_code');
    expect(body.get('code')).toBe('auth-code-xyz');
    expect(body.get('client_id')).toBe('test-client-id');
    expect(body.get('client_secret')).toBe('test-client-secret');
    expect(body.get('redirect_uri')).toBe('thermadorapp://oauth/callback');

    expect(result.accessToken).toBe('new-access-token');
    expect(result.refreshToken).toBe('new-refresh-token');

    const stored = await getStoredTokens();
    expect(stored!.accessToken).toBe('new-access-token');
  });

  it('throws on non-OK response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 400,
      text: async () => 'Bad Request',
    });

    await expect(exchangeCodeForTokens('bad-code')).rejects.toThrow(
      'Token exchange failed (400)'
    );
  });
});

// ===========================================================================
// refreshAccessToken
// ===========================================================================
describe('refreshAccessToken', () => {
  it('refreshes and stores new tokens', async () => {
    await storeTokens('old-access', 'old-refresh', 100);

    mockFetch.mockResolvedValueOnce(okTokenFetchJson(makeTokenResponse()));

    const result = await refreshAccessToken();

    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe(AUTH_TOKEN_URL);
    const body = new URLSearchParams(options.body);
    expect(body.get('grant_type')).toBe('refresh_token');
    expect(body.get('refresh_token')).toBe('old-refresh');
    expect(body.get('client_secret')).toBe('test-client-secret');
    expect(body.get('client_id')).toBeNull();

    expect(result.accessToken).toBe('new-access-token');

    const stored = await getStoredTokens();
    expect(stored!.accessToken).toBe('new-access-token');
  });

  it('keeps the old refresh token when server omits one', async () => {
    await storeTokens('old-access', 'keep-this-refresh', 100);

    mockFetch.mockResolvedValueOnce(
      okTokenFetchJson(makeTokenResponse({ refresh_token: undefined }))
    );

    const result = await refreshAccessToken();
    expect(result.refreshToken).toBe('keep-this-refresh');
  });

  it('clears tokens and throws InvalidGrantError on invalid_grant', async () => {
    await storeTokens('old-access', 'old-refresh', 100);

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 400,
      text: async () =>
        JSON.stringify({
          error: 'invalid_grant',
          error_description: 'invalid refresh_token',
        }),
    });

    await expect(refreshAccessToken()).rejects.toThrow(InvalidGrantError);

    const stored = await getStoredTokens();
    expect(stored).toBeNull();
  });

  it('does not clear tokens on non-invalid_grant HTTP errors', async () => {
    await storeTokens('old-access', 'old-refresh', 100);

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 503,
      text: async () => 'Service Unavailable',
    });

    await expect(refreshAccessToken()).rejects.toThrow('Token refresh failed (503)');

    const stored = await getStoredTokens();
    expect(stored).not.toBeNull();
    expect(stored!.accessToken).toBe('old-access');
  });

  it('does not clear tokens on 401 without OAuth invalid_grant JSON', async () => {
    await storeTokens('old-access', 'old-refresh', 100);

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: async () => 'Unauthorized',
    });

    await expect(refreshAccessToken()).rejects.toThrow('Token refresh failed (401)');

    const stored = await getStoredTokens();
    expect(stored).not.toBeNull();
  });

  it('dedupes concurrent refresh calls into one HTTP request', async () => {
    await storeTokens('a', 'b', 100);

    let resolveJson!: (v: unknown) => void;
    const jsonPromise = new Promise((resolve) => {
      resolveJson = resolve as (v: unknown) => void;
    });

    mockFetch.mockReturnValueOnce({
      ok: true,
      status: 200,
      text: async () => {
        const data = await jsonPromise;
        return JSON.stringify(data);
      },
    });

    const p1 = refreshAccessToken();
    const p2 = refreshAccessToken();

    resolveJson!(makeTokenResponse({ access_token: 'deduped-access' }));

    const [r1, r2] = await Promise.all([p1, p2]);

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(r1.accessToken).toBe('deduped-access');
    expect(r2.accessToken).toBe('deduped-access');
  });

  it('throws when no tokens are stored', async () => {
    await expect(refreshAccessToken()).rejects.toThrow('No stored tokens to refresh');
  });
});

// ===========================================================================
// getValidAccessToken
// ===========================================================================
describe('getValidAccessToken', () => {
  it('returns the stored token when not near expiry', async () => {
    await storeTokens('fresh-token', 'refresh', 86400);

    const token = await getValidAccessToken();
    expect(token).toBe('fresh-token');
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('refreshes the token when near expiry (within 5 min)', async () => {
    // Store a token that expires in 2 minutes (within the 5-min buffer)
    await storeTokens('expiring-soon', 'refresh', 120);

    mockFetch.mockResolvedValueOnce(
      okTokenFetchJson(makeTokenResponse({ access_token: 'refreshed-token' }))
    );

    const token = await getValidAccessToken();
    expect(token).toBe('refreshed-token');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('throws when not authenticated', async () => {
    await expect(getValidAccessToken()).rejects.toThrow('Not authenticated');
  });

  it('returns cached access token when refresh fails transiently but token is not yet expired', async () => {
    await storeTokens('still-valid', 'refresh', 120);

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 503,
      text: async () => 'Service Unavailable',
    });

    const token = await getValidAccessToken();
    expect(token).toBe('still-valid');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('throws when token is expired and refresh fails transiently', async () => {
    await storeTokens('expired-access', 'refresh', -120);

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 503,
      text: async () => 'Service Unavailable',
    });

    await expect(getValidAccessToken()).rejects.toThrow('Token refresh failed (503)');

    const stored = await getStoredTokens();
    expect(stored).not.toBeNull();
    expect(stored!.accessToken).toBe('expired-access');
  });

  it('propagates InvalidGrantError when refresh token is revoked', async () => {
    await storeTokens('access', 'bad-refresh', 120);

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 400,
      text: async () =>
        JSON.stringify({ error: 'invalid_grant', error_description: 'invalid refresh_token' }),
    });

    await expect(getValidAccessToken()).rejects.toThrow(InvalidGrantError);

    const stored = await getStoredTokens();
    expect(stored).toBeNull();
  });
});

// ===========================================================================
// storeApplianceId / getApplianceId
// ===========================================================================
describe('appliance ID storage', () => {
  it('stores and retrieves an appliance ID', async () => {
    await storeApplianceId('BOSCH-HCS06COM1-ABC123');
    const id = await getApplianceId();
    expect(id).toBe('BOSCH-HCS06COM1-ABC123');
  });

  it('returns null when no appliance ID is stored', async () => {
    const id = await getApplianceId();
    expect(id).toBeNull();
  });

  it('clearTokens also clears the appliance ID', async () => {
    await storeTokens('a', 'b', 3600);
    await storeApplianceId('BOSCH-HCS06COM1-ABC123');

    await clearTokens();

    const id = await getApplianceId();
    expect(id).toBeNull();
    const tokens = await getStoredTokens();
    expect(tokens).toBeNull();
  });
});
