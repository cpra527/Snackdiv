import { useEffect } from 'react';
import { AnimatePresence } from 'motion/react';
import { isRunningInAndroidApp, useAuth } from '../../contexts/AuthContext';
import type { AuthRoute } from '../../types/auth';
import { AuthShell } from './AuthShell';
import {
  AuthErrorView,
  PasskeyForm,
  SessionExpiredView,
  SignInForm,
  SignUpForm,
} from './AuthViews';

const PANEL_COPY: Record<
  AuthRoute,
  { title: string; highlight?: string; subtitle: string; backTo?: AuthRoute }
> = {
  signin: {
    title: 'Your entire workspace.',
    highlight: 'One tap away.',
    subtitle:
      'Access your Tressle profile, design systems, and saved work seamlessly across web and Android.',
  },
  signup: {
    title: 'Build with Tressle.',
    highlight: 'Ready in seconds.',
    subtitle:
      'Start with Google or GitHub to create your personal Tressle workspace and sync everywhere.',
  },
  verify: {
    title: 'Your entire workspace.',
    highlight: 'One tap away.',
    subtitle:
      'Sign in with Google, GitHub, or a passkey to continue to your workspace.',
  },
  passkey: {
    title: 'Passwordless security.',
    highlight: 'Always ready.',
    subtitle:
      'Sign in instantly with your device biometrics or a synced hardware security key.',
    backTo: 'signin',
  },
  magic: {
    title: 'Your entire workspace.',
    highlight: 'One tap away.',
    subtitle:
      'Sign in with Google, GitHub, or a passkey to continue to your workspace.',
  },
  forgot: {
    title: 'Your entire workspace.',
    highlight: 'One tap away.',
    subtitle:
      'Sign in with Google, GitHub, or a passkey to access your account.',
  },
  reset: {
    title: 'Your entire workspace.',
    highlight: 'One tap away.',
    subtitle:
      'Sign in with Google, GitHub, or a passkey to access your account.',
  },
  recovery: {
    title: 'Your entire workspace.',
    highlight: 'One tap away.',
    subtitle:
      'Sign in with Google, GitHub, or a passkey to access your account.',
  },
  error: {
    title: 'Something went wrong.',
    highlight: 'Let’s try again.',
    subtitle:
      'Review the message and retry your sign-in securely inside Tressle.',
    backTo: 'signin',
  },
  expired: {
    title: 'Session ended.',
    highlight: 'Sign back in.',
    subtitle:
      'Re-authenticate to continue working inside your Tressle account.',
  },
};

export function AuthOverlay() {
  const { authView, closeAuth, openAuth, authenticated } = useAuth();
  const inNativeApp = isRunningInAndroidApp();
  const requireAuth = inNativeApp && !authenticated;

  useEffect(() => {
    if (!authView || requireAuth) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuth();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authView, closeAuth, requireAuth]);

  return (
    <AnimatePresence mode="wait">
      {authView && (
        <AuthShell
          key="pendiv-auth-shell"
          panelTitle={PANEL_COPY[authView].title}
          panelHighlight={PANEL_COPY[authView].highlight}
          panelSubtitle={PANEL_COPY[authView].subtitle}
          hideClose={requireAuth}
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
          {authView === 'passkey' && <PasskeyForm />}
          {authView === 'error' && <AuthErrorView hideDismiss={requireAuth} />}
          {authView === 'expired' && <SessionExpiredView hideDismiss={requireAuth} />}
        </AuthShell>
      )}
    </AnimatePresence>
  );
}
