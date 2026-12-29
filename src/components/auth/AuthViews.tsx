import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Clock,
  Fingerprint,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  AuthCheckbox,
  AuthField,
  AuthInput,
  AuthNotice,
  AuthPrimaryButton,
  OtpDigitInput,
} from './AuthShell';

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.6 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.6 12 2.6 6.8 2.6 2.6 6.8 2.6 12s4.2 9.4 9.4 9.4c5.4 0 9-3.8 9-9.1 0-.6-.1-1.1-.2-1.6H12z"
      />
    </svg>
  );
}

function GitHubGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-current" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14 0 1.55-.01 2.79-.01 3.17 0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
    </svg>
  );
}

function OAuthProviderButtons({
  onError,
  onSuccess,
}: {
  onError: (msg: string) => void;
  onSuccess: (stage?: string) => void;
}) {
  const { startOAuthPopup, capabilities } = useAuth();
  const [busyProvider, setBusyProvider] = useState<'google' | 'github' | null>(null);

  const handleOAuth = async (provider: 'google' | 'github') => {
    setBusyProvider(provider);
    onError('');
    const res = await startOAuthPopup(provider, { mode: 'login' });
    setBusyProvider(null);
    if (!res.ok) {
      onError(res.error);
      return;
    }
    onSuccess(res.stage);
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={busyProvider !== null}
        onClick={() => void handleOAuth('google')}
        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-[10px] border border-white/[0.16] bg-[#101219] px-4 text-[13.5px] font-medium text-white transition-colors hover:border-white/[0.32] hover:bg-[#171b26] disabled:opacity-50"
      >
        <GoogleGlyph />
        <span>{busyProvider === 'google' ? 'Opening Google...' : 'Continue with Google'}</span>
      </button>

      <button
        type="button"
        disabled={busyProvider !== null}
        onClick={() => void handleOAuth('github')}
        className="flex h-11 w-full items-center justify-center gap-2.5 rounded-[10px] border border-white/[0.16] bg-[#101219] px-4 text-[13.5px] font-medium text-white transition-colors hover:border-white/[0.32] hover:bg-[#171b26] disabled:opacity-50"
      >
        <GitHubGlyph />
        <span>{busyProvider === 'github' ? 'Opening GitHub...' : 'Continue with GitHub'}</span>
      </button>

      {!capabilities.googleConfigured && !capabilities.githubConfigured && (
        <p className="pt-1 text-center text-[11.5px] leading-snug text-white/45">
          Add Google or GitHub OAuth credentials to enable sign-in.
        </p>
      )}
    </div>
  );
}

/* 1. Sign In (Google & GitHub OAuth) */
export function SignInForm() {
  const { openAuth, closeAuth } = useAuth();
  const [error, setError] = useState('');

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-white">Sign in</h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-white/55">
          Continue with Google or GitHub to access your Pendiv account.
        </p>
      </div>

      {error && <AuthNotice kind="error" message={error} />}

      <OAuthProviderButtons
        onError={setError}
        onSuccess={(stage) => {
          if (stage === 'pending_mfa') openAuth('2fa');
          else closeAuth();
        }}
      />

      <p className="pt-1 text-center text-[12px] leading-relaxed text-white/45">
        New to Pendiv? Signing in with Google or GitHub creates your workspace automatically.
      </p>
    </div>
  );
}

/* 2. Create Account (Google & GitHub OAuth) */
export function SignUpForm() {
  const { openAuth, closeAuth } = useAuth();
  const [error, setError] = useState('');

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[23px] font-semibold tracking-[-0.025em] text-white">
          Create your account
        </h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-white/55">
          Get started in seconds with Google or GitHub.
        </p>
      </div>

      {error && <AuthNotice kind="error" message={error} />}

      <OAuthProviderButtons
        onError={setError}
        onSuccess={(stage) => {
          if (stage === 'pending_mfa') openAuth('2fa');
          else closeAuth();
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

/* 3. Two-Factor Authentication */
export function TwoFactorForm() {
  const { apiFetch, refreshSession, closeAuth, openAuth } = useAuth();
  const [mode, setMode] = useState<'totp' | 'recovery'>('totp');
  const [code, setCode] = useState('');
  const [trustDevice, setTrustDevice] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!code.trim()) return setError('Enter your verification code.');
    setLoading(true);
    const res = await apiFetch('/api/auth/mfa/verify', {
      method: 'POST',
      body: JSON.stringify({ mode, code: code.trim(), trustDevice }),
    });
    setLoading(false);
    if (!res.ok) return setError(res.error);
    await refreshSession();
    closeAuth();
  };

  return (
    <div className="space-y-5">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#3462FF]/40 bg-[#1F5EFF]/15 text-[#7AA7FF]">
        <ShieldCheck className="h-5 w-5" />
      </div>
      <div>
        <h1 className="text-[23px] font-semibold tracking-[-0.025em] text-white">
          Two-factor verification
        </h1>
        <p className="mt-1 text-[13px] text-white/55">
          Confirm your identity with your authenticator app or a recovery code.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.1] bg-[#0d0f15] p-1 text-[12px]">
        {(
          [
            ['totp', 'Authenticator'],
            ['recovery', 'Recovery'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setMode(key);
              setCode('');
              setError('');
            }}
            className={`rounded-lg px-2 py-1.5 font-medium transition-colors ${
              mode === key ? 'bg-[#1F5EFF] text-white' : 'text-white/55 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <AuthNotice kind="error" message={error} />}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'recovery' ? (
          <AuthField label="Single-use recovery code" htmlFor="mfa-rec">
            <AuthInput
              id="mfa-rec"
              placeholder="XXXXX-XXXXX"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="font-mono tracking-wider"
            />
          </AuthField>
        ) : (
          <OtpDigitInput value={code} onChange={setCode} disabled={loading} idPrefix="mfa-otp" />
        )}

        <AuthCheckbox
          checked={trustDevice}
          onChange={setTrustDevice}
          label="Trust this device for 30 days"
        />

        <AuthPrimaryButton type="submit" loading={loading}>
          Verify &amp; sign in
        </AuthPrimaryButton>
      </form>

      <div className="flex justify-end text-[12px]">
        <button
          type="button"
          onClick={() => openAuth('signin')}
          className="text-white/55 hover:text-white"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

/* 4. Passkey Sign-In */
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
      {error && <AuthNotice kind="error" message={error} />}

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
