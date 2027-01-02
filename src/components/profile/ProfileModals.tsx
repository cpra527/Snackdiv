import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { AnimatePresence, motion } from 'motion/react';
import {
  ExternalLink,
  GitBranch,
  Layers,
  Loader2,
  Share2,
  X,
} from 'lucide-react';
import type { ResourceItem } from '../../types/library';
import type {
  AuthorizedPublicProfile,
  CreatorSummaryCard,
  PortfolioProject,
} from '../../types/profile';
import { sanitizeHttpUrl, sanitizeMediaOrHttpUrl } from '../../utils/profileSanitizer';
import { CustomDropdown } from './CustomDropdown';

const UNIFIED_INPUT_CLS =
  'h-10 w-full rounded-xl border border-white/[0.14] bg-[#000000] px-3.5 text-[14px] text-white placeholder:text-white/35 focus:border-[#BDBDBD] focus:outline-none';
const UNIFIED_TEXTAREA_CLS =
  'w-full rounded-xl border border-white/[0.14] bg-[#000000] p-3.5 text-[14px] leading-relaxed text-white placeholder:text-white/35 focus:border-[#BDBDBD] focus:outline-none';
const UNIFIED_LABEL_CLS = 'mb-1.5 block text-[12px] font-medium text-white/60';

export function ProjectDetailModal({
  project,
  allResources,
  onClose,
  onOpenResource,
}: {
  project: PortfolioProject | null;
  allResources: ResourceItem[];
  onClose: () => void;
  onOpenResource?: (res: ResourceItem) => void;
}) {
  useEffect(() => {
    if (!project) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [project, onClose]);

  const linkedPubs = project
    ? allResources.filter((r) => project.linkedPublicationIds.includes(r.id))
    : [];

  return (
    <AnimatePresence>
      {project && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={project.title}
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
            <div className="flex items-center justify-between border-b border-white/[0.1] px-4 py-3.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close project details"
                className="no-btn-shadow flex h-8 w-8 items-center justify-center text-white/60 transition-colors hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <h2 className="truncate px-2 text-[14.5px] font-semibold text-white">
                {project.title}
              </h2>

              <span className="min-w-[32px]" aria-hidden="true" />
            </div>

            <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5">
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-white/55">
                <span className="text-[#BDBDBD]">{project.category}</span>
                <span className="text-white/30">·</span>
                <span>{project.status}</span>
                {(project.startDate || project.endDate) && (
                  <>
                    <span className="text-white/30">·</span>
                    <span>
                      {project.startDate || '—'} → {project.endDate || 'Present'}
                    </span>
                  </>
                )}
              </div>

              {project.coverImageUrl && (
                <img
                  src={sanitizeMediaOrHttpUrl(project.coverImageUrl)}
                  alt={project.title}
                  referrerPolicy="no-referrer"
                  className="max-h-60 w-full rounded-xl border border-white/[0.14] object-cover"
                />
              )}

              <p className="text-[13.5px] leading-relaxed text-white/80">
                {project.description}
              </p>

              {project.caseStudy && (
                <div className="rounded-xl border border-white/[0.12] bg-[#000000] p-3.5">
                  <h3 className="text-[11.5px] font-semibold uppercase tracking-wider text-white/50">
                    Case Study &amp; Architecture
                  </h3>
                  <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-white/75">
                    {project.caseStudy}
                  </p>
                </div>
              )}

              {project.mediaGallery.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {project.mediaGallery.map((m) => (
                    <div key={m.id} className="overflow-hidden rounded-xl border border-white/[0.14] bg-[#000000]">
                      <img
                        src={sanitizeHttpUrl(m.url)}
                        alt={m.caption || project.title}
                        referrerPolicy="no-referrer"
                        className="h-36 w-full object-cover"
                      />
                      {m.caption && (
                        <div className="px-3 py-1.5 text-[12px] text-white/65">{m.caption}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {project.techTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {project.techTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg border border-white/[0.14] bg-[#000000] px-2.5 py-1 text-[11.5px] text-white/80"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {linkedPubs.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[12px] font-medium text-white/60">
                    <Layers className="h-3.5 w-3.5 text-[#BDBDBD]" />
                    Linked Publications
                  </div>
                  <div className="space-y-2">
                    {linkedPubs.map((pub) => (
                      <button
                        key={pub.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenResource?.(pub);
                        }}
                        className="flex w-full items-center justify-between rounded-xl border border-white/[0.14] bg-[#000000] px-3 py-2.5 text-left hover:border-[#BDBDBD]"
                      >
                        <div>
                          <div className="text-[13px] font-medium text-white">{pub.title}</div>
                          <div className="text-[11px] text-white/50">
                            {pub.framework} · {pub.category}
                          </div>
                        </div>
                        <ExternalLink className="h-3.5 w-3.5 text-[#BDBDBD]" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(project.collaborators.length > 0 || project.credits) && (
                <div className="rounded-xl border border-white/[0.12] bg-[#000000] p-3.5 text-[12.5px] text-white/70">
                  {project.credits && <div>Credits: {project.credits}</div>}
                  {project.collaborators.length > 0 && (
                    <div className="mt-1">
                      Collaborators:{' '}
                      {project.collaborators.map((c) => `${c.name} (${c.role})`).join(', ')}
                    </div>
                  )}
                </div>
              )}

              {(project.websiteUrl || project.repoUrl) && (
                <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.1] pt-3">
                  {project.websiteUrl && (
                    <a
                      href={sanitizeHttpUrl(project.websiteUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#FFFFFF] px-4 text-[12.5px] font-semibold text-[#000000] hover:bg-[#BDBDBD]"
                    >
                      {project.websiteMeta?.faviconUrl ? (
                        <img
                          src={sanitizeHttpUrl(project.websiteMeta.faviconUrl)}
                          alt=""
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                          className="h-4 w-4 shrink-0 rounded-sm object-contain"
                        />
                      ) : (
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>
                        {project.websiteMeta?.siteName ||
                          project.websiteMeta?.title ||
                          'Visit Live Site'}
                      </span>
                    </a>
                  )}
                  {project.repoUrl && (
                    <a
                      href={sanitizeHttpUrl(project.repoUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/[0.14] bg-[#000000] px-4 text-[12.5px] font-medium text-white hover:border-white/30"
                    >
                      {project.repoMeta?.avatarUrl ? (
                        <img
                          src={sanitizeHttpUrl(project.repoMeta.avatarUrl)}
                          alt=""
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                          className="h-4 w-4 shrink-0 rounded-full object-cover"
                        />
                      ) : (
                        <GitBranch className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>
                        {project.repoMeta?.fullName ||
                          project.repoMeta?.name ||
                          'Repository'}
                      </span>
                    </a>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function ShareAndQrModal({
  open,
  profileData,
  onClose,
  onNotify,
}: {
  open: boolean;
  profileData: AuthorizedPublicProfile | null;
  onClose: () => void;
  onNotify: (msg: string) => void;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const username = profileData?.profile.username ?? '';
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://tressles.vercel.app';
  const profileUrl = `${origin}/@${username}`;

  useEffect(() => {
    if (!open || !username) return;
    QRCode.toDataURL(profileUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#FFFFFF', light: '#000000' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [open, username, profileUrl]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleShareClick = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: profileData?.profile.displayName || `@${username}`,
          url: profileUrl,
        });
        return;
      } catch {
        // Fallback to copy if share sheet dismissed or unsupported
      }
    }
    try {
      await navigator.clipboard.writeText(profileUrl);
      onNotify('Copied profile link');
    } catch {
      onNotify('Clipboard unavailable');
    }
  };

  return (
    <AnimatePresence>
      {open && profileData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Share profile"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/85"
          />

          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-[400px] rounded-2xl border border-[#242424] bg-[#000000]"
          >
            <div className="flex items-center justify-between border-b border-[#242424] px-4 py-3.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close share dialog"
                className="no-btn-shadow flex h-8 w-8 items-center justify-center text-white/60 transition-colors hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <h2 className="text-[14.5px] font-semibold text-white">Share</h2>

              <span className="min-w-[32px]" aria-hidden="true" />
            </div>

            <div className="flex flex-col items-center gap-5 p-6">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code for @${username}`}
                  className="h-52 w-52 object-contain"
                />
              ) : (
                <div className="flex h-52 w-52 items-center justify-center text-[12.5px] text-white/40">
                  Generating QR…
                </div>
              )}

              <div className="flex w-full items-center gap-2">
                <input
                  readOnly
                  value={profileUrl}
                  aria-label="Profile link"
                  onFocus={(e) => e.currentTarget.select()}
                  className="h-10 min-w-0 flex-1 rounded-xl border border-[#242424] bg-[#000000] px-3.5 text-[13px] text-white/85 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleShareClick}
                  aria-label="Share profile link"
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#242424] bg-[#000000] px-4 text-[13px] font-medium text-white transition-colors hover:border-[#383838]"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function MessageCreatorModal({
  open,
  mode,
  targetName,
  onClose,
  onSend,
}: {
  open: boolean;
  mode: 'message' | 'collaboration-invite';
  targetName: string;
  onClose: () => void;
  onSend: (payload: {
    body: string;
    kind: 'message' | 'collaboration-invite';
    projectTitle?: string;
    roleProposed?: string;
  }) => Promise<void>;
}) {
  const [kind, setKind] = useState<'message' | 'collaboration-invite'>(mode);
  const [projectTitle, setProjectTitle] = useState('');
  const [roleProposed, setRoleProposed] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setKind(mode);
  }, [mode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const canSubmit = body.trim().length > 0 && !submitting;

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    await onSend({ body, kind, projectTitle, roleProposed });
    setSubmitting(false);
    setBody('');
    setProjectTitle('');
    setRoleProposed('');
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Contact ${targetName}`}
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
            <div className="flex items-center justify-between border-b border-white/[0.1] px-4 py-3.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Cancel"
                className="no-btn-shadow flex h-8 w-8 items-center justify-center text-white/60 transition-colors hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <h2 className="truncate px-2 text-[14.5px] font-semibold text-white">
                Contact {targetName}
              </h2>

              <button
                type="button"
                onClick={submit}
                disabled={!canSubmit}
                className={`no-btn-shadow inline-flex min-w-[48px] items-center justify-end bg-transparent px-1 py-1 text-[14px] transition-colors ${
                  canSubmit
                    ? 'cursor-pointer font-semibold text-white'
                    : 'cursor-default font-medium text-white/35'
                }`}
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin text-white" /> : 'Send'}
              </button>
            </div>

            <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5">
              <div>
                <label className={UNIFIED_LABEL_CLS}>Message Type</label>
                <CustomDropdown
                  value={kind}
                  options={[
                    { value: 'message', label: 'Direct Message' },
                    { value: 'collaboration-invite', label: 'Collaboration Invite' },
                  ]}
                  onChange={(next) =>
                    setKind(next as 'message' | 'collaboration-invite')
                  }
                  ariaLabel="Message type"
                />
              </div>

              {kind === 'collaboration-invite' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={UNIFIED_LABEL_CLS}>Project Title</label>
                    <input
                      value={projectTitle}
                      onChange={(e) => setProjectTitle(e.target.value)}
                      placeholder="Project title"
                      className={UNIFIED_INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className={UNIFIED_LABEL_CLS}>Proposed Role</label>
                    <input
                      value={roleProposed}
                      onChange={(e) => setRoleProposed(e.target.value)}
                      placeholder="Proposed role"
                      className={UNIFIED_INPUT_CLS}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className={UNIFIED_LABEL_CLS}>Message</label>
                <textarea
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={
                    kind === 'collaboration-invite'
                      ? 'Describe scope, timeline, and collaboration goals…'
                      : 'Write your message…'
                  }
                  className={UNIFIED_TEXTAREA_CLS}
                />
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function ConnectionsListModal({
  open,
  title,
  users,
  onClose,
  onSelectUsername,
}: {
  open: boolean;
  title: string;
  users: CreatorSummaryCard[];
  onClose: () => void;
  onSelectUsername: (username: string) => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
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
            <div className="flex items-center justify-between border-b border-white/[0.1] px-4 py-3.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="no-btn-shadow flex h-8 w-8 items-center justify-center text-white/60 transition-colors hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <h2 className="truncate px-2 text-[14.5px] font-semibold text-white">
                {title}
              </h2>

              <span className="min-w-[32px]" aria-hidden="true" />
            </div>

            <div className="max-h-[70vh] space-y-2 overflow-y-auto p-5">
              {users.length === 0 ? (
                <p className="py-6 text-center text-[13px] text-white/50">
                  No connections visible here.
                </p>
              ) : (
                users.map((u) => (
                  <button
                    key={u.userId}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectUsername(u.username);
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-white/[0.14] bg-[#000000] px-3.5 py-2.5 text-left transition-colors hover:border-[#BDBDBD]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[13.5px] font-medium text-white">
                        {u.displayName}
                      </div>
                      <div className="truncate text-[12px] text-white/50">
                        @{u.displayUsername}
                      </div>
                    </div>
                    <span className="shrink-0 text-[12px] font-medium text-[#BDBDBD]">
                      View →
                    </span>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function WriteTestimonialModal({
  open,
  targetName,
  onClose,
  onSubmit,
}: {
  open: boolean;
  targetName: string;
  onClose: () => void;
  onSubmit: (relationship: string, text: string) => Promise<void>;
}) {
  const [relationship, setRelationship] = useState('Collaborated on a project');
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const canSubmit = relationship.trim().length > 0 && text.trim().length >= 10 && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    await onSubmit(relationship, text);
    setSubmitting(false);
    setText('');
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Recommend ${targetName}`}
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
            <div className="flex items-center justify-between border-b border-white/[0.1] px-4 py-3.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Cancel"
                className="no-btn-shadow flex h-8 w-8 items-center justify-center text-white/60 transition-colors hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <h2 className="truncate px-2 text-[14.5px] font-semibold text-white">
                Recommend {targetName}
              </h2>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={!canSubmit}
                className={`no-btn-shadow inline-flex min-w-[48px] items-center justify-end bg-transparent px-1 py-1 text-[14px] transition-colors ${
                  canSubmit
                    ? 'cursor-pointer font-semibold text-white'
                    : 'cursor-default font-medium text-white/35'
                }`}
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin text-white" /> : 'Save'}
              </button>
            </div>

            <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5">
              <div>
                <label className={UNIFIED_LABEL_CLS}>Relationship Context</label>
                <input
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  className={UNIFIED_INPUT_CLS}
                />
              </div>
              <div>
                <label className={UNIFIED_LABEL_CLS}>Recommendation</label>
                <textarea
                  rows={4}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Share specific feedback about their craft or collaboration…"
                  className={UNIFIED_TEXTAREA_CLS}
                />
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function ReportProfileModal({
  open,
  targetUsername,
  onClose,
  onSubmit,
}: {
  open: boolean;
  targetUsername: string;
  onClose: () => void;
  onSubmit: (reason: string, details: string) => Promise<void>;
}) {
  const [reason, setReason] = useState('Spam or impersonation');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleReport = async () => {
    if (submitting) return;
    setSubmitting(true);
    await onSubmit(reason, details);
    setSubmitting(false);
    setDetails('');
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Report @${targetUsername}`}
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
            <div className="flex items-center justify-between border-b border-white/[0.1] px-4 py-3.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Cancel"
                className="no-btn-shadow flex h-8 w-8 items-center justify-center text-white/60 transition-colors hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <h2 className="truncate px-2 text-[14.5px] font-semibold text-white">
                Report @{targetUsername}
              </h2>

              <button
                type="button"
                onClick={handleReport}
                disabled={submitting}
                className="no-btn-shadow inline-flex min-w-[48px] cursor-pointer items-center justify-end bg-transparent px-1 py-1 text-[14px] font-semibold text-white transition-colors"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin text-white" /> : 'Submit'}
              </button>
            </div>

            <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5">
              <div>
                <label className={UNIFIED_LABEL_CLS}>Reason</label>
                <CustomDropdown
                  value={reason}
                  options={[
                    { value: 'Spam or impersonation', label: 'Spam or impersonation' },
                    { value: 'Harassment or abuse', label: 'Harassment or abuse' },
                    { value: 'Intellectual property infringement', label: 'Intellectual property infringement' },
                    { value: 'Malicious links or security issue', label: 'Malicious links or security issue' },
                  ]}
                  onChange={setReason}
                  ariaLabel="Report reason"
                />
              </div>
              <div>
                <label className={UNIFIED_LABEL_CLS}>Details</label>
                <textarea
                  rows={3}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Optional details for moderation review…"
                  className={UNIFIED_TEXTAREA_CLS}
                />
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
