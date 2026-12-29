import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser';
import type {
  AuthCapabilities,
  AuthRoute,
  AuthUser,
  EmailDeliveryStatus,
  SessionStage,
} from '../types/auth';
import { parseAuthHash } from '../utils/authValidation';

interface AuthApiError {
  error: string;
  configured?: boolean;
}

interface AuthContextValue {
  loading: boolean;
  authenticated: boolean;
  stage: SessionStage | null;
  pendingReason: string | null;
  expired: boolean;
  user: AuthUser | null;
  capabilities: AuthCapabilities;
  authView: AuthRoute | null;
  authParams: URLSearchParams;
  authErrorText: string | null;
  lastEmailDelivery: EmailDeliveryStatus | null;
  openAuth: (route: AuthRoute, options?: { error?: string; query?: Record<string, string> }) => void;
  closeAuth: () => void;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  apiFetch: <T>(path: string, init?: RequestInit) => Promise<{ ok: true; data: T } | { ok: false; error: string; status: number; raw?: AuthApiError }>;
  startOAuthPopup: (provider: 'google' | 'github', options?: { mode?: 'login' | 'link'; requireOtp?: boolean }) => Promise<{ ok: true; stage?: string; mode?: string } | { ok: false; error: string }>;
  signInWithPasskey: (emailHint?: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  registerPasskey: (name: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  setLastEmailDelivery: (status: EmailDeliveryStatus | null) => void;
  setUser: (user: AuthUser | null) => void;
}

const DEFAULT_CAPABILITIES: AuthCapabilities = {
  senderConfigured: false,
  googleConfigured: false,
  githubConfigured: false,
  passkeysSupported: true,
  appUrl: null,
};

const VALID_AUTH_ROUTES = new Set<AuthRoute>([
  'signin',
  'signup',
  'forgot',
  'reset',
  'verify',
  '2fa',
  'passkey',
  'magic',
  'recovery',
  'error',
  'expired',
]);

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [stage, setStage] = useState<SessionStage | null>(null);
  const [pendingReason, setPendingReason] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [capabilities, setCapabilities] = useState<AuthCapabilities>(DEFAULT_CAPABILITIES);
  const [authView, setAuthView] = useState<AuthRoute | null>(null);
  const [authParams, setAuthParams] = useState<URLSearchParams>(() => new URLSearchParams());
  const [authErrorText, setAuthErrorText] = useState<string | null>(null);
  const [lastEmailDelivery, setLastEmailDelivery] = useState<EmailDeliveryStatus | null>(null);

  const popupRef = useRef<Window | null>(null);

  const apiFetch = useCallback(
    async <T,>(
      path: string,
      init?: RequestInit
    ): Promise<
      { ok: true; data: T } | { ok: false; error: string; status: number; raw?: AuthApiError }
    > => {
      try {
        const res = await fetch(path, {
          credentials: 'include',
          ...init,
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'Pendiv',
            ...(init?.headers ?? {}),
          },
        });
        const data = (await res.json().catch(() => ({}))) as T & AuthApiError;
        if (!res.ok) {
          return {
            ok: false,
            error: data?.error || `Request failed (${res.status}).`,
            status: res.status,
            raw: data,
          };
        }
        return { ok: true, data };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Network error. Please try again.',
          status: 0,
        };
      }
    },
    []
  );

  const refreshSession = useCallback(async () => {
    const [meRes, capRes] = await Promise.all([
      apiFetch<{
        authenticated: boolean;
        stage: SessionStage | null;
        pendingReason?: string | null;
        user: AuthUser | null;
        expired?: boolean;
      }>('/api/auth/me', { method: 'GET' }),
      apiFetch<AuthCapabilities>('/api/auth/capabilities', { method: 'GET' }),
    ]);

    if (capRes.ok) {
      setCapabilities({
        ...capRes.data,
        passkeysSupported:
          capRes.data.passkeysSupported &&
          typeof window !== 'undefined' &&
          browserSupportsWebAuthn(),
      });
    }

    if (meRes.ok) {
      setAuthenticated(meRes.data.authenticated);
      setStage(meRes.data.stage);
      setPendingReason(meRes.data.pendingReason ?? null);
      setUser(meRes.data.user);
      setExpired(Boolean(meRes.data.expired));
      if (meRes.data.expired) {
        setAuthView('expired');
      }
    }
    setLoading(false);
  }, [apiFetch]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  // Sync deep-link hash routes (#auth/signin, #auth/reset?token=..., #auth/magic?token=...)
  useEffect(() => {
    const applyHash = () => {
      const parsed = parseAuthHash(window.location.hash);
      if (parsed.route && VALID_AUTH_ROUTES.has(parsed.route as AuthRoute)) {
        setAuthView(parsed.route as AuthRoute);
        setAuthParams(parsed.params);
      }
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, []);

  const openAuth = useCallback(
    (route: AuthRoute, options?: { error?: string; query?: Record<string, string> }) => {
      setAuthErrorText(options?.error ?? null);
      const sp = new URLSearchParams(options?.query ?? {});
      setAuthParams(sp);
      setAuthView(route);
      const qs = sp.toString();
      window.history.replaceState(null, '', `#auth/${route}${qs ? `?${qs}` : ''}`);
    },
    []
  );

  const closeAuth = useCallback(() => {
    setAuthView(null);
    setAuthErrorText(null);
    setAuthParams(new URLSearchParams());
    if (window.location.hash.startsWith('#auth/')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  const logout = useCallback(async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    setAuthenticated(false);
    setStage(null);
    setPendingReason(null);
    setUser(null);
    setExpired(false);
  }, [apiFetch]);

  const logoutAll = useCallback(async () => {
    await apiFetch('/api/auth/logout-all', { method: 'POST' });
    setAuthenticated(false);
    setStage(null);
    setPendingReason(null);
    setUser(null);
    setExpired(false);
  }, [apiFetch]);

  const startOAuthPopup = useCallback(
    async (
      provider: 'google' | 'github',
      options?: { mode?: 'login' | 'link'; requireOtp?: boolean }
    ): Promise<{ ok: true; stage?: string; mode?: string } | { ok: false; error: string }> => {
      const qs = new URLSearchParams();
      if (options?.mode) qs.set('mode', options.mode);
      if (options?.requireOtp) qs.set('requireOtp', '1');

      const start = await apiFetch<{ authUrl: string }>(
        `/api/auth/oauth/${provider}/start${qs.toString() ? `?${qs.toString()}` : ''}`,
        { method: 'GET' }
      );
      if (!start.ok) {
        return { ok: false, error: start.error };
      }

      const popup = window.open(
        start.data.authUrl,
        `pendiv-oauth-${provider}`,
        'width=520,height=660,menubar=no,toolbar=no,status=no'
      );
      if (!popup) {
        return {
          ok: false,
          error: 'Popup was blocked by your browser. Allow popups for PenDiv and try again.',
        };
      }
      popupRef.current = popup;

      return await new Promise((resolve) => {
        let settled = false;
        const finish = (
          result: { ok: true; stage?: string; mode?: string } | { ok: false; error: string }
        ) => {
          if (settled) return;
          settled = true;
          window.removeEventListener('message', onMessage);
          window.clearInterval(pollTimer);
          popupRef.current = null;
          resolve(result);
        };

        const onMessage = async (event: MessageEvent) => {
          if (event.origin !== window.location.origin) return;
          if (event.source !== popupRef.current) return;
          const payload = event.data as {
            type?: string;
            stage?: string;
            mode?: string;
            error?: string;
          };
          if (payload?.type === 'OAUTH_AUTH_SUCCESS') {
            await refreshSession();
            finish({ ok: true, stage: payload.stage, mode: payload.mode });
          } else if (payload?.type === 'OAUTH_AUTH_ERROR') {
            finish({ ok: false, error: payload.error || 'OAuth authentication failed.' });
          }
        };

        window.addEventListener('message', onMessage);
        const pollTimer = window.setInterval(() => {
          if (popup.closed) {
            finish({ ok: false, error: 'Sign-in window was closed before completing.' });
          }
        }, 400);
      });
    },
    [apiFetch, refreshSession]
  );

  const signInWithPasskey = useCallback(
    async (emailHint?: string): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!browserSupportsWebAuthn()) {
        return {
          ok: false,
          error: 'This browser does not support WebAuthn passkeys.',
        };
      }
      const optRes = await apiFetch<{ options: Parameters<typeof startAuthentication>[0]['optionsJSON'] }>(
        '/api/auth/passkeys/login/options',
        {
          method: 'POST',
          body: JSON.stringify({ email: emailHint?.trim() || '' }),
        }
      );
      if (!optRes.ok) {
        return { ok: false, error: optRes.error };
      }

      try {
        const assertion = await startAuthentication({ optionsJSON: optRes.data.options });
        const verifyRes = await apiFetch<{ user: AuthUser }>('/api/auth/passkeys/login/verify', {
          method: 'POST',
          body: JSON.stringify({ response: assertion }),
        });
        if (!verifyRes.ok) {
          return { ok: false, error: verifyRes.error };
        }
        await refreshSession();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error && err.name === 'NotAllowedError'
              ? 'Passkey verification was cancelled or timed out.'
              : err instanceof Error
              ? err.message
              : 'Passkey sign-in failed.',
        };
      }
    },
    [apiFetch, refreshSession]
  );

  const registerPasskey = useCallback(
    async (name: string): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!browserSupportsWebAuthn()) {
        return { ok: false, error: 'This browser does not support WebAuthn passkeys.' };
      }
      const optRes = await apiFetch<{ options: Parameters<typeof startRegistration>[0]['optionsJSON'] }>(
        '/api/auth/passkeys/register/options',
        { method: 'POST' }
      );
      if (!optRes.ok) {
        return { ok: false, error: optRes.error };
      }

      try {
        const attestation = await startRegistration({ optionsJSON: optRes.data.options });
        const verifyRes = await apiFetch<{ user: AuthUser }>('/api/auth/passkeys/register/verify', {
          method: 'POST',
          body: JSON.stringify({ name, response: attestation }),
        });
        if (!verifyRes.ok) {
          return { ok: false, error: verifyRes.error };
        }
        setUser(verifyRes.data.user);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error && err.name === 'NotAllowedError'
              ? 'Passkey creation was cancelled.'
              : err instanceof Error
              ? err.message
              : 'Could not register passkey.',
        };
      }
    },
    [apiFetch]
  );

  return (
    <AuthContext.Provider
      value={{
        loading,
        authenticated,
        stage,
        pendingReason,
        expired,
        user,
        capabilities,
        authView,
        authParams,
        authErrorText,
        lastEmailDelivery,
        openAuth,
        closeAuth,
        refreshSession,
        logout,
        logoutAll,
        apiFetch,
        startOAuthPopup,
        signInWithPasskey,
        registerPasskey,
        setLastEmailDelivery,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
