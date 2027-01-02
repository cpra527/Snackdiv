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
  { label: 'Acid Lime', hex: '#B5FF00', light: true },
  { label: 'Neon Green', hex: '#79D900', light: true },
  { label: 'Electric Blue', hex: '#245BFF', light: false },
  { label: 'Hot Pink', hex: '#FF168B', light: false },
  { label: 'Vibrant Orange', hex: '#FF8A00', light: true },
  { label: 'White', hex: '#FFFFFF', light: true },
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
              className="fixed inset-0 z-30 bg-[#000000]/80 xl:hidden"
            />
          )}
          <motion.aside
            key="context-panel"
            aria-label="Contextual inspector panel"
            initial={isXl ? { width: 0, opacity: 0 } : { x: 320, opacity: 0 }}
            animate={isXl ? { width: 320, opacity: 1 } : { x: 0, opacity: 1 }}
            exit={isXl ? { width: 0, opacity: 0 } : { x: 320, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-y-0 right-0 z-40 flex w-[320px] shrink-0 flex-col overflow-hidden bg-[#151515] xl:static xl:z-auto"
          >
            <div className="flex h-full w-[320px] flex-col">
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <div className="flex min-w-0 items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#B5FF00]" />
          <span className="truncate text-[13.5px] font-semibold text-[#FFFFFF]">
            {selectedResource ? 'Inspector' : 'Context & Activity'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close contextual panel"
          className="flex h-7 w-7 items-center justify-center rounded-md text-[#BDBDBD] hover:bg-[#242424] hover:text-[#FFFFFF]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!selectedResource ? (
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          <div className="rounded-xl bg-[#242424] p-4">
            <h3 className="text-[13px] font-semibold text-[#FFFFFF]">
              Tressle Preview Controls
            </h3>
            <p className="mt-1 text-[12px] leading-relaxed text-[#BDBDBD]">
              Select any component, pattern, or template to inspect props, tweak live styles, and save it to collections.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <div className="mb-1.5 text-[11.5px] text-[#BDBDBD]">Preview theme</div>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#000000] p-1">
                  {(['dark', 'light'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateCustomization({ previewTheme: mode })}
                      className={`rounded-md py-1 text-[12px] font-medium capitalize transition-colors ${
                        customization.previewTheme === mode
                          ? 'bg-[#383838] text-[#FFFFFF]'
                          : 'text-[#BDBDBD] hover:text-[#FFFFFF]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1.5 text-[11.5px] text-[#BDBDBD]">Default accent</div>
                <div className="flex items-center gap-2">
                  {ACCENT_SWATCHES.map((swatch) => {
                    const active = customization.accentColor === swatch.hex;
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => onUpdateCustomization({ accentColor: swatch.hex })}
                        aria-label={`Set accent to ${swatch.label}`}
                        className="flex h-6 w-6 items-center justify-center rounded-full transition-transform hover:scale-105"
                        style={{ backgroundColor: swatch.hex }}
                      >
                        {active && (
                          <Check
                            className="h-3.5 w-3.5"
                            style={{ color: swatch.light ? '#000000' : '#FFFFFF' }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div>
            <h3 className="mb-2.5 text-[12px] font-medium text-[#BDBDBD]">
              Recently viewed
            </h3>
            {recentResources.length === 0 ? (
              <div className="rounded-xl bg-[#242424] px-3 py-5 text-center text-[12px] text-[#BDBDBD]">
                No recent activity yet.
              </div>
            ) : (
              <div className="space-y-2">
                {recentResources.slice(0, 5).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenDetail(item)}
                    className="flex w-full items-center justify-between rounded-xl bg-[#242424] px-3 py-2.5 text-left transition-colors hover:bg-[#383838]"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate text-[13px] font-medium text-[#FFFFFF]">
                        {item.title}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[#BDBDBD]">
                        {item.framework} · {item.version}
                      </div>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#BDBDBD]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Contextual Tabs */}
          <div className="px-3 py-2">
            <div
              role="tablist"
              aria-label="Inspector tabs"
              className="grid grid-cols-3 rounded-lg bg-[#000000] p-[3px]"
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
                      ? 'bg-[#242424] text-[#FFFFFF]'
                      : 'text-[#BDBDBD] hover:text-[#FFFFFF]'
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
                <h3 className="text-[15px] font-semibold text-[#FFFFFF]">
                  {selectedResource.title}
                </h3>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(selectedResource.id)}
                  aria-label={isFav ? 'Remove from favorites' : 'Save to favorites'}
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors ${
                    isFav ? 'text-[#FF168B]' : 'text-[#BDBDBD] hover:text-[#FFFFFF]'
                  }`}
                >
                  <Heart className="h-4 w-4" fill={isFav ? 'currentColor' : 'none'} />
                </button>
              </div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#BDBDBD]">
                {selectedResource.description}
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={handleQuickCopy}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#B5FF00] px-3 py-1.5 text-[12px] font-semibold text-[#000000] transition-opacity hover:opacity-90"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Code'}</span>
                </button>
                {selectedResource.tier === 'Premium' && onPurchaseResource ? (
                  <button
                    type="button"
                    onClick={() => onPurchaseResource(selectedResource)}
                    aria-label="Purchase Premium resource"
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#245BFF] px-2.5 py-1.5 text-[12px] font-medium text-[#FFFFFF] transition-opacity hover:opacity-90"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    <span>Buy</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onDownloadCode(selectedResource)}
                    aria-label="Download source code"
                    className="inline-flex items-center justify-center rounded-lg bg-[#242424] px-2.5 py-1.5 text-[#FFFFFF] transition-colors hover:bg-[#383838]"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {tab === 'details' && (
              <>
                <dl className="space-y-1.5 rounded-xl bg-[#242424] p-3 text-[12.5px]">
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
                    <div key={k} className="flex items-center justify-between py-1">
                      <dt className="text-[#BDBDBD]">{k}</dt>
                      <dd className="font-medium text-[#FFFFFF] tabular-nums">{v}</dd>
                    </div>
                  ))}
                </dl>

                {!isDetailView && (
                  <button
                    type="button"
                    onClick={() => onOpenDetail(selectedResource)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#242424] py-2 text-[12.5px] font-medium text-[#FFFFFF] transition-colors hover:bg-[#383838]"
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
                  <div className="mb-1.5 text-[12px] text-[#BDBDBD]">Preview Canvas</div>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#000000] p-1">
                    {(['dark', 'light'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onUpdateCustomization({ previewTheme: mode })}
                        className={`rounded-md py-1.5 text-[12px] font-medium capitalize ${
                          customization.previewTheme === mode
                            ? 'bg-[#242424] text-[#FFFFFF]'
                            : 'text-[#BDBDBD] hover:text-[#FFFFFF]'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-[12px] text-[#BDBDBD]">Accent Color</div>
                  <div className="flex items-center gap-2.5">
                    {ACCENT_SWATCHES.map((swatch) => {
                      const active = customization.accentColor === swatch.hex;
                      return (
                        <button
                          key={swatch.hex}
                          type="button"
                          onClick={() => onUpdateCustomization({ accentColor: swatch.hex })}
                          aria-label={`Accent ${swatch.label}`}
                          className="flex h-7 w-7 items-center justify-center rounded-full transition-transform hover:scale-105"
                          style={{ backgroundColor: swatch.hex }}
                        >
                          {active && (
                            <Check
                              className="h-3.5 w-3.5"
                              style={{ color: swatch.light ? '#000000' : '#FFFFFF' }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[12px]">
                    <label htmlFor="ctx-radius-range" className="text-[#BDBDBD]">
                      Border Radius
                    </label>
                    <span className="font-mono text-[#FFFFFF] tabular-nums">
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
                    className="w-full accent-[#B5FF00]"
                  />
                </div>

                {selectedResource.propsSpec.length > 0 && (
                  <div className="pt-2">
                    <div className="mb-2 text-[12px] font-medium text-[#BDBDBD]">
                      Component Props
                    </div>
                    <div className="space-y-2">
                      {selectedResource.propsSpec.map((prop) => (
                        <div
                          key={prop.name}
                          className="rounded-lg bg-[#242424] p-2.5"
                        >
                          <div className="flex items-center justify-between font-mono text-[11.5px]">
                            <span className="text-[#B5FF00]">{prop.name}</span>
                            <span className="text-[#BDBDBD]">{prop.defaultValue}</span>
                          </div>
                          <div className="mt-1 text-[11.5px] text-[#BDBDBD]">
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
                  <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-[#BDBDBD]">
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
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[12.5px] transition-colors ${
                            included
                              ? 'bg-[#B5FF00] font-semibold text-[#000000]'
                              : 'bg-[#242424] text-[#BDBDBD] hover:bg-[#383838] hover:text-[#FFFFFF]'
                          }`}
                        >
                          <span className="truncate">{col.name}</span>
                          {included && <Check className="h-3.5 w-3.5 shrink-0 text-[#000000]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-[#BDBDBD]">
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
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[12.5px] transition-colors ${
                            included
                              ? 'bg-[#B5FF00] font-semibold text-[#000000]'
                              : 'bg-[#242424] text-[#BDBDBD] hover:bg-[#383838] hover:text-[#FFFFFF]'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-2 w-2 shrink-0 rounded-[2px]"
                              style={{ backgroundColor: proj.color }}
                            />
                            <span className="truncate">{proj.name}</span>
                          </span>
                          {included && <Check className="h-3.5 w-3.5 shrink-0 text-[#000000]" />}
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
