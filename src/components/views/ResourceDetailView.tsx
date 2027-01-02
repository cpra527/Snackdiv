import { useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  CreditCard,
  Download,
  Heart,
  Pencil,
  Share2,
  Trash2,
} from 'lucide-react';
import { formatCurrency } from '../../utils/receiptLogic';
import type {
  ResourceCollection,
  ResourceItem,
  WorkspaceProject,
} from '../../types/library';
import { bumpSemver } from '../../utils/documentationLogic';
import { formatCompactNumber } from '../../utils/libraryLogic';
import { CodeViewer } from '../CodeViewer';
import { LivePreviewStage } from '../LivePreviewStage';
import type { PreviewCustomization } from '../RightContextPanel';

interface ResourceDetailViewProps {
  resource: ResourceItem;
  allResources: ResourceItem[];
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  collections: ResourceCollection[];
  projects: WorkspaceProject[];
  onToggleInCollection: (colId: string, resId: string) => void;
  onToggleInProject: (projId: string, resId: string) => void;
  customization: PreviewCustomization;
  onUpdateCustomization: (next: Partial<PreviewCustomization>) => void;
  onBack: () => void;
  onOpenResource: (item: ResourceItem) => void;
  onShare: (url: string, label: string) => void;
  onDownload: (item: ResourceItem) => void;
  onPurchase: (item: ResourceItem) => void;
  onUpdateResource?: (updated: ResourceItem) => void;
  onDeleteResource?: (id: string) => void;
}

export function ResourceDetailView({
  resource,
  allResources,
  isFavorite,
  onToggleFavorite,
  collections,
  projects,
  onToggleInCollection,
  onToggleInProject,
  customization,
  onUpdateCustomization,
  onBack,
  onOpenResource,
  onShare,
  onDownload,
  onPurchase,
  onUpdateResource,
  onDeleteResource,
}: ResourceDetailViewProps) {
  const [tab, setTab] = useState<'preview' | 'code' | 'props' | 'docs'>('preview');
  const [saveMenuOpen, setSaveMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftDesc, setDraftDesc] = useState(resource.description);
  const [draftCode, setDraftCode] = useState(resource.code);
  const [draftDocs, setDraftDocs] = useState(resource.docsMarkdown);
  const [draftVersion, setDraftVersion] = useState(() => bumpSemver(resource.version, 'minor'));

  const related = allResources
    .filter((r) => r.id !== resource.id && r.category === resource.category)
    .slice(0, 3);

  const ext = resource.framework === 'SVG' ? 'svg' : resource.language === 'HTML' ? 'html' : 'tsx';

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-6 px-5 py-6 md:px-8 md:py-7">
      {/* Back breadcrumb & actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-[13px] text-white/60 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to {resource.category}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleFavorite(resource.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
              isFavorite
                ? 'bg-intec-soft border-[#BDBDBD]/45 text-[#FFFFFF]'
                : 'border-white/[0.18] bg-white/[0.03] text-white/90 hover:border-white/[0.36]'
            }`}
          >
            <Heart className="h-3.5 w-3.5" fill={isFavorite ? 'currentColor' : 'none'} />
            <span>{isFavorite ? 'Saved' : 'Favorite'}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setSaveMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] px-3 py-1.5 text-[12.5px] font-medium text-white/90 hover:border-white/[0.36]"
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>Add to</span>
            </button>

            {saveMenuOpen && (
              <div className="absolute right-0 top-full z-30 mt-2 w-56 rounded-xl border border-white/[0.18] bg-white/[0.03] p-2 shadow-2xl">
                <div className="px-2 py-1 text-[11px] font-medium text-white/60">
                  Collections
                </div>
                {collections.map((c) => {
                  const inside = c.resourceIds.includes(resource.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onToggleInCollection(c.id, resource.id)}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[12.5px] text-white/90 hover:bg-white/[0.05]"
                    >
                      <span className="truncate">{c.name}</span>
                      {inside && <Check className="h-3.5 w-3.5 text-[#FFFFFF]" />}
                    </button>
                  );
                })}
                <div className="my-1.5 border-t border-white/[0.18]" />
                <div className="px-2 py-1 text-[11px] font-medium text-white/60">
                  Projects
                </div>
                {projects.map((p) => {
                  const inside = p.resourceIds.includes(resource.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onToggleInProject(p.id, resource.id)}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-[12.5px] text-white/90 hover:bg-white/[0.05]"
                    >
                      <span className="truncate">{p.name}</span>
                      {inside && <Check className="h-3.5 w-3.5 text-[#FFFFFF]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {resource.tier === 'Premium' ? (
            <button
              type="button"
              onClick={() => onPurchase(resource)}
              className="btn-intec inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[12.5px] font-medium text-white"
            >
              <CreditCard className="h-3.5 w-3.5" />
              <span>Purchase · {formatCurrency(resource.price ?? 29, resource.currency ?? 'USD')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onDownload(resource)}
              className="btn-intec inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[12.5px] font-medium text-white"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              onShare(`pendiv://library/${resource.category}/${resource.slug}`, resource.title)
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] px-3 py-1.5 text-[12.5px] font-medium text-white/90 hover:border-white/[0.36]"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Share</span>
          </button>

          {onUpdateResource && (
            <button
              type="button"
              onClick={() => {
                setDraftDesc(resource.description);
                setDraftCode(resource.code);
                setDraftDocs(resource.docsMarkdown);
                setDraftVersion(bumpSemver(resource.version, 'minor'));
                setEditing((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] px-3 py-1.5 text-[12.5px] font-medium text-white/90 hover:border-white/[0.36]"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Update</span>
            </button>
          )}

          {onDeleteResource && (
            <button
              type="button"
              onClick={() => onDeleteResource(resource.id)}
              aria-label={`Remove ${resource.title}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] px-3 py-1.5 text-[12.5px] font-medium text-white/60 hover:border-[#BDBDBD]/40 hover:text-[#BDBDBD]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>

      {editing && onUpdateResource && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onUpdateResource({
              ...resource,
              version: draftVersion.trim() || bumpSemver(resource.version, 'minor'),
              description: draftDesc.trim() || resource.description,
              longDescription: draftDesc.trim() || resource.longDescription,
              code: draftCode.trim() || resource.code,
              docsMarkdown: draftDocs.trim() || resource.docsMarkdown,
              updatedAt: new Date().toISOString(),
            });
            setEditing(false);
          }}
          className="space-y-3 rounded-xl border border-white/[0.22] bg-[#000000] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[14px] font-semibold text-white">
              Release Updated Resource Version
            </h2>
            <span className="text-[12px] text-white/60">
              Automatically validates, updates, and versions linked documentation
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[140px_1fr]">
            <label className="space-y-1 text-[12px] text-white/75">
              <span className="block">New Version</span>
              <input
                type="text"
                value={draftVersion}
                onChange={(e) => setDraftVersion(e.target.value)}
                className="h-9 w-full rounded-lg border border-white/[0.18] bg-[#000000] px-3 font-mono text-[12.5px] text-white focus:border-[#BDBDBD]/60 focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-[12px] text-white/75">
              <span className="block">Summary</span>
              <input
                type="text"
                value={draftDesc}
                onChange={(e) => setDraftDesc(e.target.value)}
                className="h-9 w-full rounded-lg border border-white/[0.18] bg-[#000000] px-3 text-[12.5px] text-white focus:border-[#BDBDBD]/60 focus:outline-none"
              />
            </label>
          </div>
          <label className="block space-y-1 text-[12px] text-white/75">
            <span className="block">Usage Notes</span>
            <input
              type="text"
              value={draftDocs}
              onChange={(e) => setDraftDocs(e.target.value)}
              className="h-9 w-full rounded-lg border border-white/[0.18] bg-[#000000] px-3 text-[12.5px] text-white focus:border-[#BDBDBD]/60 focus:outline-none"
            />
          </label>
          <label className="block space-y-1 text-[12px] text-white/75">
            <span className="block">Source Code</span>
            <textarea
              rows={4}
              value={draftCode}
              onChange={(e) => setDraftCode(e.target.value)}
              className="w-full rounded-lg border border-white/[0.18] bg-[#000000] p-3 font-mono text-[12px] text-white focus:border-[#BDBDBD]/60 focus:outline-none"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-lg border border-white/[0.18] px-3.5 py-1.5 text-[12px] text-white/75 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-intec rounded-lg px-4 py-1.5 text-[12px] font-medium text-white"
            >
              Save Release &amp; Sync Docs
            </button>
          </div>
        </form>
      )}

      {/* Resource Hero Heading */}
      <div className="flex flex-col gap-3 border-b border-white/[0.14] pb-6">
        <div className="text-[12.5px] text-[#BDBDBD]">
          {resource.subcategory} · {resource.version} · {resource.tier}
        </div>
        <h1 className="text-[30px] font-semibold tracking-[-0.025em] text-white">
          {resource.title}
        </h1>
        <p className="max-w-2xl text-[14.5px] leading-relaxed text-white/75">
          {resource.longDescription}
        </p>

        {/* Quiet unboxed metadata line */}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-white/60">
          <span>{resource.framework}</span>
          <span>·</span>
          <span>{resource.language}</span>
          <span>·</span>
          <span>{resource.styling}</span>
          <span>·</span>
          <span>{resource.license}</span>
          <span>·</span>
          <span>{resource.accessibility}</span>
          <span>·</span>
          <span className="tabular-nums">{formatCompactNumber(resource.views)} views</span>
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Resource detail tabs"
        className="inline-flex w-fit rounded-xl border border-white/[0.18] bg-white/[0.03] p-1"
      >
        {(
          [
            ['preview', 'Preview'],
            ['code', 'Source Code'],
            ['props', 'Props & API'],
            ['docs', 'Documentation'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`rounded-lg px-4 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
              tab === id ? 'bg-white/[0.09] text-white' : 'text-white/60 hover:text-white/90'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Active Tab Content */}
      {tab === 'preview' && (
        <div className="space-y-4">
          <LivePreviewStage
            widget={resource.previewWidget}
            customization={customization}
            onUpdateCustomization={onUpdateCustomization}
          />
          <CodeViewer
            title="Implementation snippet"
            language={ext}
            code={resource.code}
            filename={`${resource.slug}.${ext}`}
            downloadLabel={resource.tier === 'Premium' ? 'Purchase' : 'Download'}
            onDownload={
              resource.tier === 'Premium'
                ? () => onPurchase(resource)
                : () => onDownload(resource)
            }
          />
        </div>
      )}

      {tab === 'code' && (
        <CodeViewer
          title={resource.title}
          language={ext}
          code={resource.code}
          filename={`${resource.slug}.${ext}`}
          downloadLabel={resource.tier === 'Premium' ? 'Purchase' : 'Download'}
          onDownload={
            resource.tier === 'Premium'
              ? () => onPurchase(resource)
              : () => onDownload(resource)
          }
        />
      )}

      {tab === 'props' && (
        <div className="overflow-hidden rounded-xl border border-white/[0.18] bg-white/[0.03]">
          {resource.propsSpec.length === 0 ? (
            <div className="px-6 py-10 text-[13.5px] text-white/60">
              This resource uses standard HTML/CSS or SVG attributes with no custom required props.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.14] text-[12px] text-white/60">
                  <th className="px-5 py-3 font-medium">Prop</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Default</th>
                  <th className="px-5 py-3 font-medium">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.12]">
                {resource.propsSpec.map((prop) => (
                  <tr key={prop.name}>
                    <td className="px-5 py-3.5 font-mono text-[#BDBDBD]">{prop.name}</td>
                    <td className="px-4 py-3.5 font-mono text-[12px] text-[#FFFFFF]">
                      {prop.type}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[12px] text-white/60">
                      {prop.defaultValue}
                    </td>
                    <td className="px-5 py-3.5 text-white/75">{prop.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'docs' && (
        <div className="rounded-xl border border-white/[0.18] bg-white/[0.03] p-6">
          <h2 className="text-[16px] font-semibold text-white">Usage Guidelines</h2>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-white/75">
            {resource.docsMarkdown}
          </p>
          <div className="mt-6 flex items-center gap-3 border-t border-white/[0.14] pt-5">
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-semibold ring-1 ${resource.creator.avatarBg}`}
            >
              {resource.creator.initial}
            </span>
            <div>
              <div className="text-[13.5px] font-medium text-white">
                {resource.creator.name}
              </div>
              <div className="text-[12px] text-white/60">{resource.creator.role}</div>
            </div>
          </div>
        </div>
      )}

      {/* Related Resources */}
      {related.length > 0 && (
        <section className="pt-4">
          <h2 className="mb-3 text-[16px] font-semibold text-white">Related Resources</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {related.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenResource(item)}
                className="rounded-xl border border-white/[0.18] bg-white/[0.03] p-4 text-left transition-colors hover:border-white/[0.36]"
              >
                <div className="text-[14px] font-semibold text-white">{item.title}</div>
                <p className="mt-1 line-clamp-2 text-[12.5px] text-white/60">
                  {item.description}
                </p>
                <div className="mt-3 font-mono text-[11px] text-white/60">
                  {item.framework} · {item.version}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
