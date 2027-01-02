import { useState } from 'react';
import { getRoutePath, shouldHandleSpaClick } from '../../utils/routes';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import type {
  PlaygroundExperiment,
  ReceiptRecord,
  ResourceCollection,
  ResourceItem,
  WorkspaceProject,
} from '../../types/library';
import { formatCurrency } from '../../utils/receiptLogic';

interface WorkspaceViewProps {
  mode: 'workspace' | 'projects' | 'collections';
  resources: ResourceItem[];
  favorites: string[];
  collections: ResourceCollection[];
  projects: WorkspaceProject[];
  experiments: PlaygroundExperiment[];
  receipts: ReceiptRecord[];
  selectedProjectId: string | null;
  onOpenResource: (item: ResourceItem) => void;
  onCreateCollection: (name: string, description: string) => void;
  onDeleteCollection: (id: string) => void;
  onCreateProject: (name: string, client: string) => void;
  onDeleteProject: (id: string) => void;
  onOpenPlayground: () => void;
  onOpenReceipts: () => void;
  onViewReceipt: (receipt: ReceiptRecord) => void;
}

export function WorkspaceView({
  mode,
  resources,
  favorites,
  collections,
  projects,
  experiments,
  receipts,
  selectedProjectId,
  onOpenResource,
  onCreateCollection,
  onDeleteCollection,
  onCreateProject,
  onDeleteProject,
  onOpenPlayground,
  onOpenReceipts,
  onViewReceipt,
}: WorkspaceViewProps) {
  const [nameInput, setNameInput] = useState('');
  const [secondaryInput, setSecondaryInput] = useState('');

  const favItems = resources.filter((r) => favorites.includes(r.id));

  const heading =
    mode === 'projects'
      ? 'Projects'
      : mode === 'collections'
      ? 'Collections'
      : 'My Workspace';

  const subtitle =
    mode === 'projects'
      ? 'Organize UI components and templates around active INTEC deliverables.'
      : mode === 'collections'
      ? 'Group favorite components into shareable personal resource collections.'
      : 'Your saved favorites, collections, active projects, and playground experiments.';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    if (mode === 'projects') {
      onCreateProject(nameInput.trim(), secondaryInput.trim() || 'INTEC Team');
    } else {
      onCreateCollection(nameInput.trim(), secondaryInput.trim() || 'Personal resource group');
    }
    setNameInput('');
    setSecondaryInput('');
  };

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-7 px-5 py-6 md:px-8 md:py-7">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-white">
          {heading}
        </h1>
        <p className="mt-1 text-[13.5px] text-white/60">{subtitle}</p>
      </div>

      {/* Inline Creator for Projects or Collections */}
      {(mode === 'projects' || mode === 'collections') && (
        <form
          onSubmit={handleSubmit}
          className="flex flex-wrap items-center gap-2.5 rounded-xl border border-white/[0.18] bg-white/[0.03] p-4"
        >
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder={mode === 'projects' ? 'New project name' : 'New collection name'}
            className="h-9 min-w-[200px] flex-1 rounded-lg border border-white/[0.18] bg-[#000000] px-3 text-[13px] text-white placeholder-white/40 focus:border-[#FFFFFF]/60 focus:outline-none"
          />
          <input
            type="text"
            value={secondaryInput}
            onChange={(e) => setSecondaryInput(e.target.value)}
            placeholder={mode === 'projects' ? 'Client / Team' : 'Short description'}
            className="h-9 min-w-[200px] flex-1 rounded-lg border border-white/[0.18] bg-[#000000] px-3 text-[13px] text-white placeholder-white/40 focus:border-[#FFFFFF]/60 focus:outline-none"
          />
          <button
            type="submit"
            className="btn-intec inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-[12.5px] font-medium text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Create {mode === 'projects' ? 'Project' : 'Collection'}</span>
          </button>
        </form>
      )}

      {/* Favorites Section */}
      {mode === 'workspace' && (
        <section>
          <h2 className="mb-3 text-[16px] font-semibold text-white">
            Saved Favorites ({favItems.length})
          </h2>
          {favItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.18] bg-white/[0.03] px-5 py-8 text-[13.5px] text-white/60">
              No favorites saved yet. Click the heart icon on any component or pattern to keep it here.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {favItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenResource(item)}
                  className="flex items-center justify-between rounded-xl border border-white/[0.18] bg-white/[0.03] p-4 text-left hover:border-white/[0.36]"
                >
                  <div className="min-w-0 pr-3">
                    <div className="truncate text-[14px] font-semibold text-white">
                      {item.title}
                    </div>
                    <div className="mt-0.5 text-[12px] text-white/60">
                      {item.category} · {item.framework}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-white/45" />
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Collections Grid */}
      {(mode === 'workspace' || mode === 'collections') && (
        <section>
          <h2 className="mb-3 text-[16px] font-semibold text-white">Collections</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {collections.map((col) => (
              <div
                key={col.id}
                className="flex flex-col rounded-xl border border-white/[0.18] bg-white/[0.03] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-[3px]"
                      style={{ backgroundColor: col.accentColor }}
                    />
                    <h3 className="text-[14.5px] font-semibold text-white">{col.name}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteCollection(col.id)}
                    aria-label={`Delete collection ${col.name}`}
                    className="text-white/45 hover:text-[#BDBDBD]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-1.5 text-[12.5px] text-white/60">{col.description}</p>
                <div className="mt-4 space-y-1.5 border-t border-white/[0.14] pt-3">
                  {col.resourceIds.length === 0 ? (
                    <span className="text-[12px] text-white/45">No resources assigned yet.</span>
                  ) : (
                    col.resourceIds.map((rid) => {
                      const item = resources.find((r) => r.id === rid);
                      if (!item) return null;
                      return (
                        <button
                          key={rid}
                          type="button"
                          onClick={() => onOpenResource(item)}
                          className="flex w-full items-center justify-between text-left text-[12.5px] text-white/75 hover:text-white"
                        >
                          <span className="truncate">{item.title}</span>
                          <span className="font-mono text-[11px] text-white/45">
                            {item.version}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Projects Grid */}
      {(mode === 'workspace' || mode === 'projects') && (
        <section>
          <h2 className="mb-3 text-[16px] font-semibold text-white">Projects</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {projects.map((proj) => {
              const highlighted = selectedProjectId === proj.id;
              return (
                <div
                  key={proj.id}
                  className={`flex flex-col rounded-xl border bg-white/[0.03] p-5 ${
                    highlighted ? 'border-[#FFFFFF]/65' : 'border-white/[0.18]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 rounded-[4px]"
                          style={{ backgroundColor: proj.color }}
                        />
                        <h3 className="text-[15px] font-semibold text-white">{proj.name}</h3>
                      </div>
                      <div className="mt-1 text-[12px] text-white/60">
                        {proj.client} · Updated {proj.updatedAt}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteProject(proj.id)}
                      aria-label={`Delete project ${proj.name}`}
                      className="text-white/45 hover:text-[#BDBDBD]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-2.5 text-[13px] text-white/75">{proj.description}</p>
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-white/[0.14] pt-3">
                    {proj.resourceIds.map((rid) => {
                      const item = resources.find((r) => r.id === rid);
                      if (!item) return null;
                      return (
                        <button
                          key={rid}
                          type="button"
                          onClick={() => onOpenResource(item)}
                          className="rounded-md border border-white/[0.18] bg-white/[0.03] px-2.5 py-1 text-[12px] text-white/90 hover:border-[#FFFFFF]/50"
                        >
                          {item.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Saved Playground Experiments */}
      {mode === 'workspace' && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-white">Playground Experiments</h2>
            <a
              href={getRoutePath('playground')}
              onClick={(e) => {
                if (shouldHandleSpaClick(e)) {
                  e.preventDefault();
                  onOpenPlayground();
                }
              }}
              className="text-[12.5px] text-[#FFFFFF] hover:text-white"
            >
              Open Playground
            </a>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {experiments.map((exp) => (
              <a
                key={exp.id}
                href={getRoutePath('playground')}
                onClick={(e) => {
                  if (shouldHandleSpaClick(e)) {
                    e.preventDefault();
                    onOpenPlayground();
                  }
                }}
                className="rounded-xl border border-white/[0.18] bg-white/[0.03] p-4 text-left hover:border-white/[0.36]"
              >
                <div className="text-[14px] font-semibold text-white">{exp.name}</div>
                <div className="mt-1 text-[12px] text-white/60">{exp.description}</div>
              </a>
            ))}
          </div>
        </section>
      )}
      {/* Receipts & Transactions preview inside My Workspace */}
      {mode === 'workspace' && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-white">
              Receipts &amp; Transactions ({receipts.length})
            </h2>
            <a
              href={getRoutePath('receipts')}
              onClick={(e) => {
                if (shouldHandleSpaClick(e)) {
                  e.preventDefault();
                  onOpenReceipts();
                }
              }}
              className="text-[12.5px] text-[#FFFFFF] hover:text-white"
            >
              View all receipts
            </a>
          </div>
          {receipts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.18] bg-[#000000] px-5 py-7 text-[13px] text-white/60">
              No receipts yet. Download a free resource or complete a Premium purchase to generate one.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.12] overflow-hidden rounded-xl border border-white/[0.18] bg-[#000000]">
              {receipts.slice(0, 3).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onViewReceipt(r)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.025]"
                >
                  <div className="min-w-0">
                    <div className="truncate text-[13.5px] font-medium text-white">
                      {r.resourceName}
                    </div>
                    <div className="mt-0.5 font-mono text-[11.5px] text-white/60">
                      {r.receiptNumber} · {r.isPaymentReceipt ? 'Purchase' : 'Download'} · {r.status}
                    </div>
                  </div>
                  <div className="shrink-0 font-mono text-[12.5px] text-white/90 tabular-nums">
                    {r.isPaymentReceipt ? formatCurrency(r.totalPaid, r.currency) : 'Free'}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
