import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from './contexts/AuthContext';
import { CallProvider } from './contexts/CallContext';
import { MessagingProvider } from './contexts/MessagingContext';
import { ProfileProvider } from './contexts/ProfileContext';
import { RealtimeProvider } from './contexts/RealtimeContext';
import App from './App.tsx';
import './index.css';

class RootErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; errorMessage: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected application error.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Tressle UI error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#000000] px-6 text-[#FFFFFF]">
          <div className="w-full max-w-sm rounded-3xl bg-[#151515] p-6 text-center">
            <h1 className="text-[18px] font-bold text-[#FFFFFF]">Tressle hit a display issue</h1>
            <p className="mt-2 text-[13px] text-[#BDBDBD]">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex h-10 cursor-pointer items-center justify-center rounded-full bg-[#B5FF00] px-5 text-[13px] font-bold text-[#000000]"
            >
              Reload Tressle
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <RootErrorBoundary>
    <AuthProvider>
      <RealtimeProvider>
        <ProfileProvider>
          <MessagingProvider>
            <CallProvider>
              <App />
            </CallProvider>
          </MessagingProvider>
        </ProfileProvider>
      </RealtimeProvider>
    </AuthProvider>
  </RootErrorBoundary>
);
