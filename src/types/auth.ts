export type AuthRoute =
  | 'signin'
  | 'signup'
  | 'forgot'
  | 'reset'
  | 'verify'
  | 'passkey'
  | 'magic'
  | 'recovery'
  | 'error'
  | 'expired';

export type SessionStage = 'pending_email_verify' | 'authenticated';

export interface LinkedProvider {
  provider: 'google' | 'github';
  email: string;
  displayName: string;
  avatarUrl: string | null;
  linkedAt: string;
  lastUsedAt: string;
}

export interface AuthUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  role: 'member' | 'admin';
  emailVerified: boolean;
  hasPassword: boolean;
  twoFactorEnabled: boolean;
  passkeysCount: number;
  recoveryCodesRemaining: number;
  linkedProviders: LinkedProvider[];
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AuthCapabilities {
  senderConfigured: boolean;
  gmailConfigured?: boolean;
  passwordAuthEnabled?: boolean;
  twoFactorSupported?: boolean;
  supportEmail?: string;
  googleConfigured: boolean;
  githubConfigured: boolean;
  firebaseAuthEnabled?: boolean;
  passkeysSupported: boolean;
  appUrl: string | null;
}

export interface EmailDeliveryStatus {
  sent: boolean;
  configured: boolean;
  provider: 'disabled' | 'gmail_smtp' | 'sender';
  error?: string;
}

export interface AuthSessionSummary {
  id: string;
  current: boolean;
  authMethod: string;
  deviceLabel: string;
  browser: string;
  os: string;
  ipAddress: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
}

export interface TrustedDeviceSummary {
  id: string;
  current: boolean;
  label: string;
  browser: string;
  os: string;
  ipAddress: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
}

export interface PasskeySummary {
  id: string;
  name: string;
  deviceType: string;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface LoginHistorySummary {
  id: string;
  emailAttempted: string;
  method: string;
  success: boolean;
  suspicious: boolean;
  reason: string | null;
  deviceLabel: string;
  browser: string;
  os: string;
  ipAddress: string;
  createdAt: string;
}

export interface SecurityEventSummary {
  id: string;
  type: string;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  ipAddress: string;
  createdAt: string;
}

export interface SecurityOverview {
  user: AuthUser;
  sessions: AuthSessionSummary[];
  trustedDevices: TrustedDeviceSummary[];
  passkeys: PasskeySummary[];
  loginHistory: LoginHistorySummary[];
  securityEvents: SecurityEventSummary[];
}
