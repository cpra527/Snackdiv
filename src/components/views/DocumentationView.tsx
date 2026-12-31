import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Archive,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FolderSync,
  ListTree,
  Lock,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { BorderBeam } from '@/components/ui/border-beam-search';
import { PENDIV_UPDATES_HISTORY } from '../../data/platformUpdates';
import type {
  DesignSystemTokens,
  DocArticle,
  DocCategoryId,
  DocStatus,
  PlaygroundExperiment,
  ResourceItem,
} from '../../types/library';
import {
  DOC_CATEGORIES,
  type DocCategoryAvailability,
  extractDocToc,
  filterPublishedDocs,
  getDocCategoryAvailability,
  getDocCategoryMeta,
  prepareChangelogDraft,
  prepareDesignSystemDocDraft,
  prepareExperimentDocDraft,
  prepareReceiptApiDocDraft,
  prepareReceiptPrinterIntegrationDocDraft,
  prepareResourceDocDraft,
  publishValidatedDoc,
} from '../../utils/documentationLogic';
import { slugify } from '../../utils/libraryLogic';
import { getRoutePath, shouldHandleSpaClick } from '../../utils/routes';
import { CodeViewer } from '../CodeViewer';
import { EmptyDocCategoryModal } from '../EmptyDocCategoryModal';

interface DocumentationViewProps {
  docs: DocArticle[];
  initialDocId?: string | null;
  initialMode?: 'reader' | 'pipeline' | 'updates';
  authorName: string;
  sessionAuthenticated: boolean;
  sessionPrefix?: string;
  resources: ResourceItem[];
  designSystems: DesignSystemTokens[];
  experiments: PlaygroundExperiment[];
  hasReceipts: boolean;
  onSyncAutomatedDocs: (newDocs: DocArticle[]) => void;
  onArchiveDoc: (docId: string) => void;
  onOpenResource: (resourceId: string) => void;
  onOpenLegal?: (tab: 'terms' | 'privacy' | 'cookies' | 'license') => void;
  onNotify: (message: string) => void;
}

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function DocumentationView({
  docs,
  initialDocId,
  initialMode,
  authorName,
  sessionAuthenticated,
  sessionPrefix,
  resources,
  designSystems,
  experiments,
  hasReceipts,
  onSyncAutomatedDocs,
  onArchiveDoc,
  onOpenResource,
  onOpenLegal,
  onNotify,
}: DocumentationViewProps) {
  const [mode, setMode] = useState<'reader' | 'pipeline' | 'updates'>(initialMode ?? 'reader');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeDocId, setActiveDocId] = useState<string>(initialDocId || '');
  const [expandedCats, setExpandedCats] = useState<Record<DocCategoryId, boolean>>(
    () =>
      Object.fromEntries(DOC_CATEGORIES.map((c) => [c.id, false])) as Record<
        DocCategoryId,
        boolean
      >
  );
  const [tocOpen, setTocOpen] = useState(true);
  const [mobileCatsOpen, setMobileCatsOpen] = useState(false);
  const [emptyCatModal, setEmptyCatModal] = useState<DocCategoryAvailability | null>(null);

  // Release Pipeline Audit state
  const [pipelineFilter, setPipelineFilter] = useState<DocStatus | 'all'>('all');
  const [auditDocId, setAuditDocId] = useState<string | null>(null);

  const effectiveAuthor = authorName.trim() || 'Workspace Owner';

  const publishedDocs = useMemo(
    () => docs.filter((d) => d.status === 'published'),
    [docs]
  );
  const blockedDraftDocs = useMemo(() => docs.filter((d) => d.status === 'draft'), [docs]);
  const archivedDocs = useMemo(
    () => docs.filter((d) => d.status === 'archived'),
    [docs]
  );

  const categoryAvailabilities = useMemo(
    () => DOC_CATEGORIES.map((cat) => getDocCategoryAvailability(cat.id, docs)),
    [docs]
  );

  const searchMatches = useMemo(
    () => filterPublishedDocs(docs, searchQuery),
    [docs, searchQuery]
  );

  const activeArticle = useMemo(() => {
    const found = publishedDocs.find((d) => d.id === activeDocId);
    if (found) return found;
    if (searchQuery.trim() && searchMatches.length > 0) return searchMatches[0];
    return publishedDocs[0] ?? null;
  }, [publishedDocs, activeDocId, searchQuery, searchMatches]);

  useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
    }
  }, [initialMode]);

  // Sync external initialDocId selection (e.g. from Cmd+K global search)
  useEffect(() => {
    if (!initialDocId) return;
    const target = publishedDocs.find((d) => d.id === initialDocId);
    if (target) {
      setMode('reader');
      setActiveDocId(target.id);
      setExpandedCats((prev) => ({ ...prev, [target.categoryId]: true }));
    }
  }, [initialDocId, publishedDocs]);

  // Auto-expand category of currently active published article
  useEffect(() => {
    if (!activeArticle) return;
    setExpandedCats((prev) =>
      prev[activeArticle.categoryId] ? prev : { ...prev, [activeArticle.categoryId]: true }
    );
  }, [activeArticle]);

  const tocEntries = useMemo(
    () => (activeArticle ? extractDocToc(activeArticle) : []),
    [activeArticle]
  );

  const filteredPipelineDocs = useMemo(
    () => docs.filter((d) => pipelineFilter === 'all' || d.status === pipelineFilter),
    [docs, pipelineFilter]
  );

  const selectedAuditDoc = useMemo(
    () =>
      filteredPipelineDocs.find((d) => d.id === auditDocId) ??
      filteredPipelineDocs[0] ??
      null,
    [filteredPipelineDocs, auditDocId]
  );

  const handleSyncActiveCapabilities = () => {
    const generated: DocArticle[] = [];

    for (const res of resources) {
      if (!docs.some((d) => d.sourceType === 'resource' && d.sourceId === res.id && d.status !== 'archived')) {
        generated.push(
          publishValidatedDoc(prepareResourceDocDraft(res), 'Automated Release Pipeline')
        );
        generated.push(
          publishValidatedDoc(
            prepareChangelogDraft({
              action: 'added',
              subjectTitle: res.title,
              subjectType: res.category,
              version: res.version,
              author: res.creator.name,
              details: `Synchronized UI Library documentation for ${res.title} (${res.framework}, ${res.styling}).`,
              sourceId: res.id,
            }),
            'Automated Release Pipeline'
          )
        );
      }
    }

    for (const ds of designSystems) {
      if (!docs.some((d) => d.sourceType === 'design-system' && d.sourceId === ds.id && d.status !== 'archived')) {
        generated.push(
          publishValidatedDoc(prepareDesignSystemDocDraft(ds), 'Automated Release Pipeline')
        );
      }
    }

    for (const exp of experiments) {
      if (!docs.some((d) => d.sourceType === 'experiment' && d.sourceId === exp.id && d.status !== 'archived')) {
        generated.push(
          publishValidatedDoc(
            prepareExperimentDocDraft(exp, effectiveAuthor),
            'Automated Release Pipeline'
          )
        );
      }
    }

    if (hasReceipts) {
      if (!docs.some((d) => d.id === 'doc-api-receipts' && d.status !== 'archived')) {
        generated.push(
          publishValidatedDoc(prepareReceiptApiDocDraft(effectiveAuthor), 'Automated Release Pipeline')
        );
      }
      if (!docs.some((d) => d.id === 'doc-integration-receipt-printer' && d.status !== 'archived')) {
        generated.push(
          publishValidatedDoc(
            prepareReceiptPrinterIntegrationDocDraft(effectiveAuthor),
            'Automated Release Pipeline'
          )
        );
      }
    }

    if (generated.length === 0) {
      onNotify('All active Tressle capabilities are already documented and validated');
      return;
    }

    onSyncAutomatedDocs(generated);
    setAuditDocId(generated[0].id);
    onNotify(`Generated & validated ${generated.length} documentation record(s)`);
  };

  const handleCategoryRowClick = (avail: DocCategoryAvailability) => {
    if (!avail.accessible) {
      setEmptyCatModal(avail);
      return;
    }
    const isExpanded = Boolean(expandedCats[avail.categoryId]);
    setExpandedCats((prev) => ({ ...prev, [avail.categoryId]: !isExpanded }));
    const firstInCat = publishedDocs.find((d) => d.categoryId === avail.categoryId);
    if (firstInCat && (!activeArticle || activeArticle.categoryId !== avail.categoryId)) {
      setActiveDocId(firstInCat.id);
    }
  };

  const renderCategoryTree = (onAfterSelectArticle?: () => void) => (
    <nav aria-label="Documentation categories" className="space-y-0.5">
      {categoryAvailabilities.map((avail) => {
        const catMeta = getDocCategoryMeta(avail.categoryId);
        const catArticles = publishedDocs.filter((d) => d.categoryId === avail.categoryId);
        const isExpanded = avail.accessible && Boolean(expandedCats[avail.categoryId]);
        const isActiveCat = activeArticle?.categoryId === avail.categoryId;

        return (
          <div key={avail.categoryId} className="select-none">
            <button
              type="button"
              onClick={() => handleCategoryRowClick(avail)}
              aria-expanded={avail.accessible ? isExpanded : undefined}
              aria-label={avail.accessible ? catMeta.label : `${catMeta.label} (empty)`}
              className={`group flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[12.5px] transition-colors ${
                !avail.accessible
                  ? 'text-white/45 hover:bg-white/[0.03] hover:text-white/75'
                  : isActiveCat
                  ? 'bg-intec-soft border border-[#3462FF]/35 font-medium text-white'
                  : 'text-white/75 hover:bg-white/[0.04] hover:text-white'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                {avail.accessible ? (
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-white/60 transition-transform ${
                      isExpanded ? 'rotate-0' : '-rotate-90'
                    }`}
                  />
                ) : (
                  <Lock className="h-3 w-3 shrink-0 text-white/45" strokeWidth={1.75} />
                )}
                <span className="truncate">{catMeta.label}</span>
              </span>
              {avail.accessible && (
                <span className="ml-2 shrink-0 font-mono text-[11px] text-[#8CB4FF] tabular-nums">
                  {avail.publishedCount}
                </span>
              )}
            </button>

            <AnimatePresence initial={false}>
              {isExpanded && catArticles.length > 0 && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="ml-3.5 mt-0.5 space-y-0.5 border-l border-white/[0.14] pl-2.5 pb-1">
                    {catArticles.map((art) => {
                      const selected = activeArticle?.id === art.id;
                      return (
                        <button
                          key={art.id}
                          type="button"
                          onClick={() => {
                            setActiveDocId(art.id);
                            setSearchQuery('');
                            onAfterSelectArticle?.();
                          }}
                          className={`block w-full rounded-md px-2.5 py-1.5 text-left text-[12px] transition-colors ${
                            selected
                              ? 'bg-white/[0.09] font-medium text-white'
                              : 'text-white/60 hover:bg-white/[0.04] hover:text-white/90'
                          }`}
                        >
                          <div className="truncate">{art.title}</div>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="@container mx-auto flex w-full max-w-[1340px] flex-col gap-5 px-4 py-5 md:px-8 md:py-7">
      {/* Top Documentation Header & Mode Controls */}
      <div className="flex flex-col gap-4 border-b border-white/[0.14] pb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-white text-balance">
              Documentation Center
            </h1>
            <p className="mt-1 text-[13.5px] text-white/60">
              Automated, validated documentation for the Tressle platform.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Segmented Reader / Release Pipeline Toggle */}
            <div
              role="tablist"
              aria-label="Documentation view mode"
              className="inline-flex rounded-lg border border-white/[0.18] bg-[#000000] p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'reader'}
                onClick={() => setMode('reader')}
                className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'reader'
                    ? 'bg-white/[0.09] text-white'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                Documentation
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'updates'}
                onClick={() => setMode('updates')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'updates'
                    ? 'bg-intec-soft text-white'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <span>Tressle Updates</span>
                <span className="font-mono text-[11px] text-[#8CB4FF] tabular-nums">
                  {PENDIV_UPDATES_HISTORY.length}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'pipeline'}
                onClick={() => setMode('pipeline')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'pipeline'
                    ? 'bg-intec-soft text-white'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <span>Release Pipeline</span>
                {(blockedDraftDocs.length > 0 || archivedDocs.length > 0) && (
                  <span className="font-mono text-[11px] text-[#8CB4FF] tabular-nums">
                    {docs.length}
                  </span>
                )}
              </button>
            </div>

            {mode === 'reader' && (
              <button
                type="button"
                onClick={() => setTocOpen((v) => !v)}
                aria-pressed={tocOpen}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  tocOpen
                    ? 'bg-intec-soft border-[#3462FF]/45 text-[#B8D0FF]'
                    : 'border-white/[0.18] bg-white/[0.03] text-white/75 hover:border-white/[0.36] hover:text-white'
                }`}
              >
                <ListTree className="h-3.5 w-3.5" />
                <span>On this page</span>
              </button>
            )}
          </div>
        </div>

        {/* Breadcrumbs & Global Documentation Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav
            aria-label="Documentation breadcrumb"
            className="flex min-w-0 items-center gap-1.5 text-[12.5px] text-white/60"
          >
            <button
              type="button"
              onClick={() => {
                setMode('reader');
                setSearchQuery('');
              }}
              className="hover:text-white whitespace-nowrap"
            >
              Tressle
            </button>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/45" />
            <button
              type="button"
              onClick={() => {
                setMode('reader');
                setSearchQuery('');
              }}
              className={`hover:text-white whitespace-nowrap ${
                mode === 'reader' && !activeArticle ? 'font-medium text-white' : ''
              }`}
            >
              Documentation
            </button>
            {mode === 'pipeline' ? (
              <>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/45" />
                <span className="truncate font-medium text-white">Release Pipeline</span>
              </>
            ) : mode === 'updates' ? (
              <>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/45" />
                <span className="truncate font-medium text-white">Tressle Updates</span>
              </>
            ) : (
              activeArticle && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/45" />
                  <span className="truncate text-white/75">{activeArticle.section}</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/45" />
                  <span className="truncate font-medium text-white">
                    {activeArticle.title}
                  </span>
                </>
              )
            )}
          </nav>

          {mode === 'reader' && (
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <button
                type="button"
                onClick={() => setMobileCatsOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] px-3 text-[12px] font-medium text-white/90 hover:border-white/[0.36] @3xl:hidden whitespace-nowrap shrink-0"
              >
                <Menu className="h-3.5 w-3.5" />
                <span>Sections (13)</span>
              </button>

              <BorderBeam
                size="line"
                duration={3.1}
                borderRadius={9}
                strength={0.85}
                className="w-full sm:w-72"
              >
                <div className="relative flex items-center rounded-[9px] border border-white/[0.18] bg-[#000000]">
                  <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#6B97FF]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search published docs..."
                    aria-label="Search published documentation"
                    className="h-9 w-full bg-transparent pl-8 pr-3 text-[12.5px] text-white placeholder-white/40 focus:outline-none"
                  />
                </div>
              </BorderBeam>
            </div>
          )}
        </div>
      </div>

      {/* READER WORKSPACE */}
      {mode === 'reader' ? (
        <div
          className={`grid grid-cols-1 gap-6 ${
            tocOpen && activeArticle
              ? '@3xl:grid-cols-[232px_minmax(0,1fr)] @5xl:grid-cols-[240px_minmax(0,1fr)_208px]'
              : '@3xl:grid-cols-[232px_minmax(0,1fr)]'
          }`}
        >
          {/* Desktop Expandable 13-Category Sidebar */}
          <aside
            aria-label="Documentation sections"
            className="hidden self-start rounded-2xl border border-white/[0.14] bg-[#000000] p-3 @3xl:sticky @3xl:top-4 @3xl:block"
          >
            <div className="mb-2 flex items-center justify-between px-2 py-1">
              <span className="text-[11px] font-medium text-white/45">Sections</span>
              <span className="font-mono text-[11px] text-white/45 tabular-nums">
                {publishedDocs.length} published
              </span>
            </div>
            {renderCategoryTree()}
          </aside>

          {/* Central Article Workspace */}
          <main className="min-w-0">
            {searchQuery.trim() && (
              <div className="mb-5 rounded-xl border border-white/[0.18] bg-white/[0.03] p-4">
                <div className="flex items-center justify-between gap-2 border-b border-white/[0.14] pb-2.5">
                  <span className="text-[12.5px] font-medium text-white">
                    Search results for “{searchQuery.trim()}”
                  </span>
                  <span className="font-mono text-[11.5px] text-white/60 tabular-nums">
                    {searchMatches.length} {searchMatches.length === 1 ? 'article' : 'articles'}
                  </span>
                </div>
                {searchMatches.length === 0 ? (
                  <p className="pt-3 text-[13px] text-white/60">
                    No published documentation articles match this query.
                  </p>
                ) : (
                  <div className="mt-2.5 space-y-1.5">
                    {searchMatches.map((match) => (
                      <button
                        key={match.id}
                        type="button"
                        onClick={() => {
                          setActiveDocId(match.id);
                          setSearchQuery('');
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-white/[0.05]"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-medium text-white">
                            {match.title}
                          </div>
                          <div className="truncate text-[11.5px] text-white/60">
                            {match.section} · {match.version} · {match.summary}
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-white/45" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {!activeArticle ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.18] bg-[#000000] px-6 py-16 text-center">
                <BookOpen className="h-7 w-7 text-[#60A5FA]" strokeWidth={1.6} />
                <h2 className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-white text-balance">
                  Documentation Center is currently empty
                </h2>
                <p className="mt-2 max-w-md text-[13.5px] leading-relaxed text-white/65">
                  No features, components, integrations, or APIs have been released yet. Documentation is generated, validated, and published here automatically as Tressle capabilities are introduced.
                </p>
              </div>
            ) : (
              <article className="space-y-7 rounded-2xl border border-white/[0.18] bg-[#000000] p-6 md:p-8">
                {/* Article Hero */}
                <header className="border-b border-white/[0.14] pb-6">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-white/60">
                    <span className="font-medium text-[#8CB4FF]">{activeArticle.section}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{activeArticle.version}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeArticle.readTime}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Validated</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Updated {formatShortDate(activeArticle.updatedAt)}</span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
                    <h2 className="min-w-0 text-[26px] font-semibold tracking-[-0.025em] text-white text-balance sm:text-[28px]">
                      {activeArticle.title}
                    </h2>
                    {activeArticle.sourceType === 'resource' && activeArticle.sourceId && (
                      <button
                        type="button"
                        onClick={() => onOpenResource(activeArticle.sourceId!)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] px-3 py-1.5 text-[12px] font-medium text-white/90 hover:border-white/[0.36] whitespace-nowrap shrink-0"
                      >
                        <span>Inspect Resource</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-white/75">
                    {activeArticle.summary}
                  </p>
                </header>

                {/* Inline TOC Disclosure when narrower than 3-column width */}
                {tocOpen && tocEntries.length > 0 && (
                  <div className="rounded-xl border border-white/[0.14] bg-white/[0.03] p-4 @5xl:hidden">
                    <div className="text-[11.5px] font-medium text-white/60">On this page</div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
                      {tocEntries.map((item) => (
                        <a
                          key={item.id}
                          href={`#${item.id}`}
                          className="text-[12.5px] text-[#8CB4FF] hover:underline"
                        >
                          {item.label}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Usage Instructions */}
                <section id="doc-usage" className="scroll-mt-6 space-y-2.5">
                  <h3 className="text-[17px] font-semibold text-white">Usage Instructions</h3>
                  <p className="max-w-2xl text-[14.5px] leading-[1.7] text-white/85">
                    {activeArticle.usageInstructions}
                  </p>
                </section>

                {/* Requirements */}
                <section id="doc-requirements" className="scroll-mt-6 space-y-2.5">
                  <h3 className="text-[17px] font-semibold text-white">Requirements</h3>
                  <ul className="space-y-2 text-[14px] text-white/80">
                    {activeArticle.requirements.map((req, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#6B97FF]" />
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                {/* Supported Options Table */}
                {activeArticle.supportedOptions.length > 0 && (
                  <section id="doc-options" className="scroll-mt-6 space-y-3">
                    <h3 className="text-[17px] font-semibold text-white">Supported Options</h3>
                    <div className="overflow-x-auto rounded-xl border border-white/[0.18] bg-white/[0.03]">
                      <table className="w-full border-collapse text-left text-[13px]">
                        <thead>
                          <tr className="border-b border-white/[0.14] text-[12px] text-white/60">
                            <th className="px-4 py-2.5 font-medium">Option</th>
                            <th className="px-4 py-2.5 font-medium">Type</th>
                            <th className="px-4 py-2.5 font-medium">Default</th>
                            <th className="px-4 py-2.5 font-medium">Description</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.12]">
                          {activeArticle.supportedOptions.map((opt, idx) => (
                            <tr key={`${opt.name}-${idx}`}>
                              <td className="px-4 py-3 font-mono text-[#93B8FF] whitespace-nowrap">
                                {opt.name}
                              </td>
                              <td className="px-4 py-3 font-mono text-[12px] text-[#93C5FD] whitespace-nowrap">
                                {opt.type}
                              </td>
                              <td className="px-4 py-3 font-mono text-[12px] text-white/60 whitespace-nowrap">
                                {opt.defaultValue}
                              </td>
                              <td className="px-4 py-3 text-white/75">{opt.description}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}

                {/* Dynamic Sections */}
                {activeArticle.sections.map((sec) => (
                  <section
                    key={sec.id}
                    id={`doc-sec-${sec.id}`}
                    className="scroll-mt-6 space-y-3"
                  >
                    <h3 className="text-[17px] font-semibold text-white">{sec.heading}</h3>
                    <p className="max-w-2xl text-[14.5px] leading-[1.7] text-white/85">
                      {sec.body}
                    </p>
                    {sec.code && (
                      <CodeViewer
                        title={sec.codeTitle || sec.heading}
                        language={sec.codeLanguage || 'tsx'}
                        code={sec.code}
                        filename={`${slugify(sec.heading)}.${sec.codeLanguage || 'tsx'}`}
                      />
                    )}
                  </section>
                ))}

                {/* Primary Code Example with Copy & Download */}
                {activeArticle.code && (
                  <section id="doc-example" className="scroll-mt-6 space-y-3">
                    <h3 className="text-[17px] font-semibold text-white">
                      {activeArticle.codeTitle || 'Code Example'}
                    </h3>
                    <CodeViewer
                      title={activeArticle.codeTitle || activeArticle.title}
                      language={activeArticle.codeLanguage || 'tsx'}
                      code={activeArticle.code}
                      filename={`${activeArticle.slug}.${activeArticle.codeLanguage || 'tsx'}`}
                    />
                  </section>
                )}

                {/* Known Limitations */}
                <section
                  id="doc-limitations"
                  className="scroll-mt-6 rounded-xl border border-white/[0.18] bg-white/[0.03] p-5"
                >
                  <h3 className="text-[15px] font-semibold text-white">Known Limitations</h3>
                  <ul className="mt-2.5 space-y-2 text-[13.5px] text-white/75">
                    {activeArticle.limitations.map((lim, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                        <span>{lim}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                {/* Revision History */}
                <section className="border-t border-white/[0.14] pt-5">
                  <div className="mb-3 text-[13px] font-medium text-white/75">
                    Revision History
                  </div>
                  <div className="divide-y divide-white/[0.12] rounded-xl border border-white/[0.14]">
                    {activeArticle.revisions.slice(0, 5).map((rev, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[12px]"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono font-medium text-[#8CB4FF] tabular-nums">
                            {rev.version}
                          </span>
                          <span className="text-white/80">{rev.note}</span>
                        </div>
                        <span className="text-white/45 tabular-nums">
                          {rev.author} · {formatShortDate(rev.updatedAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </article>
            )}
          </main>

          {/* Optional Right Table of Contents (Wide @5xl Workspace) */}
          {tocOpen && activeArticle && (
            <aside
              aria-label="Table of contents"
              className="hidden self-start rounded-2xl border border-white/[0.14] bg-[#000000] p-4 @5xl:sticky @5xl:top-4 @5xl:block"
            >
              <div className="text-[11.5px] font-medium text-white/45">On this page</div>
              <nav className="mt-3 space-y-1.5 border-l border-white/[0.14] pl-3">
                {tocEntries.map((entry) => (
                  <a
                    key={entry.id}
                    href={`#${entry.id}`}
                    className="block text-[12.5px] leading-snug text-white/60 transition-colors hover:text-white"
                  >
                    {entry.label}
                  </a>
                ))}
              </nav>

              <div className="mt-5 space-y-2 border-t border-white/[0.14] pt-4 text-[11.5px] text-white/60">
                <div className="flex items-center justify-between gap-2">
                  <span className="whitespace-nowrap shrink-0">Version</span>
                  <span className="font-mono text-white/90 tabular-nums">
                    {activeArticle.version}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="whitespace-nowrap shrink-0">Author</span>
                  <span className="truncate text-white/90">{activeArticle.author}</span>
                </div>
                {activeArticle.approvedBy && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="whitespace-nowrap shrink-0">Verified by</span>
                    <span className="truncate text-white/90">
                      {activeArticle.approvedBy}
                    </span>
                  </div>
                )}
              </div>
            </aside>
          )}
        </div>
      ) : mode === 'updates' ? (
        /* PENDIV UPDATES ARCHIVE */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.12] pb-4">
            <div className="flex items-start gap-3">
              <Sparkles className="mt-1 h-5 w-5 shrink-0 text-[#6B97FF] [animation:none]" />
              <div>
                <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-white">
                  Tressle Updates
                </h2>
                <p className="mt-0.5 text-[13px] text-white/60">
                  Complete log of platform updates, authentication improvements, and legal policy revisions.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {PENDIV_UPDATES_HISTORY.map((release) => (
              <article
                key={release.id}
                className="rounded-2xl border border-white/[0.14] bg-[#0B0D13] p-5 md:p-6 shadow-none"
              >
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-white/55">
                  <span className="font-mono font-semibold text-[#8CB4FF] tabular-nums">
                    {release.version}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{release.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{release.date}</span>
                </div>

                <h3 className="mt-2 text-[17px] font-semibold tracking-[-0.015em] text-white">
                  {release.title}
                </h3>
                <p className="mt-1.5 max-w-[68ch] text-[13.5px] leading-relaxed text-white/70">
                  {release.summary}
                </p>

                <ul className="mt-4 space-y-1.5 border-t border-white/[0.08] pt-3.5 text-[13px] text-[#D4D4D8]">
                  {release.changes.map((chg) => (
                    <li key={chg} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6B97FF] [animation:none]" />
                      <span>{chg}</span>
                    </li>
                  ))}
                </ul>

                {release.category === 'Legal' && onOpenLegal && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.08] pt-3.5">
                    <a
                      href={getRoutePath('terms')}
                      onClick={(e) => {
                        if (shouldHandleSpaClick(e)) {
                          e.preventDefault();
                          onOpenLegal('terms');
                        }
                      }}
                      className="inline-flex h-8 items-center rounded-lg border border-white/[0.16] bg-white/[0.04] px-3 text-[12px] font-medium text-white/85 transition-colors hover:bg-white/[0.09] hover:text-white"
                    >
                      Read Terms of Service
                    </a>
                    <a
                      href={getRoutePath('privacy')}
                      onClick={(e) => {
                        if (shouldHandleSpaClick(e)) {
                          e.preventDefault();
                          onOpenLegal('privacy');
                        }
                      }}
                      className="inline-flex h-8 items-center rounded-lg border border-white/[0.16] bg-white/[0.04] px-3 text-[12px] font-medium text-white/85 transition-colors hover:bg-white/[0.09] hover:text-white"
                    >
                      Read Privacy Policy
                    </a>
                    <a
                      href={getRoutePath('cookies')}
                      onClick={(e) => {
                        if (shouldHandleSpaClick(e)) {
                          e.preventDefault();
                          onOpenLegal('cookies');
                        }
                      }}
                      className="inline-flex h-8 items-center rounded-lg border border-white/[0.16] bg-white/[0.04] px-3 text-[12px] font-medium text-white/85 transition-colors hover:bg-white/[0.09] hover:text-white"
                    >
                      Read Cookie Policy
                    </a>
                    <a
                      href={getRoutePath('license')}
                      onClick={(e) => {
                        if (shouldHandleSpaClick(e)) {
                          e.preventDefault();
                          onOpenLegal('license');
                        }
                      }}
                      className="inline-flex h-8 items-center rounded-lg border border-white/[0.16] bg-white/[0.04] px-3 text-[12px] font-medium text-white/85 transition-colors hover:bg-white/[0.09] hover:text-white"
                    >
                      Read License Agreement
                    </a>
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      ) : (
        /* AUTOMATED RELEASE PIPELINE & ARCHIVE AUDIT */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.18] bg-white/[0.03] p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-[14px] font-semibold text-white">
                  Automated Release &amp; Validation Pipeline
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.18] bg-[#000000] px-2 py-0.5 font-mono text-[11px] text-[#8CB4FF]">
                  {sessionAuthenticated
                    ? `Session ${sessionPrefix ?? 'HMAC'} Verified`
                    : 'Local Session Active'}
                </span>
              </div>
              <p className="mt-1 text-[12.5px] text-white/60">
                Documentation is generated, validated, updated, and archived automatically from Tressle releases without manual authoring.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSyncActiveCapabilities}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.18] bg-[#000000] px-3.5 py-2 text-[12px] font-medium text-white/90 hover:border-white/[0.36] whitespace-nowrap shrink-0"
            >
              <FolderSync className="h-3.5 w-3.5 text-[#6B97FF]" />
              <span>Reconcile Active Releases</span>
            </button>
          </div>

          {/* Pipeline Status Filters */}
          <div className="inline-flex rounded-lg border border-white/[0.18] bg-[#000000] p-0.5">
            {(
              [
                ['all', 'All', docs.length],
                ['published', 'Published', publishedDocs.length],
                ['draft', 'Blocked', blockedDraftDocs.length],
                ['archived', 'Archived', archivedDocs.length],
              ] as const
            ).map(([statusKey, label, count]) => (
              <button
                key={statusKey}
                type="button"
                onClick={() => setPipelineFilter(statusKey)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  pipelineFilter === statusKey
                    ? 'bg-white/[0.09] text-white'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <span>{label}</span>
                <span className="font-mono text-[11px] text-white/45 tabular-nums">
                  {count}
                </span>
              </button>
            ))}
          </div>

          {/* Split Pipeline Queue + Read-Only Validation & Revision Inspector */}
          <div className="grid grid-cols-1 gap-5 @4xl:grid-cols-[290px_minmax(0,1fr)]">
            <div className="space-y-2 rounded-2xl border border-white/[0.18] bg-[#000000] p-3">
              {filteredPipelineDocs.length === 0 ? (
                <div className="px-3 py-10 text-center text-[12.5px] text-white/60">
                  No automated documentation records in this state yet.
                </div>
              ) : (
                filteredPipelineDocs.map((doc) => {
                  const selected = selectedAuditDoc?.id === doc.id;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => setAuditDocId(doc.id)}
                      className={`w-full rounded-xl border p-3 text-left transition-colors ${
                        selected
                          ? 'bg-intec-soft border-[#3462FF]/45 text-white'
                          : 'border-white/[0.14] bg-white/[0.03] text-white/80 hover:border-white/[0.28]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate text-white/60">{doc.section}</span>
                        <span
                          className={`font-mono uppercase tabular-nums ${
                            doc.status === 'published'
                              ? 'text-emerald-400'
                              : doc.status === 'archived'
                              ? 'text-white/45'
                              : 'text-amber-300'
                          }`}
                        >
                          {doc.status === 'draft' ? 'blocked' : doc.status}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-[13px] font-medium text-white">
                        {doc.title}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-white/45 tabular-nums">
                        <span className="font-mono">{doc.version}</span>
                        <span>
                          {doc.validation.valid
                            ? 'Validated'
                            : `${doc.validation.issues.length} issue(s)`}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="min-w-0 rounded-2xl border border-white/[0.18] bg-[#000000] p-5">
              {!selectedAuditDoc ? (
                <div className="flex min-h-[300px] flex-col items-center justify-center text-center">
                  <ShieldCheck className="h-7 w-7 text-white/45" strokeWidth={1.5} />
                  <h2 className="mt-3 text-[16px] font-semibold text-white">
                    No automated pipeline events yet
                  </h2>
                  <p className="mt-1 max-w-md text-[13px] text-white/60">
                    Publish a UI resource, create a Design System, save a Playground experiment, or issue a verified receipt to inspect automated generation and validation records here.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.14] pb-4">
                    <div>
                      <div className="text-[12px] text-[#8CB4FF]">
                        {selectedAuditDoc.section} · {selectedAuditDoc.version} · Source:{' '}
                        {selectedAuditDoc.sourceType}
                      </div>
                      <h2 className="mt-1 text-[19px] font-semibold text-white">
                        {selectedAuditDoc.title}
                      </h2>
                    </div>

                    <div className="flex items-center gap-2">
                      {selectedAuditDoc.status === 'published' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveDocId(selectedAuditDoc.id);
                              setMode('reader');
                            }}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] px-3 text-[12px] text-white/90 hover:border-white/[0.36]"
                          >
                            <span>Open Article</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onArchiveDoc(selectedAuditDoc.id)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.18] px-3 text-[12px] text-white/60 hover:border-white/[0.36] hover:text-white"
                          >
                            <Archive className="h-3.5 w-3.5" />
                            <span>Archive</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {selectedAuditDoc.archivedReason && (
                    <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-[12.5px] text-amber-200">
                      Archived notice: {selectedAuditDoc.archivedReason}
                    </div>
                  )}

                  <div
                    className={`rounded-xl border p-4 ${
                      selectedAuditDoc.validation.valid
                        ? 'border-emerald-500/35 bg-emerald-500/5'
                        : 'border-amber-500/35 bg-amber-500/5'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-[12.5px] font-medium">
                      {selectedAuditDoc.validation.valid ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          <span className="text-emerald-300">
                            Automated validation passed — accurate implementation spec verified
                          </span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="h-4 w-4 text-amber-400" />
                          <span className="text-amber-200">
                            Held by automated validation:
                          </span>
                        </>
                      )}
                    </div>
                    {!selectedAuditDoc.validation.valid && (
                      <ul className="mt-2 list-disc space-y-1 pl-6 text-[12px] text-amber-200/85">
                        {selectedAuditDoc.validation.issues.map((issue, idx) => (
                          <li key={idx}>{issue}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <div className="mb-2 text-[12.5px] font-medium text-white/75">
                      Automated Revision Audit
                    </div>
                    <div className="divide-y divide-white/[0.12] rounded-xl border border-white/[0.14]">
                      {selectedAuditDoc.revisions.map((rev, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[12px]"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono text-[#8CB4FF] tabular-nums">
                              {rev.version}
                            </span>
                            <span className="text-white/80">{rev.note}</span>
                          </div>
                          <span className="text-white/45 tabular-nums">
                            {rev.author} · {formatShortDate(rev.updatedAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Sections Drawer */}
      <AnimatePresence>
        {mobileCatsOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Documentation sections drawer"
            className="fixed inset-0 z-50 flex lg:hidden"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
              onClick={() => setMobileCatsOpen(false)}
            />
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 flex h-full w-[280px] flex-col border-r border-white/[0.18] bg-[#000000] p-4"
            >
              <div className="mb-3 flex items-center justify-between border-b border-white/[0.14] pb-3">
                <span className="text-[14px] font-semibold text-white">
                  Documentation Sections
                </span>
                <button
                  type="button"
                  onClick={() => setMobileCatsOpen(false)}
                  aria-label="Close sections drawer"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-white/60 hover:bg-white/[0.06] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                {renderCategoryTree(() => setMobileCatsOpen(false))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Empty Documentation Category Modal */}
      <EmptyDocCategoryModal
        availability={emptyCatModal}
        onClose={() => setEmptyCatModal(null)}
      />
    </div>
  );
}
