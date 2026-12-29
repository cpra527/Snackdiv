import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Fingerprint,
  KeyRound,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { AuthUser, EmailDeliveryStatus } from '../../types/auth';
import {
  evaluateClientPasswordStrength,
  isValidEmailFormat,
  isValidUsernameFormat,
} from '../../utils/authValidation';
import {
  AuthCheckbox,
  AuthField,
  AuthInput,
  AuthNotice,
  AuthPasswordInput,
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

function PasswordStrengthBar({ password }: { password: string }) {
  if (!password) return null;
  const s = evaluateClientPasswordStrength(password);
  const colors = ['bg-red-500', 'bg-orange-400', 'bg-amber-400', 'bg-sky-400', 'bg-emerald-400'];
  return (
    <div className="space-y-1.5 pt-1">
      <div className="grid grid-cols-4 gap-1.5">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className={`h-1.5 rounded-full transition-colors ${
              s.score > idx ? colors[s.score] : 'bg-white/[0.1]'
            }`}
          />
        ))}
      </div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-white/75">{s.label}</span>
        <span className="text-white/45">{s.feedback}</span>
      </div>
    </div>
  );
}

function OAuthAndAltButtons({
  onError,
  onSuccess,
  disabled,
}: {
  onError: (msg: string) => void;
  onSuccess: (stage?: string) => void;
  disabled?: boolean;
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
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={disabled || busyProvider !== null}
          onClick={() => void handleOAuth('google')}
          className="flex h-10 items-center justify-center gap-2 rounded-[10px] border border-white/[0.14] bg-[#101219] px-3 text-[12.5px] font-medium text-white transition-colors hover:border-white/[0.28] hover:bg-[#171b26] disabled:opacity-50"
        >
          <GoogleGlyph />
          <span>{busyProvider === 'google' ? 'Opening...' : 'Google'}</span>
        </button>
        <button
          type="button"
          disabled={disabled || busyProvider !== null}
          onClick={() => void handleOAuth('github')}
          className="flex h-10 items-center justify-center gap-2 rounded-[10px] border border-white/[0.14] bg-[#101219] px-3 text-[12.5px] font-medium text-white transition-colors hover:border-white/[0.28] hover:bg-[#171b26] disabled:opacity-50"
        >
          <GitHubGlyph />
          <span>{busyProvider === 'github' ? 'Opening...' : 'GitHub'}</span>
        </button>
      </div>

      {!capabilities.googleConfigured && !capabilities.githubConfigured && (
        <p className="text-center text-[11px] leading-snug text-white/40">
          Google &amp; GitHub sign-in require OAuth secrets in Settings → Secrets.
        </p>
      )}
    </div>
  );
}

/* 1. Sign In */
export function SignInForm() {
  const { apiFetch, openAuth, closeAuth, refreshSession, setLastEmailDelivery } = useAuth();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !username.trim() || !password) {
      setError('Enter your email address, username, and password.');
      return;
    }
    if (!isValidEmailFormat(email)) {
      setError('Enter a valid email address.');
      return;
    }
    setLoading(true);
    const res = await apiFetch<{
      authenticated: boolean;
      stage: string;
      pendingReason?: string | null;
      emailDelivery?: EmailDeliveryStatus | null;
      user: AuthUser;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: email.trim(),
        username: username.trim(),
        password,
      }),
    });
    setLoading(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setLastEmailDelivery(res.data.emailDelivery ?? null);
    await refreshSession();

    if (res.data.stage === 'pending_email_verify') {
      openAuth('verify');
    } else if (res.data.stage === 'pending_mfa') {
      openAuth('2fa');
    } else {
      closeAuth();
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-white">Sign in</h1>
        <p className="mt-1 text-[13px] text-white/55">
          Sign in with your email, username, and password.
        </p>
      </div>

      {error && <AuthNotice kind="error" message={error} />}

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <AuthField label="Email address" htmlFor="signin-email">
          <AuthInput
            id="signin-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </AuthField>

        <AuthField label="Username" htmlFor="signin-username">
          <AuthInput
            id="signin-username"
            name="username"
            autoComplete="username"
            placeholder="your.username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </AuthField>

        <AuthField
          label="Password"
          htmlFor="signin-pw"
          hint=" "
        >
          <AuthPasswordInput
            id="signin-pw"
            name="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <div className="flex justify-end pt-0.5">
            <button
              type="button"
              onClick={() => openAuth('forgot')}
              className="text-[12px] font-medium text-[#6B9AFF] hover:text-[#98B9FF]"
            >
              Forgot password?
            </button>
          </div>
        </AuthField>

        <AuthPrimaryButton type="submit" loading={loading}>
          Continue
        </AuthPrimaryButton>
      </form>

      <div className="relative flex items-center gap-3 text-[11px] uppercase tracking-[0.08em] text-white/35">
        <span className="h-px flex-1 bg-white/[0.1]" />
        <span>or continue with</span>
        <span className="h-px flex-1 bg-white/[0.1]" />
      </div>

      <OAuthAndAltButtons
        disabled={loading}
        onError={setError}
        onSuccess={(stage) => {
          if (stage === 'pending_mfa') openAuth('2fa');
          else closeAuth();
        }}
      />

      <p className="pt-1 text-center text-[12.5px] text-white/55">
        Don&apos;t have an account?{' '}
        <button
          type="button"
          onClick={() => openAuth('signup')}
          className="font-medium text-[#6B9AFF] hover:text-[#98B9FF]"
        >
          Create account
        </button>
      </p>
    </div>
  );
}

/* 2. Create Account */
export function SignUpForm() {
  const { apiFetch, openAuth, closeAuth, refreshSession, setLastEmailDelivery } = useAuth();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [unameStatus, setUnameStatus] = useState<{ checking: boolean; available?: boolean; message?: string }>({
    checking: false,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Live debounced username availability check
  useEffect(() => {
    const clean = username.trim().toLowerCase();
    if (!clean) {
      setUnameStatus({ checking: false });
      return;
    }
    if (!isValidUsernameFormat(clean)) {
      setUnameStatus({
        checking: false,
        available: false,
        message: '3–30 chars: letters, numbers, . _ -',
      });
      return;
    }
    setUnameStatus({ checking: true });
    const timer = window.setTimeout(async () => {
      const res = await apiFetch<{ available: boolean; message: string }>(
        `/api/auth/username-availability?username=${encodeURIComponent(clean)}`,
        { method: 'GET' }
      );
      if (res.ok) {
        setUnameStatus({
          checking: false,
          available: res.data.available,
          message: res.data.message,
        });
      } else {
        setUnameStatus({ checking: false });
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [username, apiFetch]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (fullName.trim().length < 2) return setError('Enter your full name.');
    if (!isValidUsernameFormat(username)) return setError('Choose a valid username (3–30 characters).');
    if (unameStatus.available === false) return setError('That username is already taken.');
    if (!isValidEmailFormat(email)) return setError('Enter a valid email address.');
    if (evaluateClientPasswordStrength(password).score < 2) {
      return setError('Choose a stronger password (8+ chars with mixed types).');
    }
    if (password !== confirmPassword) return setError('Passwords do not match.');
    if (!acceptTerms || !acceptPrivacy) {
      return setError('Accept both the Terms of Service and Privacy Policy.');
    }

    setLoading(true);
    const res = await apiFetch<{
      emailDelivery?: EmailDeliveryStatus;
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: fullName.trim(),
        username: username.trim(),
        email: email.trim(),
        password,
        confirmPassword,
        acceptTerms: true,
        acceptPrivacy: true,
      }),
    });
    setLoading(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    setLastEmailDelivery(null);
    await refreshSession();
    closeAuth();
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[23px] font-semibold tracking-[-0.025em] text-white">
          Create your account
        </h1>
        <p className="mt-1 text-[13px] text-white/55">
          Set up your Pendiv profile with verified security.
        </p>
      </div>

      {error && <AuthNotice kind="error" message={error} />}

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AuthField label="Full name" htmlFor="su-name">
            <AuthInput
              id="su-name"
              placeholder="Alex Rivera"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
            />
          </AuthField>
          <AuthField
            label="Username"
            htmlFor="su-user"
            hint={
              unameStatus.checking
                ? 'Checking...'
                : unameStatus.available === true
                ? 'Available'
                : undefined
            }
          >
            <AuthInput
              id="su-user"
              placeholder="alex.design"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
            />
            {unameStatus.message && unameStatus.available === false && (
              <p className="text-[11px] text-red-300">{unameStatus.message}</p>
            )}
            {unameStatus.available === true && (
              <p className="flex items-center gap-1 text-[11px] text-emerald-300">
                <Check className="h-3 w-3" /> {unameStatus.message}
              </p>
            )}
          </AuthField>
        </div>

        <AuthField label="Email address" htmlFor="su-email">
          <AuthInput
            id="su-email"
            type="email"
            placeholder="alex@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </AuthField>

        <AuthField label="Password" htmlFor="su-pw">
          <AuthPasswordInput
            id="su-pw"
            placeholder="Create a strong password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
          <PasswordStrengthBar password={password} />
        </AuthField>

        <AuthField label="Confirm password" htmlFor="su-pw2">
          <AuthPasswordInput
            id="su-pw2"
            placeholder="Re-enter your password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
          />
        </AuthField>

        <div className="space-y-2 pt-0.5">
          <AuthCheckbox
            checked={acceptTerms}
            onChange={setAcceptTerms}
            label="I accept the Terms of Service"
          />
          <AuthCheckbox
            checked={acceptPrivacy}
            onChange={setAcceptPrivacy}
            label="I accept the Privacy Policy"
          />
        </div>

        <AuthPrimaryButton type="submit" loading={loading}>
          Create account
        </AuthPrimaryButton>
      </form>

      <div className="relative flex items-center gap-3 text-[11px] uppercase tracking-[0.08em] text-white/35">
        <span className="h-px flex-1 bg-white/[0.1]" />
        <span>or</span>
        <span className="h-px flex-1 bg-white/[0.1]" />
      </div>

      <OAuthAndAltButtons
        disabled={loading}
        onError={setError}
        onSuccess={(stage) => {
          if (stage === 'pending_mfa') openAuth('2fa');
          else closeAuth();
        }}
      />

      <p className="text-center text-[12.5px] text-white/55">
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

/* 3. Email Verification (legacy route notice) */
export function VerifyEmailForm() {
  const { closeAuth, openAuth, authenticated } = useAuth();

  return (
    <div className="space-y-5">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#3462FF]/40 bg-[#1F5EFF]/15 text-[#7AA7FF]">
        <Mail className="h-5 w-5" />
      </div>
      <div>
        <h1 className="text-[23px] font-semibold tracking-[-0.025em] text-white">
          Email verification disabled
        </h1>
        <p className="mt-1 text-[13px] text-white/55">
          Email code verification is no longer required. Accounts created with Email + Username + Password are activated right away.
        </p>
      </div>

      <AuthPrimaryButton onClick={() => (authenticated ? closeAuth() : openAuth('signin'))}>
        {authenticated ? 'Continue to Pendiv' : 'Go to sign in'}
      </AuthPrimaryButton>
    </div>
  );
}

/* 4. Two-Factor Authentication */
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

/* 5. Forgot Password */
export function ForgotPasswordForm() {
  const { openAuth } = useAuth();

  return (
    <div className="space-y-5">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#3462FF]/40 bg-[#1F5EFF]/15 text-[#7AA7FF]">
        <KeyRound className="h-5 w-5" />
      </div>
      <div>
        <h1 className="text-[23px] font-semibold tracking-[-0.025em] text-white">
          Recover access
        </h1>
        <p className="mt-1 text-[13px] text-white/55">
          Automated email reset codes are disabled. Restore access using a saved recovery code, or sign in with Google or GitHub if linked to your account.
        </p>
      </div>

      <AuthNotice
        kind="info"
        message="Need manual assistance? Contact pendivsupport@gmail.com."
      />

      <div className="space-y-2.5">
        <AuthPrimaryButton onClick={() => openAuth('recovery')}>
          Use a recovery code
        </AuthPrimaryButton>
        <button
          type="button"
          onClick={() => openAuth('signin')}
          className="flex h-10 w-full items-center justify-center rounded-[10px] border border-white/[0.12] text-[13px] font-medium text-white/75 hover:bg-white/[0.05] hover:text-white"
        >
          Back to sign in
        </button>
      </div>
    </div>
  );
}

/* 6. Reset Password */
export function ResetPasswordForm() {
  const { apiFetch, authParams, openAuth } = useAuth();
  const initialToken = authParams.get('token') || '';
  const initialEmail = authParams.get('email') || '';

  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!initialToken && (!isValidEmailFormat(email) || code.length !== 6)) {
      return setError('Enter your email and the 6-digit reset code.');
    }
    if (evaluateClientPasswordStrength(newPassword).score < 2) {
      return setError('Choose a stronger password.');
    }
    if (newPassword !== confirmPassword) return setError('Passwords do not match.');

    setLoading(true);
    const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({
        token: initialToken || undefined,
        email: initialToken ? undefined : email.trim(),
        code: initialToken ? undefined : code.trim(),
        newPassword,
        confirmPassword,
      }),
    });
    setLoading(false);
    if (!res.ok) return setError(res.error);
    setDone(res.data.message);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[23px] font-semibold tracking-[-0.025em] text-white">
          Reset password
        </h1>
        <p className="mt-1 text-[13px] text-white/55">
          All existing sessions will be signed out after resetting.
        </p>
      </div>

      {error && <AuthNotice kind="error" message={error} />}
      {done && (
        <div className="space-y-4">
          <AuthNotice kind="success" message={done} />
          <AuthPrimaryButton onClick={() => openAuth('signin')}>Return to sign in</AuthPrimaryButton>
        </div>
      )}

      {!done && (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {!initialToken && (
            <>
              <AuthField label="Account email" htmlFor="rp-email">
                <AuthInput
                  id="rp-email"
                  type="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </AuthField>
              <AuthField label="6-digit reset code" htmlFor="rp-code">
                <OtpDigitInput value={code} onChange={setCode} disabled={loading} idPrefix="rp" />
              </AuthField>
            </>
          )}
          <AuthField label="New password" htmlFor="rp-pw">
            <AuthPasswordInput
              id="rp-pw"
              placeholder="Create a strong password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
            />
            <PasswordStrengthBar password={newPassword} />
          </AuthField>
          <AuthField label="Confirm new password" htmlFor="rp-pw2">
            <AuthPasswordInput
              id="rp-pw2"
              placeholder="Re-enter new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
            />
          </AuthField>
          <AuthPrimaryButton type="submit" loading={loading}>
            Update password
          </AuthPrimaryButton>
        </form>
      )}
    </div>
  );
}

/* 7. Passkey Sign-In */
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

/* 8. Magic Link */
export function MagicLinkForm() {
  const { apiFetch, authParams, refreshSession, closeAuth, openAuth } = useAuth();
  const urlToken = authParams.get('token');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(Boolean(urlToken));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!urlToken) return;
    let active = true;
    setLoading(true);
    apiFetch<{ stage: string }>('/api/auth/magic-link/verify', {
      method: 'POST',
      body: JSON.stringify({ token: urlToken }),
    }).then(async (res) => {
      if (!active) return;
      setLoading(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      await refreshSession();
      if (res.data.stage === 'pending_mfa') openAuth('2fa');
      else closeAuth();
    });
    return () => {
      active = false;
    };
  }, [urlToken, apiFetch, refreshSession, openAuth, closeAuth]);

  const handleRequest = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!isValidEmailFormat(email)) return setError('Enter a valid email address.');
    setLoading(true);
    const res = await apiFetch<{ message: string }>('/api/auth/magic-link/request', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim() }),
    });
    setLoading(false);
    if (!res.ok) return setError(res.error);
    setNotice(res.data.message);
  };

  return (
    <div className="space-y-5">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#3462FF]/40 bg-[#1F5EFF]/15 text-[#7AA7FF]">
        <Sparkles className="h-5 w-5" />
      </div>
      <div>
        <h1 className="text-[23px] font-semibold tracking-[-0.025em] text-white">
          Magic link sign-in
        </h1>
        <p className="mt-1 text-[13px] text-white/55">
          {urlToken
            ? 'Verifying your one-time sign-in link...'
            : 'Receive a passwordless one-time sign-in link via email.'}
        </p>
      </div>

      {error && <AuthNotice kind="error" message={error} />}
      {notice && <AuthNotice kind="success" message={notice} />}

      {!urlToken && (
        <form onSubmit={handleRequest} className="space-y-4">
          <AuthField label="Email address" htmlFor="ml-email">
            <AuthInput
              id="ml-email"
              type="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </AuthField>
          <AuthPrimaryButton type="submit" loading={loading}>
            Send sign-in link
          </AuthPrimaryButton>
        </form>
      )}
    </div>
  );
}

/* 9. Account Recovery */
export function AccountRecoveryForm() {
  const { apiFetch, refreshSession, closeAuth } = useAuth();
  const [email, setEmail] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isValidEmailFormat(email) || recoveryCode.trim().length < 8) {
      return setError('Enter your account email and a valid recovery code.');
    }
    setLoading(true);
    const res = await apiFetch('/api/auth/recovery/verify', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim(), recoveryCode: recoveryCode.trim() }),
    });
    setLoading(false);
    if (!res.ok) return setError(res.error);
    await refreshSession();
    closeAuth();
  };

  return (
    <div className="space-y-5">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#3462FF]/40 bg-[#1F5EFF]/15 text-[#7AA7FF]">
        <KeyRound className="h-5 w-5" />
      </div>
      <div>
        <h1 className="text-[23px] font-semibold tracking-[-0.025em] text-white">
          Recover account
        </h1>
        <p className="mt-1 text-[13px] text-white/55">
          Sign in with one of your saved single-use recovery codes.
        </p>
      </div>

      {error && <AuthNotice kind="error" message={error} />}

      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthField label="Account email" htmlFor="rec-email">
          <AuthInput
            id="rec-email"
            type="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </AuthField>
        <AuthField label="Recovery code" htmlFor="rec-code">
          <AuthInput
            id="rec-code"
            placeholder="XXXXX-XXXXX"
            value={recoveryCode}
            onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
            className="font-mono tracking-wider"
          />
        </AuthField>
        <AuthPrimaryButton type="submit" loading={loading}>
          Restore access
        </AuthPrimaryButton>
      </form>
    </div>
  );
}

/* 10. Authentication Error */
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

/* 11. Session Expired */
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
