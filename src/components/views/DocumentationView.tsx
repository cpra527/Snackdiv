import { useState } from 'react';
import { Search } from 'lucide-react';
import type { DocArticle } from '../../types/library';
import { CodeViewer } from '../CodeViewer';

interface DocumentationViewProps {
  docs: DocArticle[];
  initialDocId?: string | null;
}

export function DocumentationView({ docs, initialDocId }: DocumentationViewProps) {
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState(initialDocId || docs[0]?.id || '');

  const q = query.trim().toLowerCase();
  const filtered = docs.filter(
    (d) =>
      !q ||
      d.title.toLowerCase().includes(q) ||
      d.summary.toLowerCase().includes(q) ||
      d.section.toLowerCase().includes(q)
  );

  const active = filtered.find((d) => d.id === activeId) ?? filtered[0] ?? docs[0];

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-6 px-5 py-6 md:px-8 md:py-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-white">
            Documentation
          </h1>
          <p className="mt-1 text-[13.5px] text-white/60">
            Technical guides, accessibility specs, and security standards for Snackdiv UI Library.
          </p>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search guides..."
            aria-label="Search documentation"
            className="h-8 w-56 rounded-lg border border-white/[0.18] bg-white/[0.03] pl-8 pr-3 text-[12.5px] text-white placeholder-white/40 focus:border-[#3462FF]/60 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr]">
        <nav aria-label="Documentation topics" className="space-y-1.5">
          {filtered.map((doc) => {
            const isSelected = active?.id === doc.id;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => setActiveId(doc.id)}
                className={`block w-full rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                  isSelected
                    ? 'bg-intec-soft border-[#3462FF]/45 text-white'
                    : 'border-transparent bg-white/[0.03] text-white/75 hover:border-white/[0.18] hover:text-white'
                }`}
              >
                <div className="text-[11px] text-white/60">{doc.section}</div>
                <div className="mt-0.5 text-[13px] font-medium">{doc.title}</div>
              </button>
            );
          })}
        </nav>

        {active && (
          <article className="space-y-5 rounded-2xl border border-white/[0.18] bg-white/[0.03] p-6 md:p-8">
            <div className="border-b border-white/[0.14] pb-5">
              <div className="text-[12px] text-[#6B97FF]">
                {active.section} · {active.readTime} · Updated {active.updatedAt}
              </div>
              <h2 className="mt-2 text-[24px] font-semibold tracking-[-0.02em] text-white">
                {active.title}
              </h2>
              <p className="mt-2 text-[14.5px] text-white/75">{active.summary}</p>
            </div>

            <div className="max-w-2xl space-y-4 text-[14.5px] leading-relaxed text-white/90">
              {active.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>

            {active.code && (
              <div className="pt-2">
                <CodeViewer
                  title={active.codeTitle ?? 'Example'}
                  language="css"
                  code={active.code}
                  filename="example.css"
                />
              </div>
            )}
          </article>
        )}
      </div>
    </div>
  );
}
