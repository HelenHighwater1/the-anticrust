import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useAuthRequest, ResponseType } from 'expo-auth-session';
import {
  getAuthConfig,
  exchangeCodeForTokens,
  getStoredTokens,
  clearTokens,
  getValidAccessToken,
  refreshAccessToken,
  InvalidGrantError,
} from '../lib/auth';
import { AUTH_AUTHORIZE_URL, AUTH_TOKEN_URL, OAUTH_SCOPES } from '../constants/api';

const discovery = {
  authorizationEndpoint: AUTH_AUTHORIZE_URL,
  tokenEndpoint: AUTH_TOKEN_URL,
};

type AuthContextValue = {
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: string | null;
  login: () => void;
  logout: () => Promise<void>;
  getAccessToken: () => Promise<string>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const config = getAuthConfig();
  const redirectUri = 'thermadorapp://oauth/callback';

  const [request, response, promptAsync] = useAuthRequest(
    {
      clientId: config.clientId,
      redirectUri,
      scopes: [OAUTH_SCOPES],
      responseType: ResponseType.Code,
      usePKCE: false,
    },
    discovery
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const tokens = await getStoredTokens();
        if (cancelled || !tokens) {
          return;
        }
        if (tokens.tokenExpiry > Date.now()) {
          setIsAuthenticated(true);
          return;
        }
        try {
          await refreshAccessToken();
          if (!cancelled) setIsAuthenticated(true);
        } catch (err) {
          if (cancelled) return;
          if (err instanceof InvalidGrantError) {
            setIsAuthenticated(false);
          } else {
            setIsAuthenticated(true);
          }
        }
      } catch {
        // no stored tokens
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && isAuthenticated) {
        getValidAccessToken().catch(() => {
          /* errors surface on next API call */
        });
      }
    });
    return () => sub.remove();
  }, [isAuthenticated]);

  const lastProcessedCode = useRef<string | null>(null);
  const isExchanging = useRef(false);

  useEffect(() => {
    if (response?.type !== 'success') return;

    const code = response.params.code;
    if (!code || code === lastProcessedCode.current) return;
    if (isExchanging.current) return;

    lastProcessedCode.current = code;
    isExchanging.current = true;
    setAuthError(null);

    (async () => {
      try {
        await exchangeCodeForTokens(code);
        setIsAuthenticated(true);
      } catch (err) {
        console.error('Token exchange failed:', err);
        setAuthError(err instanceof Error ? err.message : 'Login failed, please try again');
      } finally {
        isExchanging.current = false;
      }
    })();
  }, [response]);

  const login = useCallback(() => {
    setAuthError(null);
    promptAsync();
  }, [promptAsync]);

  const logout = useCallback(async () => {
    await clearTokens();
    setIsAuthenticated(false);
  }, []);

  const value: AuthContextValue = {
    isAuthenticated,
    isLoading,
    authError,
    login,
    logout,
    getAccessToken: getValidAccessToken,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
