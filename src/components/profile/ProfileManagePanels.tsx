import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  BarChart3,
  Briefcase,
  Check,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  GitBranch,
  Globe,
  GraduationCap,
  Inbox,
  Link2,
  Loader2,
  Mail,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Shield,
  Star,
  Trash2,
  Type,
  User,
  X,
} from 'lucide-react';
import {
  AVAILABILITY_MODE_OPTIONS,
  DISPLAY_NAME_FONTS,
  EXPERIENCE_LEVEL_OPTIONS,
  FRAMEWORKS_TECH_CATALOG,
  getDisplayNameFontFamily,
  PERMISSION_SCOPE_OPTIONS,
  PORTFOLIO_VISIBILITY_OPTIONS,
  PROFILE_STATUS_OPTIONS,
  PROGRAMMING_LANGUAGES_CATALOG,
  PROJECT_CATEGORIES_CATALOG,
  PROJECT_STATUS_OPTIONS,
  SKILL_CATEGORY_OPTIONS,
  SKILL_PROFICIENCY_OPTIONS,
  SOCIAL_PLATFORM_OPTIONS,
  SPECIALIZATIONS_CATALOG,
} from '../../data/techCatalog';
import { useProfiles } from '../../contexts/ProfileContext';
import type { ResourceItem } from '../../types/library';
import type {
  ActivityCategory,
  AvailabilityMode,
  DisplayNameFontId,
  EducationEntry,
  EmploymentEntry,
  ExperienceLevel,
  ExternalIntegrationLink,
  ExternalPlatform,
  MobileAvatarPosition,
  OwnerProfileBundle,
  PermissionScope,
  PortfolioProject,
  PortfolioStatus,
  PortfolioVisibility,
  ProfileCollectionSummary,
  ProfileLayoutSnapshot,
  ProfileStatusType,
  ProjectRepoMeta,
  ProjectWebsiteMeta,
  SkillCategory,
  SkillItem,
  SkillProficiency,
} from '../../types/profile';
import { sanitizeHttpUrl } from '../../utils/profileSanitizer';
import { CustomDropdown, CustomMultiSelect } from './CustomDropdown';
import { ImageUploadField } from './ImageUploadField';
import { MobileAvatarPositioner } from './MobileAvatarPositioner';
import { TagInput } from './TagInput';

const FIELD_CLS =
  'h-9 w-full rounded-lg border border-[#202020] bg-[#0A0A0A] px-3 text-[13px] text-white placeholder:text-[#71717A] focus:border-[#2563EB] focus:outline-none';
const TEXTAREA_CLS =
  'w-full rounded-lg border border-[#202020] bg-[#0A0A0A] p-3 text-[13px] text-white placeholder:text-[#71717A] focus:border-[#2563EB] focus:outline-none';
const LABEL_CLS = 'mb-1.5 block text-[11.5px] font-medium text-[#A1A1AA]';
const SECTION_HEAD_CLS =
  "font-['Space_Grotesk',sans-serif] text-[13px] font-semibold tracking-tight text-white";

const USERNAME_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

function formatCooldownRemaining(lastChangedIso?: string | null): {
  locked: boolean;
  label: string;
} {
  if (!lastChangedIso) return { locked: false, label: 'Available to change' };
  const lastMs = new Date(lastChangedIso).getTime();
  if (!Number.isFinite(lastMs)) return { locked: false, label: 'Available to change' };
  const elapsed = Date.now() - lastMs;
  if (elapsed >= USERNAME_COOLDOWN_MS) return { locked: false, label: 'Available to change' };
  const remainingMs = USERNAME_COOLDOWN_MS - elapsed;
  const days = Math.floor(remainingMs / (24 * 60 * 60 * 1000));
  const hours = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)));
  if (days >= 1) {
    return {
      locked: true,
      label: `Next change available in ${days} day${days === 1 ? '' : 's'}`,
    };
  }
  return {
    locked: true,
    label: `Next change available in ${hours} hour${hours === 1 ? '' : 's'}`,
  };
}

function FaviconBadge({ url, alt }: { url?: string; alt: string }) {
  const [broken, setBroken] = useState(false);
  if (!url || broken) return null;
  const safe = sanitizeHttpUrl(url);
  if (!safe) return null;
  return (
    <img
      src={safe}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className="h-4 w-4 shrink-0 rounded-sm object-contain"
    />
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. UNIFIED SINGLE-PAGE PROFILE CUSTOMIZATION
   (Identity, Uploads, Mobile Picture Drag Position, Display Name Typography,
    Social Links, Specializations, Languages, Frameworks & Tech, Section Order)
   ═══════════════════════════════════════════════════════════════════════════ */
export function DrawerInfoPanel({
  bundle,
  draft,
  onCommitDraft,
  onSaved,
  onNotify,
}: {
  bundle: OwnerProfileBundle;
  draft: ProfileLayoutSnapshot;
  onCommitDraft: (updater: (prev: ProfileLayoutSnapshot) => ProfileLayoutSnapshot) => void;
  onSaved: () => void;
  onNotify: (msg: string) => void;
}) {
  const profiles = useProfiles();
  const [saving, setSaving] = useState(false);
  const [usernameError, setUsernameError] = useState<string | null>(null);

  // Section A: Identity
  const [displayName, setDisplayName] = useState(bundle.core.displayName);
  const [username, setUsername] = useState(bundle.core.displayUsername);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(bundle.core.avatarUrl);
  const [bannerImageUrl, setBannerImageUrl] = useState<string | null>(
    bundle.core.header.bannerImageUrl
  );
  const [title, setTitle] = useState(bundle.core.professionalTitle);
  const [bio, setBio] = useState(bundle.core.bio);
  const [location, setLocation] = useState(bundle.core.location);
  const [organization, setOrganization] = useState(bundle.core.organizationAffiliation);
  const [website, setWebsite] = useState(bundle.core.website);
  const [status, setStatus] = useState<ProfileStatusType>(bundle.core.status);
  const [statusMessage, setStatusMessage] = useState(bundle.core.statusMessage);

  // Section B: Mobile Avatar Positioning (Desktop is ALWAYS left)
  const [mobileAvatarPosition, setMobileAvatarPosition] = useState<MobileAvatarPosition>(
    bundle.core.mobileAvatarPosition ?? 'left'
  );

  // Section C: Display Name Typography
  const [displayNameFont, setDisplayNameFont] = useState<DisplayNameFontId>(
    bundle.core.displayNameFont ?? 'space-grotesk'
  );

  // Section D, E, F: Specializations, Programming Languages, Frameworks & Tech
  const [specializations, setSpecializations] = useState<string[]>(
    bundle.identity.specializations
  );
  const [programmingLanguages, setProgrammingLanguages] = useState<string[]>(
    bundle.identity.programmingLanguages
  );
  const [frameworksAndTech, setFrameworksAndTech] = useState<string[]>(
    bundle.identity.frameworksAndTech
  );

  // Preserved Identity & Collaboration fields (NO Availability Headline, NO Spoken Languages)
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    bundle.identity.experienceLevel
  );
  const [interests, setInterests] = useState<string[]>(bundle.identity.interests);
  const [availabilityMode, setAvailabilityMode] = useState<AvailabilityMode>(
    bundle.identity.availability.mode
  );
  const [responseTime, setResponseTime] = useState(bundle.identity.availability.responseTime);
  const [engagementTypes, setEngagementTypes] = useState<string[]>(
    bundle.identity.availability.engagementTypes
  );

  // Social Links (edited inline inside Identity)
  const [links, setLinks] = useState<ExternalIntegrationLink[]>(bundle.integrations);
  const [newPlatform, setNewPlatform] = useState<ExternalPlatform>('github');
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');

  useEffect(() => {
    setDisplayName(bundle.core.displayName);
    setUsername(bundle.core.displayUsername);
    setAvatarUrl(bundle.core.avatarUrl);
    setBannerImageUrl(bundle.core.header.bannerImageUrl);
    setTitle(bundle.core.professionalTitle);
    setBio(bundle.core.bio);
    setLocation(bundle.core.location);
    setOrganization(bundle.core.organizationAffiliation);
    setWebsite(bundle.core.website);
    setStatus(bundle.core.status);
    setStatusMessage(bundle.core.statusMessage);
    setMobileAvatarPosition(bundle.core.mobileAvatarPosition ?? 'left');
    setDisplayNameFont(bundle.core.displayNameFont ?? 'space-grotesk');
    setSpecializations(bundle.identity.specializations);
    setProgrammingLanguages(bundle.identity.programmingLanguages);
    setFrameworksAndTech(bundle.identity.frameworksAndTech);
    setExperienceLevel(bundle.identity.experienceLevel);
    setInterests(bundle.identity.interests);
    setAvailabilityMode(bundle.identity.availability.mode);
    setResponseTime(bundle.identity.availability.responseTime);
    setEngagementTypes(bundle.identity.availability.engagementTypes);
    setLinks(bundle.integrations);
  }, [bundle]);

  const cooldown = formatCooldownRemaining(bundle.core.lastUsernameChangedAt);

  const handleSaveAll = async () => {
    setSaving(true);
    setUsernameError(null);

    const coreRes = await profiles.updateCoreProfile({
      displayName,
      username,
      displayNameFont,
      mobileAvatarPosition,
      avatarUrl,
      professionalTitle: title,
      bio,
      location,
      organizationAffiliation: organization,
      website,
      status,
      statusMessage,
      header: {
        ...bundle.core.header,
        bannerImageUrl,
        visibility: draft.header.visibility,
      },
      navigation: draft.navigation,
    });

    if (!coreRes.ok) {
      setSaving(false);
      if (coreRes.status === 429) {
        setUsernameError(coreRes.error);
      }
      onNotify(coreRes.error);
      return;
    }

    const idRes = await profiles.updateIdentity({
      title,
      specializations,
      programmingLanguages,
      frameworksAndTech,
      experienceLevel,
      interests,
      availability: {
        ...bundle.identity.availability,
        mode: availabilityMode,
        headline: '',
        responseTime,
        engagementTypes,
      },
    });

    if (!idRes.ok) {
      setSaving(false);
      onNotify(idRes.error);
      return;
    }

    await profiles.updateIntegrations(links);
    await profiles.publishStudioLayout('Profile settings update', {
      ...draft,
      header: {
        ...draft.header,
        bannerImageUrl,
      },
    });

    setSaving(false);
    onSaved();
    onNotify('Profile saved');
  };

  const handleAddSocialLink = () => {
    const cleanUrl = sanitizeHttpUrl(newLinkUrl);
    if (!cleanUrl) {
      onNotify('Enter a valid URL (https://…)');
      return;
    }
    const platformLabel =
      SOCIAL_PLATFORM_OPTIONS.find((p) => p.value === newPlatform)?.label ?? newPlatform;
    const nextItem: ExternalIntegrationLink = {
      id: `lnk-${Date.now()}`,
      platform: newPlatform,
      label: newLinkLabel.trim() || platformLabel,
      handle: cleanUrl.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''),
      url: cleanUrl,
      connected: true,
      visible: true,
    };
    setLinks((prev) => [...prev, nextItem]);
    setNewLinkLabel('');
    setNewLinkUrl('');
  };

  const moveNavOrder = (idx: number, dir: -1 | 1) => {
    onCommitDraft((prev) => {
      const sorted = [...prev.navigation].sort((a, b) => a.order - b.order);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= sorted.length) return prev;
      const tmp = sorted[idx];
      sorted[idx] = sorted[nextIdx];
      sorted[nextIdx] = tmp;
      return { ...prev, navigation: sorted.map((n, i) => ({ ...n, order: i })) };
    });
  };

  const moveSectionOrder = (idx: number, dir: -1 | 1) => {
    onCommitDraft((prev) => {
      const sorted = [...prev.sections].sort((a, b) => a.order - b.order);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= sorted.length) return prev;
      const tmp = sorted[idx];
      sorted[idx] = sorted[nextIdx];
      sorted[nextIdx] = tmp;
      return { ...prev, sections: sorted.map((s, i) => ({ ...s, order: i })) };
    });
  };

  const fontDropdownOptions = DISPLAY_NAME_FONTS.map((f) => ({
    value: f.id,
    label: f.label,
    description: f.category,
    previewStyle: { fontFamily: f.fontFamily },
  }));

  return (
    <div className="space-y-7 text-[12.5px]">
      {/* Sticky Top Save Bar */}
      <div className="sticky -top-4 z-20 -mx-4 flex items-center justify-between border-b border-[#202020] bg-[#000000]/95 px-4 py-2.5 backdrop-blur-sm">
        <span className="text-[11.5px] text-[#71717A]">All profile settings in one place</span>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveAll}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>

      {/* ── A. PROFILE IDENTITY ── */}
      <section className="space-y-4">
        <div className="border-b border-[#202020] pb-2">
          <h3 className={SECTION_HEAD_CLS}>Profile Identity</h3>
          <p className="mt-0.5 text-[11px] text-[#71717A]">
            Your core public details, images, and links.
          </p>
        </div>

        {/* Profile Picture & Banner Device Uploads */}
        <ImageUploadField
          label="Profile Picture"
          value={avatarUrl}
          variant="avatar"
          onUpload={profiles.uploadProfileImage}
          onChangeUrl={(url) => setAvatarUrl(url)}
          onNotify={onNotify}
        />

        <ImageUploadField
          label="Banner"
          value={bannerImageUrl}
          variant="banner"
          onUpload={profiles.uploadProfileImage}
          onChangeUrl={(url) => {
            setBannerImageUrl(url);
            onCommitDraft((p) => ({ ...p, header: { ...p.header, bannerImageUrl: url } }));
          }}
          onNotify={onNotify}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={LABEL_CLS}>Display Name</label>
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
              className={FIELD_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Username (/@{username || 'handle'})</label>
            <input
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setUsernameError(null);
              }}
              placeholder="username"
              className={`${FIELD_CLS} font-mono`}
            />
          </div>
        </div>

        {/* 7-day Username Cooldown Notice */}
        <div
          className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-[11.5px] ${
            usernameError
              ? 'border-red-500/40 bg-red-500/10 text-red-200'
              : cooldown.locked
              ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
              : 'border-[#202020] bg-[#0A0A0A] text-[#A1A1AA]'
          }`}
        >
          <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {usernameError ||
              `${cooldown.label}. Usernames can only be changed once every 7 days.`}
          </span>
        </div>

        <div>
          <label className={LABEL_CLS}>Profile Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Product Designer & Frontend Engineer"
            className={FIELD_CLS}
          />
        </div>

        <div>
          <label className={LABEL_CLS}>Biography</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Share a concise overview of what you build and focus on."
            className={TEXTAREA_CLS}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={LABEL_CLS}>Location</label>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City, Country"
              className={FIELD_CLS}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Organization</label>
            <input
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder="Company or studio"
              className={FIELD_CLS}
            />
          </div>
        </div>

        <div>
          <label className={LABEL_CLS}>Website</label>
          <input
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder="https://yourdomain.com"
            className={FIELD_CLS}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <CustomDropdown
            label="Profile Status"
            value={status}
            options={PROFILE_STATUS_OPTIONS}
            onChange={(val) => setStatus(val)}
          />
          <div>
            <label className={LABEL_CLS}>Status Message</label>
            <input
              value={statusMessage}
              onChange={(e) => setStatusMessage(e.target.value)}
              placeholder="Short note (optional)"
              className={FIELD_CLS}
            />
          </div>
        </div>

        {/* Verified Badge Status */}
        <div className="flex items-center justify-between rounded-lg border border-[#202020] bg-[#0A0A0A] px-3 py-2.5">
          <div className="flex items-center gap-2">
            <BadgeCheck
              className={`h-4 w-4 ${bundle.core.verified ? 'text-[#2563EB]' : 'text-[#52525B]'}`}
            />
            <div>
              <div className="text-[12px] font-medium text-white">Verified Badge</div>
              <div className="text-[10.5px] text-[#71717A]">
                {bundle.core.verified ? 'Your profile is verified' : 'Not yet verified'}
              </div>
            </div>
          </div>
          {bundle.core.verified && (
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-[#A1A1AA]">
              <span>Show</span>
              <input
                type="checkbox"
                checked={draft.header.visibility.verifiedBadge}
                onChange={(e) =>
                  onCommitDraft((p) => ({
                    ...p,
                    header: {
                      ...p.header,
                      visibility: { ...p.header.visibility, verifiedBadge: e.target.checked },
                    },
                  }))
                }
                className="pendiv-checkbox-input"
              />
            </label>
          )}
        </div>

        {/* Social Links */}
        <div className="space-y-2.5 pt-1">
          <div className="text-[11.5px] font-medium text-[#A1A1AA]">Social Links</div>
          <div className="space-y-2">
            <div className="grid grid-cols-[120px_1fr] gap-2">
              <CustomDropdown
                compact
                ariaLabel="Social platform"
                value={newPlatform}
                options={SOCIAL_PLATFORM_OPTIONS}
                onChange={(v) => setNewPlatform(v)}
              />
              <input
                value={newLinkLabel}
                onChange={(e) => setNewLinkLabel(e.target.value)}
                placeholder="Label (optional)"
                className="h-8 rounded-lg border border-[#202020] bg-[#0A0A0A] px-2.5 text-[12px] text-white placeholder:text-[#71717A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <input
                value={newLinkUrl}
                onChange={(e) => setNewLinkUrl(e.target.value)}
                placeholder="https://github.com/username"
                className="h-8 flex-1 rounded-lg border border-[#202020] bg-[#0A0A0A] px-2.5 text-[12px] text-white placeholder:text-[#71717A] focus:border-[#2563EB] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddSocialLink}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#202020] bg-[#0A0A0A] px-3 text-[12px] font-medium text-white hover:border-[#343434]"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </div>

          {links.length > 0 && (
            <div className="space-y-1.5">
              {links.map((lnk) => (
                <div
                  key={lnk.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#202020] bg-[#0A0A0A] px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-medium text-white">{lnk.label}</div>
                    <div className="truncate font-mono text-[10.5px] text-[#71717A]">{lnk.url}</div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Toggle ${lnk.label} visibility`}
                    onClick={() =>
                      setLinks((prev) =>
                        prev.map((item) =>
                          item.id === lnk.id ? { ...item, visible: !item.visible } : item
                        )
                      )
                    }
                    className="p-1 text-[#71717A] hover:text-white"
                  >
                    {lnk.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${lnk.label}`}
                    onClick={() => setLinks((prev) => prev.filter((item) => item.id !== lnk.id))}
                    className="p-1 text-[#71717A] hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── B. PROFILE PICTURE POSITIONING (MOBILE ONLY) ── */}
      <section className="space-y-3 border-t border-[#202020] pt-5">
        <div className="border-b border-[#202020] pb-2">
          <h3 className={SECTION_HEAD_CLS}>Profile Picture Positioning</h3>
          <p className="mt-0.5 text-[11px] text-[#71717A]">
            Desktop is locked to the left. Adjust placement for mobile visitors below.
          </p>
        </div>
        <MobileAvatarPositioner
          position={mobileAvatarPosition}
          avatarUrl={avatarUrl}
          displayName={displayName}
          onChange={(pos) => setMobileAvatarPosition(pos)}
        />
      </section>

      {/* ── C. DISPLAY NAME TYPOGRAPHY ── */}
      <section className="space-y-3 border-t border-[#202020] pt-5">
        <div className="border-b border-[#202020] pb-2">
          <h3 className={SECTION_HEAD_CLS}>Display Name Typography</h3>
          <p className="mt-0.5 text-[11px] text-[#71717A]">
            Choose a typeface for your public profile display name.
          </p>
        </div>

        <CustomDropdown
          label="Display Name Font"
          value={displayNameFont}
          options={fontDropdownOptions}
          searchable
          searchPlaceholder="Search fonts…"
          onChange={(val) => setDisplayNameFont(val)}
        />

        <div className="rounded-lg border border-[#202020] bg-[#0A0A0A] px-4 py-3.5">
          <div className="mb-1 flex items-center gap-1.5 text-[10.5px] uppercase tracking-[0.06em] text-[#71717A]">
            <Type className="h-3 w-3 text-[#2563EB]" />
            Live Preview
          </div>
          <div
            className="truncate text-[24px] font-semibold leading-tight tracking-[-0.02em] text-white"
            style={{ fontFamily: getDisplayNameFontFamily(displayNameFont) }}
          >
            {displayName || `@${username || 'yourname'}`}
          </div>
        </div>
      </section>

      {/* ── D. SPECIALIZATIONS ── */}
      <section className="space-y-3 border-t border-[#202020] pt-5">
        <div className="border-b border-[#202020] pb-2">
          <h3 className={SECTION_HEAD_CLS}>Specializations</h3>
          <p className="mt-0.5 text-[11px] text-[#71717A]">
            Select the disciplines and focus areas you specialize in.
          </p>
        </div>
        <CustomMultiSelect
          values={specializations}
          options={SPECIALIZATIONS_CATALOG}
          onChange={setSpecializations}
          placeholder="Select specializations…"
          searchPlaceholder="Search specializations…"
        />
      </section>

      {/* ── E. PROGRAMMING LANGUAGES ── */}
      <section className="space-y-3 border-t border-[#202020] pt-5">
        <div className="border-b border-[#202020] pb-2">
          <h3 className={SECTION_HEAD_CLS}>Programming Languages</h3>
          <p className="mt-0.5 text-[11px] text-[#71717A]">
            Add the languages you work with regularly.
          </p>
        </div>
        <CustomMultiSelect
          values={programmingLanguages}
          options={PROGRAMMING_LANGUAGES_CATALOG}
          onChange={setProgrammingLanguages}
          placeholder="Select programming languages…"
          searchPlaceholder="Search HTML, TypeScript, Python, Rust…"
        />
      </section>

      {/* ── F. FRAMEWORKS & TECHNOLOGIES ── */}
      <section className="space-y-3 border-t border-[#202020] pt-5">
        <div className="border-b border-[#202020] pb-2">
          <h3 className={SECTION_HEAD_CLS}>Frameworks &amp; Technologies</h3>
          <p className="mt-0.5 text-[11px] text-[#71717A]">
            Frontend, backend, mobile, databases, cloud, and DevOps tools.
          </p>
        </div>
        <CustomMultiSelect
          values={frameworksAndTech}
          options={FRAMEWORKS_TECH_CATALOG}
          onChange={setFrameworksAndTech}
          placeholder="Select frameworks & technologies…"
          searchPlaceholder="Search React, Node.js, Docker, AWS…"
        />
      </section>

      {/* ── PRESERVED: EXPERIENCE & COLLABORATION (NO Availability Headline, NO Spoken Languages) ── */}
      <section className="space-y-3 border-t border-[#202020] pt-5">
        <div className="border-b border-[#202020] pb-2">
          <h3 className={SECTION_HEAD_CLS}>Experience &amp; Collaboration</h3>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <CustomDropdown
            label="Experience Level"
            value={experienceLevel}
            options={EXPERIENCE_LEVEL_OPTIONS}
            onChange={(val) => setExperienceLevel(val)}
          />
          <CustomDropdown
            label="Collaboration Mode"
            value={availabilityMode}
            options={AVAILABILITY_MODE_OPTIONS}
            onChange={(val) => setAvailabilityMode(val)}
          />
        </div>
        <div>
          <label className={LABEL_CLS}>Response Time</label>
          <input
            value={responseTime}
            onChange={(e) => setResponseTime(e.target.value)}
            placeholder="e.g. Within 24 hours"
            className={FIELD_CLS}
          />
        </div>
        <TagInput
          label="Engagement Types"
          tags={engagementTypes}
          onChange={setEngagementTypes}
          placeholder="e.g. Consulting, Contract, Advisory"
          maxTags={8}
        />
        <TagInput
          label="Interests / Focus Areas"
          tags={interests}
          onChange={setInterests}
          placeholder="e.g. Tooling, Design-Systems, AI"
          maxTags={10}
        />
      </section>

      {/* ── PRESERVED: SECTIONS & NAVIGATION VISIBILITY ── */}
      <section className="space-y-4 border-t border-[#202020] pt-5">
        <div className="border-b border-[#202020] pb-2">
          <h3 className={SECTION_HEAD_CLS}>Visible Elements &amp; Navigation</h3>
          <p className="mt-0.5 text-[11px] text-[#71717A]">
            Reorder or toggle navigation tabs and profile sections.
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11.5px] font-medium text-[#A1A1AA]">Navigation Tabs</div>
          {[...draft.navigation]
            .sort((a, b) => a.order - b.order)
            .map((nav, idx) => (
              <div
                key={nav.key}
                className="flex items-center gap-2 rounded-lg border border-[#202020] bg-[#0A0A0A] px-2.5 py-1.5"
              >
                <input
                  value={nav.label}
                  onChange={(e) =>
                    onCommitDraft((prev) => ({
                      ...prev,
                      navigation: prev.navigation.map((n) =>
                        n.key === nav.key ? { ...n, label: e.target.value } : n
                      ),
                    }))
                  }
                  className="min-w-0 flex-1 bg-transparent text-[12px] text-white outline-none"
                />
                <button
                  type="button"
                  disabled={idx === 0}
                  aria-label={`Move ${nav.label} up`}
                  onClick={() => moveNavOrder(idx, -1)}
                  className="text-[#71717A] hover:text-white disabled:opacity-25"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === draft.navigation.length - 1}
                  aria-label={`Move ${nav.label} down`}
                  onClick={() => moveNavOrder(idx, 1)}
                  className="text-[#71717A] hover:text-white disabled:opacity-25"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <input
                  type="checkbox"
                  checked={nav.visible}
                  onChange={(e) =>
                    onCommitDraft((prev) => ({
                      ...prev,
                      navigation: prev.navigation.map((n) =>
                        n.key === nav.key ? { ...n, visible: e.target.checked } : n
                      ),
                    }))
                  }
                  className="pendiv-checkbox-input"
                />
              </div>
            ))}
        </div>

        <div className="space-y-1.5">
          <div className="text-[11.5px] font-medium text-[#A1A1AA]">Overview Sections</div>
          {[...draft.sections]
            .sort((a, b) => a.order - b.order)
            .map((sec, idx) => (
              <div
                key={sec.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#202020] bg-[#0A0A0A] px-2.5 py-1.5"
              >
                <span className="truncate text-[12px] text-white">{sec.title}</span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    aria-label={`Move ${sec.title} up`}
                    onClick={() => moveSectionOrder(idx, -1)}
                    className="text-[#71717A] hover:text-white disabled:opacity-25"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === draft.sections.length - 1}
                    aria-label={`Move ${sec.title} down`}
                    onClick={() => moveSectionOrder(idx, 1)}
                    className="text-[#71717A] hover:text-white disabled:opacity-25"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="checkbox"
                    checked={sec.visible}
                    onChange={(e) =>
                      onCommitDraft((p) => ({
                        ...p,
                        sections: p.sections.map((s) =>
                          s.id === sec.id ? { ...s, visible: e.target.checked } : s
                        ),
                      }))
                    }
                    className="pendiv-checkbox-input"
                  />
                </div>
              </div>
            ))}
        </div>

        <div className="space-y-1.5">
          <div className="text-[11.5px] font-medium text-[#A1A1AA]">Profile Element Visibility</div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              Object.keys(draft.header.visibility) as Array<keyof typeof draft.header.visibility>
            ).map((key) => (
              <label
                key={key}
                className="flex cursor-pointer items-center justify-between rounded-md border border-[#202020] bg-[#0A0A0A] px-2.5 py-1.5 text-[11px] capitalize text-[#D4D4D8]"
              >
                <span className="truncate">{key.replace(/([A-Z])/g, ' $1')}</span>
                <input
                  type="checkbox"
                  checked={draft.header.visibility[key]}
                  onChange={(e) =>
                    onCommitDraft((p) => ({
                      ...p,
                      header: {
                        ...p.header,
                        visibility: { ...p.header.visibility, [key]: e.target.checked },
                      },
                    }))
                  }
                  className="pendiv-checkbox-input"
                />
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom Save Button */}
      <button
        type="button"
        disabled={saving}
        onClick={handleSaveAll}
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
        {saving ? 'Saving Profile…' : 'Save Profile Changes'}
      </button>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. SEPARATE WORK PAGE
   (Project Create & Edit with Custom Dropdowns, Real Website OG & GitHub Metadata,
    Device Banner Upload, Interactive TagInput, plus preserved Skills / Career / Collections)
   ═══════════════════════════════════════════════════════════════════════════ */
export function DrawerWorkPanel({
  bundle,
  allResources,
  onSaved,
  onNotify,
}: {
  bundle: OwnerProfileBundle;
  allResources: ResourceItem[];
  onSaved: () => void;
  onNotify: (msg: string) => void;
}) {
  const profiles = useProfiles();
  const [sub, setSub] = useState<'projects' | 'skills' | 'career' | 'collections'>('projects');

  // Project create/edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [projTitle, setProjTitle] = useState('');
  const [projCategory, setProjCategory] = useState('Web Application');
  const [projStatus, setProjStatus] = useState<PortfolioStatus>('Released');
  const [projDescription, setProjDescription] = useState('');
  const [projWebsiteUrl, setProjWebsiteUrl] = useState('');
  const [projWebsiteMeta, setProjWebsiteMeta] = useState<ProjectWebsiteMeta | null>(null);
  const [fetchingWebMeta, setFetchingWebMeta] = useState(false);
  const [webMetaError, setWebMetaError] = useState<string | null>(null);

  const [projRepoUrl, setProjRepoUrl] = useState('');
  const [projRepoMeta, setProjRepoMeta] = useState<ProjectRepoMeta | null>(null);
  const [fetchingRepoMeta, setFetchingRepoMeta] = useState(false);
  const [repoMetaError, setRepoMetaError] = useState<string | null>(null);

  const [projBannerUrl, setProjBannerUrl] = useState<string | null>(null);
  const [projTags, setProjTags] = useState<string[]>([]);
  const [projVisibility, setProjVisibility] = useState<PortfolioVisibility>('public');
  const [projLinkedPubIds, setProjLinkedPubIds] = useState<string[]>([]);
  const [projSubmitting, setProjSubmitting] = useState(false);

  // Skills state
  const [skills, setSkills] = useState<SkillItem[]>(bundle.identity.skills);
  const [skillName, setSkillName] = useState('');
  const [skillCat, setSkillCat] = useState<SkillCategory>('technical');
  const [skillProf, setSkillProf] = useState<SkillProficiency>('Advanced');

  // Career state
  const [employment, setEmployment] = useState<EmploymentEntry[]>(bundle.identity.employmentHistory);
  const [education, setEducation] = useState<EducationEntry[]>(bundle.identity.education);
  const [empOrg, setEmpOrg] = useState('');
  const [empRole, setEmpRole] = useState('');
  const [empStart, setEmpStart] = useState('');
  const [eduInst, setEduInst] = useState('');
  const [eduDegree, setEduDegree] = useState('');
  const [eduField, setEduField] = useState('');

  // Collections state
  const [collections, setCollections] = useState<ProfileCollectionSummary[]>(bundle.collections);
  const [colName, setColName] = useState('');
  const [colDesc, setColDesc] = useState('');

  useEffect(() => {
    setSkills(bundle.identity.skills);
    setEmployment(bundle.identity.employmentHistory);
    setEducation(bundle.identity.education);
    setCollections(bundle.collections);
  }, [bundle]);

  const resetProjectForm = () => {
    setEditingId(null);
    setProjTitle('');
    setProjCategory('Web Application');
    setProjStatus('Released');
    setProjDescription('');
    setProjWebsiteUrl('');
    setProjWebsiteMeta(null);
    setWebMetaError(null);
    setProjRepoUrl('');
    setProjRepoMeta(null);
    setRepoMetaError(null);
    setProjBannerUrl(null);
    setProjTags([]);
    setProjVisibility('public');
    setProjLinkedPubIds([]);
  };

  const loadProjectIntoForm = (p: PortfolioProject) => {
    setEditingId(p.id);
    setProjTitle(p.title);
    setProjCategory(p.category || 'Web Application');
    setProjStatus(p.status);
    setProjDescription(p.description || '');
    setProjWebsiteUrl(p.websiteUrl || '');
    setProjWebsiteMeta(p.websiteMeta ?? null);
    setWebMetaError(null);
    setProjRepoUrl(p.repoUrl || '');
    setProjRepoMeta(p.repoMeta ?? null);
    setRepoMetaError(null);
    setProjBannerUrl(p.coverImageUrl || null);
    setProjTags(p.techTags ?? []);
    setProjVisibility(p.visibility || 'public');
    setProjLinkedPubIds(p.linkedPublicationIds ?? []);
  };

  const handleFetchWebsiteMeta = async (rawUrl?: string) => {
    const target = (rawUrl ?? projWebsiteUrl).trim();
    if (!target) {
      setProjWebsiteMeta(null);
      setWebMetaError(null);
      return;
    }
    setFetchingWebMeta(true);
    setWebMetaError(null);
    const res = await profiles.fetchWebsiteMetadata(target);
    setFetchingWebMeta(false);
    if (!res.ok) {
      setProjWebsiteMeta(null);
      setWebMetaError(res.error);
      return;
    }
    setProjWebsiteMeta(res.meta);
  };

  const handleFetchRepoMeta = async (rawUrl?: string) => {
    const target = (rawUrl ?? projRepoUrl).trim();
    if (!target) {
      setProjRepoMeta(null);
      setRepoMetaError(null);
      return;
    }
    setFetchingRepoMeta(true);
    setRepoMetaError(null);
    const res = await profiles.fetchGitHubRepoMetadata(target);
    setFetchingRepoMeta(false);
    if (!res.ok) {
      setProjRepoMeta(null);
      setRepoMetaError(res.error);
      return;
    }
    setProjRepoMeta(res.meta);
    setProjRepoUrl(res.canonicalUrl);
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (projTitle.trim().length < 2) {
      onNotify('Enter a project title (at least 2 characters)');
      return;
    }
    setProjSubmitting(true);

    let finalWebMeta = projWebsiteMeta;
    let finalRepoMeta = projRepoMeta;
    let finalRepoUrl = projRepoUrl.trim();

    if (projWebsiteUrl.trim() && !finalWebMeta) {
      const webRes = await profiles.fetchWebsiteMetadata(projWebsiteUrl.trim());
      if (webRes.ok) finalWebMeta = webRes.meta;
    }
    if (finalRepoUrl && !finalRepoMeta) {
      const repoRes = await profiles.fetchGitHubRepoMetadata(finalRepoUrl);
      if (repoRes.ok) {
        finalRepoMeta = repoRes.meta;
        finalRepoUrl = repoRes.canonicalUrl;
      }
    }

    const payload: Partial<PortfolioProject> = {
      title: projTitle.trim(),
      category: projCategory,
      status: projStatus,
      description: projDescription.trim(),
      websiteUrl: projWebsiteUrl.trim(),
      websiteMeta: projWebsiteUrl.trim() ? finalWebMeta : null,
      repoUrl: finalRepoUrl,
      repoMeta: finalRepoUrl ? finalRepoMeta : null,
      coverImageUrl: projBannerUrl ?? '',
      techTags: projTags,
      visibility: projVisibility,
      linkedPublicationIds: projLinkedPubIds,
    };

    const res = editingId
      ? await profiles.updateProject(editingId, payload)
      : await profiles.createProject(payload);

    setProjSubmitting(false);
    if (!res.ok) {
      onNotify(res.error);
      return;
    }
    resetProjectForm();
    onSaved();
    onNotify(editingId ? 'Project updated' : 'Project added');
  };

  const moveProject = async (idx: number, dir: -1 | 1) => {
    const sorted = [...bundle.projects].sort((a, b) => a.order - b.order);
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= sorted.length) return;
    const tmp = sorted[idx];
    sorted[idx] = sorted[targetIdx];
    sorted[targetIdx] = tmp;
    await profiles.reorderProjects(sorted.map((p) => p.id));
    onSaved();
  };

  const categoryOptionsWithExisting = PROJECT_CATEGORIES_CATALOG.some(
    (c) => c.value === projCategory
  )
    ? PROJECT_CATEGORIES_CATALOG
    : [{ value: projCategory, label: projCategory, category: 'Custom' }, ...PROJECT_CATEGORIES_CATALOG];

  return (
    <div className="space-y-5 text-[12.5px]">
      {/* Sub-navigation within Work page */}
      <div className="grid grid-cols-4 gap-1 rounded-lg border border-[#202020] bg-[#0A0A0A] p-1">
        {(
          [
            ['projects', 'Projects'],
            ['skills', 'Skills'],
            ['career', 'Career'],
            ['collections', 'Lists'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSub(key)}
            className={`rounded-md py-1.5 text-[11.5px] font-medium transition-colors ${
              sub === key ? 'bg-[#2563EB] text-white' : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── PROJECTS (CREATE & EDIT) ── */}
      {sub === 'projects' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveProject}
            className="space-y-4 rounded-xl border border-[#202020] bg-[#0A0A0A]/60 p-4"
          >
            <div className="flex items-center justify-between border-b border-[#202020] pb-2.5">
              <div className="flex items-center gap-1.5">
                <FolderKanban className="h-4 w-4 text-[#2563EB]" />
                <h3 className={SECTION_HEAD_CLS}>
                  {editingId ? 'Edit Project' : 'New Project'}
                </h3>
              </div>
              {editingId && (
                <button
                  type="button"
                  onClick={resetProjectForm}
                  className="inline-flex items-center gap-1 text-[11px] text-[#A1A1AA] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" /> Cancel Edit
                </button>
              )}
            </div>

            {/* Project Title */}
            <div>
              <label className={LABEL_CLS}>Project Title</label>
              <input
                required
                value={projTitle}
                onChange={(e) => setProjTitle(e.target.value)}
                placeholder="e.g. Pendiv Design System"
                className={FIELD_CLS}
              />
            </div>

            {/* Category & Project Status (Custom Dropdowns) */}
            <div className="grid gap-3 sm:grid-cols-2">
              <CustomDropdown
                label="Category"
                value={projCategory}
                options={categoryOptionsWithExisting}
                searchable
                searchPlaceholder="Search categories…"
                onChange={(val) => setProjCategory(val)}
              />
              <CustomDropdown
                label="Project Status"
                value={projStatus}
                options={PROJECT_STATUS_OPTIONS}
                onChange={(val) => setProjStatus(val)}
              />
            </div>

            {/* Project Description (renamed from Concise Summary) */}
            <div>
              <label className={LABEL_CLS}>Project Description</label>
              <textarea
                rows={4}
                value={projDescription}
                onChange={(e) => setProjDescription(e.target.value)}
                placeholder="Describe what this project does, the problem it solves, and your role."
                className={TEXTAREA_CLS}
              />
            </div>

            {/* Project URL (Website, optional) + Live OG Metadata */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11.5px] font-medium text-[#A1A1AA]">
                  Project URL <span className="text-[#71717A]">(optional)</span>
                </label>
                <button
                  type="button"
                  disabled={fetchingWebMeta || !projWebsiteUrl.trim()}
                  onClick={() => void handleFetchWebsiteMeta()}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:underline disabled:opacity-40"
                >
                  {fetchingWebMeta ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3 w-3" />
                  )}
                  Fetch Metadata
                </button>
              </div>
              <input
                value={projWebsiteUrl}
                onChange={(e) => {
                  setProjWebsiteUrl(e.target.value);
                  setProjWebsiteMeta(null);
                  setWebMetaError(null);
                }}
                onBlur={() => {
                  if (projWebsiteUrl.trim() && !projWebsiteMeta) {
                    void handleFetchWebsiteMeta();
                  }
                }}
                placeholder="https://yourproject.com"
                className={FIELD_CLS}
              />
              {webMetaError && <p className="text-[11px] text-amber-300">{webMetaError}</p>}
              {projWebsiteMeta && (
                <div className="flex items-start gap-2.5 rounded-lg border border-[#202020] bg-[#000000] p-2.5">
                  <FaviconBadge
                    url={projWebsiteMeta.faviconUrl}
                    alt={projWebsiteMeta.siteName || 'Site icon'}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-medium text-white">
                      {projWebsiteMeta.title || projWebsiteMeta.siteName || projWebsiteUrl}
                    </div>
                    {projWebsiteMeta.description && (
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-[#71717A]">
                        {projWebsiteMeta.description}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* GitHub URL (optional) + Real Repo Title Fetch */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[11.5px] font-medium text-[#A1A1AA]">
                  GitHub URL <span className="text-[#71717A]">(optional)</span>
                </label>
                <button
                  type="button"
                  disabled={fetchingRepoMeta || !projRepoUrl.trim()}
                  onClick={() => void handleFetchRepoMeta()}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:underline disabled:opacity-40"
                >
                  {fetchingRepoMeta ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3 w-3" />
                  )}
                  Fetch Repo Info
                </button>
              </div>
              <input
                value={projRepoUrl}
                onChange={(e) => {
                  setProjRepoUrl(e.target.value);
                  setProjRepoMeta(null);
                  setRepoMetaError(null);
                }}
                onBlur={() => {
                  if (projRepoUrl.trim() && !projRepoMeta) {
                    void handleFetchRepoMeta();
                  }
                }}
                placeholder="https://github.com/owner/repository"
                className={FIELD_CLS}
              />
              {repoMetaError && <p className="text-[11px] text-amber-300">{repoMetaError}</p>}
              {projRepoMeta && (
                <div className="flex items-center gap-2.5 rounded-lg border border-[#202020] bg-[#000000] p-2.5">
                  {projRepoMeta.avatarUrl && (
                    <FaviconBadge url={projRepoMeta.avatarUrl} alt={projRepoMeta.fullName} />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[12px] font-medium text-white">
                      <GitBranch className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                      <span className="truncate">{projRepoMeta.fullName}</span>
                    </div>
                    {(projRepoMeta.language || projRepoMeta.stars !== undefined) && (
                      <div className="mt-0.5 font-mono text-[10.5px] text-[#71717A]">
                        {[
                          projRepoMeta.language,
                          projRepoMeta.stars !== undefined ? `${projRepoMeta.stars} stars` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Banner (renamed from Cover Image, direct device upload) */}
            <ImageUploadField
              label="Banner"
              value={projBannerUrl}
              variant="banner"
              helperText="Upload a project banner from your device photo gallery"
              onUpload={profiles.uploadProfileImage}
              onChangeUrl={(url) => setProjBannerUrl(url)}
              onNotify={onNotify}
            />

            {/* Interactive Tags Input (Enter & Space) */}
            <TagInput
              label="Tags"
              tags={projTags}
              onChange={setProjTags}
              placeholder="React, TypeScript, Design-System"
            />

            {/* Visibility (Custom Dropdown) */}
            <CustomDropdown
              label="Visibility"
              value={projVisibility}
              options={PORTFOLIO_VISIBILITY_OPTIONS}
              onChange={(val) => setProjVisibility(val)}
            />

            {/* Linked Publications (preserved) */}
            {allResources.length > 0 && (
              <div className="space-y-1.5">
                <label className={LABEL_CLS}>Link Pendiv Publications (optional)</label>
                <div className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-[#202020] bg-[#000000] p-2">
                  {allResources.slice(0, 12).map((res) => {
                    const checked = projLinkedPubIds.includes(res.id);
                    return (
                      <label
                        key={res.id}
                        className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-[11.5px] text-[#D4D4D8] hover:bg-white/[0.04]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setProjLinkedPubIds((prev) =>
                              prev.includes(res.id)
                                ? prev.filter((id) => id !== res.id)
                                : [...prev, res.id]
                            )
                          }
                          className="pendiv-checkbox-input"
                        />
                        <span className="truncate">{res.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={projSubmitting}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {projSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : editingId ? (
                <Check className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {projSubmitting
                ? 'Saving…'
                : editingId
                ? 'Save Project Changes'
                : 'Add Project'}
            </button>
          </form>

          {/* Existing Projects List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className={SECTION_HEAD_CLS}>Your Projects ({bundle.projects.length})</h4>
            </div>
            {bundle.projects.length === 0 ? (
              <p className="rounded-lg border border-[#202020] bg-[#0A0A0A] px-4 py-6 text-center text-[12px] text-[#71717A]">
                No projects added yet. Use the form above to add your first project.
              </p>
            ) : (
              [...bundle.projects]
                .sort((a, b) => a.order - b.order)
                .map((p, idx) => (
                  <div
                    key={p.id}
                    className={`space-y-2.5 rounded-lg border p-3 ${
                      editingId === p.id
                        ? 'border-[#2563EB] bg-[#0A0A0A]'
                        : 'border-[#202020] bg-[#0A0A0A]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-semibold text-white">
                          {p.title}
                        </div>
                        <div className="mt-0.5 font-mono text-[10.5px] text-[#71717A]">
                          {p.category} · {p.status} · {p.visibility}
                        </div>
                        {(p.websiteUrl || p.repoUrl) && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px]">
                            {p.websiteUrl && (
                              <a
                                href={sanitizeHttpUrl(p.websiteUrl) || '#'}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#93C5FD] hover:underline"
                              >
                                <FaviconBadge url={p.websiteMeta?.faviconUrl} alt="" />
                                <span className="truncate max-w-[140px]">
                                  {p.websiteMeta?.siteName || p.websiteMeta?.title || 'Website'}
                                </span>
                                <ExternalLink className="h-3 w-3 shrink-0" />
                              </a>
                            )}
                            {p.repoUrl && (
                              <a
                                href={sanitizeHttpUrl(p.repoUrl) || '#'}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#D4D4D8] hover:underline"
                              >
                                {p.repoMeta?.avatarUrl ? (
                                  <FaviconBadge url={p.repoMeta.avatarUrl} alt="" />
                                ) : (
                                  <GitBranch className="h-3 w-3 shrink-0 text-[#71717A]" />
                                )}
                                <span className="truncate max-w-[160px]">
                                  {p.repoMeta?.fullName || p.repoMeta?.name || 'Repository'}
                                </span>
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveProject(idx, -1)}
                          aria-label="Move project up"
                          className="p-1 text-[#71717A] hover:text-white"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveProject(idx, 1)}
                          aria-label="Move project down"
                          className="p-1 text-[#71717A] hover:text-white"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => loadProjectIntoForm(p)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#2563EB]/50 bg-[#2563EB]/10 px-2.5 py-1 text-[11px] font-medium text-[#93C5FD] hover:bg-[#2563EB]/20"
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await profiles.updateProject(p.id, { pinned: !p.pinned });
                          onSaved();
                        }}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] ${
                          p.pinned
                            ? 'border-[#2563EB] bg-[#2563EB]/15 text-[#93C5FD]'
                            : 'border-[#202020] text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        <Pin className="h-3 w-3" /> {p.pinned ? 'Pinned' : 'Pin'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await profiles.updateProject(p.id, { featured: !p.featured });
                          onSaved();
                        }}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] ${
                          p.featured
                            ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                            : 'border-[#202020] text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        <Star className="h-3 w-3" /> {p.featured ? 'Featured' : 'Feature'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await profiles.updateProject(p.id, { archived: !p.archived });
                          onSaved();
                        }}
                        className="rounded-md border border-[#202020] px-2 py-1 text-[11px] text-[#A1A1AA] hover:text-white"
                      >
                        {p.archived ? 'Unarchive' : 'Archive'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await profiles.deleteProject(p.id);
                          if (editingId === p.id) resetProjectForm();
                          onSaved();
                          onNotify('Project deleted');
                        }}
                        aria-label={`Delete ${p.title}`}
                        className="inline-flex items-center gap-1 rounded-md border border-red-500/30 px-2 py-1 text-[11px] text-red-300 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      )}

      {/* ── SKILLS (Preserved, Custom Dropdowns Only) ── */}
      {sub === 'skills' && (
        <div className="space-y-4">
          <div className="space-y-2.5 rounded-xl border border-[#202020] bg-[#0A0A0A] p-3.5">
            <h3 className={SECTION_HEAD_CLS}>Add Skill</h3>
            <input
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              placeholder="Skill name (e.g. Design Systems)"
              className={FIELD_CLS}
            />
            <div className="grid grid-cols-2 gap-2">
              <CustomDropdown
                compact
                ariaLabel="Skill category"
                value={skillCat}
                options={SKILL_CATEGORY_OPTIONS}
                onChange={(v) => setSkillCat(v)}
              />
              <CustomDropdown
                compact
                ariaLabel="Skill proficiency"
                value={skillProf}
                options={SKILL_PROFICIENCY_OPTIONS}
                onChange={(v) => setSkillProf(v)}
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!skillName.trim()) return;
                const next = [
                  ...skills,
                  {
                    id: `sk-${Date.now()}`,
                    name: skillName.trim(),
                    category: skillCat,
                    proficiency: skillProf,
                    featured: true,
                  },
                ];
                setSkills(next);
                setSkillName('');
                await profiles.updateIdentity({ skills: next });
                onSaved();
                onNotify('Skill added');
              }}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Skill
            </button>
          </div>

          <div className="space-y-1.5">
            {skills.map((sk) => (
              <div
                key={sk.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#202020] bg-[#0A0A0A] px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-[12.5px] font-medium text-white">{sk.name}</div>
                  <div className="font-mono text-[10.5px] text-[#71717A]">
                    {sk.category} · {sk.proficiency}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const next = skills.filter((s) => s.id !== sk.id);
                    setSkills(next);
                    await profiles.updateIdentity({ skills: next });
                    onSaved();
                  }}
                  aria-label={`Remove ${sk.name}`}
                  className="p-1 text-[#71717A] hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── CAREER (Preserved Employment & Education) ── */}
      {sub === 'career' && (
        <div className="space-y-5">
          <div className="space-y-2.5 rounded-xl border border-[#202020] bg-[#0A0A0A] p-3.5">
            <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-white">
              <Briefcase className="h-3.5 w-3.5 text-[#2563EB]" />
              Employment History
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={empOrg}
                onChange={(e) => setEmpOrg(e.target.value)}
                placeholder="Company"
                className={FIELD_CLS}
              />
              <input
                value={empRole}
                onChange={(e) => setEmpRole(e.target.value)}
                placeholder="Role"
                className={FIELD_CLS}
              />
            </div>
            <input
              value={empStart}
              onChange={(e) => setEmpStart(e.target.value)}
              placeholder="Start date (e.g. 2023)"
              className={FIELD_CLS}
            />
            <button
              type="button"
              onClick={async () => {
                if (!empOrg.trim() || !empRole.trim()) return;
                const next = [
                  {
                    id: `emp-${Date.now()}`,
                    organization: empOrg.trim(),
                    role: empRole.trim(),
                    location: '',
                    startDate: empStart.trim() || '2025',
                    endDate: '',
                    current: true,
                    summary: '',
                    highlights: [],
                  },
                  ...employment,
                ];
                setEmployment(next);
                setEmpOrg('');
                setEmpRole('');
                setEmpStart('');
                await profiles.updateIdentity({ employmentHistory: next });
                onSaved();
                onNotify('Added role');
              }}
              className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] text-[12px] font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add Role
            </button>
            {employment.map((emp) => (
              <div
                key={emp.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#202020] bg-[#000000] px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-white">{emp.role}</div>
                  <div className="truncate text-[11px] text-[#71717A]">
                    {emp.organization} · {emp.startDate}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const next = employment.filter((x) => x.id !== emp.id);
                    setEmployment(next);
                    await profiles.updateIdentity({ employmentHistory: next });
                    onSaved();
                  }}
                  className="text-[#71717A] hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-2.5 rounded-xl border border-[#202020] bg-[#0A0A0A] p-3.5">
            <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-white">
              <GraduationCap className="h-3.5 w-3.5 text-[#2563EB]" />
              Education
            </div>
            <input
              value={eduInst}
              onChange={(e) => setEduInst(e.target.value)}
              placeholder="Institution"
              className={FIELD_CLS}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={eduDegree}
                onChange={(e) => setEduDegree(e.target.value)}
                placeholder="Degree"
                className={FIELD_CLS}
              />
              <input
                value={eduField}
                onChange={(e) => setEduField(e.target.value)}
                placeholder="Field"
                className={FIELD_CLS}
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!eduInst.trim()) return;
                const next = [
                  {
                    id: `edu-${Date.now()}`,
                    institution: eduInst.trim(),
                    degree: eduDegree.trim(),
                    field: eduField.trim(),
                    startDate: '',
                    endDate: '',
                    current: false,
                    description: '',
                  },
                  ...education,
                ];
                setEducation(next);
                setEduInst('');
                setEduDegree('');
                setEduField('');
                await profiles.updateIdentity({ education: next });
                onSaved();
                onNotify('Added education');
              }}
              className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-[#202020] bg-[#000000] text-[12px] font-medium text-white hover:border-[#343434]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Education
            </button>
            {education.map((edu) => (
              <div
                key={edu.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#202020] bg-[#000000] px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-white">{edu.institution}</div>
                  <div className="truncate text-[11px] text-[#71717A]">
                    {[edu.degree, edu.field].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const next = education.filter((x) => x.id !== edu.id);
                    setEducation(next);
                    await profiles.updateIdentity({ education: next });
                    onSaved();
                  }}
                  className="text-[#71717A] hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── COLLECTIONS (Preserved) ── */}
      {sub === 'collections' && (
        <div className="space-y-4">
          <div className="space-y-2.5 rounded-xl border border-[#202020] bg-[#0A0A0A] p-3.5">
            <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-white">
              <Link2 className="h-3.5 w-3.5 text-[#2563EB]" />
              Public Collections
            </div>
            <input
              value={colName}
              onChange={(e) => setColName(e.target.value)}
              placeholder="Collection name"
              className={FIELD_CLS}
            />
            <textarea
              rows={2}
              value={colDesc}
              onChange={(e) => setColDesc(e.target.value)}
              placeholder="Description"
              className={TEXTAREA_CLS}
            />
            <button
              type="button"
              onClick={async () => {
                if (!colName.trim()) return;
                const next: ProfileCollectionSummary[] = [
                  {
                    id: `pcol-${Date.now()}`,
                    ownerId: bundle.core.userId,
                    name: colName.trim(),
                    description: colDesc.trim(),
                    coverImageUrl: '',
                    accentColor: '#2563EB',
                    visibility: 'public',
                    collaborative: false,
                    collaboratorUsernames: [],
                    resourceIds: [],
                    savesCount: 0,
                    updatedAt: new Date().toISOString(),
                  },
                  ...collections,
                ];
                setCollections(next);
                setColName('');
                setColDesc('');
                await profiles.updateProfileCollections(next);
                onSaved();
                onNotify('Collection created');
              }}
              className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] text-[12px] font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Create Collection
            </button>
          </div>

          {collections.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-[#202020] bg-[#0A0A0A] px-3 py-2.5"
            >
              <div className="min-w-0">
                <div className="truncate font-medium text-white">{c.name}</div>
                <div className="truncate text-[11px] text-[#71717A]">{c.description}</div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const next = collections.filter((x) => x.id !== c.id);
                  setCollections(next);
                  await profiles.updateProfileCollections(next);
                  onSaved();
                }}
                className="text-[#71717A] hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. PRESERVED SETTINGS TAB
   (Analytics, Inbox/Moderation, Privacy/SEO/Custom Domain/Export — Custom Dropdowns Only)
   ═══════════════════════════════════════════════════════════════════════════ */
export function DrawerManagePanel({
  bundle,
  onSaved,
  onSelectUsername,
  onNotify,
}: {
  bundle: OwnerProfileBundle;
  onSaved: () => void;
  onSelectUsername: (username: string) => void;
  onNotify: (msg: string) => void;
}) {
  const profiles = useProfiles();
  const [sub, setSub] = useState<'analytics' | 'inbox' | 'privacy'>('analytics');
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('weekly');
  const [privacy, setPrivacy] = useState(bundle.privacy);
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  useEffect(() => {
    setPrivacy(bundle.privacy);
  }, [bundle]);

  const analytics = bundle.analytics;
  const activeSeries = analytics.seriesByPeriod[period];
  const maxView = Math.max(1, ...activeSeries.map((pt) => pt.views));

  return (
    <div className="space-y-4 text-[12.5px]">
      <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#202020] bg-[#0A0A0A] p-1">
        {(
          [
            ['analytics', 'Analytics', BarChart3],
            ['inbox', 'Inbox', Inbox],
            ['privacy', 'Privacy', Shield],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSub(key)}
            className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[11.5px] font-medium transition-colors ${
              sub === key ? 'bg-[#2563EB] text-white' : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            <Icon className="h-3 w-3" /> {label}
          </button>
        ))}
      </div>

      {sub === 'analytics' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {[
              ['Profile Views', analytics.totalProfileViews],
              ['Unique Visitors', analytics.uniqueVisitors],
              ['Followers', analytics.followersCount],
              ['Downloads', analytics.publicationDownloads],
            ].map(([lbl, val]) => (
              <div key={String(lbl)} className="rounded-lg border border-[#202020] bg-[#0A0A0A] p-3">
                <div className="font-mono text-[18px] font-semibold tabular-nums text-white">
                  {Number(val).toLocaleString()}
                </div>
                <div className="text-[11px] text-[#71717A]">{lbl}</div>
              </div>
            ))}
          </div>

          <div className="space-y-2 rounded-lg border border-[#202020] bg-[#0A0A0A] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-white">Views Trend</span>
              <CustomDropdown
                compact
                ariaLabel="Analytics period"
                value={period}
                options={[
                  { value: 'daily', label: 'Daily' },
                  { value: 'weekly', label: 'Weekly' },
                  { value: 'monthly', label: 'Monthly' },
                  { value: 'yearly', label: 'Yearly' },
                ]}
                onChange={(val) => setPeriod(val)}
                className="w-28"
              />
            </div>
            <div className="flex h-24 items-end gap-1.5 pt-2">
              {activeSeries.map((pt) => (
                <div key={pt.label} className="flex flex-1 flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t bg-[#2563EB]/85"
                    style={{ height: `${Math.max(6, Math.round((pt.views / maxView) * 68))}px` }}
                    title={`${pt.label}: ${pt.views} views`}
                  />
                  <span className="truncate font-mono text-[9.5px] text-[#71717A]">
                    {pt.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[12px] font-semibold text-white">Public Stat Visibility</div>
            {(
              [
                ['showProfileViews', 'Show Profile Views'],
                ['showUniqueVisitors', 'Show Unique Visitors'],
                ['showFollowers', 'Show Followers Count'],
                ['showProjectCount', 'Show Project Count'],
                ['showPublicationsCount', 'Show Publications Count'],
                ['showTotalDownloads', 'Show Downloads'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center justify-between rounded-lg border border-[#202020] bg-[#0A0A0A] px-3 py-2 text-[12px] text-[#D4D4D8]"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={analytics.publicStatsConfig[key]}
                  onChange={async () => {
                    const next = {
                      ...analytics.publicStatsConfig,
                      [key]: !analytics.publicStatsConfig[key],
                    };
                    await profiles.updatePrivacyAndStats({ publicStatsConfig: next });
                    onSaved();
                  }}
                  className="pendiv-checkbox-input"
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {sub === 'inbox' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-white">
              <Mail className="h-3.5 w-3.5 text-[#2563EB]" />
              Messages ({bundle.threads.length})
            </div>
            {bundle.threads.length === 0 ? (
              <p className="text-[12px] text-[#71717A]">No direct messages yet.</p>
            ) : (
              bundle.threads.map((thr) => {
                const other =
                  thr.participants.find((p) => p.userId !== bundle.core.userId) ?? thr.participants[0];
                const msgs = bundle.messagesByThread[thr.id] ?? [];
                return (
                  <div key={thr.id} className="space-y-2 rounded-lg border border-[#202020] bg-[#0A0A0A] p-3">
                    <button
                      type="button"
                      onClick={() => onSelectUsername(other.username)}
                      className="text-[12.5px] font-semibold text-white hover:underline"
                    >
                      {other.displayName} (@{other.username})
                    </button>
                    <div className="max-h-28 space-y-1 overflow-y-auto text-[11.5px]">
                      {msgs.map((m) => (
                        <div key={m.id}>
                          <span className="text-[#93C5FD]">{m.senderName}: </span>
                          <span className="text-[#D4D4D8]">{m.body}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        value={replyText[thr.id] ?? ''}
                        onChange={(e) => setReplyText((p) => ({ ...p, [thr.id]: e.target.value }))}
                        placeholder="Reply…"
                        className={FIELD_CLS}
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const txt = (replyText[thr.id] ?? '').trim();
                          if (!txt) return;
                          await profiles.sendDirectMessage(other.username, {
                            body: txt,
                            kind: 'message',
                          });
                          setReplyText((p) => ({ ...p, [thr.id]: '' }));
                          onSaved();
                          onNotify('Reply sent');
                        }}
                        className="h-9 shrink-0 rounded-lg bg-[#2563EB] px-3 text-[12px] font-medium text-white"
                      >
                        Send
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {bundle.collaborationInvites.length > 0 && (
            <div className="space-y-2 border-t border-[#202020] pt-3">
              <div className="text-[12.5px] font-semibold text-white">Collaboration Invites</div>
              {bundle.collaborationInvites.map((inv) => (
                <div key={inv.id} className="rounded-lg border border-[#202020] bg-[#0A0A0A] p-3 text-[12px]">
                  <div className="flex justify-between">
                    <span className="font-medium text-white">{inv.projectTitle}</span>
                    <span className="font-mono text-[10.5px] text-[#2563EB]">{inv.status}</span>
                  </div>
                  <div className="mt-1 text-[#71717A]">
                    @{inv.fromUsername} · {inv.roleProposed}
                  </div>
                  {inv.toUserId === bundle.core.userId && inv.status === 'pending' && (
                    <div className="mt-2 flex gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await profiles.respondCollabInvite(inv.id, 'accepted');
                          onSaved();
                        }}
                        className="rounded bg-[#2563EB] px-2.5 py-1 text-[11px] font-medium text-white"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await profiles.respondCollabInvite(inv.id, 'declined');
                          onSaved();
                        }}
                        className="rounded border border-[#202020] px-2.5 py-1 text-[11px] text-[#A1A1AA]"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2 border-t border-[#202020] pt-3">
            <div className="text-[12.5px] font-semibold text-white">Testimonials Moderation</div>
            {bundle.testimonials.length === 0 ? (
              <p className="text-[12px] text-[#71717A]">No recommendations received yet.</p>
            ) : (
              bundle.testimonials.map((t) => (
                <div key={t.id} className="space-y-2 rounded-lg border border-[#202020] bg-[#0A0A0A] p-3 text-[12px]">
                  <div className="text-[#E4E4E7]">“{t.text}”</div>
                  <div className="font-mono text-[10.5px] text-[#71717A]">
                    {t.authorName} · {t.status}
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        await profiles.moderateTestimonial(t.id, 'approved');
                        onSaved();
                      }}
                      className="rounded border border-emerald-500/35 px-2 py-0.5 text-[11px] text-emerald-300"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await profiles.moderateTestimonial(t.id, 'hidden');
                        onSaved();
                      }}
                      className="rounded border border-[#202020] px-2 py-0.5 text-[11px] text-[#A1A1AA]"
                    >
                      Hide
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await profiles.deleteTestimonial(t.id);
                        onSaved();
                      }}
                      className="rounded border border-red-500/30 px-2 py-0.5 text-[11px] text-red-300"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="space-y-2 border-t border-[#202020] pt-3">
            <div className="text-[12.5px] font-semibold text-white">Activity Log Visibility</div>
            {bundle.activity.slice(0, 8).map((act) => (
              <div
                key={act.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#202020] bg-[#0A0A0A] px-3 py-1.5 text-[12px]"
              >
                <span className="truncate text-[#E4E4E7]">{act.title}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await profiles.toggleActivityPublic(act.id, !act.isPublic);
                    onSaved();
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded border border-[#202020] px-2 py-0.5 text-[11px] text-[#A1A1AA]"
                >
                  {act.isPublic ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  {act.isPublic ? 'Public' : 'Private'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {sub === 'privacy' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-[#202020] pb-3">
            <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-white">
              <Shield className="h-3.5 w-3.5 text-[#2563EB]" />
              Privacy, SEO &amp; Domain
            </div>
            <button
              type="button"
              onClick={async () => {
                const res = await profiles.updatePrivacyAndStats({ privacy });
                onSaved();
                onNotify(res.ok ? 'Saved privacy & SEO settings' : res.error || 'Failed');
              }}
              className="h-8 rounded-lg bg-[#2563EB] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Save
            </button>
          </div>

          <CustomDropdown
            label="Profile Visibility"
            value={privacy.profileVisibility}
            options={[
              { value: 'public', label: `Public (/@${bundle.core.username})` },
              { value: 'private', label: 'Private (Owner only)' },
            ]}
            onChange={(val) =>
              setPrivacy((p) => ({
                ...p,
                profileVisibility: val,
              }))
            }
          />

          {(
            [
              ['showProjects', 'Show Portfolio Projects'],
              ['showCollections', 'Show Public Collections'],
              ['showActivity', 'Show Activity Stream'],
              ['showFollowersList', 'Show Followers List'],
              ['showFollowingList', 'Show Following List'],
              ['requireTestimonialApproval', 'Approve Testimonials First'],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex cursor-pointer items-center justify-between rounded-lg border border-[#202020] bg-[#0A0A0A] px-3 py-2 text-[12px] text-[#D4D4D8]"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                checked={Boolean(privacy[key])}
                onChange={(e) => setPrivacy((p) => ({ ...p, [key]: e.target.checked }))}
                className="pendiv-checkbox-input"
              />
            </label>
          ))}

          {(
            [
              ['allowDirectMessages', 'Direct Messages'],
              ['allowEndorsements', 'Skill Endorsements'],
              ['allowTestimonials', 'Recommendations'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="flex items-center justify-between gap-3 text-[12px]">
              <span className="text-[#D4D4D8]">{label}</span>
              <CustomDropdown
                compact
                ariaLabel={label}
                value={privacy[key]}
                options={PERMISSION_SCOPE_OPTIONS}
                onChange={(val: PermissionScope) =>
                  setPrivacy((p) => ({ ...p, [key]: val }))
                }
                className="w-32"
              />
            </div>
          ))}

          <div className="space-y-2 border-t border-[#202020] pt-3">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
              <Globe className="h-3.5 w-3.5 text-[#2563EB]" />
              SEO &amp; Custom Domain
            </div>
            <input
              value={privacy.seo.customTitle}
              onChange={(e) =>
                setPrivacy((p) => ({ ...p, seo: { ...p.seo, customTitle: e.target.value } }))
              }
              placeholder="Custom SEO title"
              className={FIELD_CLS}
            />
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#202020] bg-[#0A0A0A] px-3 py-2 text-[12px] text-[#D4D4D8]">
              <span>Allow search indexing</span>
              <input
                type="checkbox"
                checked={privacy.seo.allowSearchIndexing}
                onChange={(e) =>
                  setPrivacy((p) => ({
                    ...p,
                    seo: { ...p.seo, allowSearchIndexing: e.target.checked },
                  }))
                }
                className="pendiv-checkbox-input"
              />
            </label>
            <input
              value={privacy.customDomain.domain}
              onChange={(e) =>
                setPrivacy((p) => ({
                  ...p,
                  customDomain: {
                    ...p.customDomain,
                    domain: e.target.value,
                    status: e.target.value.trim() ? 'pending-dns' : 'unconfigured',
                  },
                }))
              }
              placeholder="portfolio.yourdomain.com"
              className={`${FIELD_CLS} font-mono`}
            />
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              {(Object.keys(privacy.activeActivityCategories) as ActivityCategory[]).map((cat) => (
                <label
                  key={cat}
                  className="flex cursor-pointer items-center justify-between rounded border border-[#202020] bg-[#0A0A0A] px-2 py-1 text-[11px] capitalize text-[#D4D4D8]"
                >
                  <span>{cat}</span>
                  <input
                    type="checkbox"
                    checked={privacy.activeActivityCategories[cat]}
                    onChange={(e) =>
                      setPrivacy((p) => ({
                        ...p,
                        activeActivityCategories: {
                          ...p.activeActivityCategories,
                          [cat]: e.target.checked,
                        },
                      }))
                    }
                    className="pendiv-checkbox-input"
                  />
                </label>
              ))}
            </div>
          </div>

          {bundle.blockedUsers.length > 0 && (
            <div className="space-y-1.5 border-t border-[#202020] pt-3">
              <div className="text-[12px] font-semibold text-white">Blocked / Restricted</div>
              {bundle.blockedUsers.map((b) => (
                <div
                  key={b.userId}
                  className="flex items-center justify-between rounded border border-[#202020] bg-[#0A0A0A] px-2.5 py-1.5 text-[11.5px]"
                >
                  <span className="text-[#E4E4E7]">@{b.username}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await profiles.unblockUser(b.userId);
                      onSaved();
                    }}
                    className="text-[#2563EB] hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              const a = document.createElement('a');
              a.href = '/api/profiles/me/export';
              a.download = `${bundle.core.username}-pendiv-data.json`;
              a.click();
            }}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#202020] bg-[#0A0A0A] text-[12px] font-medium text-white hover:border-[#343434]"
          >
            <Download className="h-3.5 w-3.5" /> Export Full Account JSON
          </button>
        </div>
      )}
    </div>
  );
}
