import { useEffect } from 'react';
import { AnimatePresence } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext';
import type { AuthRoute } from '../../types/auth';
import { AuthShell } from './AuthShell';
import {
  AccountRecoveryForm,
  AuthErrorView,
  ForgotPasswordForm,
  MagicLinkForm,
  PasskeyForm,
  ResetPasswordForm,
  SessionExpiredView,
  SignInForm,
  SignUpForm,
  TwoFactorForm,
  VerifyEmailForm,
} from './AuthViews';

const PANEL_COPY: Record<AuthRoute, { title: string; subtitle: string; backTo?: AuthRoute }> = {
  signin: {
    title: 'Welcome to Pendiv',
    subtitle: 'Access UI components, design systems, templates, and saved workspaces.',
  },
  signup: {
    title: 'Join Pendiv',
    subtitle: 'Create a secured workspace protected with Argon2id, passkeys, and 2FA.',
  },
  verify: {
    title: 'Confirm your email',
    subtitle: 'A quick one-time verification keeps your Pendiv workspace protected.',
  },
  '2fa': {
    title: 'Verify it’s you',
    subtitle: 'Complete your second security factor to unlock this session.',
  },
  passkey: {
    title: 'Passwordless security',
    subtitle: 'Sign in instantly with your device passkey or hardware security key.',
    backTo: 'signin',
  },
  magic: {
    title: 'One-time sign-in link',
    subtitle: 'Open a secure single-use link directly from your inbox.',
    backTo: 'signin',
  },
  forgot: {
    title: 'Account recovery',
    subtitle: 'Reset your password safely and sign out unrecognized sessions.',
    backTo: 'signin',
  },
  reset: {
    title: 'Choose a new password',
    subtitle: 'Protect your account with a strong unique password.',
    backTo: 'signin',
  },
  recovery: {
    title: 'Emergency access',
    subtitle: 'Use a saved single-use recovery code to regain access to Pendiv.',
    backTo: 'signin',
  },
  error: {
    title: 'Something went wrong',
    subtitle: 'Review the message and retry your sign-in securely.',
    backTo: 'signin',
  },
  expired: {
    title: 'Session ended',
    subtitle: 'Re-authenticate to continue working inside your Pendiv account.',
  },
};

export function AuthOverlay() {
  const { authView, closeAuth, openAuth } = useAuth();

  useEffect(() => {
    if (!authView) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuth();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authView, closeAuth]);

  return (
    <AnimatePresence mode="wait">
      {authView && (
        <AuthShell
          key="pendiv-auth-shell"
          panelTitle={PANEL_COPY[authView].title}
          panelSubtitle={PANEL_COPY[authView].subtitle}
          onClose={closeAuth}
          onBack={PANEL_COPY[authView].backTo ? () => openAuth(PANEL_COPY[authView].backTo!) : undefined}
        >
          {authView === 'signin' && <SignInForm />}
          {authView === 'signup' && <SignUpForm />}
          {authView === 'verify' && <VerifyEmailForm />}
          {authView === '2fa' && <TwoFactorForm />}
          {authView === 'passkey' && <PasskeyForm />}
          {authView === 'magic' && <MagicLinkForm />}
          {authView === 'forgot' && <ForgotPasswordForm />}
          {authView === 'reset' && <ResetPasswordForm />}
          {authView === 'recovery' && <AccountRecoveryForm />}
          {authView === 'error' && <AuthErrorView />}
          {authView === 'expired' && <SessionExpiredView />}
        </AuthShell>
      )}
    </AnimatePresence>
  );
}
