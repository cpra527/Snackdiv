import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bookmark,
  Check,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FolderPlus,
  Heart,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  PreviewTheme,
  PreviewViewport,
  ResourceCollection,
  ResourceItem,
  WorkspaceProject,
} from '../types/library';
import { formatCompactNumber } from '../utils/libraryLogic';

export interface PreviewCustomization {
  accentColor: string;
  radiusPx: number;
  previewTheme: PreviewTheme;
  viewport: PreviewViewport;
}

interface RightContextPanelProps {
  open: boolean;
  onClose: () => void;
  selectedResource: ResourceItem | null;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  collections: ResourceCollection[];
  projects: WorkspaceProject[];
  onToggleInCollection: (collectionId: string, resourceId: string) => void;
  onToggleInProject: (projectId: string, resourceId: string) => void;
  customization: PreviewCustomization;
  onUpdateCustomization: (next: Partial<PreviewCustomization>) => void;
  onOpenDetail: (resource: ResourceItem) => void;
  recentResources: ResourceItem[];
  onCopyCode: (code: string, label: string) => void;
  onDownloadCode: (resource: ResourceItem) => void;
  onPurchaseResource?: (resource: ResourceItem) => void;
  isDetailView?: boolean;
}

const ACCENT_SWATCHES = [
  { label: 'INTEC Blue', hex: '#1C34CA' },
  { label: 'Sapphire', hex: '#3462FF' },
  { label: 'Sky', hex: '#3B82F6' },
  { label: 'Zinc', hex: '#E4E4E7' },
];

export function RightContextPanel({
  open,
  onClose,
  selectedResource,
  favorites,
  onToggleFavorite,
  collections,
  projects,
  onToggleInCollection,
  onToggleInProject,
  customization,
  onUpdateCustomization,
  onOpenDetail,
  recentResources,
  onCopyCode,
  onDownloadCode,
  onPurchaseResource,
  isDetailView = false,
}: RightContextPanelProps) {
  const [tab, setTab] = useState<'details' | 'customize' | 'organize'>('details');
  const [copied, setCopied] = useState(false);

  const [isXl, setIsXl] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1280px)');
    const sync = () => setIsXl(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const isFav = selectedResource ? favorites.includes(selectedResource.id) : false;

  const handleQuickCopy = () => {
    if (!selectedResource) return;
    onCopyCode(selectedResource.code, selectedResource.title);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <AnimatePresence initial={false}>
      {open && (
        <>
          {!isXl && (
            <motion.div
              key="context-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              onClick={onClose}
              aria-hidden="true"
              className="fixed inset-0 z-30 bg-black/60 backdrop-blur-[1px] xl:hidden"
            />
          )}
          <motion.aside
            key="context-panel"
            aria-label="Contextual inspector panel"
            initial={isXl ? { width: 0, opacity: 0 } : { x: 320, opacity: 0 }}
            animate={isXl ? { width: 320, opacity: 1 } : { x: 0, opacity: 1 }}
            exit={isXl ? { width: 0, opacity: 0 } : { x: 320, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-y-0 right-0 z-40 flex w-[320px] shrink-0 flex-col overflow-hidden border-l border-white/[0.14] bg-[#000000] shadow-2xl xl:static xl:z-auto xl:shadow-none"
          >
            <div className="flex h-full w-[320px] flex-col">
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/[0.14] px-4">
        <div className="flex min-w-0 items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#6B97FF]" />
          <span className="truncate text-[13.5px] font-semibold text-white">
            {selectedResource ? 'Inspector' : 'Context & Activity'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close contextual panel"
          className="flex h-7 w-7 items-center justify-center rounded-md text-white/60 hover:bg-white/[0.06] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!selectedResource ? (
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          <div className="rounded-xl border border-white/[0.18] bg-white/[0.03] p-4">
            <h3 className="text-[13px] font-semibold text-white">
              Snackdiv Preview Controls
            </h3>
            <p className="mt-1 text-[12px] leading-relaxed text-white/60">
              Select any component, pattern, or template to inspect props, tweak live styles, and save it to collections.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <div className="mb-1.5 text-[11.5px] text-white/60">Preview theme</div>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/[0.18] bg-[#000000] p-1">
                  {(['dark', 'light'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateCustomization({ previewTheme: mode })}
                      className={`rounded-md py-1 text-[12px] font-medium capitalize transition-colors ${
                        customization.previewTheme === mode
                          ? 'bg-white/[0.09] text-white'
                          : 'text-white/60 hover:text-white/90'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1.5 text-[11.5px] text-white/60">Default accent</div>
                <div className="flex items-center gap-2">
                  {ACCENT_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.hex}
                      type="button"
                      onClick={() => onUpdateCustomization({ accentColor: swatch.hex })}
                      aria-label={`Set accent to ${swatch.label}`}
                      className={`h-6 w-6 rounded-full border transition-transform hover:scale-105 ${
                        customization.accentColor === swatch.hex
                          ? 'border-white ring-2 ring-[#3462FF]/55'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div>
            <h3 className="mb-2.5 text-[12px] font-medium text-white/60">
              Recently viewed
            </h3>
            {recentResources.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.18] bg-white/[0.03] px-3 py-5 text-center text-[12px] text-white/60">
                No recent activity yet.
              </div>
            ) : (
              <div className="space-y-2">
                {recentResources.slice(0, 5).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenDetail(item)}
                    className="flex w-full items-center justify-between rounded-xl border border-white/[0.14] bg-white/[0.03] px-3 py-2.5 text-left transition-colors hover:border-white/[0.18] hover:bg-white/[0.07]"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate text-[13px] font-medium text-white/95">
                        {item.title}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-white/60">
                        {item.framework} · {item.version}
                      </div>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-white/45" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Contextual Tabs */}
          <div className="border-b border-white/[0.14] px-3 py-2.5">
            <div
              role="tablist"
              aria-label="Inspector tabs"
              className="grid grid-cols-3 rounded-lg border border-white/[0.18] bg-[#000000] p-[3px]"
            >
              {(
                [
                  ['details', 'Details'],
                  ['customize', 'Props'],
                  ['organize', 'Save'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`rounded-md py-1 text-[12px] font-medium transition-colors ${
                    tab === id
                      ? 'bg-white/[0.09] text-white'
                      : 'text-white/60 hover:text-white/90'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-4">
            {/* Selected Resource Summary Header */}
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-[15px] font-semibold text-white">
                  {selectedResource.title}
                </h3>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(selectedResource.id)}
                  aria-label={isFav ? 'Remove from favorites' : 'Save to favorites'}
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                    isFav
                      ? 'bg-intec-soft border-[#3462FF]/45 text-[#93B8FF]'
                      : 'border-white/[0.18] bg-white/[0.03] text-white/60 hover:text-white'
                  }`}
                >
                  <Heart className="h-3.5 w-3.5" fill={isFav ? 'currentColor' : 'none'} />
                </button>
              </div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-white/60">
                {selectedResource.description}
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={handleQuickCopy}
                  className="btn-intec inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium text-white"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Code'}</span>
                </button>
                {selectedResource.tier === 'Premium' && onPurchaseResource ? (
                  <button
                    type="button"
                    onClick={() => onPurchaseResource(selectedResource)}
                    aria-label="Purchase Premium resource"
                    className="bg-intec-soft inline-flex items-center justify-center gap-1 rounded-lg border border-[#3462FF]/45 px-2.5 py-1.5 text-[12px] font-medium text-[#B8D0FF] hover:border-[#4A78FF]/70 hover:text-white"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    <span>Buy</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onDownloadCode(selectedResource)}
                    aria-label="Download source code"
                    className="inline-flex items-center justify-center rounded-lg border border-white/[0.18] bg-white/[0.03] px-2.5 py-1.5 text-white/90 hover:border-white/[0.36] hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {tab === 'details' && (
              <>
                <dl className="divide-y divide-white/[0.12] border-y border-white/[0.14] text-[12.5px]">
                  {[
                    ['Framework', selectedResource.framework],
                    ['Language', selectedResource.language],
                    ['Styling', selectedResource.styling],
                    ['License', selectedResource.license],
                    ['Access', selectedResource.tier],
                    ['Accessibility', selectedResource.accessibility],
                    ['Version', selectedResource.version],
                    ['Downloads', formatCompactNumber(selectedResource.downloads)],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between py-2">
                      <dt className="text-white/60">{k}</dt>
                      <dd className="font-medium text-white/90 tabular-nums">{v}</dd>
                    </div>
                  ))}
                </dl>

                {!isDetailView && (
                  <button
                    type="button"
                    onClick={() => onOpenDetail(selectedResource)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] py-2 text-[12.5px] font-medium text-white/90 transition-colors hover:border-white/[0.36] hover:text-white"
                  >
                    <span>Open full detail page</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                )}
              </>
            )}

            {tab === 'customize' && (
              <div className="space-y-4">
                <div>
                  <div className="mb-1.5 text-[12px] text-white/60">Preview Canvas</div>
                  <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/[0.18] bg-[#000000] p-1">
                    {(['dark', 'light'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onUpdateCustomization({ previewTheme: mode })}
                        className={`rounded-md py-1.5 text-[12px] font-medium capitalize ${
                          customization.previewTheme === mode
                            ? 'bg-white/[0.09] text-white'
                            : 'text-white/60 hover:text-white/90'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-[12px] text-white/60">Accent Color</div>
                  <div className="flex items-center gap-2.5">
                    {ACCENT_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => onUpdateCustomization({ accentColor: swatch.hex })}
                        aria-label={`Accent ${swatch.label}`}
                        className={`h-7 w-7 rounded-full border ${
                          customization.accentColor === swatch.hex
                            ? 'border-white ring-2 ring-[#3462FF]/55'
                            : 'border-white/20'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[12px]">
                    <label htmlFor="ctx-radius-range" className="text-white/60">
                      Border Radius
                    </label>
                    <span className="font-mono text-white/90 tabular-nums">
                      {customization.radiusPx}px
                    </span>
                  </div>
                  <input
                    id="ctx-radius-range"
                    type="range"
                    min={0}
                    max={24}
                    value={customization.radiusPx}
                    onChange={(e) =>
                      onUpdateCustomization({ radiusPx: Number(e.target.value) })
                    }
                    className="w-full accent-[#1C34CA]"
                  />
                </div>

                {selectedResource.propsSpec.length > 0 && (
                  <div className="border-t border-white/[0.14] pt-3">
                    <div className="mb-2 text-[12px] font-medium text-white/60">
                      Component Props
                    </div>
                    <div className="space-y-2">
                      {selectedResource.propsSpec.map((prop) => (
                        <div
                          key={prop.name}
                          className="rounded-lg border border-white/[0.18] bg-white/[0.03] p-2.5"
                        >
                          <div className="flex items-center justify-between font-mono text-[11.5px]">
                            <span className="text-[#93B8FF]">{prop.name}</span>
                            <span className="text-white/45">{prop.defaultValue}</span>
                          </div>
                          <div className="mt-1 text-[11.5px] text-white/60">
                            {prop.description}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'organize' && (
              <div className="space-y-5">
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-white/60">
                    <Bookmark className="h-3.5 w-3.5" />
                    <span>Collections</span>
                  </div>
                  <div className="space-y-1.5">
                    {collections.map((col) => {
                      const included = col.resourceIds.includes(selectedResource.id);
                      return (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => onToggleInCollection(col.id, selectedResource.id)}
                          className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-[12.5px] transition-colors ${
                            included
                              ? 'bg-intec-soft border-[#3462FF]/45 text-white'
                              : 'border-white/[0.18] bg-white/[0.03] text-white/75 hover:border-white/[0.36] hover:text-white'
                          }`}
                        >
                          <span className="truncate">{col.name}</span>
                          {included && <Check className="h-3.5 w-3.5 shrink-0 text-[#6B97FF]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-white/60">
                    <FolderPlus className="h-3.5 w-3.5" />
                    <span>Projects</span>
                  </div>
                  <div className="space-y-1.5">
                    {projects.map((proj) => {
                      const included = proj.resourceIds.includes(selectedResource.id);
                      return (
                        <button
                          key={proj.id}
                          type="button"
                          onClick={() => onToggleInProject(proj.id, selectedResource.id)}
                          className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-[12.5px] transition-colors ${
                            included
                              ? 'border-blue-500/40 bg-blue-600/15 text-white'
                              : 'border-white/[0.18] bg-white/[0.03] text-white/75 hover:border-white/[0.36] hover:text-white'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-2 w-2 shrink-0 rounded-[2px]"
                              style={{ backgroundColor: proj.color }}
                            />
                            <span className="truncate">{proj.name}</span>
                          </span>
                          {included && <Check className="h-3.5 w-3.5 shrink-0 text-blue-300" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
