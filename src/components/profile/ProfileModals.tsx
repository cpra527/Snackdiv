import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  GitBranch,
  Layers,
  Mail,
  Send,
  ShieldAlert,
  UserPlus,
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
  if (!project) return null;
  const linkedPubs = allResources.filter((r) => project.linkedPublicationIds.includes(r.id));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={project.title}
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/[0.16] bg-[#080A10] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.1] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] text-[#6B97FF]">{project.category}</span>
              <span className="text-white/30">·</span>
              <span className="font-mono text-[11px] text-white/60">{project.status}</span>
              {(project.startDate || project.endDate) && (
                <>
                  <span className="text-white/30">·</span>
                  <span className="font-mono text-[11px] text-white/50">
                    {project.startDate || '—'} → {project.endDate || 'Present'}
                  </span>
                </>
              )}
            </div>
            <h2 className="mt-1 text-[22px] font-semibold text-white">{project.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project details"
            className="flex h-8 w-8 items-center justify-center text-white/65 transition-colors hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {project.coverImageUrl && (
            <img
              src={sanitizeMediaOrHttpUrl(project.coverImageUrl)}
              alt={project.title}
              referrerPolicy="no-referrer"
              className="max-h-72 w-full rounded-xl border border-white/[0.12] object-cover"
            />
          )}

          <p className="text-[14px] leading-relaxed text-white/80">{project.description}</p>

          {project.caseStudy && (
            <div className="rounded-xl border border-white/[0.1] bg-white/[0.02] p-4">
              <h3 className="text-[12px] font-semibold uppercase tracking-wider text-white/50">
                Case Study & Architecture
              </h3>
              <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-white/75">
                {project.caseStudy}
              </p>
            </div>
          )}

          {project.mediaGallery.length > 0 && (
            <div>
              <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-white/50">
                Media Gallery
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {project.mediaGallery.map((m) => (
                  <div key={m.id} className="overflow-hidden rounded-xl border border-white/[0.12] bg-black">
                    <img
                      src={sanitizeHttpUrl(m.url)}
                      alt={m.caption || project.title}
                      referrerPolicy="no-referrer"
                      className="h-40 w-full object-cover"
                    />
                    {m.caption && (
                      <div className="px-3 py-1.5 text-[12px] text-white/65">{m.caption}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {project.techTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {project.techTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md border border-white/[0.14] bg-white/[0.03] px-2.5 py-1 font-mono text-[11.5px] text-white/80"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {linkedPubs.length > 0 && (
            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-white/50">
                <Layers className="h-3.5 w-3.5 text-[#6B97FF]" />
                Linked Tressle Publications
              </h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {linkedPubs.map((pub) => (
                  <button
                    key={pub.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenResource?.(pub);
                    }}
                    className="flex items-center justify-between rounded-xl border border-[#3462FF]/35 bg-[#1F5EFF]/10 px-3 py-2.5 text-left transition-colors hover:bg-[#1F5EFF]/20"
                  >
                    <div>
                      <div className="text-[13px] font-medium text-white">{pub.title}</div>
                      <div className="font-mono text-[11px] text-[#9BB8FF]">
                        {pub.framework} · {pub.category}
                      </div>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 text-[#9BB8FF]" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {(project.collaborators.length > 0 || project.credits) && (
            <div className="rounded-xl border border-white/[0.1] bg-white/[0.02] p-3.5 text-[12.5px] text-white/70">
              {project.credits && <div>Credits: {project.credits}</div>}
              {project.collaborators.length > 0 && (
                <div className="mt-1">
                  Collaborators:{' '}
                  {project.collaborators.map((c) => `${c.name} (${c.role})`).join(', ')}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 border-t border-white/[0.1] pt-4">
            {project.websiteUrl && (
              <a
                href={sanitizeHttpUrl(project.websiteUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#2563EB] px-4 text-[12.5px] font-semibold text-white hover:bg-[#1D4ED8]"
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
                <span>{project.websiteMeta?.siteName || project.websiteMeta?.title || 'Visit Live Site'}</span>
              </a>
            )}
            {project.repoUrl && (
              <a
                href={sanitizeHttpUrl(project.repoUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#202020] bg-[#0A0A0A] px-4 text-[12.5px] font-medium text-white hover:border-[#343434]"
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
                <span>{project.repoMeta?.fullName || project.repoMeta?.name || 'Repository'}</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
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
  const [copied, setCopied] = useState<string | null>(null);

  const username = profileData?.profile.username ?? '';
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://tressles.vercel.app';
  const profileUrl = `${origin}/@${username}`;
  const apiUrl = `${origin}/api/profiles/by-username/${username}`;
  const embedCode = `<iframe src="${profileUrl}" title="${profileData?.profile.displayName || username} on Tressle" width="100%" height="640" style="border:1px solid #222;border-radius:14px;"></iframe>`;

  useEffect(() => {
    if (!open || !username) return;
    QRCode.toDataURL(profileUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#FFFFFF', light: '#07090F' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [open, username, profileUrl]);

  if (!open || !profileData) return null;

  const copyValue = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      onNotify(`Copied ${label}`);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      onNotify('Clipboard unavailable');
    }
  };

  const handleDownloadPortfolioHtml = () => {
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${profileData.profile.displayName} (@${profileData.profile.username}) — Tressle Portfolio</title>
<style>body{margin:0;padding:40px;font-family:system-ui,sans-serif;background:${profileData.publishedLayout.themeTokens.canvasBg};color:${profileData.publishedLayout.themeTokens.textPrimary};}main{max-width:860px;margin:0 auto;}.card{background:${profileData.publishedLayout.themeTokens.cardBg};border:1px solid rgba(255,255,255,.15);border-radius:12px;padding:20px;margin-top:16px;}</style>
</head>
<body>
<main>
  <h1>${profileData.profile.displayName}</h1>
  <p>${profileData.profile.professionalTitle} · @${profileData.profile.displayUsername}</p>
  <p>${profileData.profile.bio}</p>
  <h2>Portfolio Projects</h2>
  ${profileData.projects
    .map(
      (p) =>
        `<div class="card"><h3>${p.title}</h3><p>${p.description}</p><small>${p.category} · ${p.status}</small></div>`
    )
    .join('\n')}
</main>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${username}-portfolio.html`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Exported standalone HTML portfolio');
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(profileData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${username}-profile.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Exported public profile JSON');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="w-full max-w-xl rounded-2xl border border-white/[0.16] bg-[#080A10] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.1] pb-3.5">
          <h3 className="text-[17px] font-semibold text-white">Share, QR Code & Export</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="flex h-8 w-8 items-center justify-center text-white/60 transition-colors hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-[180px_1fr]">
          <div className="flex flex-col items-center justify-center rounded-xl border border-white/[0.12] bg-[#05070C] p-3">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt={`QR code for @${username}`} className="h-40 w-40 rounded-lg" />
            ) : (
              <div className="flex h-40 w-40 items-center justify-center text-xs text-white/40">
                Generating QR…
              </div>
            )}
            <span className="mt-2 font-mono text-[11px] text-white/60">/@{username}</span>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-[11px] font-medium text-white/50">Public Profile URL</label>
              <div className="mt-1 flex gap-1.5">
                <input
                  readOnly
                  value={profileUrl}
                  className="h-9 flex-1 rounded-lg border border-white/[0.14] bg-black px-2.5 font-mono text-[12px] text-white/85"
                />
                <button
                  type="button"
                  onClick={() => copyValue('url', profileUrl, 'profile URL')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.16] bg-white/[0.04] px-3 text-[12px] text-white hover:bg-white/[0.08]"
                >
                  {copied === 'url' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-medium text-white/50">Public Profile JSON API</label>
              <div className="mt-1 flex gap-1.5">
                <input
                  readOnly
                  value={apiUrl}
                  className="h-9 flex-1 rounded-lg border border-white/[0.14] bg-black px-2.5 font-mono text-[11.5px] text-white/75"
                />
                <button
                  type="button"
                  onClick={() => copyValue('api', apiUrl, 'JSON API URL')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.16] bg-white/[0.04] px-3 text-[12px] text-white hover:bg-white/[0.08]"
                >
                  {copied === 'api' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Code2 className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-medium text-white/50">Embed HTML Snippet</label>
              <div className="mt-1 flex gap-1.5">
                <input
                  readOnly
                  value={embedCode}
                  className="h-9 flex-1 rounded-lg border border-white/[0.14] bg-black px-2.5 font-mono text-[11px] text-white/65"
                />
                <button
                  type="button"
                  onClick={() => copyValue('embed', embedCode, 'embed snippet')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.16] bg-white/[0.04] px-3 text-[12px] text-white hover:bg-white/[0.08]"
                >
                  {copied === 'embed' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={handleDownloadPortfolioHtml}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.16] bg-white/[0.04] px-3 text-[12px] font-medium text-white hover:bg-white/[0.08]"
              >
                <Download className="h-3.5 w-3.5 text-[#6B97FF]" />
                Export Portfolio HTML
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.16] bg-white/[0.04] px-3 text-[12px] font-medium text-white hover:bg-white/[0.08]"
              >
                <Download className="h-3.5 w-3.5 text-[#6B97FF]" />
                Export JSON
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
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

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setSubmitting(true);
    await onSend({ body, kind, projectTitle, roleProposed });
    setSubmitting(false);
    setBody('');
    setProjectTitle('');
    setRoleProposed('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <form
        onSubmit={submit}
        className="w-full max-w-md space-y-4 rounded-2xl border border-white/[0.16] bg-[#080A10] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-[16px] font-semibold text-white">
            <Mail className="h-4 w-4 text-[#6B97FF]" />
            Contact {targetName}
          </h3>
          <button type="button" onClick={onClose} className="text-white/55 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-lg border border-white/[0.12] bg-black p-1">
          <button
            type="button"
            onClick={() => setKind('message')}
            className={`rounded-md py-1.5 text-[12px] font-medium ${
              kind === 'message' ? 'bg-[#1F5EFF] text-white' : 'text-white/60 hover:text-white'
            }`}
          >
            Direct Message
          </button>
          <button
            type="button"
            onClick={() => setKind('collaboration-invite')}
            className={`rounded-md py-1.5 text-[12px] font-medium ${
              kind === 'collaboration-invite'
                ? 'bg-[#1F5EFF] text-white'
                : 'text-white/60 hover:text-white'
            }`}
          >
            Collaboration Invite
          </button>
        </div>

        {kind === 'collaboration-invite' && (
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="Project title"
              className="h-9 rounded-lg border border-white/[0.14] bg-black px-3 text-[12.5px] text-white placeholder:text-white/35"
            />
            <input
              value={roleProposed}
              onChange={(e) => setRoleProposed(e.target.value)}
              placeholder="Proposed role"
              className="h-9 rounded-lg border border-white/[0.14] bg-black px-3 text-[12.5px] text-white placeholder:text-white/35"
            />
          </div>
        )}

        <textarea
          required
          rows={4}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={
            kind === 'collaboration-invite'
              ? 'Describe scope, timeline, and collaboration goals…'
              : 'Write your message…'
          }
          className="w-full rounded-lg border border-white/[0.14] bg-black p-3 text-[13px] text-white placeholder:text-white/35"
        />

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-white/[0.14] px-3.5 text-[12.5px] text-white/75"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="btn-intec inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-[12.5px] font-semibold text-white disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {submitting ? 'Sending…' : kind === 'collaboration-invite' ? 'Send Invite' : 'Send Message'}
          </button>
        </div>
      </form>
    </div>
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
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/[0.16] bg-[#080A10] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.1] pb-3">
          <h3 className="text-[15.5px] font-semibold text-white">{title}</h3>
          <button type="button" onClick={onClose} className="text-white/55 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 space-y-2">
          {users.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-white/50">No connections visible here.</p>
          ) : (
            users.map((u) => (
              <button
                key={u.userId}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectUsername(u.username);
                }}
                className="flex w-full items-center justify-between rounded-xl border border-white/[0.1] bg-white/[0.02] px-3 py-2.5 text-left hover:border-white/30"
              >
                <div>
                  <div className="text-[13.5px] font-medium text-white">{u.displayName}</div>
                  <div className="font-mono text-[11.5px] text-white/50">@{u.displayUsername}</div>
                </div>
                <span className="text-[12px] text-[#6B97FF]">View →</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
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
  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 10) return;
    setSubmitting(true);
    await onSubmit(relationship, text);
    setSubmitting(false);
    setText('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 rounded-2xl border border-white/[0.16] bg-[#080A10] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-[16px] font-semibold text-white">
            <UserPlus className="h-4 w-4 text-[#6B97FF]" />
            Recommend {targetName}
          </h3>
          <button type="button" onClick={onClose} className="text-white/55 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div>
          <label className="text-[11.5px] text-white/60">Relationship context</label>
          <input
            value={relationship}
            onChange={(e) => setRelationship(e.target.value)}
            required
            className="mt-1 h-9 w-full rounded-lg border border-white/[0.14] bg-black px-3 text-[13px] text-white"
          />
        </div>
        <div>
          <label className="text-[11.5px] text-white/60">Recommendation</label>
          <textarea
            required
            minLength={10}
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Share specific feedback about their craft, engineering, or collaboration…"
            className="mt-1 w-full rounded-lg border border-white/[0.14] bg-black p-3 text-[13px] text-white placeholder:text-white/35"
          />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-9 rounded-lg border border-white/[0.14] px-3.5 text-[12.5px] text-white/75">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-intec h-9 rounded-lg px-4 text-[12.5px] font-semibold text-white">
            {submitting ? 'Submitting…' : 'Submit Recommendation'}
          </button>
        </div>
      </form>
    </div>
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
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await onSubmit(reason, details);
          setDetails('');
          onClose();
        }}
        className="w-full max-w-md space-y-4 rounded-2xl border border-white/[0.16] bg-[#080A10] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-[16px] font-semibold text-white">
            <ShieldAlert className="h-4 w-4 text-amber-400" />
            Report @{targetUsername}
          </h3>
          <button type="button" onClick={onClose} className="text-white/55 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <CustomDropdown
          label="Reason"
          value={reason}
          options={[
            { value: 'Spam or impersonation', label: 'Spam or impersonation' },
            { value: 'Harassment or abuse', label: 'Harassment or abuse' },
            { value: 'Intellectual property infringement', label: 'Intellectual property infringement' },
            { value: 'Malicious links or security issue', label: 'Malicious links or security issue' },
          ]}
          onChange={setReason}
        />
        <textarea
          rows={3}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Optional details for moderation review…"
          className="w-full rounded-lg border border-white/[0.14] bg-black p-3 text-[13px] text-white placeholder:text-white/35"
        />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-9 rounded-lg border border-white/[0.14] px-3.5 text-[12.5px] text-white/75">
            Cancel
          </button>
          <button type="submit" className="h-9 rounded-lg bg-red-600 px-4 text-[12.5px] font-semibold text-white hover:bg-red-500">
            Submit Report
          </button>
        </div>
      </form>
    </div>
  );
}
