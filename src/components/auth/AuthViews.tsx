/*
 * From Uiverse.io by Yaya12085 - https://uiverse.io/Yaya12085/sharp-quail-80
 * MIT License, Copyright (c) Yaya12085 (Yaya Mohamed)
 */
import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Clock,
  Fingerprint,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext';
import {
  AuthField,
  AuthInput,
  AuthNotice,
  AuthPrimaryButton,
} from './AuthShell';

function GoogleGlyph() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid" viewBox="0 0 256 262" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M255.878 133.451c0-10.734-.871-18.567-2.756-26.69H130.55v48.448h71.947c-1.45 12.04-9.283 30.172-26.69 42.356l-.244 1.622 38.755 30.023 2.685.268c24.659-22.774 38.875-56.282 38.875-96.027"
      />
      <path
        fill="#34A853"
        d="M130.55 261.1c35.248 0 64.839-11.605 86.453-31.622l-41.196-31.913c-11.024 7.688-25.82 13.055-45.257 13.055-34.523 0-63.824-22.773-74.269-54.25l-1.531.13-40.298 31.187-.527 1.465C35.393 231.798 79.49 261.1 130.55 261.1"
      />
      <path
        fill="#FBBC05"
        d="M56.281 156.37c-2.756-8.123-4.351-16.827-4.351-25.82 0-8.994 1.595-17.697 4.206-25.82l-.073-1.73L15.26 71.312l-1.335.635C5.077 89.644 0 109.517 0 130.55s5.077 40.905 13.925 58.602l42.356-32.782"
      />
      <path
        fill="#EB4335"
        d="M130.55 50.479c24.514 0 41.05 10.589 50.479 19.438l36.844-35.974C195.245 12.91 165.798 0 130.55 0 79.49 0 35.393 29.301 13.925 71.947l42.211 32.783c10.59-31.477 39.891-54.251 74.414-54.251"
      />
    </svg>
  );
}

function GitHubGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="fill-current" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14 0 1.55-.01 2.79-.01 3.17 0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
    </svg>
  );
}

function AuthWarningPopup() {
  const [dismissed, setDismissed] = useState(false);

  return (
    <AnimatePresence>
      {!dismissed && (
        <motion.div
          role="alert"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="relative w-full max-w-[320px] rounded-xl border border-white/[0.14] bg-[#12141B] px-3.5 py-3 shadow-none"
        >
          <div className="flex items-start gap-2.5 pr-6">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400 [animation:none]" />
            <div className="space-y-0.5">
              <div className="text-[12px] font-semibold text-white">
                Pop-up notice
              </div>
              <p className="text-[12px] leading-[1.45] text-[#D4D4D8]">
                Allow browser pop-ups for Google or GitHub. Passkeys work after registering one inside Settings.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss warning"
            className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-md text-white/50 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-3.5 w-3.5 [animation:none]" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function AuthMethodButtons({
  onError,
  onSuccess,
}: {
  onError: (msg: string) => void;
  onSuccess: () => void;
}) {
  const { startOAuthPopup, signInWithPasskey, openAuth, capabilities } = useAuth();
  const [busyMethod, setBusyMethod] = useState<'google' | 'github' | 'passkey' | null>(null);

  const handleOAuth = async (provider: 'google' | 'github') => {
    setBusyMethod(provider);
    onError('');
    const res = await startOAuthPopup(provider, { mode: 'login' });
    setBusyMethod(null);
    if (!res.ok) {
      onError(res.error);
      return;
    }
    onSuccess();
  };

  const handlePasskey = async () => {
    setBusyMethod('passkey');
    onError('');
    const res = await signInWithPasskey();
    setBusyMethod(null);
    if (!res.ok) {
      onError(res.error);
      return;
    }
    onSuccess();
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={busyMethod !== null}
        onClick={() => void handleOAuth('google')}
        className="pendiv-auth-method-btn pendiv-auth-btn-google"
      >
        <GoogleGlyph />
        <span>{busyMethod === 'google' ? 'Opening Google...' : 'Continue with Google'}</span>
      </button>

      <button
        type="button"
        disabled={busyMethod !== null}
        onClick={() => void handleOAuth('github')}
        className="pendiv-auth-method-btn pendiv-auth-btn-github"
      >
        <GitHubGlyph />
        <span>{busyMethod === 'github' ? 'Opening GitHub...' : 'Continue with GitHub'}</span>
      </button>

      <div className="flex max-w-[320px] items-center gap-3 py-0.5">
        <div className="h-px flex-1 bg-white/[0.1]" />
        <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/40">or</span>
        <div className="h-px flex-1 bg-white/[0.1]" />
      </div>

      <button
        type="button"
        disabled={busyMethod !== null || !capabilities.passkeysSupported}
        onClick={() => void handlePasskey()}
        className="pendiv-auth-method-btn pendiv-auth-btn-passkey"
      >
        <Fingerprint aria-hidden="true" />
        <span>
          {busyMethod === 'passkey' ? 'Verifying passkey...' : 'Sign in with passkey'}
        </span>
      </button>

      {capabilities.passkeysSupported && (
        <div className="max-w-[320px] text-center">
          <button
            type="button"
            onClick={() => openAuth('passkey')}
            className="text-[11.5px] font-medium text-white/50 transition-colors hover:text-[#8EB5FF]"
          >
            Choose passkey by account email
          </button>
        </div>
      )}

      {!capabilities.googleConfigured && !capabilities.githubConfigured && (
        <p className="max-w-[320px] pt-1 text-center text-[11.5px] leading-snug text-white/45">
          Add Google or GitHub OAuth credentials to enable provider sign-in.
        </p>
      )}
    </div>
  );
}

/* 1. Sign In (Google, GitHub & Passkey) */
export function SignInForm() {
  const { closeAuth } = useAuth();
  const [error, setError] = useState('');

  return (
    <div className="mx-auto max-w-[320px] space-y-4">
      <div>
        <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-white">Sign in</h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-white/55">
          Continue with Google, GitHub, or a saved passkey to access your Pendiv account.
        </p>
      </div>

      <AuthWarningPopup />

      {error && <AuthNotice kind="error" message={error} onDismiss={() => setError('')} />}

      <AuthMethodButtons
        onError={setError}
        onSuccess={() => {
          closeAuth();
        }}
      />

      <p className="pt-1 text-center text-[12px] leading-relaxed text-white/45">
        New to Pendiv? Signing in with Google or GitHub creates your workspace, where you can add passkeys in Settings.
      </p>
    </div>
  );
}

/* 2. Create Account (Google, GitHub & Passkey) */
export function SignUpForm() {
  const { openAuth, closeAuth } = useAuth();
  const [error, setError] = useState('');

  return (
    <div className="mx-auto max-w-[320px] space-y-4">
      <div>
        <h1 className="text-[23px] font-semibold tracking-[-0.025em] text-white">
          Create your account
        </h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-white/55">
          Get started in seconds with Google or GitHub, or sign in with a passkey.
        </p>
      </div>

      <AuthWarningPopup />

      {error && <AuthNotice kind="error" message={error} onDismiss={() => setError('')} />}

      <AuthMethodButtons
        onError={setError}
        onSuccess={() => {
          closeAuth();
        }}
      />

      <p className="pt-1 text-center text-[12.5px] text-white/55">
        Already have an account?{' '}
        <button
          type="button"
          onClick={() => openAuth('signin')}
          className="font-medium text-[#6B9AFF] hover:text-[#98B9FF]"
        >
          Sign in
        </button>
      </p>
    </div>
  );
}

/* 3. Passkey Sign-In (with optional email filter) */
export function PasskeyForm() {
  const { signInWithPasskey, capabilities, closeAuth } = useAuth();
  const [emailHint, setEmailHint] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handlePasskey = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await signInWithPasskey(emailHint);
    setLoading(false);
    if (!res.ok) return setError(res.error);
    closeAuth();
  };

  return (
    <div className="space-y-5">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#3462FF]/40 bg-[#1F5EFF]/15 text-[#7AA7FF]">
        <Fingerprint className="h-5 w-5" />
      </div>
      <div>
        <h1 className="text-[23px] font-semibold tracking-[-0.025em] text-white">
          Sign in with passkey
        </h1>
        <p className="mt-1 text-[13px] text-white/55">
          Use your device biometrics, security key, or synced passkey.
        </p>
      </div>

      {!capabilities.passkeysSupported && (
        <AuthNotice
          kind="info"
          message="Your current browser environment does not expose WebAuthn passkeys."
        />
      )}
      {error && <AuthNotice kind="error" message={error} onDismiss={() => setError('')} />}

      <form onSubmit={handlePasskey} className="space-y-4">
        <AuthField label="Account email (optional)" htmlFor="pk-email" hint="Helps narrow credentials">
          <AuthInput
            id="pk-email"
            type="email"
            placeholder="you@company.com"
            value={emailHint}
            onChange={(e) => setEmailHint(e.target.value)}
            autoComplete="username webauthn"
          />
        </AuthField>
        <AuthPrimaryButton type="submit" loading={loading}>
          Continue with passkey
        </AuthPrimaryButton>
      </form>
    </div>
  );
}

/* 5. Authentication Error */
export function AuthErrorView() {
  const { authErrorText, openAuth, closeAuth } = useAuth();
  return (
    <div className="space-y-5">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-red-500/40 bg-red-500/15 text-red-300">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <div>
        <h1 className="text-[23px] font-semibold tracking-[-0.025em] text-white">
          Authentication error
        </h1>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/60">
          {authErrorText ||
            'We could not complete your authentication request. Please try again or use a different sign-in method.'}
        </p>
      </div>
      <div className="space-y-2.5">
        <AuthPrimaryButton onClick={() => openAuth('signin')}>Back to sign in</AuthPrimaryButton>
        <button
          type="button"
          onClick={closeAuth}
          className="flex h-10 w-full items-center justify-center rounded-[10px] border border-white/[0.12] text-[13px] font-medium text-white/75 hover:bg-white/[0.05] hover:text-white"
        >
          Continue browsing Pendiv
        </button>
      </div>
    </div>
  );
}

/* 6. Session Expired */
export function SessionExpiredView() {
  const { openAuth, closeAuth } = useAuth();
  return (
    <div className="space-y-5">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-400/12 text-amber-300">
        <Clock className="h-5 w-5" />
      </div>
      <div>
        <h1 className="text-[23px] font-semibold tracking-[-0.025em] text-white">
          Session expired
        </h1>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/60">
          For your security, your session ended or was revoked from another device. Sign in again to continue.
        </p>
      </div>
      <div className="space-y-2.5">
        <AuthPrimaryButton onClick={() => openAuth('signin')}>Sign in again</AuthPrimaryButton>
        <button
          type="button"
          onClick={closeAuth}
          className="flex h-10 w-full items-center justify-center rounded-[10px] border border-white/[0.12] text-[13px] font-medium text-white/75 hover:bg-white/[0.05] hover:text-white"
        >
          Return to public library
        </button>
      </div>
    </div>
  );
}
