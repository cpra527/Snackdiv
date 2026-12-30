import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  ActivityCategory,
  AuthorizedPublicProfile,
  BlockedAccountRecord,
  CollaborationInvite,
  CreatorSummaryCard,
  DirectMessage,
  DirectMessageThread,
  EarnedBadge,
  ExternalIntegrationLink,
  OwnerProfileBundle,
  PortfolioProject,
  ProfessionalIdentity,
  ProfileActivityItem,
  ProfileAnalyticsPoint,
  ProfileAnalyticsSummary,
  ProfileCollectionSummary,
  ProfileLayoutSnapshot,
  ProfilePrivacySettings,
  ProfileReportRecord,
  ProfileStudioDocument,
  PublicProfileCore,
  PublicStatsDisplayConfig,
  SkillEndorsement,
  TestimonialItem,
} from '../../src/types/profile';
import type { UserRecord } from '../auth/types.ts';
import { evaluateAchievementProgress } from './achievements.ts';
import { sanitizeHttpUrl, sanitizeProfileCss } from './sanitizers.ts';
import {
  BUILT_IN_THEMES,
  createDefaultHeaderConfig,
  createDefaultNavigation,
  createDefaultSnapshot,
} from './themes.ts';

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_SERVERLESS
  ? path.resolve(os.tmpdir(), 'pendiv-data')
  : path.resolve(process.cwd(), 'data');
const PROFILES_DB_FILE = path.resolve(DATA_DIR, 'profiles.json');
if (!PROFILES_DB_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid profiles storage path');
}

export interface StoredVisitRecord {
  id: string;
  targetUserId: string;
  visitorHash: string;
  source: string;
  region: string;
  createdAt: string;
}

export interface StoredProfileAccount {
  core: PublicProfileCore;
  identity: ProfessionalIdentity;
  studio: ProfileStudioDocument;
  integrations: ExternalIntegrationLink[];
  collections: ProfileCollectionSummary[];
  earnedBadges: EarnedBadge[];
  privacy: ProfilePrivacySettings;
  publicStatsConfig: PublicStatsDisplayConfig;
  blockedUsers: BlockedAccountRecord[];
  publicationStats: {
    publicationsCount: number;
    publicationViews: number;
    publicationDownloads: number;
    publicationLikes: number;
  };
}

export interface ProfilesDatabase {
  version: number;
  accounts: Record<string, StoredProfileAccount>;
  projects: PortfolioProject[];
  follows: Array<{ followerId: string; followingId: string; createdAt: string }>;
  endorsements: SkillEndorsement[];
  testimonials: TestimonialItem[];
  threads: DirectMessageThread[];
  messages: DirectMessage[];
  collaborationInvites: CollaborationInvite[];
  activities: ProfileActivityItem[];
  visits: StoredVisitRecord[];
  reports: ProfileReportRecord[];
}

let customProfileFileOverride: string | null = null;
let writeQueue: Promise<void> = Promise.resolve();

export function setProfileDbFileForTests(filePath: string | null): void {
  customProfileFileOverride = filePath ? path.resolve(filePath) : null;
}

function resolveDbFile(): string {
  return customProfileFileOverride ?? PROFILES_DB_FILE;
}

export function createDefaultPrivacySettings(): ProfilePrivacySettings {
  return {
    profileVisibility: 'public',
    showActivity: true,
    showFollowersList: true,
    showFollowingList: true,
    showCollections: true,
    showStats: true,
    showProjects: true,
    allowDirectMessages: 'everyone',
    allowContactWidget: 'everyone',
    allowMentions: 'everyone',
    allowEndorsements: 'everyone',
    allowTestimonials: 'everyone',
    requireTestimonialApproval: true,
    seo: {
      customTitle: '',
      metaDescription: '',
      ogImageUrl: '',
      allowSearchIndexing: true,
    },
    customDomain: {
      domain: '',
      verified: false,
      dnsTxtRecord: `pendiv-verify=${crypto.randomBytes(6).toString('hex')}`,
      status: 'unconfigured',
    },
    activeActivityCategories: {
      publication: true,
      project: true,
      collection: true,
      badge: true,
      milestone: true,
      community: true,
      social: true,
    },
  };
}

export function createDefaultPublicStatsConfig(): PublicStatsDisplayConfig {
  return {
    showProfileViews: true,
    showUniqueVisitors: true,
    showFollowers: true,
    showPublicationsCount: true,
    showProjectCount: true,
    showTotalDownloads: true,
    showTotalLikes: true,
    showCollectionSaves: true,
  };
}

export function createDefaultIdentity(title = 'Product Designer & Frontend Engineer'): ProfessionalIdentity {
  return {
    title,
    specializations: ['Design Systems', 'React Architecture', 'Interactive UI'],
    skills: [
      { id: 'sk-ts', name: 'TypeScript', category: 'technical', proficiency: 'Expert', featured: true, years: 5 },
      { id: 'sk-react', name: 'React & Next.js', category: 'technical', proficiency: 'Expert', featured: true, years: 5 },
      { id: 'sk-ds', name: 'Design Systems', category: 'architecture', proficiency: 'Advanced', featured: true, years: 4 },
      { id: 'sk-ui', name: 'Interface Craft', category: 'creative', proficiency: 'Advanced', featured: false, years: 4 },
    ],
    programmingLanguages: ['TypeScript', 'JavaScript', 'HTML/CSS', 'SQL'],
    frameworksAndTech: ['React', 'Next.js', 'Tailwind CSS', 'Node.js', 'Vite'],
    experienceLevel: 'Senior',
    interests: ['UI Micro-interactions', 'Accessible Primitives', 'Developer Tooling'],
    education: [],
    employmentHistory: [],
    organizations: [],
    spokenLanguages: ['English'],
    availability: {
      mode: 'open',
      headline: 'Open to select design systems & product builds',
      responseTime: 'Typically responds within 24h',
      engagementTypes: ['Advisory', 'Full-stack Build', 'Design System Audit'],
      hourlyOrProjectNote: 'Remote · Worldwide',
    },
  };
}

export function createAccountForUser(params: {
  userId: string;
  username: string;
  displayUsername: string;
  displayName: string;
  avatarUrl: string | null;
  verified?: boolean;
  verifiedLabel?: string;
  professionalTitle?: string;
  bio?: string;
  location?: string;
  organizationAffiliation?: string;
  website?: string;
  joinDate?: string;
  themeId?: 'minimal' | 'professional' | 'creative' | 'editorial' | 'developer' | 'designer' | 'portfolio';
}): StoredProfileAccount {
  const nowIso = params.joinDate ?? new Date().toISOString();
  const themeId = params.themeId ?? 'portfolio';
  const snapshot = createDefaultSnapshot('Primary Layout', themeId);
  const canonical = params.username.toLowerCase().replace(/[^a-z0-9._-]/g, '');

  return {
    core: {
      userId: params.userId,
      username: canonical,
      displayUsername: params.displayUsername || canonical,
      displayName: params.displayName || canonical,
      avatarUrl: params.avatarUrl,
      verified: Boolean(params.verified),
      verifiedLabel: params.verifiedLabel,
      professionalTitle: params.professionalTitle || 'Creator & Interface Engineer',
      bio:
        params.bio ||
        'Building modular UI libraries, design tokens, and interactive web applications on Pendiv.',
      location: params.location || '',
      website: params.website || '',
      organizationAffiliation: params.organizationAffiliation || 'Independent',
      joinDate: nowIso,
      status: 'building',
      statusMessage: 'Shipping interface patterns on Pendiv',
      header: createDefaultHeaderConfig(BUILT_IN_THEMES[themeId].accentColor),
      navigation: createDefaultNavigation(),
      updatedAt: nowIso,
    },
    identity: createDefaultIdentity(params.professionalTitle || 'Creator & Interface Engineer'),
    studio: {
      draft: structuredClone(snapshot),
      published: structuredClone(snapshot),
      versions: [
        {
          id: `ver-${crypto.randomUUID()}`,
          label: 'Initial Published Layout',
          createdAt: nowIso,
          snapshot: structuredClone(snapshot),
        },
      ],
      savedLayouts: [structuredClone(snapshot)],
      customThemes: [],
      lastPublishedAt: nowIso,
    },
    integrations: [
      {
        id: 'int-github',
        platform: 'github',
        label: 'GitHub',
        handle: `@${canonical}`,
        url: `https://github.com/${canonical}`,
        connected: false,
        visible: true,
        metadata: { note: 'Open-source repositories & UI primitives' },
      },
      {
        id: 'int-website',
        platform: 'website',
        label: 'Personal Website',
        handle: `${canonical}.pendiv.app`,
        url: params.website || 'https://pendiv.vercel.app',
        connected: Boolean(params.website),
        visible: Boolean(params.website),
      },
    ],
    collections: [],
    earnedBadges: [],
    privacy: createDefaultPrivacySettings(),
    publicStatsConfig: createDefaultPublicStatsConfig(),
    blockedUsers: [],
    publicationStats: {
      publicationsCount: 0,
      publicationViews: 0,
      publicationDownloads: 0,
      publicationLikes: 0,
    },
  };
}

function seedInitialProfilesDb(): ProfilesDatabase {
  const now = '2026-12-20T10:00:00.000Z';
  const db: ProfilesDatabase = {
    version: 1,
    accounts: {},
    projects: [],
    follows: [],
    endorsements: [],
    testimonials: [],
    threads: [],
    messages: [],
    collaborationInvites: [],
    activities: [],
    visits: [],
    reports: [],
  };

  // Seed Pendiv's founding creators matching existing library authors
  const elena = createAccountForUser({
    userId: 'creator-elena',
    username: 'elenavance',
    displayUsername: 'ElenaVance',
    displayName: 'Elena Vance',
    avatarUrl: null,
    verified: true,
    verifiedLabel: 'Core Architect',
    professionalTitle: 'Principal Design Systems Architect',
    bio: 'Architecting dark-first component primitives, accessible command palettes, and royal cobalt token systems at INTEC.',
    location: 'San Francisco, CA',
    organizationAffiliation: 'INTEC Design Lab',
    website: 'https://pendiv.vercel.app',
    joinDate: '2026-06-14T08:00:00.000Z',
    themeId: 'portfolio',
  });
  elena.identity.experienceLevel = 'Principal';
  elena.identity.specializations = ['Design Tokens', 'WCAG AAA Accessibility', 'React Primitives'];
  elena.identity.employmentHistory = [
    {
      id: 'emp-elena-1',
      organization: 'INTEC Design Lab',
      role: 'Principal Design Systems Architect',
      location: 'San Francisco',
      startDate: '2024-03',
      endDate: '',
      current: true,
      summary: 'Leading Pendiv core primitives, obsidian token governance, and cross-framework UI kits.',
      highlights: ['Shipped 48 WCAG-verified components', 'Reduced bundle footprint by 34%'],
    },
  ];
  elena.identity.education = [
    {
      id: 'edu-elena-1',
      institution: 'Carnegie Mellon University',
      degree: 'B.S.',
      field: 'Human-Computer Interaction',
      startDate: '2016',
      endDate: '2020',
      current: false,
      description: 'Focus on interactive systems, typography, and accessible interfaces.',
    },
  ];
  elena.collections = [
    {
      id: 'col-elena-obsidian',
      ownerId: elena.core.userId,
      name: 'Obsidian Command Primitives',
      description: 'Keyboard-first dialogs, palettes, and navigation shells crafted for pure-black interfaces.',
      coverImageUrl: '',
      accentColor: '#3462FF',
      visibility: 'public',
      collaborative: true,
      collaboratorUsernames: ['marcuschen'],
      resourceIds: [],
      savesCount: 0,
      updatedAt: now,
    },
  ];
  elena.integrations[0].connected = true;
  elena.integrations[0].metadata = {
    reposCount: 28,
    followers: 420,
    featuredRepo: 'pendiv-obsidian-tokens',
  };

  const marcus = createAccountForUser({
    userId: 'creator-marcus',
    username: 'marcuschen',
    displayUsername: 'MarcusChen',
    displayName: 'Marcus Chen',
    avatarUrl: null,
    verified: true,
    verifiedLabel: 'Verified Engineer',
    professionalTitle: 'Staff UI & Motion Engineer',
    bio: 'Building zero-layout-shift data grids, multi-step onboarding engines, and crisp developer dashboards.',
    location: 'Seattle, WA',
    organizationAffiliation: 'Pendiv Open Collective',
    website: 'https://pendiv.vercel.app',
    joinDate: '2026-07-02T12:00:00.000Z',
    themeId: 'developer',
  });
  marcus.identity.experienceLevel = 'Staff';
  marcus.identity.programmingLanguages = ['TypeScript', 'Rust', 'Go', 'CSS'];
  marcus.identity.frameworksAndTech = ['React 19', 'Vite', 'Motion', 'Express'];

  const sora = createAccountForUser({
    userId: 'creator-sora',
    username: 'soratakahashi',
    displayUsername: 'SoraTakahashi',
    displayName: 'Sora Takahashi',
    avatarUrl: null,
    verified: false,
    professionalTitle: 'Visual Designer & Iconographer',
    bio: 'Crafting translucent folder glyphs, monochrome SVG systems, and editorial SaaS landing templates.',
    location: 'Tokyo, Japan',
    organizationAffiliation: 'Kuro Studio',
    website: 'https://pendiv.vercel.app',
    joinDate: '2026-08-19T09:30:00.000Z',
    themeId: 'editorial',
  });
  sora.identity.spokenLanguages = ['Japanese', 'English'];

  db.accounts[elena.core.userId] = elena;
  db.accounts[marcus.core.userId] = marcus;
  db.accounts[sora.core.userId] = sora;

  db.projects = [
    {
      id: 'proj-elena-1',
      ownerId: elena.core.userId,
      title: 'Pendiv Obsidian Token Kit',
      slug: 'pendiv-obsidian-token-kit',
      description: 'Multi-brand CSS custom property & Tailwind v4 preset built for zero-glare studio tools.',
      caseStudy:
        'Designed to solve low-contrast hierarchy on OLED displays using hairline alpha borders, tabular JetBrains Mono readouts, and royal cobalt interactive focus states.',
      coverImageUrl: '',
      mediaGallery: [],
      category: 'Design Systems',
      techTags: ['TypeScript', 'Tailwind v4', 'CSS Variables', 'WCAG AAA'],
      websiteUrl: 'https://pendiv.vercel.app',
      repoUrl: 'https://github.com/intec-labs/pendiv-tokens',
      status: 'Released',
      startDate: '2026-06',
      endDate: '2026-11',
      collaborators: [{ name: 'Marcus Chen', username: 'marcuschen', role: 'Engineering Partner' }],
      credits: 'Token architecture by Elena Vance · Motion timing by Marcus Chen',
      linkedPublicationIds: ['res-btn-clay', 'res-cmd-palette'],
      visibility: 'public',
      featured: true,
      pinned: true,
      archived: false,
      order: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'proj-elena-2',
      ownerId: elena.core.userId,
      title: 'Thermal Receipt Engine',
      slug: 'thermal-receipt-engine',
      description: 'Cryptographically idempotent download & checkout ledger paired with an interactive thermal printer modal.',
      caseStudy:
        'Combines strict server-side HMAC session validation with tactile digital receipt inspection and transparent refund trails.',
      coverImageUrl: '',
      mediaGallery: [],
      category: 'Full-Stack UI',
      techTags: ['React 19', 'Express', 'HMAC-SHA256', 'Zod'],
      websiteUrl: 'https://pendiv.vercel.app',
      repoUrl: 'https://github.com/intec-labs/pendiv-receipts',
      status: 'Maintained',
      startDate: '2026-09',
      endDate: '',
      collaborators: [],
      credits: 'INTEC Core Engineering',
      linkedPublicationIds: ['res-checkout-flow'],
      visibility: 'public',
      featured: true,
      pinned: false,
      archived: false,
      order: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'proj-marcus-1',
      ownerId: marcus.core.userId,
      title: 'Kinetic TreeNav Rail',
      slug: 'kinetic-treenav-rail',
      description: 'Spring-physics sidebar navigation tree with keyboard traversal and badge telemetry.',
      caseStudy: 'Engineered for sub-16ms frame budgets across nested documentation and library trees.',
      coverImageUrl: '',
      mediaGallery: [],
      category: 'UI Primitives',
      techTags: ['React', 'Motion', 'ARIA Tree'],
      websiteUrl: 'https://pendiv.vercel.app',
      repoUrl: 'https://github.com/marcuschen/kinetic-treenav',
      status: 'Released',
      startDate: '2026-08',
      endDate: '2026-10',
      collaborators: [],
      credits: 'Marcus Chen',
      linkedPublicationIds: [],
      visibility: 'public',
      featured: true,
      pinned: true,
      archived: false,
      order: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'proj-sora-1',
      ownerId: sora.core.userId,
      title: 'Monolith SVG Asset Pack',
      slug: 'monolith-svg-asset-pack',
      description: '120 crisp geometric icons and frosted folder illustrations tuned for 16px and 24px grids.',
      caseStudy: 'Hand-aligned pixel-snapped Bézier paths with single-stroke weights.',
      coverImageUrl: '',
      mediaGallery: [],
      category: 'Iconography',
      techTags: ['SVG', 'Figma', 'Vector Grid'],
      websiteUrl: 'https://pendiv.vercel.app',
      repoUrl: '',
      status: 'Completed',
      startDate: '2026-09',
      endDate: '2026-11',
      collaborators: [],
      credits: 'Sora Takahashi',
      linkedPublicationIds: [],
      visibility: 'public',
      featured: true,
      pinned: true,
      archived: false,
      order: 0,
      createdAt: now,
      updatedAt: now,
    },
  ];

  db.testimonials = [
    {
      id: 'test-elena-1',
      targetUserId: elena.core.userId,
      authorUserId: marcus.core.userId,
      authorName: marcus.core.displayName,
      authorUsername: marcus.core.username,
      authorTitle: marcus.core.professionalTitle,
      authorAvatarUrl: null,
      relationship: 'Collaborated on Obsidian Token Kit',
      text: 'Elena brings unmatched precision to component APIs and accessibility standards. Every primitive she ships is effortless to compose.',
      status: 'approved',
      createdAt: now,
    },
  ];

  db.activities = [
    {
      id: 'act-elena-1',
      userId: elena.core.userId,
      category: 'project',
      title: 'Shipped Pendiv Obsidian Token Kit',
      description: 'Released v1.4 with WCAG AAA focus rings and multi-theme variables.',
      isPublic: true,
      createdAt: now,
    },
    {
      id: 'act-marcus-1',
      userId: marcus.core.userId,
      category: 'project',
      title: 'Published Kinetic TreeNav Rail',
      description: 'Added accessible tree keyboard shortcuts and spring height transitions.',
      isPublic: true,
      createdAt: now,
    },
  ];

  // Evaluate initial badges cleanly for seeded creators
  for (const userId of Object.keys(db.accounts)) {
    syncAccountBadges(db, userId, now);
  }

  return db;
}

export function readProfilesDb(): ProfilesDatabase {
  const file = resolveDbFile();
  try {
    if (!fs.existsSync(file)) {
      const seeded = seedInitialProfilesDb();
      writeProfilesDbSync(seeded);
      return seeded;
    }
    const raw = fs.readFileSync(file, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ProfilesDatabase>;
    return {
      version: 1,
      accounts: parsed.accounts && typeof parsed.accounts === 'object' ? parsed.accounts : {},
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      follows: Array.isArray(parsed.follows) ? parsed.follows : [],
      endorsements: Array.isArray(parsed.endorsements) ? parsed.endorsements : [],
      testimonials: Array.isArray(parsed.testimonials) ? parsed.testimonials : [],
      threads: Array.isArray(parsed.threads) ? parsed.threads : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      collaborationInvites: Array.isArray(parsed.collaborationInvites)
        ? parsed.collaborationInvites
        : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      visits: Array.isArray(parsed.visits) ? parsed.visits : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
    };
  } catch {
    return seedInitialProfilesDb();
  }
}

function writeProfilesDbSync(db: ProfilesDatabase): void {
  const file = resolveDbFile();
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (db.visits.length > 10000) {
    db.visits = db.visits.slice(-10000);
  }
  if (db.activities.length > 2500) {
    db.activities = db.activities.slice(0, 2500);
  }
  const tmp = path.resolve(dir, `${path.basename(file)}.${crypto.randomBytes(4).toString('hex')}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, file);
}

export async function mutateProfilesDb<T>(
  mutator: (db: ProfilesDatabase) => T | Promise<T>
): Promise<T> {
  let result!: T;
  let caught: unknown;
  let hasError = false;

  const task = writeQueue.then(async () => {
    try {
      const db = readProfilesDb();
      result = await mutator(db);
      writeProfilesDbSync(db);
    } catch (err) {
      hasError = true;
      caught = err;
    }
  });

  writeQueue = task.then(() => undefined, () => undefined);
  await task;
  if (hasError) throw caught;
  return result;
}

export function ensureUserProfileInDb(db: ProfilesDatabase, user: UserRecord): StoredProfileAccount {
  const existing = db.accounts[user.id];
  if (existing) {
    // Sync display name / verified status / avatar if missing
    if (!existing.core.avatarUrl && user.avatarUrl) {
      existing.core.avatarUrl = user.avatarUrl;
    }
    if (user.emailVerified && !existing.core.verified) {
      existing.core.verified = true;
      existing.core.verifiedLabel = existing.core.verifiedLabel || 'Verified Creator';
    }
    return existing;
  }

  // Ensure username uniqueness across accounts
  let baseUsername = user.username.toLowerCase().replace(/[^a-z0-9._-]/g, '') || 'creator';
  let candidate = baseUsername;
  let counter = 1;
  while (Object.values(db.accounts).some((acc) => acc.core.username === candidate)) {
    counter += 1;
    candidate = `${baseUsername.slice(0, 18)}${counter}`;
  }

  const created = createAccountForUser({
    userId: user.id,
    username: candidate,
    displayUsername: user.displayUsername || candidate,
    displayName: user.fullName || candidate,
    avatarUrl: user.avatarUrl,
    verified: user.emailVerified,
    verifiedLabel: user.emailVerified ? 'Verified Member' : undefined,
    joinDate: user.createdAt,
  });
  db.accounts[user.id] = created;
  syncAccountBadges(db, user.id, new Date().toISOString());
  return created;
}

export function findAccountByUsername(
  db: ProfilesDatabase,
  usernameRaw: string
): StoredProfileAccount | null {
  const cleaned = usernameRaw.replace(/^@/, '').trim().toLowerCase();
  if (!cleaned) return null;
  return (
    Object.values(db.accounts).find((acc) => acc.core.username.toLowerCase() === cleaned) ?? null
  );
}

export function syncAccountBadges(
  db: ProfilesDatabase,
  userId: string,
  nowIso = new Date().toISOString()
) {
  const acc = db.accounts[userId];
  if (!acc) return [];
  const publicProjectsCount = db.projects.filter(
    (p) => p.ownerId === userId && p.visibility === 'public' && !p.archived
  ).length;
  const followersCount = db.follows.filter((f) => f.followingId === userId).length;
  const endorsementsCount = db.endorsements.filter((e) => e.targetUserId === userId).length;
  const approvedTestimonials = db.testimonials.filter(
    (t) => t.targetUserId === userId && t.status === 'approved'
  ).length;
  const profileViews = db.visits.filter((v) => v.targetUserId === userId).length;

  const evalResult = evaluateAchievementProgress(
    {
      hasCompleteIdentity:
        acc.core.professionalTitle.trim().length >= 3 &&
        acc.core.bio.trim().length >= 12 &&
        acc.identity.skills.length >= 3,
      skillsCount: acc.identity.skills.length,
      publicProjectsCount,
      publishedStudioVersions: acc.studio.versions.length,
      endorsementsAndTestimonials: endorsementsCount + approvedTestimonials,
      followersCount,
      profileViews,
      verified: acc.core.verified,
    },
    acc.earnedBadges,
    nowIso
  );

  acc.earnedBadges = evalResult.earned;
  for (const badge of evalResult.newlyUnlocked) {
    db.activities.unshift({
      id: `act-badge-${crypto.randomUUID()}`,
      userId,
      category: 'badge',
      title: `Unlocked "${badge.name}" badge`,
      description: badge.description,
      isPublic: true,
      createdAt: nowIso,
    });
  }
  return evalResult.progress;
}

export function computeAnalyticsSummary(
  db: ProfilesDatabase,
  userId: string
): ProfileAnalyticsSummary {
  const acc = db.accounts[userId];
  const visits = db.visits.filter((v) => v.targetUserId === userId);
  const uniqueHashes = new Set(visits.map((v) => v.visitorHash));
  const followersCount = db.follows.filter((f) => f.followingId === userId).length;
  const followingCount = db.follows.filter((f) => f.followerId === userId).length;
  const userProjects = db.projects.filter((p) => p.ownerId === userId);

  const sourceMap = new Map<string, number>();
  const regionMap = new Map<string, number>();
  for (const v of visits) {
    sourceMap.set(v.source, (sourceMap.get(v.source) ?? 0) + 1);
    regionMap.set(v.region, (regionMap.get(v.region) ?? 0) + 1);
  }

  const buildSeries = (bucketCount: number, mode: 'daily' | 'weekly' | 'monthly' | 'yearly'): ProfileAnalyticsPoint[] => {
    const now = Date.now();
    const stepMs =
      mode === 'daily'
        ? 86400000
        : mode === 'weekly'
        ? 7 * 86400000
        : mode === 'monthly'
        ? 30 * 86400000
        : 365 * 86400000;

    const points: ProfileAnalyticsPoint[] = [];
    for (let i = bucketCount - 1; i >= 0; i -= 1) {
      const start = now - (i + 1) * stepMs;
      const end = now - i * stepMs;
      const bucketVisits = visits.filter((v) => {
        const ts = new Date(v.createdAt).getTime();
        return ts >= start && ts < end;
      });
      const labelDate = new Date(end);
      const label =
        mode === 'daily'
          ? labelDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : mode === 'weekly'
          ? `W${bucketCount - i}`
          : mode === 'monthly'
          ? labelDate.toLocaleDateString('en-US', { month: 'short' })
          : String(labelDate.getFullYear());

      points.push({
        label,
        views: bucketVisits.length,
        uniqueVisitors: new Set(bucketVisits.map((v) => v.visitorHash)).size,
        downloads: 0,
        likes: 0,
      });
    }
    return points;
  };

  const collectionSaves = acc
    ? acc.collections.reduce((sum, c) => sum + c.savesCount, 0)
    : 0;

  return {
    totalProfileViews: visits.length,
    uniqueVisitors: uniqueHashes.size,
    followersCount,
    followingCount,
    publicationViews: acc?.publicationStats.publicationViews ?? 0,
    publicationDownloads: acc?.publicationStats.publicationDownloads ?? 0,
    publicationLikes: acc?.publicationStats.publicationLikes ?? 0,
    collectionSaves,
    trafficSources: Array.from(sourceMap.entries())
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count),
    geographicSummary: Array.from(regionMap.entries())
      .map(([region, count]) => ({ region, count }))
      .sort((a, b) => b.count - a.count),
    topItems: userProjects.slice(0, 5).map((p) => ({
      id: p.id,
      title: p.title,
      kind: 'project' as const,
      views: 0,
      downloads: 0,
    })),
    seriesByPeriod: {
      daily: buildSeries(7, 'daily'),
      weekly: buildSeries(6, 'weekly'),
      monthly: buildSeries(6, 'monthly'),
      yearly: buildSeries(3, 'yearly'),
    },
    publicStatsConfig: acc?.publicStatsConfig ?? createDefaultPublicStatsConfig(),
  };
}

function isViewerAllowedByScope(
  scope: 'everyone' | 'followers' | 'none',
  viewerId: string | null,
  ownerId: string,
  followsOwner: boolean,
  isRestricted: boolean
): boolean {
  if (viewerId && viewerId === ownerId) return true;
  if (isRestricted) return false;
  if (scope === 'everyone') return true;
  if (scope === 'followers') return Boolean(viewerId && followsOwner);
  return false;
}

export function toCreatorSummaryCard(
  db: ProfilesDatabase,
  acc: StoredProfileAccount,
  viewerId: string | null
): CreatorSummaryCard {
  const userId = acc.core.userId;
  const followersCount = db.follows.filter((f) => f.followingId === userId).length;
  const projectsCount = db.projects.filter(
    (p) => p.ownerId === userId && p.visibility === 'public' && !p.archived
  ).length;
  const badges = syncAccountBadges(db, userId);
  const isFollowing = viewerId
    ? db.follows.some((f) => f.followerId === viewerId && f.followingId === userId)
    : false;
  const followsViewer = viewerId
    ? db.follows.some((f) => f.followerId === userId && f.followingId === viewerId)
    : false;

  return {
    userId,
    username: acc.core.username,
    displayUsername: acc.core.displayUsername,
    displayName: acc.core.displayName,
    avatarUrl: acc.core.avatarUrl,
    verified: acc.core.verified,
    professionalTitle: acc.core.professionalTitle,
    bio: acc.core.bio,
    location: acc.core.location,
    status: acc.core.status,
    availabilityMode: acc.identity.availability.mode,
    topSkills: acc.identity.skills.slice(0, 4).map((s) => s.name),
    followersCount,
    projectsCount,
    featuredBadges: badges.filter((b) => b.unlocked && b.featured).slice(0, 3),
    isFollowing,
    isMutual: isFollowing && followsViewer,
  };
}

/**
 * Server-side privacy, blocking, and authorization filter for public profile requests.
 * Returns null/denied metadata when viewer is blocked or profile is private.
 */
export function buildAuthorizedPublicProfile(
  db: ProfilesDatabase,
  acc: StoredProfileAccount,
  viewerId: string | null
): { allowed: true; data: AuthorizedPublicProfile } | { allowed: false; reason: 'blocked' | 'private' } {
  const ownerId = acc.core.userId;
  const viewerIsOwner = Boolean(viewerId && viewerId === ownerId);

  const blockRecord = viewerId
    ? acc.blockedUsers.find((b) => b.userId === viewerId)
    : undefined;
  if (blockRecord && !blockRecord.restrictedOnly && !viewerIsOwner) {
    return { allowed: false, reason: 'blocked' };
  }

  if (acc.privacy.profileVisibility === 'private' && !viewerIsOwner) {
    return { allowed: false, reason: 'private' };
  }

  const viewerRestricted = Boolean(blockRecord?.restrictedOnly);
  const isFollowing = viewerId
    ? db.follows.some((f) => f.followerId === viewerId && f.followingId === ownerId)
    : false;
  const followsViewer = viewerId
    ? db.follows.some((f) => f.followerId === ownerId && f.followingId === viewerId)
    : false;

  const projects = viewerIsOwner
    ? db.projects
        .filter((p) => p.ownerId === ownerId)
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.order - b.order)
    : acc.privacy.showProjects
    ? db.projects
        .filter((p) => p.ownerId === ownerId && p.visibility === 'public' && !p.archived)
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.order - b.order)
    : [];

  const collections = viewerIsOwner
    ? acc.collections
    : acc.privacy.showCollections
    ? acc.collections.filter((c) => c.visibility === 'public')
    : [];

  const activity = viewerIsOwner
    ? db.activities.filter((a) => a.userId === ownerId)
    : acc.privacy.showActivity
    ? db.activities.filter(
        (a) =>
          a.userId === ownerId &&
          a.isPublic &&
          acc.privacy.activeActivityCategories[a.category as ActivityCategory] !== false
      )
    : [];

  const testimonials = viewerIsOwner
    ? db.testimonials.filter((t) => t.targetUserId === ownerId)
    : db.testimonials.filter((t) => t.targetUserId === ownerId && t.status === 'approved');

  const endorsementCounts: Record<string, { count: number; endorsedByViewer: boolean }> = {};
  for (const sk of acc.identity.skills) {
    const matches = db.endorsements.filter(
      (e) => e.targetUserId === ownerId && e.skillId === sk.id
    );
    endorsementCounts[sk.id] = {
      count: matches.length,
      endorsedByViewer: viewerId ? matches.some((e) => e.endorserUserId === viewerId) : false,
    };
  }

  const badges = syncAccountBadges(db, ownerId);
  const analytics = computeAnalyticsSummary(db, ownerId);

  const publicStats: AuthorizedPublicProfile['publicStats'] = {};
  if (acc.privacy.showStats || viewerIsOwner) {
    if (acc.publicStatsConfig.showProfileViews) publicStats.profileViews = analytics.totalProfileViews;
    if (acc.publicStatsConfig.showUniqueVisitors) publicStats.uniqueVisitors = analytics.uniqueVisitors;
    if (acc.publicStatsConfig.showFollowers) publicStats.followersCount = analytics.followersCount;
    if (acc.publicStatsConfig.showPublicationsCount)
      publicStats.publicationsCount = acc.publicationStats.publicationsCount;
    if (acc.publicStatsConfig.showProjectCount) publicStats.projectsCount = projects.length;
    if (acc.publicStatsConfig.showTotalDownloads)
      publicStats.totalDownloads = analytics.publicationDownloads;
    if (acc.publicStatsConfig.showTotalLikes) publicStats.totalLikes = analytics.publicationLikes;
    if (acc.publicStatsConfig.showCollectionSaves)
      publicStats.collectionSaves = analytics.collectionSaves;
  }

  const scopeClass = `#pendiv-profile-canvas-${acc.core.username}`;
  const sanitizedCss = sanitizeProfileCss(acc.studio.published.customCss, scopeClass).css;

  const canMessage =
    !viewerIsOwner &&
    isViewerAllowedByScope(
      acc.privacy.allowDirectMessages,
      viewerId,
      ownerId,
      isFollowing,
      viewerRestricted
    );
  const canEndorse =
    !viewerIsOwner &&
    isViewerAllowedByScope(
      acc.privacy.allowEndorsements,
      viewerId,
      ownerId,
      isFollowing,
      viewerRestricted
    );
  const canRecommend =
    !viewerIsOwner &&
    isViewerAllowedByScope(
      acc.privacy.allowTestimonials,
      viewerId,
      ownerId,
      isFollowing,
      viewerRestricted
    );

  return {
    allowed: true,
    data: {
      profile: acc.core,
      identity: acc.identity,
      publishedLayout: acc.studio.published,
      sanitizedCustomCss: sanitizedCss,
      projects,
      integrations: acc.integrations.filter((i) => i.visible || viewerIsOwner),
      collections,
      badges,
      testimonials,
      endorsementCounts,
      activity: activity.slice(0, 40),
      publicStats,
      social: {
        followersCount:
          acc.privacy.showFollowersList || viewerIsOwner ? analytics.followersCount : null,
        followingCount:
          acc.privacy.showFollowingList || viewerIsOwner ? analytics.followingCount : null,
        isFollowing,
        followsViewer,
        isMutual: isFollowing && followsViewer,
        canMessage,
        canEndorse,
        canRecommend,
        viewerBlocked: false,
        viewerRestricted,
      },
      seo: acc.privacy.seo,
      customDomain: acc.privacy.customDomain,
      viewerIsOwner,
    },
  };
}

export function buildOwnerBundle(db: ProfilesDatabase, userId: string): OwnerProfileBundle {
  const acc = db.accounts[userId];
  const badges = syncAccountBadges(db, userId);
  const analytics = computeAnalyticsSummary(db, userId);
  const projects = db.projects
    .filter((p) => p.ownerId === userId)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.order - b.order);

  const followerIds = db.follows.filter((f) => f.followingId === userId).map((f) => f.followerId);
  const followingIds = db.follows.filter((f) => f.followerId === userId).map((f) => f.followingId);
  const mutualIds = followerIds.filter((id) => followingIds.includes(id));

  const mapAccounts = (ids: string[]): CreatorSummaryCard[] =>
    ids
      .map((id) => db.accounts[id])
      .filter((a): a is StoredProfileAccount => Boolean(a))
      .map((a) => toCreatorSummaryCard(db, a, userId));

  const endorsementCounts: Record<string, { count: number; endorsedByViewer: boolean }> = {};
  for (const sk of acc.identity.skills) {
    const matches = db.endorsements.filter((e) => e.targetUserId === userId && e.skillId === sk.id);
    endorsementCounts[sk.id] = {
      count: matches.length,
      endorsedByViewer: false,
    };
  }

  const userThreads = db.threads
    .filter((t) => t.participantIds.includes(userId))
    .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());

  const messagesByThread: Record<string, DirectMessage[]> = {};
  for (const th of userThreads) {
    messagesByThread[th.id] = db.messages.filter((m) => m.threadId === th.id);
  }

  const collaborationInvites = db.collaborationInvites.filter(
    (inv) => inv.toUserId === userId || inv.fromUserId === userId
  );

  return {
    core: acc.core,
    identity: acc.identity,
    studio: acc.studio,
    projects,
    integrations: acc.integrations,
    collections: acc.collections,
    badges,
    testimonials: db.testimonials.filter((t) => t.targetUserId === userId),
    endorsementCounts,
    activity: db.activities.filter((a) => a.userId === userId).slice(0, 60),
    analytics,
    privacy: acc.privacy,
    followers: mapAccounts(followerIds),
    following: mapAccounts(followingIds),
    mutuals: mapAccounts(mutualIds),
    threads: userThreads,
    messagesByThread,
    collaborationInvites,
    blockedUsers: acc.blockedUsers,
  };
}

export function normalizeExternalIntegrations(
  links: ExternalIntegrationLink[]
): ExternalIntegrationLink[] {
  return links
    .slice(0, 12)
    .map((link) => ({
      ...link,
      id: link.id || `int-${crypto.randomUUID()}`,
      url: sanitizeHttpUrl(link.url) || 'https://pendiv.vercel.app',
      label: link.label.trim().slice(0, 48) || link.platform,
      handle: link.handle.trim().slice(0, 80),
    }));
}

export function sanitizeLayoutSnapshot(
  snapshot: ProfileLayoutSnapshot,
  username: string
): ProfileLayoutSnapshot {
  const scopeClass = `#pendiv-profile-canvas-${username}`;
  const cssRes = sanitizeProfileCss(snapshot.customCss, scopeClass);
  return {
    ...snapshot,
    customCss: cssRes.css,
    header: {
      ...snapshot.header,
      bannerImageUrl: snapshot.header.bannerImageUrl
        ? sanitizeHttpUrl(snapshot.header.bannerImageUrl) || null
        : null,
    },
    updatedAt: new Date().toISOString(),
  };
}
