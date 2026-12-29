import { useEffect } from 'react';
import { AnimatePresence } from 'motion/react';
import { useAuth } from '../../contexts/AuthContext';
import type { AuthRoute } from '../../types/auth';
import { AuthShell } from './AuthShell';
import {
  AuthErrorView,
  PasskeyForm,
  SessionExpiredView,
  SignInForm,
  SignUpForm,
  TwoFactorForm,
} from './AuthViews';

const PANEL_COPY: Record<AuthRoute, { title: string; subtitle: string; backTo?: AuthRoute }> = {
  signin: {
    title: 'Welcome to Pendiv',
    subtitle: 'Sign in with Google or GitHub to access UI components, design systems, and saved workspaces.',
  },
  signup: {
    title: 'Join Pendiv',
    subtitle: 'Continue with Google or GitHub to set up your secured Pendiv workspace.',
  },
  verify: {
    title: 'Welcome to Pendiv',
    subtitle: 'Sign in with Google or GitHub to continue to your workspace.',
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
    title: 'Welcome to Pendiv',
    subtitle: 'Sign in with Google or GitHub to continue to your workspace.',
  },
  forgot: {
    title: 'Welcome to Pendiv',
    subtitle: 'Sign in with Google or GitHub to access your account.',
  },
  reset: {
    title: 'Welcome to Pendiv',
    subtitle: 'Sign in with Google or GitHub to access your account.',
  },
  recovery: {
    title: 'Welcome to Pendiv',
    subtitle: 'Sign in with Google or GitHub to access your account.',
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
          {(authView === 'signin' ||
            authView === 'verify' ||
            authView === 'magic' ||
            authView === 'forgot' ||
            authView === 'reset' ||
            authView === 'recovery') && <SignInForm />}
          {authView === 'signup' && <SignUpForm />}
          {authView === '2fa' && <TwoFactorForm />}
          {authView === 'passkey' && <PasskeyForm />}
          {authView === 'error' && <AuthErrorView />}
          {authView === 'expired' && <SessionExpiredView />}
        </AuthShell>
      )}
    </AnimatePresence>
  );
}
