export type ProfileTabKey =
  | 'overview'
  | 'portfolio'
  | 'publications'
  | 'collections'
  | 'activity'
  | 'achievements'
  | 'about';

export interface ProfileNavItem {
  key: ProfileTabKey;
  label: string;
  visible: boolean;
  order: number;
}

export type ProfileStatusType =
  | 'unset'
  | 'available'
  | 'building'
  | 'busy'
  | 'open-to-collab'
  | 'offline';

export type HeaderAlignment = 'left' | 'center' | 'split';
export type HeaderPosition = 'top-banner' | 'compact-bar' | 'hero-editorial';
export type AvatarShape = 'circle' | 'rounded' | 'square';
export type BannerHeightPreset = 'compact' | 'medium' | 'tall';

export interface ProfileHeaderElementsVisibility {
  avatar: boolean;
  banner: boolean;
  verifiedBadge: boolean;
  title: boolean;
  bio: boolean;
  location: boolean;
  website: boolean;
  socialLinks: boolean;
  organization: boolean;
  joinDate: boolean;
  birthday?: boolean;
  status: boolean;
  followButton: boolean;
  messageButton: boolean;
  shareButton: boolean;
}

export interface ProfileHeaderConfig {
  alignment: HeaderAlignment;
  position: HeaderPosition;
  avatarShape: AvatarShape;
  bannerHeight: BannerHeightPreset;
  bannerBackground: string;
  bannerImageUrl: string | null;
  accentColor: string;
  surfaceColor: string;
  textColor: string;
  visibility: ProfileHeaderElementsVisibility;
}

export type MobileAvatarPosition = 'left' | 'center' | 'right';

export type DisplayNameFontId =
  | 'space-grotesk'
  | 'inter'
  | 'dm-sans'
  | 'ibm-plex-sans'
  | 'manrope'
  | 'sora'
  | 'instrument-serif'
  | 'jetbrains-mono';

export interface PublicProfileCore {
  userId: string;
  username: string; // canonical lowercase
  displayUsername: string;
  displayName: string;
  displayNameFont?: DisplayNameFontId;
  mobileAvatarPosition?: MobileAvatarPosition;
  lastUsernameChangedAt?: string | null;
  avatarUrl: string | null;
  verified: boolean;
  verifiedLabel?: string;
  goldBadge?: boolean;
  professionalTitle: string;
  bio: string;
  location: string;
  website: string;
  organizationAffiliation: string;
  joinDate: string;
  birthday?: string;
  birthdayLocked?: boolean;
  status: ProfileStatusType;
  statusMessage: string;
  header: ProfileHeaderConfig;
  navigation: ProfileNavItem[];
  revision?: number;
  updatedAt: string;
}

export type SkillCategory = 'technical' | 'creative' | 'architecture' | 'tooling';
export type SkillProficiency = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
export type ExperienceLevel = '' | 'Junior' | 'Mid-Level' | 'Senior' | 'Staff' | 'Principal' | 'Founder';

export interface SkillItem {
  id: string;
  name: string;
  category: SkillCategory;
  proficiency: SkillProficiency;
  featured: boolean;
  years?: number;
}

export interface EducationEntry {
  id: string;
  institution: string;
  degree: string;
  field: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
}

export interface EmploymentEntry {
  id: string;
  organization: string;
  role: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  summary: string;
  highlights: string[];
}

export interface OrganizationAffiliation {
  id: string;
  name: string;
  role: string;
  website: string;
  current: boolean;
}

export type AvailabilityMode = 'open' | 'selective' | 'booked' | 'not-looking';

export interface CollaborationAvailability {
  mode: AvailabilityMode;
  headline: string;
  responseTime: string;
  engagementTypes: string[];
  hourlyOrProjectNote: string;
}

export interface ProfessionalIdentity {
  title: string;
  specializations: string[];
  skills: SkillItem[];
  programmingLanguages: string[];
  frameworksAndTech: string[];
  experienceLevel: ExperienceLevel;
  interests: string[];
  education: EducationEntry[];
  employmentHistory: EmploymentEntry[];
  organizations: OrganizationAffiliation[];
  spokenLanguages: string[];
  availability: CollaborationAvailability;
}

export type PortfolioStatus =
  | 'Concept'
  | 'In Development'
  | 'Beta'
  | 'Released'
  | 'Completed'
  | 'Maintained'
  | 'On Hold'
  | 'Archived';

export type PortfolioVisibility = 'public' | 'unlisted' | 'private';

export interface PortfolioMediaItem {
  id: string;
  type: 'image' | 'video';
  url: string;
  caption: string;
}

export interface PortfolioCollaborator {
  name: string;
  username?: string;
  role: string;
}

export interface ProjectWebsiteMeta {
  title?: string;
  description?: string;
  siteName?: string;
  faviconUrl?: string;
  imageUrl?: string;
  fetchedAt: string;
}

export interface ProjectRepoMeta {
  fullName: string;
  name: string;
  description?: string;
  avatarUrl?: string;
  stars?: number;
  language?: string;
  fetchedAt: string;
}

export interface PortfolioProject {
  id: string;
  ownerId: string;
  title: string;
  slug: string;
  description: string;
  caseStudy: string;
  coverImageUrl: string;
  mediaGallery: PortfolioMediaItem[];
  category: string;
  techTags: string[];
  websiteUrl: string;
  websiteMeta?: ProjectWebsiteMeta | null;
  repoUrl: string;
  repoMeta?: ProjectRepoMeta | null;
  status: PortfolioStatus;
  startDate: string;
  endDate: string;
  collaborators: PortfolioCollaborator[];
  credits: string;
  linkedPublicationIds: string[]; // links to Tressle ResourceItem IDs without duplicating data
  visibility: PortfolioVisibility;
  featured: boolean;
  pinned: boolean;
  archived: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export type BuiltInThemeId =
  | 'minimal'
  | 'professional'
  | 'creative'
  | 'editorial'
  | 'developer'
  | 'designer'
  | 'portfolio'
  | 'dark'
  | 'light'
  | 'monochrome';

export interface ProfileThemeTokens {
  id: string;
  name: string;
  builtIn: boolean;
  mode: 'dark' | 'light';
  canvasBg: string;
  surfaceBg: string;
  cardBg: string;
  borderColor: string;
  textPrimary: string;
  textMuted: string;
  accentColor: string;
  buttonBg: string;
  buttonText: string;
  fontHeading: string;
  fontBody: string;
  fontMono: string;
  cardRadiusPx: number;
  buttonRadiusPx: number;
  sectionGapPx: number;
  cardPaddingPx: number;
  shadowStyle: 'none' | 'subtle' | 'elevated';
}

export type ProfileWidgetType =
  | 'about'
  | 'featured-projects'
  | 'publications'
  | 'skills'
  | 'tech-stack'
  | 'badges'
  | 'statistics'
  | 'social-links'
  | 'github'
  | 'collections'
  | 'experience'
  | 'education'
  | 'testimonials'
  | 'availability'
  | 'activity'
  | 'timeline'
  | 'contact'
  | 'custom-text'
  | 'image-gallery'
  | 'video-showcase'
  | 'repository-showcase';

export interface WidgetStyleOverrides {
  backgroundColor?: string;
  textColor?: string;
  accentColor?: string;
  borderColor?: string;
  borderRadiusPx?: number;
  paddingPx?: number;
  alignment?: 'left' | 'center';
  cardVariant?: 'default' | 'bordered' | 'elevated' | 'glass' | 'minimal';
}

export interface ProfileWidgetConfig {
  id: string;
  type: ProfileWidgetType;
  title: string;
  visible: boolean;
  enabled: boolean;
  columnSpan: 1 | 2 | 3; // out of 3-column grid
  order: number;
  style: WidgetStyleOverrides;
  settings: Record<string, unknown>;
}

export interface ProfileLayoutSection {
  id: string;
  title: string;
  visible: boolean;
  order: number;
  columns: 1 | 2 | 3;
  paddingY: 'compact' | 'normal' | 'spacious';
  background: string;
  widgets: ProfileWidgetConfig[];
}

export type ProfileLayoutVariant = 'sidebar';

export interface ProfileLayoutSnapshot {
  id: string;
  name: string;
  layoutVariant?: ProfileLayoutVariant;
  themeId: string;
  themeTokens: ProfileThemeTokens;
  header: ProfileHeaderConfig;
  navigation: ProfileNavItem[];
  sections: ProfileLayoutSection[];
  customCss: string;
  updatedAt: string;
}

export interface ProfileVersionRecord {
  id: string;
  label: string;
  createdAt: string;
  snapshot: ProfileLayoutSnapshot;
}

export interface ProfileStudioDocument {
  draft: ProfileLayoutSnapshot;
  published: ProfileLayoutSnapshot;
  versions: ProfileVersionRecord[];
  savedLayouts: ProfileLayoutSnapshot[];
  customThemes: ProfileThemeTokens[];
  lastPublishedAt: string | null;
}

export type ExternalPlatform =
  | 'github'
  | 'gitlab'
  | 'linkedin'
  | 'x'
  | 'behance'
  | 'dribbble'
  | 'figma'
  | 'youtube'
  | 'website'
  | 'custom';

export interface ExternalIntegrationLink {
  id: string;
  platform: ExternalPlatform;
  label: string;
  handle: string;
  url: string;
  connected: boolean;
  visible: boolean;
  metadata?: {
    reposCount?: number;
    followers?: number;
    featuredRepo?: string;
    note?: string;
  };
}

export interface SkillEndorsement {
  id: string;
  targetUserId: string;
  skillId: string;
  endorserUserId: string;
  endorserName: string;
  endorserUsername: string;
  createdAt: string;
}

export type TestimonialStatus = 'pending' | 'approved' | 'hidden';

export interface TestimonialItem {
  id: string;
  targetUserId: string;
  authorUserId: string;
  authorName: string;
  authorUsername: string;
  authorTitle: string;
  authorAvatarUrl: string | null;
  relationship: string;
  text: string;
  status: TestimonialStatus;
  createdAt: string;
}

export interface DirectMessage {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  senderUsername: string;
  recipientId: string;
  body: string;
  kind: 'message' | 'collaboration-invite' | 'mention';
  projectRef?: string;
  createdAt: string;
  readAt: string | null;
}

export interface DirectMessageThread {
  id: string;
  participantIds: [string, string];
  participants: Array<{
    userId: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  }>;
  lastMessageAt: string;
  lastMessagePreview: string;
  unreadCount: number;
}

export interface CollaborationInvite {
  id: string;
  fromUserId: string;
  fromName: string;
  fromUsername: string;
  toUserId: string;
  projectTitle: string;
  roleProposed: string;
  message: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export type BadgeRarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary';
export type BadgeCategory = 'creator' | 'portfolio' | 'community' | 'identity' | 'milestone';

export interface BadgeDefinition {
  id: string;
  slug: string;
  name: string;
  description: string;
  rarity: BadgeRarity;
  category: BadgeCategory;
  iconName: string;
  targetCount: number;
  criteriaLabel: string;
}

export interface EarnedBadge {
  badgeId: string;
  unlockedAt: string;
  featured: boolean;
}

export interface BadgeProgressItem {
  definition: BadgeDefinition;
  unlocked: boolean;
  unlockedAt: string | null;
  featured: boolean;
  currentCount: number;
  percent: number;
}

export type ActivityCategory =
  | 'publication'
  | 'project'
  | 'collection'
  | 'badge'
  | 'milestone'
  | 'community'
  | 'social';

export interface ProfileActivityItem {
  id: string;
  userId: string;
  category: ActivityCategory;
  title: string;
  description: string;
  targetUrl?: string;
  isPublic: boolean;
  createdAt: string;
}

export interface PublicStatsDisplayConfig {
  showProfileViews: boolean;
  showUniqueVisitors: boolean;
  showFollowers: boolean;
  showPublicationsCount: boolean;
  showProjectCount: boolean;
  showTotalDownloads: boolean;
  showTotalLikes: boolean;
  showCollectionSaves: boolean;
}

export interface ProfileAnalyticsPoint {
  label: string;
  views: number;
  uniqueVisitors: number;
  downloads: number;
  likes: number;
}

export interface ProfileAnalyticsSummary {
  totalProfileViews: number;
  uniqueVisitors: number;
  followersCount: number;
  followingCount: number;
  publicationViews: number;
  publicationDownloads: number;
  publicationLikes: number;
  collectionSaves: number;
  trafficSources: Array<{ source: string; count: number }>;
  geographicSummary: Array<{ region: string; count: number }>;
  topItems: Array<{ id: string; title: string; kind: 'project' | 'publication'; views: number; downloads: number }>;
  seriesByPeriod: {
    daily: ProfileAnalyticsPoint[];
    weekly: ProfileAnalyticsPoint[];
    monthly: ProfileAnalyticsPoint[];
    yearly: ProfileAnalyticsPoint[];
  };
  publicStatsConfig: PublicStatsDisplayConfig;
}

export interface ProfileCollectionSummary {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  coverImageUrl: string;
  accentColor: string;
  visibility: 'public' | 'private';
  collaborative: boolean;
  collaboratorUsernames: string[];
  resourceIds: string[];
  savesCount: number;
  updatedAt: string;
}

export type PermissionScope = 'everyone' | 'followers' | 'none';
export type FriendRequestScope = 'everyone' | 'followers' | 'friends-of-friends' | 'none';
export type FriendStatus = 'none' | 'friends' | 'outgoing-pending' | 'incoming-pending';

export interface FriendRequestRecord {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
  updatedAt: string;
}

export interface SeoMetaConfig {
  customTitle: string;
  metaDescription: string;
  ogImageUrl: string;
  allowSearchIndexing: boolean;
}

export interface CustomDomainConfig {
  domain: string;
  verified: boolean;
  dnsTxtRecord: string;
  status: 'unconfigured' | 'pending-dns' | 'verified';
}

export interface ProfilePrivacySettings {
  profileVisibility: 'public' | 'private';
  showActivity: boolean;
  showFollowersList: boolean;
  showFollowingList: boolean;
  showFriendsList?: boolean;
  showCollections: boolean;
  showStats: boolean;
  showProjects: boolean;
  allowDirectMessages: PermissionScope;
  allowFriendRequests?: FriendRequestScope;
  autoAcceptMutualFriendRequests?: boolean;
  allowContactWidget: PermissionScope;
  allowMentions: PermissionScope;
  allowEndorsements: PermissionScope;
  allowTestimonials: PermissionScope;
  requireTestimonialApproval: boolean;
  seo: SeoMetaConfig;
  customDomain: CustomDomainConfig;
  activeActivityCategories: Record<ActivityCategory, boolean>;
}

export interface BlockedAccountRecord {
  userId: string;
  username: string;
  displayName: string;
  restrictedOnly: boolean;
  blockedAt: string;
}

export interface ProfileReportRecord {
  id: string;
  reporterUserId: string;
  targetUserId: string;
  targetUsername: string;
  reason: string;
  details: string;
  createdAt: string;
  status: 'submitted' | 'reviewed';
}

export interface CreatorSummaryCard {
  userId: string;
  username: string;
  displayUsername: string;
  displayName: string;
  avatarUrl: string | null;
  verified: boolean;
  professionalTitle: string;
  bio: string;
  location: string;
  status: ProfileStatusType;
  availabilityMode: AvailabilityMode;
  topSkills: string[];
  followersCount: number;
  projectsCount: number;
  featuredBadges: BadgeProgressItem[];
  isFollowing?: boolean;
  isMutual?: boolean;
}

export interface AuthorizedPublicProfile {
  profile: PublicProfileCore;
  identity: ProfessionalIdentity;
  publishedLayout: ProfileLayoutSnapshot;
  sanitizedCustomCss: string;
  projects: PortfolioProject[];
  integrations: ExternalIntegrationLink[];
  collections: ProfileCollectionSummary[];
  badges: BadgeProgressItem[];
  testimonials: TestimonialItem[];
  endorsementCounts: Record<string, { count: number; endorsedByViewer: boolean }>;
  activity: ProfileActivityItem[];
  publicStats: Partial<{
    profileViews: number;
    uniqueVisitors: number;
    followersCount: number;
    followingCount: number;
    publicationsCount: number;
    projectsCount: number;
    totalDownloads: number;
    totalLikes: number;
    collectionSaves: number;
  }>;
  social: {
    followersCount: number | null;
    followingCount: number | null;
    friendsCount?: number | null;
    isFollowing: boolean;
    followsViewer: boolean;
    isMutual: boolean;
    friendStatus?: FriendStatus;
    canAddFriend?: boolean;
    canMessage: boolean;
    canEndorse: boolean;
    canRecommend: boolean;
    viewerBlocked: boolean;
    viewerRestricted: boolean;
  };
  seo: SeoMetaConfig;
  customDomain: CustomDomainConfig;
  viewerIsOwner: boolean;
}

export interface OwnerProfileBundle {
  core: PublicProfileCore;
  identity: ProfessionalIdentity;
  studio: ProfileStudioDocument;
  projects: PortfolioProject[];
  integrations: ExternalIntegrationLink[];
  collections: ProfileCollectionSummary[];
  badges: BadgeProgressItem[];
  testimonials: TestimonialItem[];
  endorsementCounts: Record<string, { count: number; endorsedByViewer: boolean }>;
  activity: ProfileActivityItem[];
  analytics: ProfileAnalyticsSummary;
  privacy: ProfilePrivacySettings;
  followers: CreatorSummaryCard[];
  following: CreatorSummaryCard[];
  mutuals: CreatorSummaryCard[];
  threads: DirectMessageThread[];
  messagesByThread: Record<string, DirectMessage[]>;
  collaborationInvites: CollaborationInvite[];
  blockedUsers: BlockedAccountRecord[];
}
