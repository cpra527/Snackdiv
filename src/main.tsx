import { createRoot } from 'react-dom/client';
import { AuthProvider } from './contexts/AuthContext';
import { ProfileProvider } from './contexts/ProfileContext';
import { RealtimeProvider } from './contexts/RealtimeContext';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <RealtimeProvider>
      <ProfileProvider>
        <App />
      </ProfileProvider>
    </RealtimeProvider>
  </AuthProvider>
);
