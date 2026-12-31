import { useEffect, useState } from 'react';
import { Loader2, Plus, Trash2, X } from 'lucide-react';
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
import type {
  AvailabilityMode,
  DisplayNameFontId,
  ExternalIntegrationLink,
  ExternalPlatform,
  ProfileStatusType,
} from '../../types/profile';
import { sanitizeHttpUrl } from '../../utils/profileSanitizer';
import { CustomDropdown, CustomMultiSelect } from './CustomDropdown';

export type EditableProfileField =
  | 'displayName'
  | 'username'
  | 'title'
  | 'bio'
  | 'organization'
  | 'location'
  | 'website'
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
  status: 'Status',
  availability: 'Availability',
  specializations: 'Specializations',
  stack: 'Stack',
  links: 'Links',
};

const INPUT_CLS =
  'h-10 w-full rounded-xl border border-white/[0.14] bg-[#000000] px-3.5 text-[14px] text-white placeholder:text-white/35 focus:border-[#2563EB] focus:outline-none';
const TEXTAREA_CLS =
  'w-full rounded-xl border border-white/[0.14] bg-[#000000] p-3.5 text-[14px] leading-relaxed text-white placeholder:text-white/35 focus:border-[#2563EB] focus:outline-none';
const LABEL_CLS = 'mb-1.5 block text-[12px] font-medium text-white/60';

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

  // Add-link draft controls
  const [newPlatform, setNewPlatform] = useState<ExternalPlatform>('github');
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');

  useEffect(() => {
    if (field) {
      setValues(structuredClone(initialValues));
      setNewPlatform('github');
      setNewLinkLabel('');
      setNewLinkUrl('');
      setSaving(false);
    }
  }, [field, initialValues]);

  useEffect(() => {
    if (!field) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [field, onClose]);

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
        return values.location !== initialValues.location;
      case 'website':
        return values.website !== initialValues.website;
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
    const ok = await onSave(field, values);
    setSaving(false);
    if (ok) {
      onClose();
    }
  };

  const handleAddLink = () => {
    const cleanUrl = sanitizeHttpUrl(newLinkUrl);
    if (!cleanUrl) {
      onNotify('Enter a valid URL (https://…)');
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
            className="relative z-10 w-full max-w-[440px] rounded-2xl border border-white/[0.14] bg-[#0A0A0A] shadow-2xl"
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
                <div>
                  <label className={LABEL_CLS}>Location</label>
                  <input
                    autoFocus
                    value={values.location}
                    onChange={(e) => setValues((p) => ({ ...p, location: e.target.value }))}
                    placeholder="City, Country"
                    className={INPUT_CLS}
                  />
                </div>
              )}

              {field === 'website' && (
                <div>
                  <label className={LABEL_CLS}>Website URL</label>
                  <input
                    autoFocus
                    value={values.website}
                    onChange={(e) => setValues((p) => ({ ...p, website: e.target.value }))}
                    placeholder="https://yourdomain.com"
                    className={INPUT_CLS}
                  />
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
                            className="no-btn-shadow flex h-7 w-7 shrink-0 items-center justify-center text-white/50 hover:text-red-300"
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
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#1F5EFF] text-[13px] font-semibold text-white transition-colors hover:bg-[#3271FF]"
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
