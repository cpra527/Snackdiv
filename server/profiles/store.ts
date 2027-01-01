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
  FriendRequestRecord,
  FriendStatus,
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
import {
  sanitizeColorValue,
  sanitizeHttpUrl,
  sanitizeMediaOrHttpUrl,
  sanitizeProfileCss,
} from './sanitizers.ts';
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

const GOLD_BADGE_DESIGNATED_EMAILS = new Set(['ausachristianpaul@gmail.com']);

function isEligibleForGoldBadge(user: UserRecord): boolean {
  return Boolean(
    user.emailVerified &&
      typeof user.email === 'string' &&
      GOLD_BADGE_DESIGNATED_EMAILS.has(user.email.trim().toLowerCase())
  );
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
  friends: Array<{ userA: string; userB: string; createdAt: string }>;
  friendRequests: FriendRequestRecord[];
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
    showFriendsList: true,
    showCollections: true,
    showStats: true,
    showProjects: true,
    allowDirectMessages: 'everyone',
    allowFriendRequests: 'everyone',
    autoAcceptMutualFriendRequests: false,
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

export function createDefaultIdentity(title = ''): ProfessionalIdentity {
  return {
    title,
    specializations: [],
    skills: [],
    programmingLanguages: [],
    frameworksAndTech: [],
    experienceLevel: '',
    interests: [],
    education: [],
    employmentHistory: [],
    organizations: [],
    spokenLanguages: [],
    availability: {
      mode: 'open',
      headline: '',
      responseTime: '',
      engagementTypes: [],
      hourlyOrProjectNote: '',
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
  goldBadge?: boolean;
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
  const snapshot = createDefaultSnapshot('Sidebar Layout', themeId, 'sidebar');
  const canonical = params.username.toLowerCase().replace(/[^a-z0-9._-]/g, '');

  return {
    core: {
      userId: params.userId,
      username: canonical,
      displayUsername: params.displayUsername || canonical,
      displayName: params.displayName || '',
      avatarUrl: params.avatarUrl,
      verified: Boolean(params.verified),
      verifiedLabel: params.verifiedLabel,
      goldBadge: Boolean(params.goldBadge),
      professionalTitle: params.professionalTitle || '',
      bio: params.bio || '',
      location: params.location || '',
      website: params.website || '',
      organizationAffiliation: params.organizationAffiliation || '',
      joinDate: nowIso,
      birthday: '',
      birthdayLocked: false,
      status: 'unset',
      statusMessage: '',
      header: createDefaultHeaderConfig(BUILT_IN_THEMES[themeId].accentColor),
      navigation: createDefaultNavigation(),
      revision: 0,
      updatedAt: nowIso,
    },
    identity: createDefaultIdentity(params.professionalTitle || ''),
    studio: {
      draft: structuredClone(snapshot),
      published: structuredClone(snapshot),
      versions: [],
      savedLayouts: [],
      customThemes: [],
      lastPublishedAt: null,
    },
    integrations: [],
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

const LEGACY_SEEDED_ACCOUNT_IDS = new Set([
  'creator-elena',
  'creator-marcus',
  'creator-sora',
]);

function seedInitialProfilesDb(): ProfilesDatabase {
  return {
    version: 1,
    accounts: {},
    projects: [],
    follows: [],
    friends: [],
    friendRequests: [],
    endorsements: [],
    testimonials: [],
    threads: [],
    messages: [],
    collaborationInvites: [],
    activities: [],
    visits: [],
    reports: [],
  };
}

function purgeLegacySeededAccounts(db: ProfilesDatabase): boolean {
  let mutated = false;
  for (const legacyId of LEGACY_SEEDED_ACCOUNT_IDS) {
    if (db.accounts[legacyId]) {
      delete db.accounts[legacyId];
      mutated = true;
    }
  }
  const filterLegacy = <T extends { userId?: string; ownerId?: string; targetUserId?: string }>(
    list: T[]
  ): T[] =>
    list.filter((item) => {
      if (item.userId && LEGACY_SEEDED_ACCOUNT_IDS.has(item.userId)) {
        mutated = true;
        return false;
      }
      if (item.ownerId && LEGACY_SEEDED_ACCOUNT_IDS.has(item.ownerId)) {
        mutated = true;
        return false;
      }
      if (item.targetUserId && LEGACY_SEEDED_ACCOUNT_IDS.has(item.targetUserId)) {
        mutated = true;
        return false;
      }
      return true;
    });

  db.projects = filterLegacy(db.projects);
  db.testimonials = filterLegacy(db.testimonials);
  db.activities = filterLegacy(db.activities);
  db.visits = filterLegacy(db.visits);
  db.follows = db.follows.filter((f) => {
    if (
      LEGACY_SEEDED_ACCOUNT_IDS.has(f.followerId) ||
      LEGACY_SEEDED_ACCOUNT_IDS.has(f.followingId)
    ) {
      mutated = true;
      return false;
    }
    return true;
  });
  return mutated;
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
    const db: ProfilesDatabase = {
      version: 1,
      accounts: parsed.accounts && typeof parsed.accounts === 'object' ? parsed.accounts : {},
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      follows: Array.isArray(parsed.follows) ? parsed.follows : [],
      friends: Array.isArray(parsed.friends) ? parsed.friends : [],
      friendRequests: Array.isArray(parsed.friendRequests) ? parsed.friendRequests : [],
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
    if (purgeLegacySeededAccounts(db)) {
      writeProfilesDbSync(db);
    }
    return db;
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
    if (typeof existing.core.revision !== 'number') {
      existing.core.revision = 0;
    }
    // Sync account-level fields cleanly only before user customizes profile
    if (existing.core.revision === 0 && !existing.core.avatarUrl && user.avatarUrl) {
      existing.core.avatarUrl = user.avatarUrl;
    }
    if (existing.core.revision === 0 && !existing.core.displayName && user.fullName) {
      existing.core.displayName = user.fullName;
    }
    existing.core.verified = false;
    existing.core.verifiedLabel = undefined;
    if (isEligibleForGoldBadge(user)) {
      existing.core.goldBadge = true;
    } else if (existing.core.goldBadge && !GOLD_BADGE_DESIGNATED_EMAILS.has(user.email.trim().toLowerCase())) {
      existing.core.goldBadge = false;
    }
    existing.studio.draft.layoutVariant = 'sidebar';
    existing.studio.published.layoutVariant = 'sidebar';
    return existing;
  }

  // Ensure username uniqueness across accounts
  const baseUsername = user.username.toLowerCase().replace(/[^a-z0-9._-]/g, '') || 'user';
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
    displayName: user.fullName || '',
    avatarUrl: user.avatarUrl,
    verified: false,
    verifiedLabel: undefined,
    goldBadge: isEligibleForGoldBadge(user),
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

export function ensurePeerProfileStubInDb(
  db: ProfilesDatabase,
  peer: {
    userId: string;
    username: string;
    displayUsername?: string;
    displayName?: string;
    avatarUrl?: string | null;
    professionalTitle?: string;
    bio?: string;
    allowFriendRequests?: 'everyone' | 'followers' | 'friends-of-friends' | 'none';
    allowDirectMessages?: 'everyone' | 'followers' | 'none';
  }
): StoredProfileAccount | null {
  const rawUserId = peer.userId.trim().slice(0, 128);
  const rawHandle = peer.username.replace(/^@/, '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  if (!rawUserId || rawHandle.length < 2) return null;

  const mappedFbId = !rawUserId.startsWith('usr-') && rawUserId.length >= 20
    ? `usr-fb-${rawUserId.slice(0, 28)}`
    : null;

  const existing =
    db.accounts[rawUserId] ||
    (mappedFbId ? db.accounts[mappedFbId] : undefined) ||
    findAccountByUsername(db, rawHandle);

  if (existing) {
    if ((existing.core.revision ?? 0) === 0) {
      if (!existing.core.avatarUrl && peer.avatarUrl) existing.core.avatarUrl = peer.avatarUrl;
      if (!existing.core.displayName && peer.displayName) existing.core.displayName = peer.displayName;
      if (!existing.core.professionalTitle && peer.professionalTitle) {
        existing.core.professionalTitle = peer.professionalTitle;
      }
      if (!existing.core.bio && peer.bio) existing.core.bio = peer.bio;
    }
    if (peer.allowFriendRequests && !existing.core.revision) {
      existing.privacy.allowFriendRequests = peer.allowFriendRequests;
    }
    if (peer.allowDirectMessages && !existing.core.revision) {
      existing.privacy.allowDirectMessages = peer.allowDirectMessages;
    }
    return existing;
  }

  const targetUserId = mappedFbId ?? rawUserId;
  const created = createAccountForUser({
    userId: targetUserId,
    username: rawHandle,
    displayUsername: peer.displayUsername || peer.username.replace(/^@/, '') || rawHandle,
    displayName: peer.displayName || peer.username.replace(/^@/, '') || rawHandle,
    avatarUrl: peer.avatarUrl ?? null,
    verified: false,
    verifiedLabel: undefined,
    goldBadge: false,
    joinDate: new Date().toISOString(),
  });
  if (peer.professionalTitle) created.core.professionalTitle = peer.professionalTitle.slice(0, 120);
  if (peer.bio) created.core.bio = peer.bio.slice(0, 600);
  if (peer.allowFriendRequests) created.privacy.allowFriendRequests = peer.allowFriendRequests;
  if (peer.allowDirectMessages) created.privacy.allowDirectMessages = peer.allowDirectMessages;
  db.accounts[targetUserId] = created;
  return created;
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
  const isSelf = viewerId === userId;
  const vis = acc.core.header.visibility;
  const isPrivateNonSelf = acc.privacy.profileVisibility === 'private' && !isSelf;
  const followersCount =
    acc.privacy.showFollowersList || isSelf
      ? db.follows.filter((f) => f.followingId === userId).length
      : 0;
  const projectsCount =
    (acc.privacy.showProjects || isSelf) && !isPrivateNonSelf
      ? db.projects.filter(
          (p) => p.ownerId === userId && p.visibility === 'public' && !p.archived
        ).length
      : 0;
  const badges = isPrivateNonSelf ? [] : syncAccountBadges(db, userId);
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
    avatarUrl: isSelf || (vis.avatar && !isPrivateNonSelf) ? acc.core.avatarUrl : null,
    verified: false,
    professionalTitle:
      isSelf || (vis.title && !isPrivateNonSelf) ? acc.core.professionalTitle : '',
    bio: isSelf || (vis.bio && !isPrivateNonSelf) ? acc.core.bio : '',
    location: isSelf || (vis.location && !isPrivateNonSelf) ? acc.core.location : '',
    status: isSelf || (vis.status && !isPrivateNonSelf) ? acc.core.status : 'unset',
    availabilityMode: acc.identity.availability.mode,
    topSkills: isPrivateNonSelf ? [] : acc.identity.skills.slice(0, 4).map((s) => s.name),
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

  const vis = acc.core.header.visibility;
  const authorizedCore: PublicProfileCore = viewerIsOwner
    ? {
        ...acc.core,
        verified: false,
        verifiedLabel: undefined,
      }
    : {
        ...acc.core,
        avatarUrl: vis.avatar ? acc.core.avatarUrl : null,
        verified: false,
        verifiedLabel: undefined,
        professionalTitle: vis.title ? acc.core.professionalTitle : '',
        bio: vis.bio ? acc.core.bio : '',
        location: vis.location ? acc.core.location : '',
        website: vis.website ? acc.core.website : '',
        organizationAffiliation: vis.organization ? acc.core.organizationAffiliation : '',
        joinDate: vis.joinDate ? acc.core.joinDate : '',
        birthday: vis.birthday === false ? '' : acc.core.birthday || '',
        birthdayLocked: Boolean(acc.core.birthdayLocked || acc.core.birthday),
        status: vis.status ? acc.core.status : 'unset',
        statusMessage: vis.status ? acc.core.statusMessage : '',
        lastUsernameChangedAt: undefined,
        header: {
          ...acc.core.header,
          bannerImageUrl: vis.banner ? acc.core.header.bannerImageUrl : null,
        },
      };

  const authorizedIdentity: ProfessionalIdentity = viewerIsOwner
    ? acc.identity
    : {
        ...acc.identity,
        title: vis.title ? acc.identity.title : '',
        organizations: vis.organization ? acc.identity.organizations : [],
      };

  const authorizedLayout: ProfileLayoutSnapshot = viewerIsOwner
    ? { ...acc.studio.published, layoutVariant: 'sidebar' }
    : {
        ...acc.studio.published,
        layoutVariant: 'sidebar',
        header: {
          ...acc.studio.published.header,
          bannerImageUrl:
            acc.studio.published.header.visibility.banner && vis.banner
              ? acc.studio.published.header.bannerImageUrl
              : null,
        },
      };

  const authorizedIntegrations = viewerIsOwner
    ? acc.integrations
    : vis.socialLinks
    ? acc.integrations.filter((i) => i.visible)
    : [];

  const authorizedCustomDomain = viewerIsOwner
    ? acc.privacy.customDomain
    : {
        ...acc.privacy.customDomain,
        dnsTxtRecord: '',
      };

  const pairA = viewerId && viewerId < ownerId ? viewerId : ownerId;
  const pairB = viewerId && viewerId < ownerId ? ownerId : viewerId;
  const isFriend = Boolean(
    viewerId &&
      !viewerIsOwner &&
      db.friends.some((f) => f.userA === pairA && f.userB === pairB)
  );
  const outgoingPending = Boolean(
    viewerId &&
      !viewerIsOwner &&
      db.friendRequests.some(
        (r) => r.fromUserId === viewerId && r.toUserId === ownerId && r.status === 'pending'
      )
  );
  const incomingPending = Boolean(
    viewerId &&
      !viewerIsOwner &&
      db.friendRequests.some(
        (r) => r.fromUserId === ownerId && r.toUserId === viewerId && r.status === 'pending'
      )
  );
  const friendStatus: FriendStatus = isFriend
    ? 'friends'
    : outgoingPending
    ? 'outgoing-pending'
    : incomingPending
    ? 'incoming-pending'
    : 'none';
  const friendScope = acc.privacy.allowFriendRequests || 'everyone';
  const hasMutualFriend = Boolean(
    viewerId &&
      !viewerIsOwner &&
      (() => {
        const ownerFriends = new Set(
          db.friends
            .filter((f) => f.userA === ownerId || f.userB === ownerId)
            .map((f) => (f.userA === ownerId ? f.userB : f.userA))
        );
        return db.friends.some((f) => {
          if (f.userA !== viewerId && f.userB !== viewerId) return false;
          const other = f.userA === viewerId ? f.userB : f.userA;
          return ownerFriends.has(other);
        });
      })()
  );
  const canAddFriend =
    !viewerIsOwner &&
    !viewerRestricted &&
    friendScope !== 'none' &&
    (friendScope === 'everyone' ||
      (friendScope === 'followers' && Boolean(isFollowing)) ||
      (friendScope === 'friends-of-friends' && hasMutualFriend));
  const friendsCount = db.friends.filter((f) => f.userA === ownerId || f.userB === ownerId).length;

  return {
    allowed: true,
    data: {
      profile: authorizedCore,
      identity: authorizedIdentity,
      publishedLayout: authorizedLayout,
      sanitizedCustomCss: sanitizedCss,
      projects,
      integrations: authorizedIntegrations,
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
        friendsCount:
          acc.privacy.showFriendsList !== false || viewerIsOwner ? friendsCount : null,
        isFollowing,
        followsViewer,
        isMutual: isFollowing && followsViewer,
        friendStatus,
        canAddFriend,
        canMessage,
        canEndorse,
        canRecommend,
        viewerBlocked: false,
        viewerRestricted,
      },
      seo: acc.privacy.seo,
      customDomain: authorizedCustomDomain,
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
      url: sanitizeHttpUrl(link.url) || 'https://tressles.vercel.app',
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
    layoutVariant: 'sidebar',
    customCss: cssRes.css,
    header: {
      ...snapshot.header,
      bannerBackground: sanitizeColorValue(snapshot.header.bannerBackground, '#0A0A0A'),
      bannerImageUrl: snapshot.header.bannerImageUrl
        ? sanitizeMediaOrHttpUrl(snapshot.header.bannerImageUrl) || null
        : null,
    },
    updatedAt: new Date().toISOString(),
  };
}
