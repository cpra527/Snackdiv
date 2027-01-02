import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Clock,
  Fingerprint,
  Loader2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext';
import {
  AuthField,
  AuthInput,
  AuthNotice,
  AuthPrimaryButton,
} from './AuthShell';

function GoogleGlyph() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="xMidYMid"
      viewBox="0 0 256 262"
      className="h-5 w-5 shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#FFFFFF"
        d="M255.878 133.451c0-10.734-.871-18.567-2.756-26.69H130.55v48.448h71.947c-1.45 12.04-9.283 30.172-26.69 42.356l-.244 1.622 38.755 30.023 2.685.268c24.659-22.774 38.875-56.282 38.875-96.027"
      />
      <path
        fill="#383838"
        d="M130.55 261.1c35.248 0 64.839-11.605 86.453-31.622l-41.196-31.913c-11.024 7.688-25.82 13.055-45.257 13.055-34.523 0-63.824-22.773-74.269-54.25l-1.531.13-40.298 31.187-.527 1.465C35.393 231.798 79.49 261.1 130.55 261.1"
      />
      <path
        fill="#BDBDBD"
        d="M56.281 156.37c-2.756-8.123-4.351-16.827-4.351-25.82 0-8.994 1.595-17.697 4.206-25.82l-.073-1.73L15.26 71.312l-1.335.635C5.077 89.644 0 109.517 0 130.55s5.077 40.905 13.925 58.602l42.356-32.782"
      />
      <path
        fill="#BDBDBD"
        d="M130.55 50.479c24.514 0 41.05 10.589 50.479 19.438l36.844-35.974C195.245 12.91 165.798 0 130.55 0 79.49 0 35.393 29.301 13.925 71.947l42.211 32.783c10.59-31.477 39.891-54.251 74.414-54.251"
      />
    </svg>
  );
}

function GitHubGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 fill-white" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14 0 1.55-.01 2.79-.01 3.17 0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
    </svg>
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

  const blocked = busyMethod !== null;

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
    const res = await signInWithPasskey('');
    setBusyMethod(null);
    if (!res.ok) {
      onError(res.error);
      return;
    }
    onSuccess();
  };

  return (
    <div className="space-y-3">

      <motion.button
        type="button"
        disabled={blocked}
        onClick={() => void handleOAuth('google')}
        initial={{ opacity: 0, y: 14, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        whileHover={!blocked ? { scale: 1.02, y: -1 } : undefined}
        whileTap={!blocked ? { scale: 0.96, y: 0 } : undefined}
        transition={{ type: 'spring', stiffness: 400, damping: 24, delay: 0.06 }}
        className="flex h-14 w-full items-center justify-center gap-3 rounded-2xl bg-white px-5 text-[15px] font-semibold text-[#000000] transition-colors duration-150 hover:bg-[#FFFFFF] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
      >
        {busyMethod === 'google' ? (
          <Loader2 className="h-5 w-5 animate-spin text-[#151515]" />
        ) : (
          <GoogleGlyph />
        )}
        <span>{busyMethod === 'google' ? 'Connecting to Google…' : 'Continue with Google'}</span>
      </motion.button>

      <motion.button
        type="button"
        disabled={blocked}
        onClick={() => void handleOAuth('github')}
        initial={{ opacity: 0, y: 14, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        whileHover={!blocked ? { scale: 1.02, y: -1 } : undefined}
        whileTap={!blocked ? { scale: 0.96, y: 0 } : undefined}
        transition={{ type: 'spring', stiffness: 400, damping: 24, delay: 0.11 }}
        className="flex h-14 w-full items-center justify-center gap-3 rounded-2xl bg-[#151515] hover:bg-[#242424] border border-white/[0.14] px-5 text-[15px] font-semibold text-white transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
      >
        {busyMethod === 'github' ? (
          <Loader2 className="h-5 w-5 animate-spin text-white" />
        ) : (
          <GitHubGlyph />
        )}
        <span>{busyMethod === 'github' ? 'Connecting to GitHub…' : 'Continue with GitHub'}</span>
      </motion.button>

      {capabilities.passkeysSupported && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.2 }}
          className="flex items-center justify-center gap-3 pt-1"
        >
          <button
            type="button"
            disabled={blocked}
            onClick={() => void handlePasskey()}
            className="inline-flex min-h-[40px] items-center gap-1.5 text-[13px] font-medium text-white/70 transition-colors hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Fingerprint className="h-4 w-4 text-[#FFFFFF]" />
            <span>{busyMethod === 'passkey' ? 'Verifying…' : 'Use passkey'}</span>
          </button>
          <span className="text-white/25" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => openAuth('passkey')}
            className="inline-flex min-h-[40px] items-center text-[13px] font-medium text-white/55 transition-colors hover:text-[#BDBDBD]"
          >
            By email
          </button>
        </motion.div>
      )}
    </div>
  );
}

/* 1. Sign In (Google, GitHub & Passkey) */
export function SignInForm({
  onExploreAsGuest,
  onSignedIn,
}: {
  onExploreAsGuest?: () => void;
  onSignedIn?: () => void;
} = {}) {
  const { openAuth, closeAuth } = useAuth();
  const [error, setError] = useState('');

  return (
    <div className="space-y-4">
      <div className="hidden md:block">
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-white">Sign in</h1>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/58">
          Choose a sign-in method to open your Tressle workspace.
        </p>
      </div>

      {error && <AuthNotice kind="error" message={error} onDismiss={() => setError('')} />}

      <AuthMethodButtons
        onError={setError}
        onSuccess={() => {
          onSignedIn?.();
          closeAuth();
        }}
      />

      <div className="space-y-1.5 pt-1 text-center">
        <p className="text-[13px] text-white/55">
          New to Tressle?{' '}
          <button
            type="button"
            onClick={() => openAuth('signup')}
            className="font-semibold text-white transition-colors hover:text-[#BDBDBD] cursor-pointer"
          >
            Create account
          </button>
        </p>
        {onExploreAsGuest && (
          <div>
            <button
              type="button"
              onClick={onExploreAsGuest}
              className="inline-flex min-h-[38px] items-center text-[13px] font-medium text-white/60 hover:text-white transition-colors cursor-pointer"
            >
              Explore as guest
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* 2. Create Account (Google, GitHub & Passkey) */
export function SignUpForm() {
  const { openAuth, closeAuth } = useAuth();
  const [error, setError] = useState('');

  return (
    <div className="space-y-4">
      <div className="hidden md:block">
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-white">
          Create your account
        </h1>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/58">
          Continue with Google or GitHub to set up your workspace.
        </p>
      </div>

      {error && <AuthNotice kind="error" message={error} onDismiss={() => setError('')} />}

      <AuthMethodButtons
        onError={setError}
        onSuccess={() => {
          closeAuth();
        }}
      />

      <p className="pt-1 text-center text-[13px] text-white/55">
        Already have an account?{' '}
        <button
          type="button"
          onClick={() => openAuth('signin')}
          className="font-semibold text-white transition-colors hover:text-[#BDBDBD]"
        >
          Log in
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
    if (!res.ok) {
      return setError(res.error);
    }
    closeAuth();
  };

  return (
    <div className="space-y-5">
      <div className="hidden md:block">
        <Fingerprint className="mb-3 h-6 w-6 text-[#BDBDBD]" />
        <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-white">
          Sign in with passkey
        </h1>
        <p className="mt-1 text-[13.5px] text-white/58">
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

/* 4. Authentication Error */
export function AuthErrorView({ hideDismiss = false }: { hideDismiss?: boolean } = {}) {
  const { authErrorText, openAuth, closeAuth } = useAuth();
  return (
    <div className="space-y-5">
      <div className="hidden md:block">
        <AlertTriangle className="mb-3 h-6 w-6 text-[#BDBDBD]" />
        <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-white">
          Authentication error
        </h1>
      </div>
      <p className="text-[13.5px] leading-relaxed text-white/70">
        {authErrorText ||
          'We could not complete your sign-in request. Please try again or use a different method.'}
      </p>
      <div className="space-y-2.5">
        <AuthPrimaryButton onClick={() => openAuth('signin')}>Back to sign in</AuthPrimaryButton>
        {!hideDismiss && (
          <button
            type="button"
            onClick={closeAuth}
            className="flex h-12 w-full items-center justify-center rounded-2xl border border-white/[0.14] bg-[#242424] text-[13.5px] font-medium text-white/85 hover:bg-[#242424] transition-colors cursor-pointer"
          >
            Continue browsing Tressle
          </button>
        )}
      </div>
    </div>
  );
}

/* 5. Session Expired */
export function SessionExpiredView({ hideDismiss = false }: { hideDismiss?: boolean } = {}) {
  const { openAuth, closeAuth } = useAuth();
  return (
    <div className="space-y-5">
      <div className="hidden md:block">
        <Clock className="mb-3 h-6 w-6 text-[#BDBDBD]" />
        <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-white">
          Session expired
        </h1>
      </div>
      <p className="text-[13.5px] leading-relaxed text-white/70">
        For your security, your session ended or was revoked from another device. Sign in again to continue.
      </p>
      <div className="space-y-2.5">
        <AuthPrimaryButton onClick={() => openAuth('signin')}>Sign in again</AuthPrimaryButton>
        {!hideDismiss && (
          <button
            type="button"
            onClick={closeAuth}
            className="flex h-12 w-full items-center justify-center rounded-2xl border border-white/[0.14] bg-[#242424] text-[13.5px] font-medium text-white/85 hover:bg-[#242424] transition-colors cursor-pointer"
          >
            Return to Tressle
          </button>
        )}
      </div>
    </div>
  );
}
