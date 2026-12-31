export interface PlatformUpdateRelease {
  id: string;
  version: string;
  date: string;
  title: string;
  category: 'Platform' | 'Authentication' | 'Legal' | 'Design';
  summary: string;
  changes: string[];
}

export const CURRENT_PLATFORM_UPDATE: PlatformUpdateRelease = {
  id: 'pendiv-platform-2026-12-29-r3',
  version: 'v2.4.0',
  date: 'December 29, 2026',
  title: 'Authentication, Branding & Open Graph Updates',
  category: 'Platform',
  summary:
    'Streamlined passwordless sign-in, refreshed Tressle brand metadata, and redesigned flat alert notices.',
  changes: [
    'Updated Google, GitHub, and Passkey sign-in buttons',
    'Added Passkey sign-in on the authentication screen and removed 2FA verification',
    'Updated brand title to Tressle with a 2400 × 1260 Open Graph social share card',
    'Redesigned warning and error notices as flat matte cards with zero glow',
  ],
};

export const CURRENT_LEGAL_UPDATE = {
  id: 'pendiv-legal-2026-12-29-v3',
  effectiveDate: 'December 29, 2026',
  title: 'Terms, Privacy, Cookies & License updates',
  summary:
    'Published the Tressle Terms of Service, Privacy Policy, Cookie Policy, and 20-section License Agreement effective December 29, 2026.',
};

export const PENDIV_UPDATES_HISTORY: PlatformUpdateRelease[] = [
  CURRENT_PLATFORM_UPDATE,
  {
    id: 'pendiv-legal-2026-12-29-v3',
    version: 'v2.3.1',
    date: 'December 29, 2026',
    title: 'Terms of Service, Privacy, Cookie Policy & License Agreement',
    category: 'Legal',
    summary:
      'Published official Tressle legal documentation covering acceptable use, data privacy, cookie preferences, and licensing.',
    changes: [
      'Added full 20-section Tressle License Agreement (#license)',
      'Added full 18-section Tressle Terms of Service (#terms) and 16-section Privacy Policy (#privacy)',
      'Added full 10-section Tressle Cookie Policy (#cookies) with animated Cookie Settings',
      'Linked official INTEC legal entity, pendivsupport@gmail.com, and https://tressles.vercel.app links',
    ],
  },
  {
    id: 'pendiv-auth-2026-12-29-r1',
    version: 'v2.2.0',
    date: 'December 29, 2026',
    title: 'Google, GitHub & WebAuthn Passkey Authentication',
    category: 'Authentication',
    summary:
      'Migrated authentication to OAuth 2.0 providers and hardware/device passkeys without email or password storage.',
    changes: [
      'Enabled Google and GitHub OAuth sign-in with serverless callback support',
      'Added encrypted WebAuthn passkey vault and challenge verification',
      'Removed username/email/password registration and two-factor verification steps',
    ],
  },
];
