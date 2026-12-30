import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  Check,
  Code2,
  Eye,
  History,
  Layers,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Shield,
  Trash2,
  UploadCloud,
  User,
  X,
} from 'lucide-react';
import {
  BUILT_IN_THEMES,
  LAYOUT_VARIANT_OPTIONS,
  makeWidget,
  PROFILE_TEMPLATES,
  WIDGET_LIBRARY_CATALOG,
} from '../../data/profilePresets';
import { useProfiles } from '../../contexts/ProfileContext';
import type { ResourceItem } from '../../types/library';
import type {
  OwnerProfileBundle,
  ProfileLayoutSection,
  ProfileLayoutSnapshot,
  ProfileLayoutVariant,
  ProfileThemeTokens,
  ProfileWidgetConfig,
  ProfileWidgetType,
} from '../../types/profile';
import type { CssPreviewResult } from '../../contexts/ProfileContext';
import { DrawerInfoPanel, DrawerManagePanel, DrawerWorkPanel } from './ProfileManagePanels';

function LayoutWireframePreview({ variant, active }: { variant: ProfileLayoutVariant; active: boolean }) {
  const stroke = active ? '#2563EB' : '#2E2E32';
  const blockFill = active ? '#172554' : '#161618';
  const subFill = '#222226';

  if (variant === 'sidebar') {
    return (
      <svg viewBox="0 0 160 92" className="h-20 w-full rounded bg-[#050505]" aria-hidden="true">
        <rect x="8" y="8" width="44" height="76" rx="3" fill="#0F0F12" stroke={stroke} strokeWidth="1" />
        <circle cx="30" cy="24" r="9" fill={subFill} />
        <rect x="16" y="39" width="28" height="4" rx="1.5" fill={subFill} />
        <rect x="18" y="47" width="24" height="3" rx="1.5" fill="#1B1B1E" />
        <rect x="16" y="58" width="28" height="6" rx="2" fill={blockFill} />
        <rect x="60" y="8" width="92" height="10" rx="2" fill="#0F0F12" />
        <rect x="60" y="24" width="92" height="28" rx="3" fill="#0F0F12" stroke="#1E1E22" strokeWidth="1" />
        <rect x="60" y="58" width="43" height="26" rx="3" fill="#0F0F12" stroke="#1E1E22" strokeWidth="1" />
        <rect x="109" y="58" width="43" height="26" rx="3" fill="#0F0F12" stroke="#1E1E22" strokeWidth="1" />
      </svg>
    );
  }

  if (variant === 'minimal') {
    return (
      <svg viewBox="0 0 160 92" className="h-20 w-full rounded bg-[#050505]" aria-hidden="true">
        <circle cx="42" cy="22" r="7" fill={subFill} />
        <rect x="55" y="17" width="46" height="5" rx="1.5" fill={subFill} />
        <rect x="55" y="26" width="32" height="3" rx="1.5" fill="#1D1D20" />
        <line x1="32" y1="38" x2="128" y2="38" stroke="#1F1F23" strokeWidth="1" />
        <rect x="32" y="45" width="96" height="6" rx="1.5" fill="#161619" />
        <rect x="32" y="55" width="76" height="4" rx="1.5" fill="#131316" />
        <line x1="32" y1="67" x2="128" y2="67" stroke="#1F1F23" strokeWidth="1" />
        <rect x="32" y="73" width="96" height="7" rx="1.5" fill={blockFill} />
      </svg>
    );
  }

  if (variant === 'magazine') {
    return (
      <svg viewBox="0 0 160 92" className="h-20 w-full rounded bg-[#050505]" aria-hidden="true">
        <rect x="8" y="8" width="144" height="14" rx="2" fill="#0F0F12" />
        <rect x="14" y="13" width="48" height="4" rx="1.5" fill={subFill} />
        <rect x="8" y="27" width="88" height="34" rx="3" fill={blockFill} stroke={stroke} strokeWidth="1" />
        <rect x="102" y="27" width="50" height="15" rx="2.5" fill="#0F0F12" stroke="#1E1E22" strokeWidth="1" />
        <rect x="102" y="46" width="50" height="15" rx="2.5" fill="#0F0F12" stroke="#1E1E22" strokeWidth="1" />
        <rect x="8" y="66" width="44" height="18" rx="2.5" fill="#0F0F12" stroke="#1E1E22" strokeWidth="1" />
        <rect x="58" y="66" width="44" height="18" rx="2.5" fill="#0F0F12" stroke="#1E1E22" strokeWidth="1" />
        <rect x="108" y="66" width="44" height="18" rx="2.5" fill="#0F0F12" stroke="#1E1E22" strokeWidth="1" />
      </svg>
    );
  }

  // classic
  return (
    <svg viewBox="0 0 160 92" className="h-20 w-full rounded bg-[#050505]" aria-hidden="true">
      <rect x="8" y="8" width="144" height="22" rx="3" fill={blockFill} stroke={stroke} strokeWidth="1" />
      <circle cx="24" cy="30" r="8" fill={subFill} stroke="#050505" strokeWidth="2" />
      <rect x="38" y="27" width="46" height="4" rx="1.5" fill={subFill} />
      <rect x="122" y="26" width="26" height="6" rx="2" fill={stroke} />
      <line x1="8" y1="44" x2="152" y2="44" stroke="#1F1F23" strokeWidth="1" />
      <rect x="8" y="51" width="92" height="32" rx="3" fill="#0F0F12" stroke="#1E1E22" strokeWidth="1" />
      <rect x="106" y="51" width="46" height="32" rx="3" fill="#0F0F12" stroke="#1E1E22" strokeWidth="1" />
    </svg>
  );
}

export type EditorTabKey = 'info' | 'layout' | 'style' | 'work' | 'manage';
export type EditorSelectionTarget =
  | { kind: 'header' }
  | { kind: 'section'; sectionId: string }
  | { kind: 'widget'; sectionId: string; widgetId: string };

interface ProfileEditorDrawerProps {
  bundle: OwnerProfileBundle;
  draft: ProfileLayoutSnapshot;
  allResources: ResourceItem[];
  editorTab: EditorTabKey;
  onChangeEditorTab: (tab: EditorTabKey) => void;
  selectedTarget: EditorSelectionTarget;
  onSelectTarget: (target: EditorSelectionTarget) => void;
  cssPreview: CssPreviewResult;
  onCommitDraft: (updater: (prev: ProfileLayoutSnapshot) => ProfileLayoutSnapshot) => void;
  onResetDraft: (nextDraft: ProfileLayoutSnapshot) => void;
  onSaveDraft: () => void;
  onPublish: () => void;
  saving: boolean;
  publishing: boolean;
  onPreviewToggle: () => void;
  onClose: () => void;
  onSavedOwnerData: () => void;
  onSelectUsername: (username: string) => void;
  onNotify: (msg: string) => void;
}

export function ProfileEditorDrawer({
  bundle,
  draft,
  allResources,
  editorTab,
  onChangeEditorTab,
  selectedTarget,
  onSelectTarget,
  cssPreview,
  onCommitDraft,
  onResetDraft,
  onSaveDraft,
  onPublish,
  saving,
  publishing,
  onPreviewToggle,
  onClose,
  onSavedOwnerData,
  onSelectUsername,
  onNotify,
}: ProfileEditorDrawerProps) {
  const profiles = useProfiles();
  const [customThemeName, setCustomThemeName] = useState('');
  const [savedLayoutName, setSavedLayoutName] = useState('');
  const [showAddModule, setShowAddModule] = useState(false);

  const allThemes: ProfileThemeTokens[] = [
    ...Object.values(BUILT_IN_THEMES),
    ...bundle.studio.customThemes,
  ];

  const activeSection =
    draft.sections.find(
      (s) =>
        selectedTarget.kind === 'section'
          ? s.id === selectedTarget.sectionId
          : selectedTarget.kind === 'widget'
          ? s.id === selectedTarget.sectionId
          : false
    ) ?? draft.sections[0];

  const activeWidget =
    selectedTarget.kind === 'widget'
      ? draft.sections
          .find((s) => s.id === selectedTarget.sectionId)
          ?.widgets.find((w) => w.id === selectedTarget.widgetId) ?? null
      : null;

  const updateActiveWidget = (patch: Partial<ProfileWidgetConfig>) => {
    if (!activeWidget || selectedTarget.kind !== 'widget') return;
    onCommitDraft((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id === selectedTarget.sectionId
          ? {
              ...sec,
              widgets: sec.widgets.map((w) =>
                w.id === selectedTarget.widgetId ? { ...w, ...patch } : w
              ),
            }
          : sec
      ),
    }));
  };

  const handleAddModule = (type: ProfileWidgetType) => {
    const targetSecId = activeSection?.id ?? draft.sections[0]?.id;
    if (!targetSecId) return;
    const newId = `w-${type}-${Date.now()}`;
    onCommitDraft((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id === targetSecId
          ? { ...sec, widgets: [...sec.widgets, makeWidget(newId, type, sec.widgets.length)] }
          : sec
      ),
    }));
    onSelectTarget({ kind: 'widget', sectionId: targetSecId, widgetId: newId });
    setShowAddModule(false);
    onNotify(`Added ${type} block`);
  };

  const moveWidgetOrder = (sectionId: string, widgetId: string, dir: -1 | 1) => {
    onCommitDraft((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) => {
        if (sec.id !== sectionId) return sec;
        const sorted = [...sec.widgets].sort((a, b) => a.order - b.order);
        const idx = sorted.findIndex((w) => w.id === widgetId);
        const nextIdx = idx + dir;
        if (idx < 0 || nextIdx < 0 || nextIdx >= sorted.length) return sec;
        const tmp = sorted[idx];
        sorted[idx] = sorted[nextIdx];
        sorted[nextIdx] = tmp;
        return { ...sec, widgets: sorted.map((w, i) => ({ ...w, order: i })) };
      }),
    }));
  };

  const moveSectionOrder = (idx: number, dir: -1 | 1) => {
    onCommitDraft((prev) => {
      const sorted = [...prev.sections].sort((a, b) => a.order - b.order);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= sorted.length) return prev;
      const tmp = sorted[idx];
      sorted[idx] = sorted[nextIdx];
      sorted[nextIdx] = tmp;
      return { ...prev, sections: sorted.map((s, i) => ({ ...s, order: i })) };
    });
  };

  return (
    <aside
      aria-label="Customize Profile"
      className="flex h-full w-full flex-col border-l border-[#202020] bg-[#000000] text-white"
    >
      {/* Top Drawer Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-[#202020] bg-[#0A0A0A] px-4 py-3">
        <div>
          <h2 className="text-[14px] font-semibold tracking-tight text-white">Customize Profile</h2>
          <p className="font-mono text-[10.5px] text-white/45">
            Changes update your live preview immediately
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPreviewToggle}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-[#202020] bg-[#000000] px-2.5 text-[11.5px] text-white/80 hover:border-[#343434] lg:hidden"
          >
            <Eye className="h-3.5 w-3.5" /> Preview
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customization drawer"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[#202020] bg-[#000000] text-white/60 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 5 Focused Editor Tabs */}
      <div className="grid shrink-0 grid-cols-5 border-b border-[#202020] bg-[#0A0A0A] px-2">
        {(
          [
            ['layout', 'Layout', Layers],
            ['style', 'Appearance', Palette],
            ['info', 'Info', User],
            ['work', 'Work', Briefcase],
            ['manage', 'Settings', Shield],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => onChangeEditorTab(key)}
            className={`relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
              editorTab === key ? 'text-white' : 'text-white/50 hover:text-white/80'
            }`}
          >
            <Icon className={`h-3.5 w-3.5 ${editorTab === key ? 'text-[#2563EB]' : ''}`} />
            <span>{label}</span>
            {editorTab === key && (
              <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#2563EB]" />
            )}
          </button>
        ))}
      </div>

      {/* Scrollable Editor Content */}
      <div className="min-h-0 flex-1 overflow-y-auto bg-[#000000] p-4">
        {editorTab === 'info' && (
          <DrawerInfoPanel bundle={bundle} onSaved={onSavedOwnerData} onNotify={onNotify} />
        )}

        {editorTab === 'work' && (
          <DrawerWorkPanel
            bundle={bundle}
            allResources={allResources}
            onSaved={onSavedOwnerData}
            onNotify={onNotify}
          />
        )}

        {editorTab === 'manage' && (
          <DrawerManagePanel
            bundle={bundle}
            onSaved={onSavedOwnerData}
            onSelectUsername={onSelectUsername}
            onNotify={onNotify}
          />
        )}

        {editorTab === 'layout' && (
          <div className="space-y-5 text-[12.5px]">
            {/* 4-Layout Visual Selector Grid */}
            <div className="space-y-2.5">
              <div>
                <h3 className="text-[12.5px] font-semibold text-white">Layout</h3>
                <p className="text-[11px] text-white/50">Choose a layout for your profile.</p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {LAYOUT_VARIANT_OPTIONS.map((opt) => {
                  const active = (draft.layoutVariant ?? 'classic') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onCommitDraft((prev) => ({
                          ...prev,
                          layoutVariant: opt.id,
                          header: {
                            ...prev.header,
                            position:
                              opt.id === 'minimal'
                                ? 'compact-bar'
                                : opt.id === 'magazine'
                                ? 'hero-editorial'
                                : 'top-banner',
                            alignment: opt.id === 'sidebar' ? 'left' : prev.header.alignment,
                            visibility: {
                              ...prev.header.visibility,
                              banner: opt.id !== 'minimal',
                            },
                          },
                        }))
                      }
                      aria-pressed={active}
                      className={`relative flex flex-col rounded-lg border p-2 text-left transition-colors ${
                        active
                          ? 'border-[#2563EB] bg-[#0A0A0A]'
                          : 'border-[#202020] bg-[#0A0A0A] hover:border-[#343434]'
                      }`}
                    >
                      {active && (
                        <span
                          className="absolute right-3 top-3 flex h-4 w-4 items-center justify-center rounded-full bg-[#2563EB] text-white"
                          aria-hidden="true"
                        >
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      )}
                      <LayoutWireframePreview variant={opt.id} active={active} />
                      <div className="mt-2 px-0.5">
                        <div className="text-[12px] font-semibold text-white">{opt.name}</div>
                        <div className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug text-white/45">
                          {opt.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Target Switcher */}
            <div className="flex items-center gap-1.5 rounded-lg border border-[#202020] bg-[#0A0A0A] p-1">
              <button
                type="button"
                onClick={() => onSelectTarget({ kind: 'header' })}
                className={`flex-1 rounded py-1 text-[11.5px] font-medium ${
                  selectedTarget.kind === 'header' ? 'bg-[#2563EB] text-white' : 'text-white/55'
                }`}
              >
                Header
              </button>
              <button
                type="button"
                onClick={() =>
                  onSelectTarget({
                    kind: 'section',
                    sectionId: activeSection?.id ?? draft.sections[0]?.id,
                  })
                }
                className={`flex-1 rounded py-1 text-[11.5px] font-medium ${
                  selectedTarget.kind === 'section' ? 'bg-[#2563EB] text-white' : 'text-white/55'
                }`}
              >
                Sections
              </button>
              {activeWidget && (
                <button
                  type="button"
                  onClick={() =>
                    onSelectTarget({
                      kind: 'widget',
                      sectionId: selectedTarget.kind === 'widget' ? selectedTarget.sectionId : activeSection.id,
                      widgetId: activeWidget.id,
                    })
                  }
                  className={`flex-1 truncate rounded px-1.5 py-1 text-[11.5px] font-medium ${
                    selectedTarget.kind === 'widget' ? 'bg-[#2563EB] text-white' : 'text-white/55'
                  }`}
                >
                  Block
                </button>
              )}
            </div>

            {/* Header Controls */}
            {selectedTarget.kind === 'header' && (
              <div className="space-y-3">
                <div className="text-[12px] font-semibold text-white">Header Appearance</div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-white/50">Alignment</label>
                    <select
                      value={draft.header.alignment}
                      onChange={(e) =>
                        onCommitDraft((p) => ({
                          ...p,
                          header: { ...p.header, alignment: e.target.value as typeof p.header.alignment },
                        }))
                      }
                      className="h-8 w-full rounded-lg border border-[#202020] bg-[#0A0A0A] px-2 text-white"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="split">Split</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-white/50">Avatar Shape</label>
                    <select
                      value={draft.header.avatarShape}
                      onChange={(e) =>
                        onCommitDraft((p) => ({
                          ...p,
                          header: {
                            ...p.header,
                            avatarShape: e.target.value as typeof p.header.avatarShape,
                          },
                        }))
                      }
                      className="h-8 w-full rounded-lg border border-[#202020] bg-[#0A0A0A] px-2 text-white"
                    >
                      <option value="rounded">Rounded</option>
                      <option value="circle">Circle</option>
                      <option value="square">Square</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-white/50">Header Style</label>
                    <select
                      value={draft.header.position}
                      onChange={(e) =>
                        onCommitDraft((p) => ({
                          ...p,
                          header: { ...p.header, position: e.target.value as typeof p.header.position },
                        }))
                      }
                      className="h-8 w-full rounded-lg border border-[#202020] bg-[#0A0A0A] px-2 text-white"
                    >
                      <option value="top-banner">Top Banner</option>
                      <option value="hero-editorial">Editorial Hero</option>
                      <option value="compact-bar">Compact Bar</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-white/50">Banner Height</label>
                    <select
                      value={draft.header.bannerHeight}
                      onChange={(e) =>
                        onCommitDraft((p) => ({
                          ...p,
                          header: {
                            ...p.header,
                            bannerHeight: e.target.value as typeof p.header.bannerHeight,
                          },
                        }))
                      }
                      className="h-8 w-full rounded-lg border border-[#202020] bg-[#0A0A0A] px-2 text-white"
                    >
                      <option value="compact">Compact</option>
                      <option value="medium">Medium</option>
                      <option value="tall">Tall</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-white/50">Cover Background</label>
                  <input
                    value={draft.header.bannerBackground}
                    onChange={(e) =>
                      onCommitDraft((p) => ({
                        ...p,
                        header: { ...p.header, bannerBackground: e.target.value },
                      }))
                    }
                    className="h-8 w-full rounded-lg border border-[#202020] bg-[#0A0A0A] px-2.5 font-mono text-[11px] text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-white/50">Cover Image URL (https://)</label>
                  <input
                    value={draft.header.bannerImageUrl || ''}
                    onChange={(e) =>
                      onCommitDraft((p) => ({
                        ...p,
                        header: { ...p.header, bannerImageUrl: e.target.value || null },
                      }))
                    }
                    placeholder="https://..."
                    className="h-8 w-full rounded-lg border border-[#202020] bg-[#0A0A0A] px-2.5 text-[11.5px] text-white"
                  />
                </div>

                <div className="border-t border-[#202020] pt-3">
                  <div className="mb-2 text-[11.5px] font-semibold text-white">Header Elements</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      Object.keys(draft.header.visibility) as Array<
                        keyof typeof draft.header.visibility
                      >
                    ).map((key) => (
                      <label
                        key={key}
                        className="flex cursor-pointer items-center justify-between rounded border border-[#202020] bg-[#0A0A0A] px-2 py-1 text-[11px] capitalize text-white/75"
                      >
                        <span className="truncate">{key.replace(/([A-Z])/g, ' $1')}</span>
                        <input
                          type="checkbox"
                          checked={draft.header.visibility[key]}
                          onChange={(e) =>
                            onCommitDraft((p) => ({
                              ...p,
                              header: {
                                ...p.header,
                                visibility: { ...p.header.visibility, [key]: e.target.checked },
                              },
                            }))
                          }
                          className="pendiv-checkbox-input"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Selected Widget Inspector */}
            {selectedTarget.kind === 'widget' && activeWidget && (
              <div className="space-y-3 rounded-lg border border-[#202020] bg-[#0A0A0A] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">Block: {activeWidget.type}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveWidgetOrder(selectedTarget.sectionId, activeWidget.id, -1)}
                      className="rounded border border-[#202020] p-1 text-white/65 hover:text-white"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveWidgetOrder(selectedTarget.sectionId, activeWidget.id, 1)}
                      className="rounded border border-[#202020] p-1 text-white/65 hover:text-white"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-white/50">Block Heading</label>
                  <input
                    value={activeWidget.title}
                    onChange={(e) => updateActiveWidget({ title: e.target.value })}
                    className="h-8 w-full rounded-lg border border-[#202020] bg-[#000000] px-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-white/50">Column Span</label>
                  <select
                    value={activeWidget.columnSpan}
                    onChange={(e) =>
                      updateActiveWidget({ columnSpan: Number(e.target.value) as 1 | 2 | 3 })
                    }
                    className="h-8 w-full rounded-lg border border-[#202020] bg-[#000000] px-2 text-white"
                  >
                    <option value={1}>1 Column</option>
                    <option value={2}>2 Columns</option>
                    <option value={3}>Full Width</option>
                  </select>
                </div>

                {activeWidget.type === 'custom-text' && (
                  <div className="space-y-2 border-t border-[#202020] pt-2">
                    <input
                      value={String(activeWidget.settings.heading || '')}
                      onChange={(e) =>
                        updateActiveWidget({
                          settings: { ...activeWidget.settings, heading: e.target.value },
                        })
                      }
                      placeholder="Heading"
                      className="h-8 w-full rounded border border-[#202020] bg-[#000000] px-2 text-white"
                    />
                    <textarea
                      rows={3}
                      value={String(activeWidget.settings.body || '')}
                      onChange={(e) =>
                        updateActiveWidget({
                          settings: { ...activeWidget.settings, body: e.target.value },
                        })
                      }
                      placeholder="Editorial copy…"
                      className="w-full rounded border border-[#202020] bg-[#000000] p-2 text-white"
                    />
                  </div>
                )}

                {activeWidget.type === 'video-showcase' && (
                  <input
                    value={String(activeWidget.settings.videoUrl || '')}
                    onChange={(e) =>
                      updateActiveWidget({
                        settings: { ...activeWidget.settings, videoUrl: e.target.value },
                      })
                    }
                    placeholder="Demo Video URL (https://...)"
                    className="h-8 w-full rounded border border-[#202020] bg-[#000000] px-2 text-white"
                  />
                )}

                <label className="flex cursor-pointer items-center justify-between rounded border border-[#202020] bg-[#000000] px-2.5 py-1.5">
                  <span>Visible on profile</span>
                  <input
                    type="checkbox"
                    checked={activeWidget.visible}
                    onChange={(e) => updateActiveWidget({ visible: e.target.checked })}
                    className="pendiv-checkbox-input"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => {
                    onCommitDraft((prev) => ({
                      ...prev,
                      sections: prev.sections.map((sec) =>
                        sec.id === selectedTarget.sectionId
                          ? { ...sec, widgets: sec.widgets.filter((w) => w.id !== activeWidget.id) }
                          : sec
                      ),
                    }));
                    onSelectTarget({ kind: 'section', sectionId: selectedTarget.sectionId });
                  }}
                  className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/35 text-red-300 hover:bg-red-500/15"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove Block
                </button>
              </div>
            )}

            {/* Overview Sections Manager */}
            <div className="space-y-2 border-t border-[#202020] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-white">Overview Sections</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModule((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:underline"
                  >
                    <Plus className="h-3 w-3" /> Add Block
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const secId = `sec-${Date.now()}`;
                      onCommitDraft((prev) => ({
                        ...prev,
                        sections: [
                          ...prev.sections,
                          {
                            id: secId,
                            title: `Section ${prev.sections.length + 1}`,
                            visible: true,
                            order: prev.sections.length,
                            columns: 2,
                            paddingY: 'normal',
                            background: 'transparent',
                            widgets: [],
                          },
                        ],
                      }));
                      onSelectTarget({ kind: 'section', sectionId: secId });
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-white/75 hover:text-white"
                  >
                    <Plus className="h-3 w-3" /> Section
                  </button>
                </div>
              </div>

              {showAddModule && (
                <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-[#2563EB]/60 bg-[#0A0A0A] p-2">
                  {WIDGET_LIBRARY_CATALOG.map((w) => (
                    <button
                      key={w.type}
                      type="button"
                      onClick={() => handleAddModule(w.type)}
                      className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left hover:bg-white/[0.06]"
                    >
                      <span className="text-[12px] text-white">{w.label}</span>
                      <span className="font-mono text-[10px] text-[#2563EB]">{w.category}</span>
                    </button>
                  ))}
                </div>
              )}

              {[...draft.sections]
                .sort((a, b) => a.order - b.order)
                .map((sec, idx) => (
                  <div
                    key={sec.id}
                    className={`rounded-lg border p-2.5 ${
                      activeSection?.id === sec.id && selectedTarget.kind === 'section'
                        ? 'border-[#2563EB] bg-[#0A0A0A]'
                        : 'border-[#202020] bg-[#0A0A0A]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectTarget({ kind: 'section', sectionId: sec.id })}
                        className="truncate text-left text-[12px] font-medium text-white"
                      >
                        {sec.title}
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveSectionOrder(idx, -1)}
                          disabled={idx === 0}
                          className="text-white/45 hover:text-white disabled:opacity-25"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <select
                          value={sec.columns}
                          onChange={(e) =>
                            onCommitDraft((p) => ({
                              ...p,
                              sections: p.sections.map((s) =>
                                s.id === sec.id
                                  ? { ...s, columns: Number(e.target.value) as 1 | 2 | 3 }
                                  : s
                              ),
                            }))
                          }
                          className="h-6 rounded border border-[#202020] bg-[#000000] px-1 text-[10.5px] text-white"
                        >
                          <option value={1}>1 col</option>
                          <option value={2}>2 col</option>
                          <option value={3}>3 col</option>
                        </select>
                        <select
                          value={sec.paddingY}
                          onChange={(e) =>
                            onCommitDraft((p) => ({
                              ...p,
                              sections: p.sections.map((s) =>
                                s.id === sec.id
                                  ? { ...s, paddingY: e.target.value as ProfileLayoutSection['paddingY'] }
                                  : s
                              ),
                            }))
                          }
                          className="h-6 rounded border border-[#202020] bg-[#000000] px-1 text-[10.5px] text-white"
                        >
                          <option value="compact">Compact</option>
                          <option value="normal">Normal</option>
                          <option value="spacious">Spacious</option>
                        </select>
                        <input
                          type="checkbox"
                          checked={sec.visible}
                          onChange={(e) =>
                            onCommitDraft((p) => ({
                              ...p,
                              sections: p.sections.map((s) =>
                                s.id === sec.id ? { ...s, visible: e.target.checked } : s
                              ),
                            }))
                          }
                          className="pendiv-checkbox-input"
                        />
                      </div>
                    </div>
                    {sec.widgets.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {[...sec.widgets]
                          .sort((a, b) => a.order - b.order)
                          .map((w) => (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() =>
                                onSelectTarget({ kind: 'widget', sectionId: sec.id, widgetId: w.id })
                              }
                              className={`rounded border px-2 py-0.5 text-[11px] ${
                                selectedTarget.kind === 'widget' && selectedTarget.widgetId === w.id
                                  ? 'border-[#2563EB] bg-[#2563EB]/20 text-white'
                                  : 'border-[#202020] bg-[#000000] text-white/65 hover:text-white'
                              }`}
                            >
                              {w.title}
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                ))}
            </div>

            {/* Profile Navigation Tabs */}
            <div className="space-y-1.5 border-t border-[#202020] pt-3">
              <div className="text-[12px] font-semibold text-white">Profile Navigation Tabs</div>
              {[...draft.navigation]
                .sort((a, b) => a.order - b.order)
                .map((nav, idx) => (
                  <div
                    key={nav.key}
                    className="flex items-center gap-2 rounded-lg border border-[#202020] bg-[#0A0A0A] px-2.5 py-1.5"
                  >
                    <input
                      value={nav.label}
                      onChange={(e) =>
                        onCommitDraft((prev) => ({
                          ...prev,
                          navigation: prev.navigation.map((n) =>
                            n.key === nav.key ? { ...n, label: e.target.value } : n
                          ),
                        }))
                      }
                      className="min-w-0 flex-1 bg-transparent text-[12px] text-white outline-none"
                    />
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        onCommitDraft((prev) => {
                          const arr = [...prev.navigation].sort((a, b) => a.order - b.order);
                          const t = arr[idx];
                          arr[idx] = arr[idx - 1];
                          arr[idx - 1] = t;
                          return { ...prev, navigation: arr.map((x, i) => ({ ...x, order: i })) };
                        })
                      }
                      className="text-white/45 hover:text-white disabled:opacity-25"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <input
                      type="checkbox"
                      checked={nav.visible}
                      onChange={(e) =>
                        onCommitDraft((prev) => ({
                          ...prev,
                          navigation: prev.navigation.map((n) =>
                            n.key === nav.key ? { ...n, visible: e.target.checked } : n
                          ),
                        }))
                      }
                      className="pendiv-checkbox-input"
                    />
                  </div>
                ))}
            </div>

            {/* Templates & Version History */}
            <div className="space-y-3 border-t border-[#202020] pt-3">
              <div>
                <label className="mb-1 block text-[11.5px] font-semibold text-white">
                  Layout Templates
                </label>
                <select
                  value=""
                  onChange={(e) => {
                    const tpl = PROFILE_TEMPLATES.find((t) => t.id === e.target.value);
                    if (!tpl) return;
                    onCommitDraft(() => tpl.buildSnapshot());
                    onNotify(`Applied template: ${tpl.name}`);
                  }}
                  className="h-8 w-full rounded-lg border border-[#202020] bg-[#0A0A0A] px-2.5 text-[12px] text-white"
                >
                  <option value="" disabled>
                    Choose template preset…
                  </option>
                  {PROFILE_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11.5px] font-semibold text-white">Saved Layouts</div>
                <div className="flex gap-1.5">
                  <input
                    value={savedLayoutName}
                    onChange={(e) => setSavedLayoutName(e.target.value)}
                    placeholder="Layout name…"
                    className="h-8 flex-1 rounded-lg border border-white/[0.14] bg-black px-2.5 text-[12px] text-white"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!savedLayoutName.trim()) return;
                      await profiles.saveStudioDraft(draft);
                      await profiles.saveNamedLayout(savedLayoutName.trim());
                      setSavedLayoutName('');
                      onSavedOwnerData();
                      onNotify('Saved layout snapshot');
                    }}
                    className="h-8 rounded-lg bg-[#1F5EFF] px-3 text-[11.5px] font-medium text-white"
                  >
                    Save
                  </button>
                </div>
                {bundle.studio.savedLayouts.map((lay) => (
                  <div
                    key={lay.id}
                    className="flex items-center justify-between rounded border border-white/[0.1] bg-black/40 px-2.5 py-1.5 text-[11.5px]"
                  >
                    <span className="text-white">{lay.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        onCommitDraft(() => structuredClone(lay));
                        onNotify(`Loaded "${lay.name}"`);
                      }}
                      className="text-[#6B97FF] hover:underline"
                    >
                      Load
                    </button>
                  </div>
                ))}
              </div>

              {bundle.studio.versions.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-white">
                    <History className="h-3.5 w-3.5 text-[#6B97FF]" />
                    Version History
                  </div>
                  <div className="max-h-36 space-y-1 overflow-y-auto">
                    {bundle.studio.versions.map((ver) => (
                      <div
                        key={ver.id}
                        className="flex items-center justify-between rounded border border-white/[0.1] bg-black/40 px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="truncate text-white/80">{ver.label}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await profiles.restoreStudioVersion(ver.id, false);
                            if (res.ok) {
                              onResetDraft(structuredClone(res.bundle.studio.draft));
                              onSavedOwnerData();
                              onNotify(`Restored "${ver.label}"`);
                            }
                          }}
                          className="inline-flex shrink-0 items-center gap-1 text-[#9BB8FF] hover:underline"
                        >
                          <RotateCcw className="h-3 w-3" /> Restore
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {editorTab === 'style' && (
          <div className="space-y-5 text-[12.5px]">
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-white">Theme</label>
              <div className="grid grid-cols-5 gap-2">
                {allThemes.slice(0, 10).map((t) => {
                  const active = draft.themeId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      title={t.name}
                      onClick={() =>
                        onCommitDraft((prev) => ({
                          ...prev,
                          themeId: t.id,
                          themeTokens: structuredClone(t),
                          header: { ...prev.header, accentColor: t.accentColor },
                        }))
                      }
                      className={`h-9 rounded-md border p-1 transition-colors ${
                        active ? 'border-[#2563EB]' : 'border-[#202020] hover:border-[#343434]'
                      }`}
                      style={{ backgroundColor: t.canvasBg }}
                    >
                      <div
                        className="h-full w-full rounded-sm border"
                        style={{
                          backgroundColor: t.surfaceBg,
                          borderColor: t.borderColor,
                        }}
                      />
                    </button>
                  );
                })}
              </div>
              <select
                value={draft.themeId}
                onChange={(e) => {
                  const chosen = allThemes.find((t) => t.id === e.target.value);
                  if (!chosen) return;
                  onCommitDraft((prev) => ({
                    ...prev,
                    themeId: chosen.id,
                    themeTokens: structuredClone(chosen),
                    header: { ...prev.header, accentColor: chosen.accentColor },
                  }));
                }}
                className="h-9 w-full rounded-lg border border-[#202020] bg-[#0A0A0A] px-2.5 text-white"
              >
                {allThemes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.mode})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-white">Accent Color</label>
              <div className="flex flex-wrap items-center gap-2">
                {[
                  '#2563EB',
                  '#3B82F6',
                  '#6366F1',
                  '#10B981',
                  '#14B8A6',
                  '#F59E0B',
                  '#EC4899',
                  '#E5E5E5',
                ].map((hex) => {
                  const active = draft.themeTokens.accentColor.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Select accent ${hex}`}
                      onClick={() =>
                        onCommitDraft((p) => ({
                          ...p,
                          themeTokens: {
                            ...p.themeTokens,
                            accentColor: hex,
                            buttonBg: hex,
                            buttonText: hex.toLowerCase() === '#e5e5e5' ? '#000000' : '#FFFFFF',
                          },
                          header: { ...p.header, accentColor: hex },
                        }))
                      }
                      className={`h-6 w-6 rounded-full border transition-transform ${
                        active ? 'ring-2 ring-white ring-offset-2 ring-offset-[#000000]' : 'border-[#202020]'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  ['canvasBg', 'Canvas'],
                  ['surfaceBg', 'Surface'],
                  ['cardBg', 'Showcase Card'],
                  ['accentColor', 'Accent'],
                  ['buttonBg', 'Button'],
                  ['textPrimary', 'Primary Text'],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label className="mb-1 block text-[11px] text-white/50">{label}</label>
                  <input
                    type="color"
                    value={
                      draft.themeTokens[field].startsWith('#') ? draft.themeTokens[field] : '#0A0A0A'
                    }
                    onChange={(e) =>
                      onCommitDraft((p) => ({
                        ...p,
                        themeTokens: { ...p.themeTokens, [field]: e.target.value },
                      }))
                    }
                    className="h-8 w-full cursor-pointer rounded-lg border border-[#202020] bg-[#0A0A0A] p-0.5"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] text-white/50">Corner Radius (px)</label>
                <input
                  type="number"
                  min={0}
                  max={28}
                  value={draft.themeTokens.cardRadiusPx}
                  onChange={(e) =>
                    onCommitDraft((p) => ({
                      ...p,
                      themeTokens: { ...p.themeTokens, cardRadiusPx: Number(e.target.value) },
                    }))
                  }
                  className="h-8 w-full rounded-lg border border-[#202020] bg-[#0A0A0A] px-2.5 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-white/50">Section Spacing (px)</label>
                <input
                  type="number"
                  min={12}
                  max={56}
                  value={draft.themeTokens.sectionGapPx}
                  onChange={(e) =>
                    onCommitDraft((p) => ({
                      ...p,
                      themeTokens: { ...p.themeTokens, sectionGapPx: Number(e.target.value) },
                    }))
                  }
                  className="h-8 w-full rounded-lg border border-[#202020] bg-[#0A0A0A] px-2.5 text-white"
                />
              </div>
            </div>

            <div className="space-y-1.5 border-t border-[#202020] pt-3">
              <label className="block text-[11.5px] font-semibold text-white">Save Custom Theme</label>
              <div className="flex gap-1.5">
                <input
                  value={customThemeName}
                  onChange={(e) => setCustomThemeName(e.target.value)}
                  placeholder="Custom theme name"
                  className="h-8 flex-1 rounded-lg border border-[#202020] bg-[#0A0A0A] px-2.5 text-white"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!customThemeName.trim()) return;
                    await profiles.saveCustomTheme({
                      ...draft.themeTokens,
                      name: customThemeName.trim(),
                      builtIn: false,
                    });
                    setCustomThemeName('');
                    onSavedOwnerData();
                    onNotify('Saved custom theme');
                  }}
                  className="h-8 rounded-lg bg-[#2563EB] px-3 text-[11.5px] font-medium text-white hover:bg-[#1D4ED8]"
                >
                  Save
                </button>
              </div>
            </div>

            <div className="space-y-2 border-t border-[#202020] pt-3">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
                <Code2 className="h-3.5 w-3.5 text-[#2563EB]" />
                Scoped Custom CSS
              </div>
              <p className="text-[11px] text-white/45">
                Rules are strictly scoped to your profile canvas and validated server-side.
              </p>
              <textarea
                rows={7}
                value={draft.customCss}
                onChange={(e) => onCommitDraft((p) => ({ ...p, customCss: e.target.value }))}
                placeholder={`.pendiv-profile-header {\n  letter-spacing: -0.02em;\n}`}
                className="w-full rounded-lg border border-[#202020] bg-[#0A0A0A] p-2.5 font-mono text-[11.5px] text-[#93C5FD]"
              />
              {cssPreview.warnings.length > 0 ? (
                <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-2 text-[11px] text-amber-200">
                  {cssPreview.warnings.map((w) => (
                    <div key={w}>• {w}</div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                  <Check className="h-3.5 w-3.5" /> Scoped CSS validated
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Save Draft / Publish Action Bar */}
      <div className="flex shrink-0 items-center gap-2 border-t border-[#202020] bg-[#0A0A0A] px-4 py-3">
        <button
          type="button"
          onClick={() => onResetDraft(structuredClone(bundle.studio.published))}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#202020] bg-[#000000] px-3 text-[12px] font-medium text-white/80 hover:border-[#343434]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
        <button
          type="button"
          onClick={onSaveDraft}
          disabled={saving}
          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#202020] bg-[#000000] text-[12px] font-medium text-white hover:border-[#343434] disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? 'Saving…' : 'Save Draft'}
        </button>
        <button
          type="button"
          onClick={onPublish}
          disabled={publishing}
          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] text-[12px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50"
        >
          <UploadCloud className="h-3.5 w-3.5" />
          {publishing ? 'Publishing…' : 'Publish Changes'}
        </button>
      </div>
    </aside>
  );
}
