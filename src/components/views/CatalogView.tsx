import { useState } from 'react';
import {
  ArrowUpRight,
  Grid2x2,
  Heart,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  AccessibilityLevel,
  FilterState,
  FrameworkOption,
  LanguageOption,
  LicenseOption,
  ResourceCategory,
  ResourceItem,
  SortOption,
  StylingOption,
  TierOption,
} from '../../types/library';
import {
  DEFAULT_FILTERS,
  filterAndSortResources,
  formatCompactNumber,
} from '../../utils/libraryLogic';
import { LivePreviewStage } from '../LivePreviewStage';
import type { PreviewCustomization } from '../RightContextPanel';

interface CatalogViewProps {
  title: string;
  subtitle: string;
  lockedCategory?: ResourceCategory;
  resources: ResourceItem[];
  favorites: string[];
  selectedResourceId: string | null;
  customization: PreviewCustomization;
  onUpdateCustomization: (next: Partial<PreviewCustomization>) => void;
  onSelectForInspector: (item: ResourceItem) => void;
  onOpenDetail: (item: ResourceItem) => void;
  onToggleFavorite: (id: string) => void;
}

export function CatalogView({
  title,
  subtitle,
  lockedCategory,
  resources,
  favorites,
  selectedResourceId,
  customization,
  onUpdateCustomization,
  onSelectForInspector,
  onOpenDetail,
  onToggleFavorite,
}: CatalogViewProps) {
  const [filters, setFilters] = useState<FilterState>({
    ...DEFAULT_FILTERS,
    category: lockedCategory ?? 'all',
  });
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const effectiveFilters: FilterState = {
    ...filters,
    category: lockedCategory ?? filters.category,
  };

  const results = filterAndSortResources(resources, effectiveFilters);

  const hasActiveFilter =
    Boolean(filters.search.trim()) ||
    (!lockedCategory && filters.category !== 'all') ||
    filters.framework !== 'all' ||
    filters.language !== 'all' ||
    filters.styling !== 'all' ||
    filters.license !== 'all' ||
    filters.tier !== 'all' ||
    filters.accessibility !== 'all' ||
    filters.responsiveOnly;

  const resetFilters = () =>
    setFilters({ ...DEFAULT_FILTERS, category: lockedCategory ?? 'all' });

  const selectCls =
    'h-8 rounded-lg border border-white/[0.18] bg-white/[0.03] px-2.5 text-[12px] text-white/90 focus:border-[#3462FF]/60 focus:outline-none';

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-5 px-5 py-6 md:px-8 md:py-7">
      {/* Title + Search/Toolbar row matching Reference 3 */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-white">
            {title}
          </h1>
          <p className="mt-1 text-[13.5px] text-white/60">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
            <input
              type="search"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder={`Search ${title.toLowerCase()}...`}
              aria-label={`Search ${title}`}
              className="h-8 w-52 rounded-lg border border-white/[0.18] bg-white/[0.03] pl-8 pr-3 text-[12.5px] text-white placeholder-white/40 focus:border-[#3462FF]/60 focus:outline-none sm:w-60"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            aria-expanded={showAdvanced}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-medium transition-colors ${
              showAdvanced || hasActiveFilter
                ? 'bg-intec-soft border-[#3462FF]/45 text-[#B8D0FF]'
                : 'border-white/[0.18] bg-white/[0.03] text-white/90 hover:border-white/[0.36]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Filters</span>
          </button>

          <select
            aria-label="Sort resources"
            value={filters.sort}
            onChange={(e) =>
              setFilters((f) => ({ ...f, sort: e.target.value as SortOption }))
            }
            className={selectCls}
          >
            <option value="popular">Most Popular</option>
            <option value="recent">Recently Updated</option>
            <option value="views">Most Viewed</option>
            <option value="name">Name (A–Z)</option>
          </select>

          <div className="flex items-center rounded-lg border border-white/[0.18] bg-white/[0.03] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={`rounded-md p-1.5 ${
                viewMode === 'grid' ? 'bg-white/[0.09] text-white' : 'text-white/60'
              }`}
            >
              <Grid2x2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={`rounded-md p-1.5 ${
                viewMode === 'list' ? 'bg-white/[0.09] text-white' : 'text-white/60'
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Multi-Facet Filter Bar */}
      {showAdvanced && (
        <div className="rounded-xl border border-white/[0.18] bg-white/[0.03] p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {!lockedCategory && (
              <label className="space-y-1 text-[11.5px] text-white/60">
                <span className="block">Category</span>
                <select
                  value={filters.category}
                  onChange={(e) =>
                    setFilters((f) => ({
                      ...f,
                      category: e.target.value as ResourceCategory | 'all',
                    }))
                  }
                  className={`${selectCls} w-full`}
                >
                  <option value="all">All categories</option>
                  <option value="components">Components</option>
                  <option value="patterns">Patterns</option>
                  <option value="blocks">Blocks &amp; Sections</option>
                  <option value="templates">Templates</option>
                  <option value="icons">Icons &amp; Illustrations</option>
                </select>
              </label>
            )}

            <label className="space-y-1 text-[11.5px] text-white/60">
              <span className="block">Framework</span>
              <select
                value={filters.framework}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    framework: e.target.value as FrameworkOption | 'all',
                  }))
                }
                className={`${selectCls} w-full`}
              >
                <option value="all">All frameworks</option>
                <option value="React">React</option>
                <option value="Next.js">Next.js</option>
                <option value="Vue">Vue</option>
                <option value="HTML/CSS">HTML/CSS</option>
                <option value="SVG">SVG</option>
              </select>
            </label>

            <label className="space-y-1 text-[11.5px] text-white/60">
              <span className="block">Language</span>
              <select
                value={filters.language}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    language: e.target.value as LanguageOption | 'all',
                  }))
                }
                className={`${selectCls} w-full`}
              >
                <option value="all">All languages</option>
                <option value="TypeScript">TypeScript</option>
                <option value="JavaScript">JavaScript</option>
                <option value="HTML">HTML</option>
                <option value="SVG">SVG</option>
              </select>
            </label>

            <label className="space-y-1 text-[11.5px] text-white/60">
              <span className="block">Styling</span>
              <select
                value={filters.styling}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    styling: e.target.value as StylingOption | 'all',
                  }))
                }
                className={`${selectCls} w-full`}
              >
                <option value="all">All styling</option>
                <option value="Tailwind CSS">Tailwind CSS</option>
                <option value="CSS Variables">CSS Variables</option>
                <option value="CSS Modules">CSS Modules</option>
              </select>
            </label>

            <label className="space-y-1 text-[11.5px] text-white/60">
              <span className="block">License</span>
              <select
                value={filters.license}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    license: e.target.value as LicenseOption | 'all',
                  }))
                }
                className={`${selectCls} w-full`}
              >
                <option value="all">All licenses</option>
                <option value="MIT">MIT</option>
                <option value="Apache-2.0">Apache-2.0</option>
                <option value="INTEC Pro">INTEC Pro</option>
              </select>
            </label>

            <label className="space-y-1 text-[11.5px] text-white/60">
              <span className="block">Access Tier</span>
              <select
                value={filters.tier}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, tier: e.target.value as TierOption | 'all' }))
                }
                className={`${selectCls} w-full`}
              >
                <option value="all">Free &amp; Premium</option>
                <option value="Free">Free</option>
                <option value="Premium">Premium</option>
              </select>
            </label>

            <label className="space-y-1 text-[11.5px] text-white/60">
              <span className="block">Accessibility</span>
              <select
                value={filters.accessibility}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    accessibility: e.target.value as AccessibilityLevel | 'all',
                  }))
                }
                className={`${selectCls} w-full`}
              >
                <option value="all">All standards</option>
                <option value="WCAG AA">WCAG AA</option>
                <option value="WCAG AAA">WCAG AAA</option>
              </select>
            </label>

            <label className="flex items-end gap-2 pb-1.5 text-[12.5px] text-white/90">
              <input
                type="checkbox"
                checked={filters.responsiveOnly}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, responsiveOnly: e.target.checked }))
                }
                className="h-4 w-4 rounded border-white/[0.34] accent-[#1C34CA]"
              />
              <span>Responsive only</span>
            </label>
          </div>
        </div>
      )}

      {/* Result Count & Clear */}
      <div className="flex items-center justify-between text-[12.5px] text-white/60">
        <span className="tabular-nums">
          {results.length} {results.length === 1 ? 'resource' : 'resources'}
        </span>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-white/75 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset filters</span>
          </button>
        )}
      </div>

      {/* Empty State */}
      {results.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.18] bg-[#000000] px-6 py-16 text-center">
          <h3 className="text-[16px] font-semibold text-white">No resources match</h3>
          <p className="mt-1.5 max-w-sm text-[13.5px] text-white/60">
            Adjust your active framework, license, or search filters to view available UI assets.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="btn-intec mt-5 rounded-lg px-4 py-2 text-[13px] font-medium text-white"
          >
            Clear all filters
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {results.map((item) => {
            const isFav = favorites.includes(item.id);
            const isSelected = selectedResourceId === item.id;
            return (
              <article
                key={item.id}
                className={`group flex flex-col overflow-hidden rounded-[14px] border bg-white/[0.03] transition-colors ${
                  isSelected
                    ? 'border-[#3462FF]/65'
                    : 'border-white/[0.18] hover:border-white/[0.36]'
                }`}
              >
                <div className="relative">
                  <div
                    inert
                    aria-hidden="true"
                    className="pointer-events-none select-none"
                  >
                    <LivePreviewStage
                      widget={item.previewWidget}
                      customization={customization}
                      onUpdateCustomization={onUpdateCustomization}
                      compact
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenDetail(item)}
                    aria-label={`Open ${item.title}`}
                    className="absolute inset-0 z-10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3462FF]/75"
                  />
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenDetail(item)}
                      className="text-left"
                    >
                      <h3 className="text-[14.5px] font-semibold text-white transition-colors group-hover:text-[#93B8FF]">
                        {item.title}
                      </h3>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(item.id)}
                      aria-label={isFav ? `Unfavorite ${item.title}` : `Favorite ${item.title}`}
                      className={`shrink-0 rounded-md p-1 transition-colors ${
                        isFav ? 'text-[#6B97FF]' : 'text-white/45 hover:text-white'
                      }`}
                    >
                      <Heart className="h-4 w-4" fill={isFav ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-white/60">
                    {item.description}
                  </p>

                  <div className="mt-3 text-[11.5px] text-white/60">
                    {item.framework} · {item.styling} · {item.tier}
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/[0.14] pt-3">
                    <span className="font-mono text-[11.5px] text-white/60 tabular-nums">
                      {item.version} · {formatCompactNumber(item.downloads)} dl
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectForInspector(item)}
                        className="rounded-md border border-white/[0.18] bg-white/[0.03] px-2.5 py-1 text-[11.5px] font-medium text-white/90 hover:border-white/[0.36] hover:text-white"
                      >
                        Inspect
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(item)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-medium text-[#6B97FF] hover:text-white"
                      >
                        <span>Open</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-[14px] border border-white/[0.18] bg-white/[0.03]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.14] text-[12px] text-white/60">
                  <th className="py-3 pl-4 pr-3 font-medium">Resource</th>
                  <th className="px-3 py-3 font-medium">Stack</th>
                  <th className="px-3 py-3 font-medium">License</th>
                  <th className="px-3 py-3 font-medium">Access</th>
                  <th className="px-3 py-3 text-right font-medium">Downloads</th>
                  <th className="py-3 pl-3 pr-4 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.12]">
                {results.map((item) => {
                  const isFav = favorites.includes(item.id);
                  return (
                    <tr key={item.id} className="hover:bg-white/[0.025]">
                      <td className="py-3 pl-4 pr-3">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(item)}
                          className="text-left"
                        >
                          <div className="font-medium text-white hover:text-[#93B8FF]">
                            {item.title}
                          </div>
                          <div className="text-[11.5px] text-white/60">
                            {item.subcategory} · {item.version}
                          </div>
                        </button>
                      </td>
                      <td className="px-3 py-3 text-white/75">
                        {item.framework} · {item.language}
                      </td>
                      <td className="px-3 py-3 text-white/60">{item.license}</td>
                      <td className="px-3 py-3 text-white/60">{item.tier}</td>
                      <td className="px-3 py-3 text-right font-mono text-white/75 tabular-nums">
                        {formatCompactNumber(item.downloads)}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(item.id)}
                            aria-label={isFav ? `Unfavorite ${item.title}` : `Favorite ${item.title}`}
                            className={isFav ? 'text-[#6B97FF]' : 'text-white/45 hover:text-white'}
                          >
                            <Heart className="h-4 w-4" fill={isFav ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectForInspector(item)}
                            className="rounded-md border border-white/[0.18] px-2.5 py-1 text-[11.5px] text-white/90 hover:bg-white/[0.12]"
                          >
                            Inspect
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
