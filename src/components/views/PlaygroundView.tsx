import { useState } from 'react';
import { Monitor, RotateCcw, Save, ShieldCheck, Smartphone, Tablet } from 'lucide-react';
import type { PlaygroundExperiment, PreviewViewport } from '../../types/library';
import { buildSandboxDocument } from '../../utils/libraryLogic';

interface PlaygroundViewProps {
  experiments: PlaygroundExperiment[];
  onSaveExperiment: (exp: PlaygroundExperiment) => void;
}

export function PlaygroundView({ experiments, onSaveExperiment }: PlaygroundViewProps) {
  const [selectedId, setSelectedId] = useState(experiments[0]?.id ?? 'exp-card');
  const current = experiments.find((e) => e.id === selectedId) ?? experiments[0];

  const [name, setName] = useState(current?.name ?? 'Untitled Experiment');
  const [html, setHtml] = useState(current?.html ?? '');
  const [css, setCss] = useState(current?.css ?? '');
  const [editorTab, setEditorTab] = useState<'html' | 'css'>('html');
  const [viewport, setViewport] = useState<PreviewViewport>('desktop');

  const loadPreset = (exp: PlaygroundExperiment) => {
    setSelectedId(exp.id);
    setName(exp.name);
    setHtml(exp.html);
    setCss(exp.css);
  };

  const sandboxDoc = buildSandboxDocument(html, css);

  const widthClass =
    viewport === 'desktop' ? 'w-full' : viewport === 'tablet' ? 'w-[540px] max-w-full' : 'w-[340px] max-w-full';

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-5 py-6 md:px-8 md:py-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-white">
            Playground
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-[13px] text-white/60">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Isolated iframe sandbox execution — untrusted code never touches host storage or server.</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => current && loadPreset(current)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] px-3 py-1.5 text-[12.5px] text-white/90 hover:border-white/[0.36]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onSaveExperiment({
                id: `exp-${Date.now()}`,
                name: name.trim() || 'Saved Experiment',
                description: 'Custom playground snippet saved locally.',
                html,
                css,
                updatedAt: 'Just now',
              })
            }
            className="btn-intec inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[12.5px] font-medium text-white"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Experiment</span>
          </button>
        </div>
      </div>

      {/* Presets Row */}
      <div className="flex flex-wrap items-center gap-2">
        {experiments.map((exp) => (
          <button
            key={exp.id}
            type="button"
            onClick={() => loadPreset(exp)}
            className={`rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors ${
              selectedId === exp.id
                ? 'bg-intec-soft border-[#3462FF]/55 text-white'
                : 'border-white/[0.18] bg-white/[0.03] text-white/60 hover:text-white'
            }`}
          >
            {exp.name}
          </button>
        ))}
      </div>

      {/* Split Editor & Sandboxed Live Preview */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="flex flex-col overflow-hidden rounded-2xl border border-white/[0.18] bg-[#000000]">
          <div className="flex items-center justify-between border-b border-white/[0.14] bg-white/[0.03] px-3.5 py-2.5">
            <div className="flex items-center gap-1 rounded-lg border border-white/[0.18] bg-[#000000] p-0.5">
              {(['html', 'css'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setEditorTab(t)}
                  className={`rounded-md px-3 py-1 text-[11.5px] font-medium uppercase ${
                    editorTab === t ? 'bg-white/[0.09] text-white' : 'text-white/60'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label="Experiment name"
              className="w-44 rounded-md border border-white/[0.18] bg-[#000000] px-2.5 py-1 text-[12px] text-white focus:outline-none"
            />
          </div>

          <textarea
            value={editorTab === 'html' ? html : css}
            onChange={(e) =>
              editorTab === 'html' ? setHtml(e.target.value) : setCss(e.target.value)
            }
            spellCheck={false}
            aria-label={editorTab === 'html' ? 'HTML code editor' : 'CSS code editor'}
            className="h-[420px] w-full resize-none bg-[#000000] p-4 font-mono text-[12.5px] leading-relaxed text-white/90 focus:outline-none"
          />
        </div>

        <div className="flex flex-col overflow-hidden rounded-2xl border border-white/[0.18] bg-[#000000]">
          <div className="flex items-center justify-between border-b border-white/[0.14] bg-white/[0.03] px-4 py-2.5">
            <span className="text-[12.5px] font-medium text-white/90">Live Preview</span>
            <div className="flex items-center gap-1 rounded-lg border border-white/[0.18] bg-[#000000] p-0.5">
              {(
                [
                  ['desktop', Monitor],
                  ['tablet', Tablet],
                  ['mobile', Smartphone],
                ] as const
              ).map(([vp, Icon]) => (
                <button
                  key={vp}
                  type="button"
                  onClick={() => setViewport(vp)}
                  aria-label={`${vp} preview width`}
                  className={`rounded-md p-1.5 ${
                    viewport === vp ? 'bg-white/[0.09] text-white' : 'text-white/60'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-1 items-center justify-center bg-[#000000] p-4">
            <iframe
              title="Sandboxed Playground Preview"
              sandbox="allow-scripts"
              srcDoc={sandboxDoc}
              className={`h-[388px] rounded-xl border border-white/[0.18] bg-[#000000] transition-all ${widthClass}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
