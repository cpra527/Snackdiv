import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, Boxes, FolderKanban, Search, X } from 'lucide-react';
import { BorderBeam } from '@/components/ui/border-beam-search';
import type { DocArticle, ResourceItem, WorkspaceProject } from '../types/library';

interface CommandSearchModalProps {
  open: boolean;
  onClose: () => void;
  resources: ResourceItem[];
  docs: DocArticle[];
  projects: WorkspaceProject[];
  onSelectResource: (item: ResourceItem) => void;
  onSelectDoc: (docId: string) => void;
  onSelectProject: (projectId: string) => void;
}

export function CommandSearchModal({
  open,
  onClose,
  resources,
  docs,
  projects,
  onSelectResource,
  onSelectDoc,
  onSelectProject,
}: CommandSearchModalProps) {
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();

  const matchedResources = useMemo(
    () =>
      resources
        .filter(
          (r) =>
            !q ||
            r.title.toLowerCase().includes(q) ||
            r.description.toLowerCase().includes(q) ||
            r.framework.toLowerCase().includes(q) ||
            r.tags.some((t) => t.toLowerCase().includes(q))
        )
        .slice(0, 6),
    [resources, q]
  );

  const matchedDocs = useMemo(
    () =>
      docs
        .filter(
          (d) =>
            !q ||
            d.title.toLowerCase().includes(q) ||
            d.summary.toLowerCase().includes(q)
        )
        .slice(0, 3),
    [docs, q]
  );

  const matchedProjects = useMemo(
    () =>
      projects
        .filter(
          (p) =>
            !q ||
            p.name.toLowerCase().includes(q) ||
            p.client.toLowerCase().includes(q)
        )
        .slice(0, 3),
    [projects, q]
  );

  const hasResults =
    matchedResources.length > 0 || matchedDocs.length > 0 || matchedProjects.length > 0;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="search-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Global resource search"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[600px] overflow-hidden rounded-2xl border border-white/[0.22] bg-[#000000] shadow-2xl"
          >
        <div className="border-b border-white/[0.18] p-3">
          <BorderBeam
            size="line"
            duration={3.1}
            borderRadius={12}
            strength={0.95}
            className="w-full"
          >
            <div className="flex items-center rounded-xl border border-white/[0.18] bg-[#000000] px-3.5">
              <Search className="h-4 w-4 shrink-0 text-[#6B97FF]" />
              <input
                autoFocus
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search components, patterns, docs, or projects..."
                aria-label="Search library"
                className="h-11 flex-1 bg-transparent px-3 text-[14px] text-white placeholder-white/40 focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="rounded-md p-1 text-white/60 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </BorderBeam>
        </div>

        <div className="max-h-[420px] space-y-4 overflow-y-auto p-3">
          {!hasResults && (
            <div className="py-10 text-center text-[13.5px] text-white/60">
              {resources.length === 0 && docs.length === 0 && projects.length === 0
                ? 'Nothing to search yet. Publish content to make it searchable here.'
                : `No matching results for “${query}”.`}
            </div>
          )}

          {matchedResources.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-medium text-white/45">
                Resources
              </div>
              <div className="space-y-0.5">
                {matchedResources.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectResource(item);
                      setQuery('');
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.05]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Boxes className="h-4 w-4 shrink-0 text-[#6B97FF]" />
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-medium text-white">
                          {item.title}
                        </span>
                        <span className="block truncate text-[11.5px] text-white/60">
                          {item.category} · {item.framework} · {item.tier}
                        </span>
                      </span>
                    </span>
                    <span className="ml-2 shrink-0 font-mono text-[11px] text-white/45">
                      {item.version}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedDocs.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-medium text-white/45">
                Documentation
              </div>
              <div className="space-y-0.5">
                {matchedDocs.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => {
                      onSelectDoc(doc.id);
                      setQuery('');
                      onClose();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.05]"
                  >
                    <BookOpen className="h-4 w-4 shrink-0 text-[#60A5FA]" />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium text-white/95">
                        {doc.title}
                      </span>
                      <span className="block truncate text-[11.5px] text-white/60">
                        {doc.section} · {doc.readTime}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedProjects.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-medium text-white/45">
                Projects
              </div>
              <div className="space-y-0.5">
                {matchedProjects.map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => {
                      onSelectProject(proj.id);
                      setQuery('');
                      onClose();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[0.05]"
                  >
                    <FolderKanban className="h-4 w-4 shrink-0" style={{ color: proj.color }} />
                    <span className="truncate text-[13px] font-medium text-white/95">
                      {proj.name}
                    </span>
                    <span className="ml-auto text-[11.5px] text-white/60">
                      {proj.client}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
