export type UserRole = 'member' | 'admin';

export type AuthProviderName = 'password' | 'google' | 'github' | 'passkey' | 'magic_link';

export type SessionStage = 'pending_email_verify' | 'pending_mfa' | 'authenticated';

export type ChallengePurpose =
  | 'email_verify'
  | 'login_otp'
  | 'mfa_email_fallback'
  | 'password_reset'
  | 'magic_link'
  | 'account_recovery';

export type SecurityEventType =
  | 'user.registered'
  | 'user.email_verified'
  | 'auth.login_success'
  | 'auth.login_failed'
  | 'auth.login_locked'
  | 'auth.logout'
  | 'auth.logout_all'
  | 'auth.suspicious_login'
  | 'auth.magic_link_sent'
  | 'auth.magic_link_used'
  | 'auth.oauth_linked'
  | 'auth.oauth_unlinked'
  | 'auth.oauth_login'
  | 'auth.password_changed'
  | 'auth.password_reset_requested'
  | 'auth.password_reset_completed'
  | 'auth.mfa_enabled'
  | 'auth.mfa_disabled'
  | 'auth.mfa_verified'
  | 'auth.mfa_failed'
  | 'auth.recovery_code_used'
  | 'auth.recovery_codes_regenerated'
  | 'auth.passkey_registered'
  | 'auth.passkey_renamed'
  | 'auth.passkey_removed'
  | 'auth.passkey_login'
  | 'auth.trusted_device_added'
  | 'auth.trusted_device_revoked'
  | 'auth.session_revoked'
  | 'auth.account_recovered'
  | 'auth.csrf_rejected'
  | 'auth.rate_limited';

export interface UserRecord {
  id: string;
  fullName: string;
  username: string; // canonical lowercase
  displayUsername: string;
  email: string; // canonical lowercase
  avatarUrl: string | null;
  role: UserRole;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  acceptedTermsAt: string | null;
  acceptedPrivacyAt: string | null;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CredentialRecord {
  id: string;
  userId: string;
  passwordHash: string; // Argon2id hash
  algorithm: 'argon2id';
  updatedAt: string;
}

export interface AuthProviderRecord {
  id: string;
  userId: string;
  provider: 'google' | 'github';
  providerAccountId: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  linkedAt: string;
  lastUsedAt: string;
}

export interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string; // SHA-256 of opaque cookie token
  stage: SessionStage;
  authMethod: AuthProviderName;
  pendingReason?: 'email_verification' | 'login_otp' | 'totp';
  deviceLabel: string;
  browser: string;
  os: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  revokedAt: string | null;
}

export interface VerificationTokenRecord {
  id: string;
  userId: string;
  email: string;
  purpose: Exclude<ChallengePurpose, 'password_reset' | 'magic_link'>;
  codeHash: string; // SHA-256 of 6-digit OTP
  attempts: number;
  maxAttempts: number;
  expiresAt: string;
  consumedAt: string | null;
  createdAt: string;
}

export interface PasswordResetTokenRecord {
  id: string;
  userId: string;
  email: string;
  tokenHash: string; // SHA-256 of link token
  codeHash: string; // SHA-256 of 6-digit code
  attempts: number;
  maxAttempts: number;
  expiresAt: string;
  consumedAt: string | null;
  createdAt: string;
}

export interface MagicLinkTokenRecord {
  id: string;
  userId: string | null;
  email: string;
  tokenHash: string;
  expiresAt: string;
  consumedAt: string | null;
  createdAt: string;
}

export interface TwoFactorRecord {
  userId: string;
  enabled: boolean;
  secretEncrypted: string; // AES-256-GCM envelope
  pendingSecretEncrypted: string | null;
  verifiedAt: string | null;
  updatedAt: string;
}

export interface RecoveryCodeRecord {
  id: string;
  userId: string;
  codeHash: string; // SHA-256 of normalized code
  usedAt: string | null;
  createdAt: string;
}

export interface PasskeyRecord {
  id: string; // base64url credential ID
  userId: string;
  name: string;
  publicKeyBase64: string;
  counter: number;
  transports: string[];
  deviceType: string;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface TrustedDeviceRecord {
  id: string;
  userId: string;
  tokenHash: string; // SHA-256 of device cookie
  label: string;
  browser: string;
  os: string;
  ipAddress: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  revokedAt: string | null;
}

export interface LoginHistoryRecord {
  id: string;
  userId: string | null;
  emailAttempted: string;
  method: AuthProviderName | 'recovery_code';
  success: boolean;
  suspicious: boolean;
  reason: string | null;
  deviceLabel: string;
  browser: string;
  os: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
}

export interface SecurityEventRecord {
  id: string;
  userId: string | null;
  type: SecurityEventType;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  ipAddress: string;
  metadata?: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface RateLimitBucket {
  key: string;
  count: number;
  resetAt: number;
}

export interface AuthDatabase {
  version: number;
  users: UserRecord[];
  credentials: CredentialRecord[];
  providers: AuthProviderRecord[];
  sessions: SessionRecord[];
  verificationTokens: VerificationTokenRecord[];
  passwordResetTokens: PasswordResetTokenRecord[];
  magicLinkTokens: MagicLinkTokenRecord[];
  twoFactor: TwoFactorRecord[];
  recoveryCodes: RecoveryCodeRecord[];
  passkeys: PasskeyRecord[];
  trustedDevices: TrustedDeviceRecord[];
  loginHistory: LoginHistoryRecord[];
  securityEvents: SecurityEventRecord[];
  rateLimits: RateLimitBucket[];
}

export interface PublicUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  role: UserRole;
  emailVerified: boolean;
  hasPassword: boolean;
  twoFactorEnabled: boolean;
  passkeysCount: number;
  recoveryCodesRemaining: number;
  linkedProviders: Array<{
    provider: 'google' | 'github';
    email: string;
    displayName: string;
    avatarUrl: string | null;
    linkedAt: string;
    lastUsedAt: string;
  }>;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AuthCapabilities {
  senderConfigured: boolean;
  googleConfigured: boolean;
  githubConfigured: boolean;
  passkeysSupported: boolean;
  appUrl: string | null;
}

export interface PublicSessionInfo {
  id: string;
  current: boolean;
  authMethod: AuthProviderName;
  deviceLabel: string;
  browser: string;
  os: string;
  ipAddress: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
}

export interface PublicTrustedDevice {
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

export interface PublicPasskey {
  id: string;
  name: string;
  deviceType: string;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}
