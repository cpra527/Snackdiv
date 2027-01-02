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
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { firebaseAuth } from '../lib/firebase';
import { persistentApiUrl, resolvePersistentApiBase } from '../lib/persistentApi';
import {
  clearInMemoryAuthFallback,
  getInMemoryAuthHeaders,
  setInMemoryAuthFallback,
} from '../lib/sessionBridge';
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
  firebaseAuthEnabled: true,
  passkeysSupported: true,
  appUrl: null,
};

const VALID_AUTH_ROUTES = new Set<AuthRoute>([
  'signin',
  'signup',
  'forgot',
  'reset',
  'verify',
  'passkey',
  'magic',
  'recovery',
  'error',
  'expired',
]);

const APP_VERIFIER_STORAGE_KEY = 'pendiv_app_oauth_verifier';

export function isRunningInAndroidApp(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as {
    Capacitor?: { isNativePlatform?: () => boolean };
    TressleNative?: unknown;
    __tressleAppInfo?: unknown;
  };
  if (win.Capacitor?.isNativePlatform?.()) return true;
  if (win.TressleNative || win.__tressleAppInfo) return true;
  if (typeof navigator !== 'undefined' && /PendivAndroid/i.test(navigator.userAgent)) {
    return true;
  }
  return false;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function generatePkcePair(): Promise<{ codeVerifier: string; codeChallenge: string }> {
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  const codeVerifier = toBase64Url(randomBytes);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier));
  const codeChallenge = toBase64Url(new Uint8Array(digest));
  return { codeVerifier, codeChallenge };
}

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
  const firebaseRecoveryAttemptedRef = useRef(false);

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
          cache: 'no-store',
          ...init,
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'Pendiv',
            ...getInMemoryAuthHeaders(),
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

  const mirrorSessionToPersistentBackend = useCallback(async () => {
    const headers = getInMemoryAuthHeaders();
    if (!headers.Authorization && !headers['X-Pendiv-Session']) return;
    const base = await resolvePersistentApiBase();
    if (!base) return;
    try {
      await fetch(persistentApiUrl('/api/auth/me', base), {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'Pendiv',
          ...headers,
        },
      });
    } catch {
      // Best-effort sync to persistent Render backend
    }
  }, []);

  const exchangeFirebaseIdToken = useCallback(
    async (idToken: string) => {
      const res = await apiFetch<{
        authenticated: boolean;
        stage: SessionStage;
        user: AuthUser;
        sessionToken?: string;
        sessionSnapshot?: string | null;
      }>('/api/auth/firebase', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
      if (!res.ok) return res;
      if (res.data.sessionToken) {
        setInMemoryAuthFallback(res.data.sessionToken, res.data.sessionSnapshot);
        void mirrorSessionToPersistentBackend();
      }
      setAuthenticated(Boolean(res.data.authenticated));
      setStage(res.data.stage ?? 'authenticated');
      setPendingReason(null);
      setUser(res.data.user);
      setExpired(false);
      return res;
    },
    [apiFetch, mirrorSessionToPersistentBackend]
  );

  const refreshSession = useCallback(async () => {
    const [meRes, capRes] = await Promise.all([
      apiFetch<{
        authenticated: boolean;
        stage: SessionStage | null;
        pendingReason?: string | null;
        user: AuthUser | null;
        expired?: boolean;
        sessionToken?: string;
        sessionSnapshot?: string | null;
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

    if (meRes.ok && meRes.data.authenticated && meRes.data.user) {
      if (meRes.data.sessionToken) {
        setInMemoryAuthFallback(meRes.data.sessionToken, meRes.data.sessionSnapshot);
        void mirrorSessionToPersistentBackend();
      }
      setAuthenticated(true);
      setStage(meRes.data.stage);
      setPendingReason(meRes.data.pendingReason ?? null);
      setUser(meRes.data.user);
      setExpired(false);
      setLoading(false);
      return;
    }

    // Mark restoration attempted; server session cookie/bearer keeps signed-in users authenticated
    firebaseRecoveryAttemptedRef.current = true;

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
  }, [apiFetch, mirrorSessionToPersistentBackend]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  // Sync deep-link hash routes (#auth/signin, #auth/reset?token=..., #auth/magic?token=...)
  useEffect(() => {
    const applyHash = () => {
      const parsed = parseAuthHash(window.location.hash);
      if (parsed.route === '2fa') {
        setAuthView('signin');
        setAuthParams(parsed.params);
        return;
      }
      if (parsed.route && VALID_AUTH_ROUTES.has(parsed.route as AuthRoute)) {
        const msg = parsed.params.get('message');
        if (msg) setAuthErrorText(msg);
        setAuthView(parsed.route as AuthRoute);
        setAuthParams(parsed.params);
      }
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, []);

  // Handle native Android deep-link return from external browser OAuth
  const processedAppTicketsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const handleAppCallback = async (detail?: { ticket?: string; error?: string } | null) => {
      if (!detail) return;
      if (detail.error) {
        try {
          localStorage.removeItem(APP_VERIFIER_STORAGE_KEY);
        } catch {
          // ignore
        }
        setAuthErrorText(detail.error);
        setAuthView('error');
        return;
      }
      const ticket = detail.ticket;
      if (!ticket || processedAppTicketsRef.current.has(ticket)) return;
      processedAppTicketsRef.current.add(ticket);

      let codeVerifier = '';
      try {
        codeVerifier = localStorage.getItem(APP_VERIFIER_STORAGE_KEY) || '';
        localStorage.removeItem(APP_VERIFIER_STORAGE_KEY);
      } catch {
        codeVerifier = '';
      }

      if (!codeVerifier) {
        setAuthErrorText('Sign-in session could not be verified. Please try signing in again.');
        setAuthView('error');
        return;
      }

      const exchanged = await apiFetch<{
        authenticated?: boolean;
        stage?: SessionStage;
        user?: AuthUser;
        sessionToken?: string;
        sessionSnapshot?: string | null;
        mode?: string;
      }>('/api/auth/oauth/app-exchange', {
        method: 'POST',
        body: JSON.stringify({ ticket, codeVerifier }),
      });

      if (!exchanged.ok) {
        setAuthErrorText(exchanged.error);
        setAuthView('error');
        return;
      }

      if (exchanged.data.sessionToken) {
        setInMemoryAuthFallback(exchanged.data.sessionToken, exchanged.data.sessionSnapshot);
      }
      await refreshSession();
      setAuthErrorText(null);
      setAuthView(null);
    };

    const win = window as Window & {
      __pendivPendingAppAuth?: { ticket?: string; error?: string } | null;
    };
    if (win.__pendivPendingAppAuth) {
      const pending = win.__pendivPendingAppAuth;
      win.__pendivPendingAppAuth = null;
      void handleAppCallback(pending);
    }

    const onAppAuth = (event: Event) => {
      const custom = event as CustomEvent<{ ticket?: string; error?: string }>;
      win.__pendivPendingAppAuth = null;
      void handleAppCallback(custom.detail);
    };
    window.addEventListener('pendiv:app-auth-callback', onAppAuth);
    return () => window.removeEventListener('pendiv:app-auth-callback', onAppAuth);
  }, [apiFetch, refreshSession]);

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
    clearInMemoryAuthFallback();
    try {
      await firebaseSignOut(firebaseAuth);
    } catch {
      // ignore if not signed into Firebase
    }
    setAuthenticated(false);
    setStage(null);
    setPendingReason(null);
    setUser(null);
    setExpired(false);
  }, [apiFetch]);

  const logoutAll = useCallback(async () => {
    await apiFetch('/api/auth/logout-all', { method: 'POST' });
    clearInMemoryAuthFallback();
    try {
      await firebaseSignOut(firebaseAuth);
    } catch {
      // ignore if not signed into Firebase
    }
    setAuthenticated(false);
    setStage(null);
    setPendingReason(null);
    setUser(null);
    setExpired(false);
  }, [apiFetch]);

  const signInWithFirebaseGoogle = useCallback(async (): Promise<
    { ok: true; stage?: string; mode?: string } | { ok: false; error: string }
  > => {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(firebaseAuth, provider);
      const idToken = await cred.user.getIdToken();
      const res = await exchangeFirebaseIdToken(idToken);
      if (!res.ok) {
        return { ok: false, error: res.error };
      }
      return { ok: true, stage: res.data.stage, mode: 'login' };
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { ok: false, error: 'Google sign-in window was closed before completing.' };
      }
      if (code === 'auth/popup-blocked') {
        return {
          ok: false,
          error: 'Popup was blocked by your browser. Allow pop-ups for Tressle and try again.',
        };
      }
      if (code === 'auth/unauthorized-domain') {
        return {
          ok: false,
          error:
            'This domain is not yet authorized for Firebase Google Sign-In. Try GitHub OAuth or add this origin in Firebase Authentication settings.',
        };
      }
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Google sign-in failed.',
      };
    }
  }, [exchangeFirebaseIdToken]);

  const startOAuthPopup = useCallback(
    async (
      provider: 'google' | 'github',
      options?: { mode?: 'login' | 'link'; requireOtp?: boolean }
    ): Promise<{ ok: true; stage?: string; mode?: string } | { ok: false; error: string }> => {
      const isLink = options?.mode === 'link';

      // Use provisioned Firebase Google Sign-In when server-side Google OAuth env credentials aren't configured (e.g. inside Google AI Studio)
      if (provider === 'google' && !isLink && !capabilities.googleConfigured) {
        return signInWithFirebaseGoogle();
      }

      const inAndroidApp = isRunningInAndroidApp();
      const isTopLevelWindow = typeof window !== 'undefined' && window.self === window.top;
      const isMobileOrCoarse =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(pointer: coarse)')?.matches ||
          /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));
      const useRedirectFlow = !inAndroidApp && isTopLevelWindow && isMobileOrCoarse;

      const qs = new URLSearchParams();
      if (options?.mode) qs.set('mode', options.mode);
      if (options?.requireOtp) qs.set('requireOtp', '1');
      if (inAndroidApp) {
        try {
          const { codeVerifier, codeChallenge } = await generatePkcePair();
          localStorage.setItem(APP_VERIFIER_STORAGE_KEY, codeVerifier);
          qs.set('flow', 'app');
          qs.set('appChallenge', codeChallenge);
        } catch {
          return { ok: false, error: 'Unable to start secure app sign-in. Please try again.' };
        }
      } else if (useRedirectFlow) {
        qs.set('flow', 'redirect');
      }

      const start = await apiFetch<{ authUrl: string }>(
        `/api/auth/oauth/${provider}/start${qs.toString() ? `?${qs.toString()}` : ''}`,
        { method: 'GET' }
      );
      if (!start.ok) {
        if (inAndroidApp) {
          try {
            localStorage.removeItem(APP_VERIFIER_STORAGE_KEY);
          } catch {
            // ignore
          }
        }
        return { ok: false, error: start.error };
      }

      if (inAndroidApp || useRedirectFlow) {
        window.location.assign(start.data.authUrl);
        return await new Promise(() => undefined);
      }

      const popup = window.open(
        start.data.authUrl,
        `pendiv-oauth-${provider}`,
        'width=520,height=660,menubar=no,toolbar=no,status=no'
      );
      if (!popup) {
        return {
          ok: false,
          error: 'Popup was blocked by your browser. Allow popups for Tressle and try again.',
        };
      }
      popupRef.current = popup;

      return await new Promise((resolve) => {
        let settled = false;
        let receivedMessage = false;
        let checkingClose = false;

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
            receivedMessage = true;
            window.clearInterval(pollTimer);
            await refreshSession();
            finish({ ok: true, stage: payload.stage, mode: payload.mode });
          } else if (payload?.type === 'OAUTH_AUTH_ERROR') {
            receivedMessage = true;
            finish({ ok: false, error: payload.error || 'OAuth authentication failed.' });
          }
        };

        window.addEventListener('message', onMessage);
        const pollTimer = window.setInterval(() => {
          if (receivedMessage || checkingClose || settled) return;
          if (popup.closed) {
            checkingClose = true;
            window.clearInterval(pollTimer);
            // Allow any in-flight postMessage a moment, then verify session directly via /api/auth/me
            window.setTimeout(async () => {
              if (receivedMessage || settled) return;
              const meRes = await apiFetch<{
                authenticated: boolean;
                stage: SessionStage | null;
              }>('/api/auth/me', { method: 'GET' });
              if (receivedMessage || settled) return;
              if (meRes.ok && meRes.data.authenticated) {
                await refreshSession();
                finish({ ok: true, stage: meRes.data.stage ?? 'authenticated', mode: options?.mode });
                return;
              }
              finish({ ok: false, error: 'Sign-in window was closed before completing.' });
            }, 300);
          }
        }, 350);
      });
    },
    [apiFetch, capabilities.googleConfigured, refreshSession, signInWithFirebaseGoogle]
  );

  const signInWithPasskey = useCallback(
    async (
      emailHint?: string
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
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
          body: JSON.stringify({
            email: emailHint?.trim() || '',
          }),
        }
      );
      if (!optRes.ok) {
        return { ok: false, error: optRes.error };
      }

      try {
        const assertion = await startAuthentication({ optionsJSON: optRes.data.options });
        const verifyRes = await apiFetch<{
          user: AuthUser;
          sessionToken?: string;
          sessionSnapshot?: string | null;
        }>('/api/auth/passkeys/login/verify', {
          method: 'POST',
          body: JSON.stringify({ response: assertion }),
        });
        if (!verifyRes.ok) {
          return { ok: false, error: verifyRes.error };
        }
        if (verifyRes.data.sessionToken) {
          setInMemoryAuthFallback(verifyRes.data.sessionToken, verifyRes.data.sessionSnapshot);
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
