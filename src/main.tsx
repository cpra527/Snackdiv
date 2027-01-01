import { createRoot } from 'react-dom/client';
import { AuthProvider } from './contexts/AuthContext';
import { CallProvider } from './contexts/CallContext';
import { MessagingProvider } from './contexts/MessagingContext';
import { ProfileProvider } from './contexts/ProfileContext';
import { RealtimeProvider } from './contexts/RealtimeContext';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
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
);
