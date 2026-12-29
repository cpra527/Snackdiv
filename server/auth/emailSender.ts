const DEFAULT_SUPPORT_EMAIL = 'pendivsupport@gmail.com';

export interface EmailSendResult {
  sent: boolean;
  configured: boolean;
  provider: 'disabled';
  error?: string;
}

export function getSupportEmail(): string {
  return DEFAULT_SUPPORT_EMAIL;
}

export function isGmailConfigured(): boolean {
  return false;
}

// Backward-compatible alias used by routes/tests
export const isSenderConfigured = isGmailConfigured;

const EMAIL_DISABLED_ERROR =
  'Email verification via Gmail is disabled. Sign in directly with Google, GitHub, or Email + Username + Password.';

export async function sendVerificationOtpEmail(_params: {
  toEmail: string;
  toName: string;
  code: string;
  purpose: 'email_verify' | 'login_otp' | 'mfa_email_fallback';
}): Promise<EmailSendResult> {
  return {
    sent: false,
    configured: false,
    provider: 'disabled',
    error: EMAIL_DISABLED_ERROR,
  };
}

export async function sendPasswordResetEmail(_params: {
  toEmail: string;
  toName: string;
  resetUrl: string;
  code: string;
}): Promise<EmailSendResult> {
  return {
    sent: false,
    configured: false,
    provider: 'disabled',
    error: EMAIL_DISABLED_ERROR,
  };
}

export async function sendMagicLinkEmail(_params: {
  toEmail: string;
  toName: string;
  magicUrl: string;
}): Promise<EmailSendResult> {
  return {
    sent: false,
    configured: false,
    provider: 'disabled',
    error: EMAIL_DISABLED_ERROR,
  };
}

export async function sendSuspiciousLoginAlertEmail(_params: {
  toEmail: string;
  toName: string;
  deviceLabel: string;
  ipAddress: string;
  method: string;
  timeIso: string;
}): Promise<EmailSendResult> {
  return {
    sent: false,
    configured: false,
    provider: 'disabled',
  };
}
