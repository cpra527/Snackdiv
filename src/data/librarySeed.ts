import type {
  AppSettings,
  CommunityPost,
  DesignSystemTokens,
  DocArticle,
  PlaygroundExperiment,
  ReceiptRecord,
  ResourceCollection,
  ResourceItem,
  WorkspaceProject,
} from '../types/library';

/**
 * Tressle UI Library starts completely empty with zero preloaded resources,
 * fictional creators, sample projects, or fabricated activity.
 */
export const INITIAL_RESOURCES: ResourceItem[] = [];

export const INITIAL_DESIGN_SYSTEMS: DesignSystemTokens[] = [];

export const INITIAL_COLLECTIONS: ResourceCollection[] = [];

export const INITIAL_PROJECTS: WorkspaceProject[] = [];

export const PROFILE_BIRTHDAY_DOC_ID = 'doc-profile-birthday';

export const INITIAL_DOCS: DocArticle[] = [
  {
    id: PROFILE_BIRTHDAY_DOC_ID,
    slug: 'profile-birthday-policy',
    categoryId: 'platform-guide',
    section: 'Platform Guide',
    title: 'Profile Birthday Policy',
    status: 'published',
    version: 'v1.0.0',
    readTime: '2 min read',
    summary:
      'Birthday can only be added once on your Tressle profile and cannot be changed afterward.',
    usageInstructions:
      'Tap Add birthday directly on your profile card, confirm the one-time notice, select your birth month, day, and year, and tap Save. Double-check the date before saving because it cannot be edited later.',
    requirements: [
      'Signed-in Tressle account viewing your own profile card',
      'Minimum age of 13 years old',
    ],
    supportedOptions: [
      {
        name: 'Month',
        type: 'string (01-12)',
        defaultValue: 'Required',
        description: 'Calendar birth month selected from the dropdown.',
      },
      {
        name: 'Day',
        type: 'string (01-31)',
        defaultValue: 'Required',
        description: 'Calendar day validated for the selected month and year.',
      },
      {
        name: 'Year',
        type: 'string (YYYY)',
        defaultValue: 'Required',
        description: 'Birth year within supported range.',
      },
    ],
    limitations: [
      'A profile birthday can only be added once and cannot be changed or removed after saving.',
      'Re-tapping a saved birthday displays the one-time policy reminder rather than opening an editor.',
    ],
    sections: [
      {
        id: 'birthday-one-time-rule',
        heading: 'One-Time Addition Rule',
        body: 'On Tressle, your birthday can only be added once and cannot be changed. Once you select your month, day, and year and tap Save, the date is permanently locked on your profile.',
      },
      {
        id: 'birthday-why-locked',
        heading: 'Why Birthdays Cannot Be Changed',
        body: 'Locking birthdays after a single entry protects account identity consistency across the Tressle platform and ensures age-related profile records cannot be repeatedly altered.',
      },
    ],
    sourceType: 'platform',
    sourceId: 'profile-birthday',
    sourceVersion: 'v1.0.0',
    author: 'Tressle Team',
    approvedBy: 'Tressle Platform Governance',
    validation: {
      valid: true,
      issues: [],
      checkedAt: '2026-12-31T00:00:00.000Z',
    },
    revisions: [
      {
        version: 'v1.0.0',
        updatedAt: '2026-12-31T00:00:00.000Z',
        author: 'Tressle Team',
        note: 'Published profile birthday one-time addition policy.',
        status: 'published',
      },
    ],
    createdAt: '2026-12-31T00:00:00.000Z',
    updatedAt: '2026-12-31T00:00:00.000Z',
    publishedAt: '2026-12-31T00:00:00.000Z',
  },
];

export const INITIAL_COMMUNITY: CommunityPost[] = [];

export const INITIAL_EXPERIMENTS: PlaygroundExperiment[] = [];

export const INITIAL_RECEIPTS: ReceiptRecord[] = [];

export const INITIAL_SETTINGS: AppSettings = {
  defaultPreviewTheme: 'dark',
  defaultFramework: 'all',
  accentPreset: 'blue',
  compactCards: false,
  userName: '',
  userEmail: '',
  workspaceName: 'Tressle · INTEC',
};
