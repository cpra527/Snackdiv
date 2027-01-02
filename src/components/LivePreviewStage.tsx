import { useState } from 'react';
import {
  Check,
  Folder,
  LayoutGrid,
  Monitor,
  Moon,
  Search,
  Settings,
  Shield,
  Smartphone,
  Sun,
  Tablet,
  Terminal,
} from 'lucide-react';
import type { PreviewWidgetKey } from '../types/library';
import type { PreviewCustomization } from './RightContextPanel';
import { GlassFolderIcon } from './GlassFolderIcon';

interface LivePreviewStageProps {
  widget: PreviewWidgetKey;
  customization: PreviewCustomization;
  onUpdateCustomization: (next: Partial<PreviewCustomization>) => void;
  compact?: boolean;
}

export function LivePreviewStage({
  widget,
  customization,
  onUpdateCustomization,
  compact = false,
}: LivePreviewStageProps) {
  const [demoTab, setDemoTab] = useState<'Overview' | 'Tokens' | 'Code'>('Overview');
  const [demoInput, setDemoInput] = useState('atlas-console');
  const [demoCount, setDemoCount] = useState(0);

  const isDark = customization.previewTheme === 'dark';
  const accent = customization.accentColor;
  const r = customization.radiusPx;

  const surfaceBg = isDark ? '#151515' : '#FFFFFF';
  const innerBg = isDark ? '#151515' : '#FFFFFF';
  const borderCol = isDark ? '#242424' : '#FFFFFF';
  const textMain = isDark ? '#FFFFFF' : '#151515';
  const textMuted = isDark ? '#BDBDBD' : '#383838';

  const frameWidth =
    compact || customization.viewport === 'desktop'
      ? 'w-full'
      : customization.viewport === 'tablet'
      ? 'w-full max-w-[540px]'
      : 'w-full max-w-[330px]';

  const renderWidget = () => {
    switch (widget) {
      case 'button-group':
        return (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setDemoCount((c) => c + 1)}
              className="px-4 py-2 text-[13px] font-medium text-white transition-opacity hover:opacity-90"
              style={{
                backgroundColor: accent,
                borderRadius: r,
                color: accent === '#FFFFFF' || accent === '#FFFFFF' ? '#151515' : '#FFFFFF',
              }}
            >
              Primary {demoCount > 0 ? `(${demoCount})` : 'Action'}
            </button>
            <button
              type="button"
              className="px-4 py-2 text-[13px] font-medium"
              style={{
                backgroundColor: innerBg,
                border: `1px solid ${borderCol}`,
                color: textMain,
                borderRadius: r,
              }}
            >
              Secondary
            </button>
            <button
              type="button"
              className="px-3 py-2 text-[13px] font-medium"
              style={{ color: textMuted, borderRadius: r }}
            >
              Ghost Link
            </button>
          </div>
        );

      case 'command-palette':
        return (
          <div
            className="w-full max-w-sm overflow-hidden shadow-xl"
            style={{
              backgroundColor: surfaceBg,
              border: `1px solid ${borderCol}`,
              borderRadius: r,
            }}
          >
            <div
              className="flex items-center gap-2 px-3.5 py-2.5"
              style={{ borderBottom: `1px solid ${borderCol}` }}
            >
              <Search className="h-3.5 w-3.5" style={{ color: textMuted }} />
              <span className="text-[12.5px]" style={{ color: textMuted }}>
                Jump to component or docs...
              </span>
            </div>
            <div className="space-y-1 p-2">
              {[
                ['Action Button Suite', 'B'],
                ['Compact Data Table', 'T'],
                ['Design System Builder', 'D'],
              ].map(([label, key], idx) => (
                <div
                  key={label}
                  className="flex items-center justify-between px-2.5 py-1.5 text-[12px]"
                  style={{
                    backgroundColor: idx === 0 ? `${accent}22` : 'transparent',
                    color: idx === 0 ? textMain : textMuted,
                    borderRadius: Math.max(r - 4, 4),
                  }}
                >
                  <span>{label}</span>
                  <kbd
                    className="px-1.5 py-0.5 font-mono text-[10px]"
                    style={{ backgroundColor: innerBg, borderRadius: 4 }}
                  >
                    ⌘{key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        );

      case 'data-table':
        return (
          <div
            className="w-full max-w-md overflow-hidden"
            style={{
              backgroundColor: surfaceBg,
              border: `1px solid ${borderCol}`,
              borderRadius: r,
            }}
          >
            <table className="w-full text-left text-[12px]">
              <thead style={{ borderBottom: `1px solid ${borderCol}`, color: textMuted }}>
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Module</th>
                  <th className="px-3.5 py-2.5 font-medium">Version</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Downloads</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['Command Palette', 'v3.1.0', '5,190'],
                  ['Button Suite', 'v2.4.1', '4,320'],
                  ['Modal Dialog', 'v2.2.0', '2,980'],
                ].map(([m, v, d], i) => (
                  <tr
                    key={m}
                    style={{ borderTop: i > 0 ? `1px solid ${borderCol}` : undefined }}
                  >
                    <td className="px-3.5 py-2.5 font-medium" style={{ color: textMain }}>
                      {m}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono" style={{ color: textMuted }}>
                      {v}
                    </td>
                    <td
                      className="px-3.5 py-2.5 text-right font-mono tabular-nums"
                      style={{ color: textMain }}
                    >
                      {d}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );

      case 'tabs-bar':
        return (
          <div
            className="inline-flex p-1"
            style={{
              backgroundColor: innerBg,
              border: `1px solid ${borderCol}`,
              borderRadius: r,
            }}
          >
            {(['Overview', 'Tokens', 'Code'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setDemoTab(t)}
                className="px-3.5 py-1.5 text-[12px] font-medium transition-colors"
                style={{
                  backgroundColor: demoTab === t ? accent : 'transparent',
                  color:
                    demoTab === t
                      ? accent === '#FFFFFF' || accent === '#FFFFFF'
                        ? '#151515'
                        : '#FFFFFF'
                      : textMuted,
                  borderRadius: Math.max(r - 3, 4),
                }}
              >
                {t}
              </button>
            ))}
          </div>
        );

      case 'input-field':
        return (
          <div className="w-full max-w-xs space-y-1.5 text-left">
            <label className="block text-[12px] font-medium" style={{ color: textMain }}>
              Workspace Slug
            </label>
            <input
              value={demoInput}
              onChange={(e) => setDemoInput(e.target.value)}
              className="h-9 w-full px-3 text-[13px] outline-none"
              style={{
                backgroundColor: surfaceBg,
                color: textMain,
                border: `1px solid ${accent}`,
                borderRadius: r,
              }}
            />
            <span className="block text-[11px]" style={{ color: textMuted }}>
              pendiv.intec.io/{demoInput || 'slug'}
            </span>
          </div>
        );

      case 'modal-dialog':
        return (
          <div
            className="w-full max-w-xs p-5 text-left shadow-xl"
            style={{
              backgroundColor: surfaceBg,
              border: `1px solid ${borderCol}`,
              borderRadius: r,
            }}
          >
            <div className="text-[14px] font-semibold" style={{ color: textMain }}>
              Publish token update?
            </div>
            <p className="mt-1.5 text-[12px]" style={{ color: textMuted }}>
              Version v3.2.1 will be saved to your workspace.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <span
                className="px-3 py-1.5 text-[11.5px]"
                style={{ border: `1px solid ${borderCol}`, color: textMuted, borderRadius: Math.max(r - 4, 4) }}
              >
                Cancel
              </span>
              <span
                className="px-3 py-1.5 text-[11.5px] font-medium"
                style={{
                  backgroundColor: accent,
                  color: accent === '#FFFFFF' || accent === '#FFFFFF' ? '#151515' : '#FFFFFF',
                  borderRadius: Math.max(r - 4, 4),
                }}
              >
                Publish
              </span>
            </div>
          </div>
        );

      case 'toast-stack':
        return (
          <div
            className="flex w-full max-w-xs items-center gap-3 p-3.5 text-left shadow-lg"
            style={{
              backgroundColor: surfaceBg,
              border: `1px solid ${borderCol}`,
              borderRadius: r,
            }}
          >
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: `${accent}25`, color: accent }}
            >
              <Check className="h-3.5 w-3.5" />
            </span>
            <div>
              <div className="text-[12.5px] font-semibold" style={{ color: textMain }}>
                Tokens exported
              </div>
              <div className="text-[11px]" style={{ color: textMuted }}>
                Saved as CSS custom properties.
              </div>
            </div>
          </div>
        );

      case 'dropdown-menu':
        return (
          <div
            className="w-52 p-1.5 text-left shadow-xl"
            style={{
              backgroundColor: surfaceBg,
              border: `1px solid ${borderCol}`,
              borderRadius: r,
            }}
          >
            {['Duplicate item', 'Save to collection', 'Export CSS tokens'].map((lbl, idx) => (
              <div
                key={lbl}
                className="px-3 py-1.5 text-[12px]"
                style={{
                  backgroundColor: idx === 1 ? `${accent}22` : 'transparent',
                  color: idx === 1 ? textMain : textMuted,
                  borderRadius: Math.max(r - 5, 4),
                }}
              >
                {lbl}
              </div>
            ))}
          </div>
        );

      case 'icon-pack-folders':
        return (
          <div className="flex items-center justify-center gap-4">
            <GlassFolderIcon variant="triple" compact />
            <GlassFolderIcon variant="single" compact />
          </div>
        );

      case 'icon-pack-ui':
        return (
          <div className="grid grid-cols-4 gap-3">
            {[LayoutGrid, Folder, Settings, Shield, Terminal, Search, Check, Smartphone].map(
              (Icon, idx) => (
                <div
                  key={idx}
                  className="flex h-10 w-10 items-center justify-center"
                  style={{
                    backgroundColor: surfaceBg,
                    border: `1px solid ${borderCol}`,
                    color: idx === 0 ? accent : textMain,
                    borderRadius: Math.max(r - 2, 6),
                  }}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.65} />
                </div>
              )
            )}
          </div>
        );

      case 'icon-pack-empty':
        return (
          <svg viewBox="0 0 180 96" className="h-24 w-44" fill="none">
            <rect
              x="20"
              y="14"
              width="140"
              height="68"
              rx={Math.min(r, 14)}
              stroke={borderCol}
              strokeWidth="1.5"
              strokeDasharray="5 5"
            />
            <rect x="44" y="34" width="60" height="8" rx="4" fill={accent} fillOpacity="0.6" />
            <rect x="44" y="50" width="92" height="6" rx="3" fill={textMuted} fillOpacity="0.35" />
          </svg>
        );

      case 'hero-split':
        return (
          <div
            className="grid w-full max-w-md grid-cols-2 items-center gap-4 p-4 text-left"
            style={{
              backgroundColor: surfaceBg,
              border: `1px solid ${borderCol}`,
              borderRadius: r,
            }}
          >
            <div className="space-y-2">
              <div className="text-[14px] font-semibold leading-tight" style={{ color: textMain }}>
                Build faster with tokens.
              </div>
              <div className="text-[11px]" style={{ color: textMuted }}>
                Consistent components for INTEC teams.
              </div>
              <span
                className="inline-block px-2.5 py-1 text-[10.5px] font-medium"
                style={{
                  backgroundColor: accent,
                  color: accent === '#FFFFFF' || accent === '#FFFFFF' ? '#151515' : '#FFFFFF',
                  borderRadius: Math.max(r - 5, 4),
                }}
              >
                Explore
              </span>
            </div>
            <div
              className="h-20"
              style={{
                backgroundColor: innerBg,
                border: `1px solid ${borderCol}`,
                borderRadius: Math.max(r - 3, 6),
              }}
            />
          </div>
        );

      case 'pricing-matrix':
      case 'checkout-summary':
        return (
          <div className="grid w-full max-w-sm grid-cols-2 gap-3 text-left">
            {[
              ['Starter', '$0', 'Core kit'],
              ['Team', '$29', 'All tokens'],
            ].map(([name, price, note], i) => (
              <div
                key={name}
                className="p-3.5"
                style={{
                  backgroundColor: surfaceBg,
                  border: `1px solid ${i === 1 ? accent : borderCol}`,
                  borderRadius: r,
                }}
              >
                <div className="text-[11.5px]" style={{ color: textMuted }}>
                  {name}
                </div>
                <div className="mt-1 font-mono text-[20px] font-semibold tabular-nums" style={{ color: textMain }}>
                  {price}
                </div>
                <div className="mt-0.5 text-[10.5px]" style={{ color: textMuted }}>
                  {note}
                </div>
              </div>
            ))}
          </div>
        );

      case 'feature-bento':
      case 'template-saas':
      case 'template-docs':
      case 'template-commerce':
      case 'footer-grid':
      case 'auth-flow':
      case 'onboarding-stepper':
      case 'empty-state':
      default:
        return (
          <div
            className="grid w-full max-w-md grid-cols-3 gap-2.5 p-3 text-left"
            style={{
              backgroundColor: surfaceBg,
              border: `1px solid ${borderCol}`,
              borderRadius: r,
            }}
          >
            <div
              className="col-span-2 h-14 p-2.5"
              style={{
                backgroundColor: innerBg,
                border: `1px solid ${borderCol}`,
                borderRadius: Math.max(r - 4, 4),
              }}
            >
              <div className="h-2 w-16 rounded-full" style={{ backgroundColor: accent }} />
              <div className="mt-2 h-1.5 w-24 rounded-full" style={{ backgroundColor: textMuted, opacity: 0.45 }} />
            </div>
            <div
              className="h-14 p-2.5"
              style={{
                backgroundColor: innerBg,
                border: `1px solid ${borderCol}`,
                borderRadius: Math.max(r - 4, 4),
              }}
            >
              <div className="h-6 w-6 rounded-md" style={{ backgroundColor: `${accent}30` }} />
            </div>
            <div
              className="col-span-3 flex items-center justify-between px-3 py-2 text-[11px]"
              style={{
                backgroundColor: innerBg,
                border: `1px solid ${borderCol}`,
                color: textMuted,
                borderRadius: Math.max(r - 4, 4),
              }}
            >
              <span>Responsive · {widget.replace(/-/g, ' ')}</span>
              <span style={{ color: textMain }}>Ready</span>
            </div>
          </div>
        );
    }
  };

  if (compact) {
    return (
      <div
        className="flex h-[156px] w-full items-center justify-center overflow-hidden border-b border-white/[0.14] px-4 py-3"
        style={{ backgroundColor: isDark ? '#151515' : '#FFFFFF' }}
      >
        <div className="flex w-full scale-[0.88] items-center justify-center">
          {renderWidget()}
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.18] bg-[#000000]">
      {/* Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.14] bg-white/[0.03] px-4 py-2.5">
        <div className="flex items-center gap-1 rounded-lg border border-white/[0.18] bg-[#000000] p-0.5">
          {(
            [
              ['desktop', Monitor, 'Desktop preview'],
              ['tablet', Tablet, 'Tablet preview'],
              ['mobile', Smartphone, 'Mobile preview'],
            ] as const
          ).map(([vp, Icon, label]) => (
            <button
              key={vp}
              type="button"
              onClick={() => onUpdateCustomization({ viewport: vp })}
              aria-label={label}
              aria-pressed={customization.viewport === vp}
              className={`rounded-md p-1.5 transition-colors ${
                customization.viewport === vp
                  ? 'bg-white/[0.09] text-white'
                  : 'text-white/60 hover:text-white/90'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-white/[0.18] bg-[#000000] p-0.5">
            <button
              type="button"
              onClick={() => onUpdateCustomization({ previewTheme: 'dark' })}
              aria-label="Dark preview canvas"
              className={`rounded-md p-1.5 ${
                isDark ? 'bg-white/[0.09] text-white' : 'text-white/60 hover:text-white/90'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateCustomization({ previewTheme: 'light' })}
              aria-label="Light preview canvas"
              className={`rounded-md p-1.5 ${
                !isDark ? 'bg-white/[0.09] text-white' : 'text-white/60 hover:text-white/90'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Preview Canvas */}
      <div
        className="flex min-h-[290px] w-full items-center justify-center p-6 transition-colors"
        style={{ backgroundColor: isDark ? '#000000' : '#FFFFFF' }}
      >
        <div
          className={`flex items-center justify-center transition-all duration-200 ${frameWidth}`}
        >
          {renderWidget()}
        </div>
      </div>
    </div>
  );
}
