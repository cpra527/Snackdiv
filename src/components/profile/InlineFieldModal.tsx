import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, MapPin, Plus, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AVAILABILITY_MODE_OPTIONS,
  DISPLAY_NAME_FONTS,
  FRAMEWORKS_TECH_CATALOG,
  PROFILE_STATUS_OPTIONS,
  PROGRAMMING_LANGUAGES_CATALOG,
  SOCIAL_PLATFORM_OPTIONS,
  SPECIALIZATIONS_CATALOG,
} from '../../data/techCatalog';
import {
  type DetectedLocationOption,
  searchFallbackLocations,
} from '../../data/locationsCatalog';
import type {
  AvailabilityMode,
  DisplayNameFontId,
  ExternalIntegrationLink,
  ExternalPlatform,
  ProfileStatusType,
} from '../../types/profile';
import {
  isValidLegitWebsiteUrl,
  sanitizeBirthdayIso,
  sanitizeHttpUrl,
} from '../../utils/profileSanitizer';
import { CustomDropdown, CustomMultiSelect } from './CustomDropdown';

export type EditableProfileField =
  | 'displayName'
  | 'username'
  | 'title'
  | 'bio'
  | 'organization'
  | 'location'
  | 'website'
  | 'birthday'
  | 'status'
  | 'availability'
  | 'specializations'
  | 'stack'
  | 'links';

export interface ProfileEditableValues {
  displayName: string;
  displayNameFont: DisplayNameFontId;
  username: string;
  title: string;
  bio: string;
  organization: string;
  location: string;
  website: string;
  birthday: string;
  status: ProfileStatusType;
  availabilityMode: AvailabilityMode;
  responseTime: string;
  engagementTypes: string;
  specializations: string[];
  programmingLanguages: string[];
  frameworksAndTech: string[];
  links: ExternalIntegrationLink[];
}

interface InlineFieldModalProps {
  field: EditableProfileField | null;
  initialValues: ProfileEditableValues;
  onClose: () => void;
  onSave: (field: EditableProfileField, values: ProfileEditableValues) => Promise<boolean>;
  onNotify: (msg: string) => void;
}

const FIELD_TITLE: Record<EditableProfileField, string> = {
  displayName: 'Display Name',
  username: 'Username',
  title: 'Title',
  bio: 'Bio',
  organization: 'Organization',
  location: 'Location',
  website: 'Website',
  birthday: 'Birthday',
  status: 'Status',
  availability: 'Availability',
  specializations: 'Specializations',
  stack: 'Stack',
  links: 'Links',
};

const INPUT_CLS =
  'h-10 w-full rounded-xl border border-white/[0.14] bg-[#000000] px-3.5 text-[14px] text-white placeholder:text-white/35 focus:border-[#BDBDBD] focus:outline-none';
const TEXTAREA_CLS =
  'w-full rounded-xl border border-white/[0.14] bg-[#000000] p-3.5 text-[14px] leading-relaxed text-white placeholder:text-white/35 focus:border-[#BDBDBD] focus:outline-none';
const LABEL_CLS = 'mb-1.5 block text-[12px] font-medium text-white/60';

const HTTPS_PREFIX = 'https://';

const MONTH_OPTIONS = [
  { value: '01', label: 'Jan' },
  { value: '02', label: 'Feb' },
  { value: '03', label: 'Mar' },
  { value: '04', label: 'Apr' },
  { value: '05', label: 'May' },
  { value: '06', label: 'Jun' },
  { value: '07', label: 'Jul' },
  { value: '08', label: 'Aug' },
  { value: '09', label: 'Sep' },
  { value: '10', label: 'Oct' },
  { value: '11', label: 'Nov' },
  { value: '12', label: 'Dec' },
];

function ensureHttpsPrefix(raw: string): string {
  const trimmed = raw.trimStart();
  if (!trimmed) return HTTPS_PREFIX;
  if (/^https:\/\//i.test(trimmed)) {
    return HTTPS_PREFIX + trimmed.slice(8).replace(/^https?:\/\//i, '');
  }
  if (/^http:\/\//i.test(trimmed)) {
    return HTTPS_PREFIX + trimmed.slice(7).replace(/^https?:\/\//i, '');
  }
  // Protect against deleting chars inside "https://"
  const strippedPartial = trimmed.replace(/^https?:?\/?\/?/i, '');
  return HTTPS_PREFIX + strippedPartial;
}

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((v, i) => v === b[i]);
}

function linksEqual(a: ExternalIntegrationLink[], b: ExternalIntegrationLink[]): boolean {
  if (a.length !== b.length) return false;
  return a.every(
    (item, i) =>
      item.id === b[i].id &&
      item.platform === b[i].platform &&
      item.label === b[i].label &&
      item.url === b[i].url
  );
}

export function InlineFieldModal({
  field,
  initialValues,
  onClose,
  onSave,
  onNotify,
}: InlineFieldModalProps) {
  const [values, setValues] = useState<ProfileEditableValues>(initialValues);
  const [saving, setSaving] = useState(false);

  // Location detection controls
  const [locationQuery, setLocationQuery] = useState('');
  const [verifiedLocation, setVerifiedLocation] = useState('');
  const [locationResults, setLocationResults] = useState<DetectedLocationOption[]>(() =>
    searchFallbackLocations('')
  );
  const [locationSearching, setLocationSearching] = useState(false);

  // Website un-deletable https:// + explicit clear flag
  const websiteInputRef = useRef<HTMLInputElement>(null);
  const [websiteCleared, setWebsiteCleared] = useState(false);

  // Birthday parts
  const [bMonth, setBMonth] = useState('');
  const [bDay, setBDay] = useState('');
  const [bYear, setBYear] = useState('');

  // Add-link draft controls
  const [newPlatform, setNewPlatform] = useState<ExternalPlatform>('github');
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');

  useEffect(() => {
    if (field) {
      const cloned = structuredClone(initialValues);
      if (field === 'website') {
        cloned.website = initialValues.website
          ? ensureHttpsPrefix(initialValues.website)
          : HTTPS_PREFIX;
      }
      setValues(cloned);
      setLocationQuery(initialValues.location);
      setVerifiedLocation(initialValues.location);
      setLocationResults(searchFallbackLocations(initialValues.location));
      setWebsiteCleared(false);

      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(initialValues.birthday || '');
      setBYear(m ? m[1] : '');
      setBMonth(m ? m[2] : '');
      setBDay(m ? m[3] : '');

      setNewPlatform('github');
      setNewLinkLabel('');
      setNewLinkUrl('');
      setSaving(false);
    }
  }, [field, initialValues]);

  // Keep birthday ISO synced whenever M/D/Y dropdowns change
  useEffect(() => {
    if (field !== 'birthday') return;
    if (!bYear || !bMonth || !bDay) {
      setValues((p) => (p.birthday === '' ? p : { ...p, birthday: '' }));
      return;
    }
    const maxDays = new Date(Date.UTC(Number(bYear), Number(bMonth), 0)).getUTCDate();
    const clampedDay = Math.min(Number(bDay), maxDays);
    const paddedDay = String(clampedDay).padStart(2, '0');
    if (paddedDay !== bDay) setBDay(paddedDay);
    const candidate = `${bYear}-${bMonth}-${paddedDay}`;
    const valid = sanitizeBirthdayIso(candidate);
    setValues((p) => (p.birthday === valid ? p : { ...p, birthday: valid }));
  }, [field, bYear, bMonth, bDay]);

  // Debounced real location lookup via /api/locations/search
  useEffect(() => {
    if (field !== 'location') return;
    const q = locationQuery.trim();
    const localHits = searchFallbackLocations(q);
    setLocationResults(localHits);

    if (q.length < 2) {
      setLocationSearching(false);
      return;
    }

    let active = true;
    const controller = new AbortController();
    setLocationSearching(true);
    const timer = window.setTimeout(() => {
      fetch(`/api/locations/search?q=${encodeURIComponent(q)}`, {
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((json: { results?: DetectedLocationOption[] } | null) => {
          if (!active) return;
          if (json && Array.isArray(json.results) && json.results.length > 0) {
            setLocationResults(json.results);
            const exact = json.results.find(
              (r) => r.label.toLowerCase() === q.toLowerCase()
            );
            if (exact) {
              setVerifiedLocation(exact.label);
              setValues((p) => ({ ...p, location: exact.label }));
            }
          }
        })
        .catch(() => {
          // fallback catalog already displayed
        })
        .finally(() => {
          if (active) setLocationSearching(false);
        });
    }, 220);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [field, locationQuery]);

  useEffect(() => {
    if (!field) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [field, onClose]);

  const birthdayYearOptions = useMemo(() => {
    const maxYear = new Date().getUTCFullYear() - 13;
    const list: Array<{ value: string; label: string }> = [];
    for (let y = maxYear; y >= 1920; y -= 1) {
      list.push({ value: String(y), label: String(y) });
    }
    return list;
  }, []);

  const birthdayDayOptions = useMemo(() => {
    const maxDays =
      bYear && bMonth
        ? new Date(Date.UTC(Number(bYear), Number(bMonth), 0)).getUTCDate()
        : 31;
    const list: Array<{ value: string; label: string }> = [];
    for (let d = 1; d <= maxDays; d += 1) {
      const val = String(d).padStart(2, '0');
      list.push({ value: val, label: String(d) });
    }
    return list;
  }, [bYear, bMonth]);

  const websiteValid = useMemo(() => {
    if (websiteCleared) return true;
    return isValidLegitWebsiteUrl(values.website);
  }, [values.website, websiteCleared]);

  const isDirty = (() => {
    if (!field) return false;
    switch (field) {
      case 'displayName':
        return (
          values.displayName !== initialValues.displayName ||
          values.displayNameFont !== initialValues.displayNameFont
        );
      case 'username':
        return values.username !== initialValues.username;
      case 'title':
        return values.title !== initialValues.title;
      case 'bio':
        return values.bio !== initialValues.bio;
      case 'organization':
        return values.organization !== initialValues.organization;
      case 'location':
        if (values.location === initialValues.location) return false;
        if (values.location === '' && initialValues.location !== '') return true;
        return Boolean(verifiedLocation && values.location === verifiedLocation);
      case 'website': {
        if (websiteCleared) return initialValues.website !== '';
        const normalizedInit = initialValues.website
          ? ensureHttpsPrefix(initialValues.website)
          : HTTPS_PREFIX;
        if (values.website === normalizedInit) return false;
        if (values.website === HTTPS_PREFIX) return false;
        return isValidLegitWebsiteUrl(values.website);
      }
      case 'birthday':
        return Boolean(
          !initialValues.birthday &&
            values.birthday &&
            sanitizeBirthdayIso(values.birthday)
        );
      case 'status':
        return values.status !== initialValues.status;
      case 'availability':
        return (
          values.availabilityMode !== initialValues.availabilityMode ||
          values.responseTime !== initialValues.responseTime ||
          values.engagementTypes !== initialValues.engagementTypes
        );
      case 'specializations':
        return !arraysEqual(values.specializations, initialValues.specializations);
      case 'stack':
        return (
          !arraysEqual(values.programmingLanguages, initialValues.programmingLanguages) ||
          !arraysEqual(values.frameworksAndTech, initialValues.frameworksAndTech)
        );
      case 'links':
        return !linksEqual(values.links, initialValues.links);
    }
  })();

  const handleSave = async () => {
    if (!field || !isDirty || saving) return;
    setSaving(true);
    const payload =
      field === 'website' && websiteCleared
        ? { ...values, website: '' }
        : values;
    const ok = await onSave(field, payload);
    setSaving(false);
    if (ok) {
      onClose();
    }
  };

  const handleAddLink = () => {
    const cleanUrl = sanitizeHttpUrl(newLinkUrl);
    if (!cleanUrl || !isValidLegitWebsiteUrl(cleanUrl)) {
      onNotify('Enter a valid URL (e.g. https://github.com/username)');
      return;
    }
    const platformLabel =
      SOCIAL_PLATFORM_OPTIONS.find((p) => p.value === newPlatform)?.label ?? newPlatform;
    const item: ExternalIntegrationLink = {
      id: `lnk-${Date.now()}`,
      platform: newPlatform,
      label: newLinkLabel.trim() || platformLabel,
      handle: cleanUrl.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''),
      url: cleanUrl,
      connected: true,
      visible: true,
    };
    setValues((prev) => ({ ...prev, links: [...prev.links, item] }));
    setNewLinkLabel('');
    setNewLinkUrl('');
  };

  const fontOptions = DISPLAY_NAME_FONTS.map((f) => ({
    value: f.id,
    label: f.label,
    description: f.category,
    previewStyle: { fontFamily: f.fontFamily },
  }));

  return (
    <AnimatePresence>
      {field && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${FIELD_TITLE[field]}`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-[440px] rounded-2xl border border-white/[0.14] bg-[#000000] shadow-2xl"
          >
            {/* Header: Close left, Title center, borderless/bg-less Save text top-right */}
            <div className="flex items-center justify-between border-b border-white/[0.1] px-4 py-3.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Cancel"
                className="no-btn-shadow flex h-8 w-8 items-center justify-center text-white/60 transition-colors hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <h2 className="text-[14.5px] font-semibold text-white">
                {FIELD_TITLE[field]}
              </h2>

              <button
                type="button"
                onClick={handleSave}
                disabled={!isDirty || saving}
                className={`no-btn-shadow inline-flex min-w-[48px] items-center justify-end bg-transparent px-1 py-1 text-[14px] transition-colors ${
                  isDirty && !saving
                    ? 'cursor-pointer font-semibold text-white'
                    : 'cursor-default font-medium text-white/35'
                }`}
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin text-white" /> : 'Save'}
              </button>
            </div>

            {/* Body */}
            <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5">
              {field === 'displayName' && (
                <>
                  <div>
                    <label className={LABEL_CLS}>Name</label>
                    <input
                      autoFocus
                      value={values.displayName}
                      onChange={(e) => setValues((p) => ({ ...p, displayName: e.target.value }))}
                      placeholder="Your name"
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Name Font</label>
                    <CustomDropdown
                      value={values.displayNameFont}
                      options={fontOptions}
                      onChange={(next) =>
                        setValues((p) => ({ ...p, displayNameFont: next as DisplayNameFontId }))
                      }
                      ariaLabel="Display name font"
                    />
                  </div>
                </>
              )}

              {field === 'username' && (
                <div>
                  <label className={LABEL_CLS}>Username</label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[14px] text-white/40">
                      @
                    </span>
                    <input
                      autoFocus
                      value={values.username}
                      onChange={(e) => setValues((p) => ({ ...p, username: e.target.value }))}
                      placeholder="username"
                      className={`${INPUT_CLS} pl-8`}
                    />
                  </div>
                  <p className="mt-2 text-[12px] text-white/45">
                    Usernames can be updated once every 7 days.
                  </p>
                </div>
              )}

              {field === 'title' && (
                <div>
                  <label className={LABEL_CLS}>Professional Title</label>
                  <input
                    autoFocus
                    value={values.title}
                    onChange={(e) => setValues((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Product Designer & Engineer"
                    className={INPUT_CLS}
                  />
                </div>
              )}

              {field === 'bio' && (
                <div>
                  <label className={LABEL_CLS}>Bio</label>
                  <textarea
                    autoFocus
                    rows={4}
                    value={values.bio}
                    onChange={(e) => setValues((p) => ({ ...p, bio: e.target.value }))}
                    placeholder="Tell people what you build and focus on."
                    className={TEXTAREA_CLS}
                  />
                </div>
              )}

              {field === 'organization' && (
                <div>
                  <label className={LABEL_CLS}>Organization</label>
                  <input
                    autoFocus
                    value={values.organization}
                    onChange={(e) => setValues((p) => ({ ...p, organization: e.target.value }))}
                    placeholder="Company, team, or studio"
                    className={INPUT_CLS}
                  />
                </div>
              )}

              {field === 'location' && (
                <div className="space-y-3">
                  <div>
                    <label className={LABEL_CLS}>Search Detected Location</label>
                    <div className="relative">
                      <input
                        autoFocus
                        value={locationQuery}
                        onChange={(e) => {
                          const q = e.target.value;
                          setLocationQuery(q);
                          const exactFallback = searchFallbackLocations(q).find(
                            (r) => r.label.toLowerCase() === q.trim().toLowerCase()
                          );
                          if (exactFallback) {
                            setVerifiedLocation(exactFallback.label);
                            setValues((p) => ({ ...p, location: exactFallback.label }));
                          } else {
                            setVerifiedLocation('');
                            setValues((p) => ({ ...p, location: q.trim() }));
                          }
                        }}
                        placeholder="Search a city or country…"
                        className={`${INPUT_CLS} pr-9`}
                      />
                      {locationSearching && (
                        <Loader2 className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-white/45" />
                      )}
                    </div>
                    <p className="mt-1.5 text-[11.5px] text-white/45">
                      {verifiedLocation && values.location === verifiedLocation
                        ? `Selected: ${verifiedLocation}`
                        : 'Select a detected city or country from the list below.'}
                    </p>
                  </div>

                  <div className="max-h-48 divide-y divide-white/[0.08] overflow-y-auto rounded-xl border border-white/[0.12] bg-[#000000]">
                    {locationResults.length === 0 ? (
                      <div className="px-3.5 py-4 text-center text-[12.5px] text-white/45">
                        {locationSearching
                          ? 'Detecting matching locations…'
                          : 'No recognized location matched your search.'}
                      </div>
                    ) : (
                      locationResults.map((loc) => {
                        const selected = verifiedLocation === loc.label;
                        return (
                          <button
                            key={loc.label}
                            type="button"
                            onClick={() => {
                              setLocationQuery(loc.label);
                              setVerifiedLocation(loc.label);
                              setValues((p) => ({ ...p, location: loc.label }));
                            }}
                            className={`no-btn-shadow flex w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left text-[13.5px] transition-colors ${
                              selected
                                ? 'bg-[#BDBDBD]/18 text-[#000000]'
                                : 'text-white/80 hover:bg-white/[0.05] hover:text-white'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#BDBDBD]" />
                              <span className="truncate">{loc.label}</span>
                            </span>
                            {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#BDBDBD]" />}
                          </button>
                        );
                      })
                    )}
                  </div>

                  {initialValues.location && (
                    <button
                      type="button"
                      onClick={() => {
                        setLocationQuery('');
                        setVerifiedLocation('');
                        setValues((p) => ({ ...p, location: '' }));
                      }}
                      className="no-btn-shadow text-[12px] text-white/50 underline-offset-4 hover:text-white hover:underline"
                    >
                      Remove location
                    </button>
                  )}
                </div>
              )}

              {field === 'website' && (
                <div className="space-y-2.5">
                  <div>
                    <label className={LABEL_CLS}>Website URL</label>
                    <input
                      ref={websiteInputRef}
                      autoFocus
                      type="url"
                      value={websiteCleared ? '' : values.website}
                      onFocus={(e) => {
                        if (websiteCleared) return;
                        const el = e.currentTarget;
                        window.requestAnimationFrame(() => {
                          if ((el.selectionStart ?? 0) < HTTPS_PREFIX.length) {
                            const pos = Math.max(HTTPS_PREFIX.length, el.value.length);
                            el.setSelectionRange(pos, pos);
                          }
                        });
                      }}
                      onClick={(e) => {
                        if (websiteCleared) return;
                        const el = e.currentTarget;
                        if ((el.selectionStart ?? 0) < HTTPS_PREFIX.length) {
                          const pos = Math.max(HTTPS_PREFIX.length, el.value.length);
                          el.setSelectionRange(pos, pos);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (websiteCleared) return;
                        const el = e.currentTarget;
                        const start = el.selectionStart ?? 0;
                        const end = el.selectionEnd ?? 0;
                        if (
                          (e.key === 'Backspace' && start <= HTTPS_PREFIX.length && end <= HTTPS_PREFIX.length) ||
                          (e.key === 'Delete' && start < HTTPS_PREFIX.length)
                        ) {
                          e.preventDefault();
                        }
                      }}
                      onChange={(e) => {
                        setWebsiteCleared(false);
                        const nextVal = ensureHttpsPrefix(e.target.value);
                        setValues((p) => ({ ...p, website: nextVal }));
                      }}
                      placeholder="https://yourdomain.com"
                      className={INPUT_CLS}
                    />
                  </div>
                  {!websiteCleared && values.website.length > HTTPS_PREFIX.length && !websiteValid && (
                    <p className="text-[12px] text-[#BDBDBD]">
                      Enter a valid website domain (e.g. https://example.com).
                    </p>
                  )}
                  <p className="text-[11.5px] text-white/45">
                    Must include a real domain and extension such as .com, .dev, or .io.
                  </p>
                  {initialValues.website && !websiteCleared && (
                    <button
                      type="button"
                      onClick={() => {
                        setWebsiteCleared(true);
                        setValues((p) => ({ ...p, website: '' }));
                      }}
                      className="no-btn-shadow text-[12px] text-white/50 underline-offset-4 hover:text-white hover:underline"
                    >
                      Remove website
                    </button>
                  )}
                </div>
              )}

              {field === 'birthday' && (
                <div className="space-y-3">
                  <div>
                    <label className={LABEL_CLS}>Date of Birth</label>
                    <div className="grid grid-cols-3 gap-2">
                      <CustomDropdown
                        value={bMonth}
                        options={MONTH_OPTIONS}
                        placeholder="Month"
                        onChange={(next) => setBMonth(next)}
                        ariaLabel="Birth month"
                      />
                      <CustomDropdown
                        value={bDay}
                        options={birthdayDayOptions}
                        placeholder="Day"
                        onChange={(next) => setBDay(next)}
                        ariaLabel="Birth day"
                      />
                      <CustomDropdown
                        value={bYear}
                        options={birthdayYearOptions}
                        placeholder="Year"
                        onChange={(next) => setBYear(next)}
                        ariaLabel="Birth year"
                      />
                    </div>
                  </div>
                  <p className="text-[12px] leading-relaxed text-white/50">
                    Your birthday can only be added once in a lifetime and cannot be changed after saving.
                  </p>
                </div>
              )}

              {field === 'status' && (
                <div>
                  <label className={LABEL_CLS}>Current Status</label>
                  <CustomDropdown
                    value={values.status}
                    options={PROFILE_STATUS_OPTIONS}
                    onChange={(next) =>
                      setValues((p) => ({ ...p, status: next as ProfileStatusType }))
                    }
                    ariaLabel="Profile status"
                  />
                </div>
              )}

              {field === 'availability' && (
                <>
                  <div>
                    <label className={LABEL_CLS}>Availability</label>
                    <CustomDropdown
                      value={values.availabilityMode}
                      options={AVAILABILITY_MODE_OPTIONS}
                      onChange={(next) =>
                        setValues((p) => ({ ...p, availabilityMode: next as AvailabilityMode }))
                      }
                      ariaLabel="Availability mode"
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Engagement Types</label>
                    <input
                      value={values.engagementTypes}
                      onChange={(e) =>
                        setValues((p) => ({ ...p, engagementTypes: e.target.value }))
                      }
                      placeholder="Freelance, Full-time, Advisory"
                      className={INPUT_CLS}
                    />
                    <p className="mt-1.5 text-[11.5px] text-white/40">Separate with commas.</p>
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Response Time</label>
                    <input
                      value={values.responseTime}
                      onChange={(e) => setValues((p) => ({ ...p, responseTime: e.target.value }))}
                      placeholder="e.g. Usually replies within 24h"
                      className={INPUT_CLS}
                    />
                  </div>
                </>
              )}

              {field === 'specializations' && (
                <div>
                  <label className={LABEL_CLS}>Specializations</label>
                  <CustomMultiSelect
                    values={values.specializations}
                    options={SPECIALIZATIONS_CATALOG}
                    onChange={(next) => setValues((p) => ({ ...p, specializations: next }))}
                    placeholder="Select specializations…"
                  />
                </div>
              )}

              {field === 'stack' && (
                <>
                  <div>
                    <label className={LABEL_CLS}>Languages</label>
                    <CustomMultiSelect
                      values={values.programmingLanguages}
                      options={PROGRAMMING_LANGUAGES_CATALOG}
                      onChange={(next) => setValues((p) => ({ ...p, programmingLanguages: next }))}
                      placeholder="Select languages…"
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLS}>Frameworks &amp; Tools</label>
                    <CustomMultiSelect
                      values={values.frameworksAndTech}
                      options={FRAMEWORKS_TECH_CATALOG}
                      onChange={(next) => setValues((p) => ({ ...p, frameworksAndTech: next }))}
                      placeholder="Select frameworks & tools…"
                    />
                  </div>
                </>
              )}

              {field === 'links' && (
                <div className="space-y-4">
                  {values.links.length > 0 && (
                    <div className="divide-y divide-white/[0.08] overflow-hidden rounded-xl border border-white/[0.12] bg-[#000000]">
                      {values.links.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-medium text-white">{item.label}</div>
                            <div className="truncate text-[11.5px] text-white/45">{item.url}</div>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove ${item.label}`}
                            onClick={() =>
                              setValues((p) => ({
                                ...p,
                                links: p.links.filter((l) => l.id !== item.id),
                              }))
                            }
                            className="no-btn-shadow flex h-7 w-7 shrink-0 items-center justify-center text-white/50 hover:text-[#BDBDBD]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2.5 border-t border-white/[0.08] pt-3">
                    <div className="text-[12px] font-medium text-white/60">Add Link</div>
                    <CustomDropdown
                      value={newPlatform}
                      options={SOCIAL_PLATFORM_OPTIONS}
                      onChange={(next) => setNewPlatform(next as ExternalPlatform)}
                      ariaLabel="Platform"
                    />
                    <input
                      value={newLinkLabel}
                      onChange={(e) => setNewLinkLabel(e.target.value)}
                      placeholder="Label (optional)"
                      className={INPUT_CLS}
                    />
                    <input
                      value={newLinkUrl}
                      onChange={(e) => setNewLinkUrl(e.target.value)}
                      placeholder="https://…"
                      className={INPUT_CLS}
                    />
                    <button
                      type="button"
                      onClick={handleAddLink}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#FFFFFF] text-[13px] font-semibold text-[#000000] transition-colors hover:bg-[#BDBDBD]"
                    >
                      <Plus className="h-4 w-4" />
                      Add Link
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
