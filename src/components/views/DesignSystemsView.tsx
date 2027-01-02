import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { DesignSystemTokens } from '../../types/library';
import { generateCssTokens, generateJsonTokens } from '../../utils/libraryLogic';
import { CodeViewer } from '../CodeViewer';

interface DesignSystemsViewProps {
  systems: DesignSystemTokens[];
  onUpdateSystem: (updated: DesignSystemTokens) => void;
  onCreateSystem: (name: string) => void;
  onDeleteSystem: (id: string) => void;
}

export function DesignSystemsView({
  systems,
  onUpdateSystem,
  onCreateSystem,
  onDeleteSystem,
}: DesignSystemsViewProps) {
  const [activeId, setActiveId] = useState(systems[0]?.id ?? '');
  const [exportFormat, setExportFormat] = useState<'css' | 'json'>('css');
  const [newName, setNewName] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const active = systems.find((s) => s.id === activeId) ?? systems[0];
  if (!active) return null;

  const exportedCode =
    exportFormat === 'css' ? generateCssTokens(active) : generateJsonTokens(active);

  const updateColor = (key: keyof DesignSystemTokens['colors'], value: string) =>
    onUpdateSystem({ ...active, colors: { ...active.colors, [key]: value } });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) return;
    onCreateSystem(clean);
    setNewName('');
    setShowCreate(false);
  };

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-6 px-5 py-6 md:px-8 md:py-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-[#FFFFFF]">
            Design System Builder
          </h1>
          <p className="mt-1 text-[13.5px] text-[#BDBDBD]">
            Customize color tokens, typography scale, spacing, radii, and export CSS variables or JSON.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#B5FF00] px-3.5 py-2 text-[12.5px] font-semibold text-[#000000] transition-colors hover:bg-[#79D900]"
        >
          <Plus className="h-4 w-4" />
          <span>New System</span>
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="flex flex-wrap items-center gap-2 rounded-xl bg-[#151515] p-3.5"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="System name (e.g. INTEC Slate Dark)"
            aria-label="New design system name"
            className="h-9 flex-1 min-w-[200px] rounded-lg bg-[#242424] px-3 text-[13px] text-[#FFFFFF] placeholder-[#BDBDBD] focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#B5FF00] px-4 py-2 text-[12.5px] font-semibold text-[#000000] transition-colors hover:bg-[#79D900]"
          >
            Create
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(false)}
            className="rounded-lg bg-[#242424] px-3 py-2 text-[12.5px] font-medium text-[#FFFFFF] transition-colors hover:bg-[#383838]"
          >
            Cancel
          </button>
        </form>
      )}

      {/* System selector strip */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {systems.map((sys) => {
          const isSelected = sys.id === active.id;
          return (
            <button
              key={sys.id}
              type="button"
              onClick={() => setActiveId(sys.id)}
              className={`flex flex-col rounded-xl p-4 text-left transition-colors ${
                isSelected
                  ? 'bg-[#242424]'
                  : 'bg-[#151515] hover:bg-[#242424]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[14px] font-semibold text-[#FFFFFF]">
                  {sys.name}
                </span>
                <span className="font-mono text-[11px] text-[#BDBDBD]">{sys.version}</span>
              </div>
              <p className="mt-1 line-clamp-1 text-[12px] text-[#BDBDBD]">{sys.owner}</p>
              <div className="mt-3 flex items-center gap-1.5">
                {[sys.colors.canvas, sys.colors.surface, sys.colors.primary, sys.colors.secondary].map(
                  (hex, idx) => (
                    <span
                      key={idx}
                      className="h-4 w-4 rounded-full"
                      style={{ backgroundColor: hex }}
                    />
                  )
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Builder Split: Token Controls | Live Preview & Export */}
      <div className="grid grid-cols-1 gap-5 2xl:grid-cols-[340px_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5 rounded-2xl bg-[#151515] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-semibold text-[#FFFFFF]">Token Editor</h2>
            {systems.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  onDeleteSystem(active.id);
                  const next = systems.find((s) => s.id !== active.id);
                  if (next) setActiveId(next.id);
                }}
                aria-label={`Delete ${active.name}`}
                className="inline-flex items-center gap-1 text-[12px] text-[#BDBDBD] transition-colors hover:text-[#E50045]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>

          {/* Color Palette */}
          <div>
            <div className="mb-2.5 text-[12px] font-medium text-[#BDBDBD]">Color Palette</div>
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  ['canvas', 'Canvas'],
                  ['surface', 'Surface'],
                  ['border', 'Border'],
                  ['text', 'Text'],
                  ['primary', 'Primary'],
                  ['secondary', 'Secondary'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center justify-between rounded-lg bg-[#242424] px-2.5 py-1.5 text-[12px] text-[#FFFFFF]"
                >
                  <span>{label}</span>
                  <input
                    type="color"
                    value={active.colors[key]}
                    onChange={(e) => updateColor(key, e.target.value)}
                    aria-label={`${label} color`}
                    className="h-6 w-7 cursor-pointer rounded bg-transparent"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Typography & Spacing */}
          <div className="space-y-3 pt-2">
            <label className="block space-y-1 text-[12px] text-[#BDBDBD]">
              <span>Font Family</span>
              <select
                value={active.typography.fontFamily}
                onChange={(e) =>
                  onUpdateSystem({
                    ...active,
                    typography: { ...active.typography, fontFamily: e.target.value },
                  })
                }
                className="h-9 w-full rounded-lg bg-[#242424] px-2.5 text-[13px] text-[#FFFFFF] focus:outline-none"
              >
                <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                <option value="Manrope">Manrope</option>
                <option value="DM Sans">DM Sans</option>
                <option value="Outfit">Outfit</option>
              </select>
            </label>

            <div>
              <div className="mb-1 flex justify-between text-[12px]">
                <label htmlFor="ds-radius" className="text-[#BDBDBD]">
                  Border Radius
                </label>
                <span className="font-mono text-[#FFFFFF] tabular-nums">
                  {active.shape.radiusPx}px
                </span>
              </div>
              <input
                id="ds-radius"
                type="range"
                min={0}
                max={24}
                value={active.shape.radiusPx}
                onChange={(e) =>
                  onUpdateSystem({
                    ...active,
                    shape: { ...active.shape, radiusPx: Number(e.target.value) },
                  })
                }
                className="w-full accent-[#B5FF00]"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[12px]">
                <label htmlFor="ds-pad" className="text-[#BDBDBD]">
                  Container Padding
                </label>
                <span className="font-mono text-[#FFFFFF] tabular-nums">
                  {active.spacing.containerPaddingPx}px
                </span>
              </div>
              <input
                id="ds-pad"
                type="range"
                min={12}
                max={36}
                value={active.spacing.containerPaddingPx}
                onChange={(e) =>
                  onUpdateSystem({
                    ...active,
                    spacing: {
                      ...active.spacing,
                      containerPaddingPx: Number(e.target.value),
                    },
                  })
                }
                className="w-full accent-[#B5FF00]"
              />
            </div>

            <div>
              <div className="mb-1.5 text-[12px] text-[#BDBDBD]">Elevation Token</div>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#242424] p-1">
                {(['none', 'subtle', 'elevated'] as const).map((depth) => (
                  <button
                    key={depth}
                    type="button"
                    onClick={() =>
                      onUpdateSystem({
                        ...active,
                        shape: { ...active.shape, shadowDepth: depth },
                      })
                    }
                    className={`rounded-md py-1 text-[11.5px] font-medium capitalize ${
                      active.shape.shadowDepth === depth
                        ? 'bg-[#383838] text-[#FFFFFF]'
                        : 'text-[#BDBDBD] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {depth}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Live System Preview & Export */}
        <div className="min-w-0 space-y-5">
          <div
            className="flex min-h-[240px] w-full min-w-0 items-center justify-center rounded-2xl p-6 transition-all"
            style={{
              backgroundColor: active.colors.canvas,
              fontFamily: `"${active.typography.fontFamily}", sans-serif`,
            }}
          >
            <div
              className="w-full max-w-md transition-all"
              style={{
                backgroundColor: active.colors.surface,
                borderRadius: active.shape.radiusPx,
                padding: active.spacing.containerPaddingPx,
              }}
            >
              <div
                className="text-[12px] font-medium"
                style={{ color: active.colors.secondary }}
              >
                {active.name} · {active.version}
              </div>
              <h3
                className="mt-1.5 font-semibold"
                style={{
                  color: active.colors.text,
                  fontSize: `${Math.round(active.typography.baseSizePx * active.typography.headingScale)}px`,
                }}
              >
                Token-driven component preview
              </h3>
              <p
                className="mt-2 leading-relaxed"
                style={{ color: active.colors.muted, fontSize: `${active.typography.baseSizePx}px` }}
              >
                Colors, font family, spacing padding, and corner radius update instantaneously.
              </p>
              <div className="mt-5 flex gap-2.5">
                <span
                  className="px-4 py-2 text-[13px] font-medium text-[#FFFFFF]"
                  style={{
                    backgroundColor: active.colors.primary,
                    borderRadius: Math.max(active.shape.radiusPx - 2, 4),
                  }}
                >
                  Primary Action
                </span>
                <span
                  className="bg-[#242424] px-4 py-2 text-[13px] font-medium"
                  style={{
                    color: active.colors.text,
                    borderRadius: Math.max(active.shape.radiusPx - 2, 4),
                  }}
                >
                  Secondary
                </span>
              </div>
            </div>
          </div>

          <div className="min-w-0 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13.5px] font-semibold text-[#FFFFFF]">Export Tokens</span>
              <div className="inline-flex rounded-lg bg-[#151515] p-0.5">
                {(['css', 'json'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setExportFormat(fmt)}
                    className={`rounded-md px-3 py-1 text-[11.5px] font-medium uppercase ${
                      exportFormat === fmt ? 'bg-[#242424] text-[#FFFFFF]' : 'text-[#BDBDBD]'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>
            <CodeViewer
              title={`${active.name} tokens`}
              language={exportFormat}
              code={exportedCode}
              filename={`pendiv-tokens.${exportFormat}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
