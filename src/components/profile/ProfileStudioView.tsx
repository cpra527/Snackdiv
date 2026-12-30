import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Code2,
  Eye,
  History,
  Layers,
  LayoutGrid,
  Monitor,
  Palette,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Undo2,
  UploadCloud,
} from 'lucide-react';
import {
  BUILT_IN_THEMES,
  makeWidget,
  PROFILE_TEMPLATES,
  WIDGET_LIBRARY_CATALOG,
} from '../../data/profilePresets';
import { useAuth } from '../../contexts/AuthContext';
import { useProfiles } from '../../contexts/ProfileContext';
import type { ResourceItem } from '../../types/library';
import type {
  AuthorizedPublicProfile,
  ProfileLayoutSection,
  ProfileLayoutSnapshot,
  ProfileThemeTokens,
  ProfileWidgetConfig,
  ProfileWidgetType,
} from '../../types/profile';
import { sanitizeProfileCss } from '../../utils/profileSanitizer';
import { ProfileHeaderBanner } from './ProfileHeaderBanner';
import {
  AnalyticsTab,
  IdentityManagerTab,
  PortfolioManagerTab,
  PrivacyAndIntegrationsTab,
  SocialAndBadgesTab,
} from './ProfileHubTabs';
import { WidgetRenderer } from './WidgetRenderer';

interface ProfileStudioViewProps {
  allResources: ResourceItem[];
  onOpenPublicProfile: (username: string) => void;
  onOpenResource: (res: ResourceItem) => void;
  onNotify: (msg: string) => void;
}

type StudioHubMode =
  | 'studio'
  | 'identity'
  | 'portfolio'
  | 'social'
  | 'analytics'
  | 'privacy';

export function ProfileStudioView({
  allResources,
  onOpenPublicProfile,
  onOpenResource,
  onNotify,
}: ProfileStudioViewProps) {
  const auth = useAuth();
  const profiles = useProfiles();
  const bundle = profiles.ownerBundle;

  const [hubMode, setHubMode] = useState<StudioHubMode>('studio');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [previewMode, setPreviewMode] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [draft, setDraft] = useState<ProfileLayoutSnapshot | null>(null);
  const [undoStack, setUndoStack] = useState<ProfileLayoutSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<ProfileLayoutSnapshot[]>([]);

  const [selectedTarget, setSelectedTarget] = useState<
    | { kind: 'header' }
    | { kind: 'widget'; sectionId: string; widgetId: string }
    | { kind: 'section'; sectionId: string }
  >({ kind: 'header' });
  const [inspectorTab, setInspectorTab] = useState<'element' | 'theme' | 'css'>('element');
  const [dragWidget, setDragWidget] = useState<{ sectionId: string; widgetId: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [customThemeName, setCustomThemeName] = useState('');
  const [savedLayoutName, setSavedLayoutName] = useState('');

  useEffect(() => {
    if (bundle?.studio.draft && !draft) {
      setDraft(structuredClone(bundle.studio.draft));
    }
  }, [bundle, draft]);

  const commitDraft = (updater: (prev: ProfileLayoutSnapshot) => ProfileLayoutSnapshot) => {
    setDraft((prev) => {
      if (!prev) return prev;
      setUndoStack((u) => [structuredClone(prev), ...u].slice(0, 30));
      setRedoStack([]);
      return updater(structuredClone(prev));
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || !draft) return;
    const [latest, ...rest] = undoStack;
    setRedoStack((r) => [structuredClone(draft), ...r]);
    setUndoStack(rest);
    setDraft(latest);
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || !draft) return;
    const [next, ...rest] = redoStack;
    setUndoStack((u) => [structuredClone(draft), ...u]);
    setRedoStack(rest);
    setDraft(next);
  };

  const cssPreview = useMemo(() => {
    if (!draft || !bundle) return { css: '', warnings: [], blockedPatterns: 0 };
    return sanitizeProfileCss(draft.customCss, `#pendiv-studio-canvas-${bundle.core.username}`);
  }, [draft, bundle]);

  if (!auth.authenticated) {
    return (
      <div className="mx-auto max-w-[780px] px-5 py-16 text-center md:px-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[#3462FF]/40 bg-[#1F5EFF]/15">
          <Sparkles className="h-5 w-5 text-[#6B97FF]" />
        </div>
        <h1 className="text-[24px] font-semibold text-white">Pendiv Profile Studio</h1>
        <p className="mt-2 text-[14px] text-white/60">
          Sign in to customize your `/@username` public portfolio, arrange widgets visually, manage themes, and inspect real analytics.
        </p>
        <button
          type="button"
          onClick={() => auth.openAuth('signin')}
          className="btn-intec mt-6 h-10 rounded-lg px-5 text-[13px] font-semibold text-white"
        >
          Sign in to Open Studio
        </button>
      </div>
    );
  }

  if (!bundle || !draft) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-10 md:px-8">
        <div className="h-14 animate-pulse rounded-xl bg-white/[0.04]" />
        <div className="mt-4 h-[520px] animate-pulse rounded-2xl bg-white/[0.03]" />
      </div>
    );
  }

  const allThemes: ProfileThemeTokens[] = [
    ...Object.values(BUILT_IN_THEMES),
    ...bundle.studio.customThemes,
  ];

  const previewProfileData: AuthorizedPublicProfile = {
    profile: { ...bundle.core, header: draft.header, navigation: draft.navigation },
    identity: bundle.identity,
    publishedLayout: draft,
    sanitizedCustomCss: cssPreview.css,
    projects: bundle.projects.filter((p) => !p.archived),
    integrations: bundle.integrations.filter((i) => i.visible),
    collections: bundle.collections,
    badges: bundle.badges,
    testimonials: bundle.testimonials.filter((t) => t.status === 'approved'),
    endorsementCounts: bundle.endorsementCounts,
    activity: bundle.activity,
    publicStats: {
      followersCount: bundle.analytics.followersCount,
      profileViews: bundle.analytics.totalProfileViews,
      projectsCount: bundle.projects.length,
      publicationsCount: allResources.length,
      collectionSaves: bundle.analytics.collectionSaves,
    },
    social: {
      followersCount: bundle.analytics.followersCount,
      followingCount: bundle.analytics.followingCount,
      isFollowing: false,
      followsViewer: false,
      isMutual: false,
      canMessage: true,
      canEndorse: false,
      canRecommend: false,
      viewerBlocked: false,
      viewerRestricted: false,
    },
    seo: bundle.privacy.seo,
    customDomain: bundle.privacy.customDomain,
    viewerIsOwner: true,
  };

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

  const handleAddWidget = (type: ProfileWidgetType) => {
    const targetSecId = activeSection?.id ?? draft.sections[0]?.id;
    if (!targetSecId) return;
    const newId = `w-${type}-${Date.now()}`;
    commitDraft((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id === targetSecId
          ? {
              ...sec,
              widgets: [...sec.widgets, makeWidget(newId, type, sec.widgets.length)],
            }
          : sec
      ),
    }));
    setSelectedTarget({ kind: 'widget', sectionId: targetSecId, widgetId: newId });
    setInspectorTab('element');
    onNotify(`Added ${type} widget`);
  };

  const handleAddSection = () => {
    const secId = `sec-${Date.now()}`;
    commitDraft((prev) => ({
      ...prev,
      sections: [
        ...prev.sections,
        {
          id: secId,
          title: `Custom Section ${prev.sections.length + 1}`,
          visible: true,
          order: prev.sections.length,
          columns: 3,
          paddingY: 'normal',
          background: 'transparent',
          widgets: [],
        },
      ],
    }));
    setSelectedTarget({ kind: 'section', sectionId: secId });
  };

  const moveWidgetOrder = (sectionId: string, widgetId: string, dir: -1 | 1) => {
    commitDraft((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) => {
        if (sec.id !== sectionId) return sec;
        const sorted = [...sec.widgets].sort((a, b) => a.order - b.order);
        const idx = sorted.findIndex((w) => w.id === widgetId);
        const nextIdx = idx + dir;
        if (idx < 0 || nextIdx < 0 || nextIdx >= sorted.length) return sec;
        const temp = sorted[idx];
        sorted[idx] = sorted[nextIdx];
        sorted[nextIdx] = temp;
        return {
          ...sec,
          widgets: sorted.map((w, i) => ({ ...w, order: i })),
        };
      }),
    }));
  };

  const handleWidgetDrop = (targetSectionId: string, targetWidgetId: string) => {
    if (!dragWidget || dragWidget.widgetId === targetWidgetId) return;
    commitDraft((prev) => {
      let draggedItem: ProfileWidgetConfig | null = null;
      const stripped = prev.sections.map((sec) => {
        if (sec.id !== dragWidget.sectionId) return sec;
        const found = sec.widgets.find((w) => w.id === dragWidget.widgetId);
        if (found) draggedItem = found;
        return {
          ...sec,
          widgets: sec.widgets
            .filter((w) => w.id !== dragWidget.widgetId)
            .map((w, idx) => ({ ...w, order: idx })),
        };
      });
      if (!draggedItem) return prev;
      return {
        ...prev,
        sections: stripped.map((sec) => {
          if (sec.id !== targetSectionId) return sec;
          const list = [...sec.widgets].sort((a, b) => a.order - b.order);
          const idx = list.findIndex((w) => w.id === targetWidgetId);
          list.splice(idx >= 0 ? idx : list.length, 0, draggedItem!);
          return {
            ...sec,
            widgets: list.map((w, i) => ({ ...w, order: i })),
          };
        }),
      };
    });
    setDragWidget(null);
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    const res = await profiles.saveStudioDraft(draft);
    setSaving(false);
    if (res.ok) {
      setDraft(structuredClone(res.bundle.studio.draft));
      onNotify(
        res.cssSanitization.blockedPatterns > 0
          ? `Draft saved (${res.cssSanitization.blockedPatterns} unsafe CSS rule(s) stripped)`
          : 'Studio draft saved'
      );
    } else {
      onNotify(res.error);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    const res = await profiles.publishStudioLayout(
      `Published ${draft.themeTokens.name} Layout`,
      draft
    );
    setPublishing(false);
    if (res.ok) {
      setDraft(structuredClone(res.bundle.studio.draft));
      onNotify(`Published live to /@${bundle.core.username}`);
    } else {
      onNotify(res.error);
    }
  };

  const updateActiveWidget = (patch: Partial<ProfileWidgetConfig>) => {
    if (!activeWidget || selectedTarget.kind !== 'widget') return;
    commitDraft((prev) => ({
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

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 md:px-6">
      {/* Studio Hub Navigation Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.12] pb-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['studio', 'Profile Studio'],
              ['identity', 'Identity & Skills'],
              ['portfolio', 'Portfolio'],
              ['social', 'Social, Inbox & Badges'],
              ['analytics', 'Analytics'],
              ['privacy', 'Privacy & Integrations'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setHubMode(key)}
              className={`rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                hubMode === key
                  ? 'border border-[#3462FF]/45 bg-[#1F5EFF]/20 text-white'
                  : 'text-white/60 hover:bg-white/[0.04] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onOpenPublicProfile(bundle.core.username)}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] px-3 text-[12px] font-medium text-white hover:border-white/35"
        >
          <Eye className="h-3.5 w-3.5 text-[#6B97FF]" />
          View /@{bundle.core.username}
        </button>
      </div>

      {hubMode === 'identity' && <IdentityManagerTab bundle={bundle} onNotify={onNotify} />}
      {hubMode === 'portfolio' && (
        <PortfolioManagerTab bundle={bundle} allResources={allResources} onNotify={onNotify} />
      )}
      {hubMode === 'social' && (
        <SocialAndBadgesTab
          bundle={bundle}
          onSelectUsername={onOpenPublicProfile}
          onNotify={onNotify}
        />
      )}
      {hubMode === 'analytics' && <AnalyticsTab bundle={bundle} onNotify={onNotify} />}
      {hubMode === 'privacy' && <PrivacyAndIntegrationsTab bundle={bundle} onNotify={onNotify} />}

      {hubMode === 'studio' && (
        <div className="space-y-4">
          {/* Top Studio Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.14] bg-[#07090F] px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {/* Viewport Toggles */}
              <div className="flex rounded-lg border border-white/[0.12] bg-black p-0.5">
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
                    aria-label={`${vp} viewport`}
                    className={`rounded-md p-1.5 ${
                      viewport === vp ? 'bg-[#1F5EFF] text-white' : 'text-white/55 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>

              {/* Undo / Redo */}
              <button
                type="button"
                disabled={undoStack.length === 0}
                onClick={handleUndo}
                aria-label="Undo"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.14] text-white/70 hover:text-white disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={redoStack.length === 0}
                onClick={handleRedo}
                aria-label="Redo"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.14] text-white/70 hover:text-white disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>

              {/* Quick Theme Picker */}
              <select
                value={draft.themeId}
                onChange={(e) => {
                  const chosen = allThemes.find((t) => t.id === e.target.value);
                  if (!chosen) return;
                  commitDraft((prev) => ({
                    ...prev,
                    themeId: chosen.id,
                    themeTokens: structuredClone(chosen),
                    header: { ...prev.header, accentColor: chosen.accentColor },
                  }));
                }}
                className="h-8 rounded-lg border border-white/[0.14] bg-black px-2.5 text-[12px] text-white"
              >
                {allThemes.map((t) => (
                  <option key={t.id} value={t.id}>
                    Theme: {t.name}
                  </option>
                ))}
              </select>

              {/* Templates */}
              <select
                value=""
                onChange={(e) => {
                  const tpl = PROFILE_TEMPLATES.find((t) => t.id === e.target.value);
                  if (!tpl) return;
                  const snap = tpl.buildSnapshot();
                  commitDraft(() => snap);
                  onNotify(`Applied template: ${tpl.name}`);
                }}
                className="h-8 rounded-lg border border-white/[0.14] bg-black px-2.5 text-[12px] text-white"
              >
                <option value="" disabled>
                  Apply Template…
                </option>
                {PROFILE_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setHistoryOpen((v) => !v)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.14] px-2.5 text-[12px] text-white/80 hover:text-white"
              >
                <History className="h-3.5 w-3.5 text-[#6B97FF]" />
                Versions ({bundle.studio.versions.length})
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode((v) => !v)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] ${
                  previewMode
                    ? 'border-[#3462FF] bg-[#1F5EFF]/20 text-white'
                    : 'border-white/[0.14] text-white/80 hover:text-white'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                {previewMode ? 'Exit Preview' : 'Preview'}
              </button>
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={saving}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.04] px-3 text-[12px] font-medium text-white hover:bg-white/[0.08]"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving…' : 'Save Draft'}
              </button>
              <button
                type="button"
                onClick={handlePublish}
                disabled={publishing}
                className="btn-intec inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-[12px] font-semibold text-white"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                {publishing ? 'Publishing…' : 'Publish Live'}
              </button>
            </div>
          </div>

          {/* Version History & Saved Layouts Bar */}
          {historyOpen && (
            <div className="grid gap-4 rounded-xl border border-white/[0.14] bg-[#07090F] p-4 md:grid-cols-2">
              <div className="space-y-2">
                <h4 className="text-[13px] font-semibold text-white">Published Version History</h4>
                <div className="max-h-44 space-y-1.5 overflow-y-auto">
                  {bundle.studio.versions.map((ver) => (
                    <div
                      key={ver.id}
                      className="flex items-center justify-between rounded-lg border border-white/[0.1] bg-black/50 px-3 py-2 text-[12px]"
                    >
                      <div>
                        <div className="font-medium text-white">{ver.label}</div>
                        <div className="font-mono text-[10.5px] text-white/45">
                          {new Date(ver.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await profiles.restoreStudioVersion(ver.id, false);
                          if (res.ok) {
                            setDraft(structuredClone(res.bundle.studio.draft));
                            onNotify(`Restored "${ver.label}" into Studio draft`);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded border border-white/[0.14] px-2 py-1 text-[11px] text-[#9BB8FF] hover:bg-white/[0.06]"
                      >
                        <RotateCcw className="h-3 w-3" /> Restore
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-[13px] font-semibold text-white">Saved Layouts</h4>
                <div className="flex gap-2">
                  <input
                    value={savedLayoutName}
                    onChange={(e) => setSavedLayoutName(e.target.value)}
                    placeholder="Layout snapshot name…"
                    className="h-8 flex-1 rounded-lg border border-white/[0.14] bg-black px-2.5 text-[12px] text-white"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!savedLayoutName.trim()) return;
                      await profiles.saveStudioDraft(draft);
                      await profiles.saveNamedLayout(savedLayoutName.trim());
                      setSavedLayoutName('');
                      onNotify('Saved layout preset');
                    }}
                    className="h-8 rounded-lg bg-[#1F5EFF] px-3 text-[12px] font-medium text-white"
                  >
                    Save Layout
                  </button>
                </div>
                <div className="max-h-36 space-y-1.5 overflow-y-auto">
                  {bundle.studio.savedLayouts.map((lay) => (
                    <div
                      key={lay.id}
                      className="flex items-center justify-between rounded-lg border border-white/[0.1] bg-black/50 px-3 py-1.5 text-[12px]"
                    >
                      <span className="text-white">{lay.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          commitDraft(() => structuredClone(lay));
                          onNotify(`Loaded "${lay.name}"`);
                        }}
                        className="text-[#6B97FF] hover:underline"
                      >
                        Load
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Three-Area Visual Builder Workspace */}
          <div
            className={`grid gap-4 ${
              previewMode
                ? 'grid-cols-1'
                : 'grid-cols-1 xl:grid-cols-[270px_minmax(0,1fr)_320px]'
            }`}
          >
            {/* AREA 1: Components & Navigation Panel */}
            {!previewMode && (
              <aside className="space-y-4 rounded-xl border border-white/[0.14] bg-[#07090F] p-3.5 xl:max-h-[78vh] xl:overflow-y-auto">
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-[12.5px] font-semibold text-white">
                      <Layers className="h-3.5 w-3.5 text-[#6B97FF]" />
                      Sections
                    </h3>
                    <button
                      type="button"
                      onClick={handleAddSection}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B97FF] hover:underline"
                    >
                      <Plus className="h-3 w-3" /> Add
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {draft.sections.map((sec, idx) => (
                      <div
                        key={sec.id}
                        onClick={() => setSelectedTarget({ kind: 'section', sectionId: sec.id })}
                        className={`flex cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-[12px] ${
                          activeSection?.id === sec.id
                            ? 'border-[#3462FF]/50 bg-[#1F5EFF]/15 text-white'
                            : 'border-white/[0.1] bg-black/40 text-white/70'
                        }`}
                      >
                        <span className="truncate">{sec.title}</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              commitDraft((prev) => ({
                                ...prev,
                                sections: prev.sections.map((s) =>
                                  s.id === sec.id ? { ...s, visible: !s.visible } : s
                                ),
                              }));
                            }}
                            className="text-[10.5px] text-white/55 hover:text-white"
                          >
                            {sec.visible ? 'On' : 'Off'}
                          </button>
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                commitDraft((prev) => {
                                  const arr = [...prev.sections];
                                  const tmp = arr[idx];
                                  arr[idx] = arr[idx - 1];
                                  arr[idx - 1] = tmp;
                                  return { ...prev, sections: arr.map((s, i) => ({ ...s, order: i })) };
                                });
                              }}
                              className="text-white/45 hover:text-white"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Navigation Tab Ordering & Visibility */}
                <div className="border-t border-white/[0.1] pt-3">
                  <h3 className="mb-2 text-[12.5px] font-semibold text-white">Profile Navigation Tabs</h3>
                  <div className="space-y-1.5">
                    {[...draft.navigation]
                      .sort((a, b) => a.order - b.order)
                      .map((nav, idx) => (
                        <div
                          key={nav.key}
                          className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-black/40 px-2 py-1"
                        >
                          <input
                            value={nav.label}
                            onChange={(e) =>
                              commitDraft((prev) => ({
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
                              commitDraft((prev) => {
                                const arr = [...prev.navigation].sort((a, b) => a.order - b.order);
                                const t = arr[idx];
                                arr[idx] = arr[idx - 1];
                                arr[idx - 1] = t;
                                return {
                                  ...prev,
                                  navigation: arr.map((x, i) => ({ ...x, order: i })),
                                };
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
                              commitDraft((prev) => ({
                                ...prev,
                                navigation: prev.navigation.map((n) =>
                                  n.key === nav.key ? { ...n, visible: e.target.checked } : n
                                ),
                              }))
                            }
                            className="pendiv-clay-checkbox-input"
                          />
                        </div>
                      ))}
                  </div>
                </div>

                {/* 21 Reusable Widgets Library */}
                <div className="border-t border-white/[0.1] pt-3">
                  <h3 className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-white">
                    <LayoutGrid className="h-3.5 w-3.5 text-[#6B97FF]" />
                    Widget Library (21)
                  </h3>
                  <div className="space-y-1.5">
                    {WIDGET_LIBRARY_CATALOG.map((w) => (
                      <button
                        key={w.type}
                        type="button"
                        onClick={() => handleAddWidget(w.type)}
                        className="flex w-full items-center justify-between rounded-lg border border-white/[0.08] bg-black/40 px-2.5 py-2 text-left transition-colors hover:border-[#3462FF]/45"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="truncate text-[12px] font-medium text-white">{w.label}</div>
                          <div className="truncate text-[10.5px] text-white/45">{w.category}</div>
                        </div>
                        <Plus className="h-3.5 w-3.5 shrink-0 text-[#6B97FF]" />
                      </button>
                    ))}
                  </div>
                </div>
              </aside>
            )}

            {/* AREA 2: Live Interactive Canvas */}
            <div className="flex justify-center overflow-y-auto rounded-xl border border-white/[0.14] bg-[#040508] p-4 xl:max-h-[78vh]">
              <div
                id={`pendiv-studio-canvas-${bundle.core.username}`}
                className="pendiv-profile-canvas w-full space-y-5 rounded-xl border p-4 transition-all"
                style={{
                  maxWidth:
                    viewport === 'mobile' ? '390px' : viewport === 'tablet' ? '768px' : '100%',
                  backgroundColor: draft.themeTokens.canvasBg,
                  borderColor: draft.themeTokens.borderColor,
                  color: draft.themeTokens.textPrimary,
                  fontFamily: draft.themeTokens.fontBody,
                }}
              >
                {cssPreview.css && <style>{cssPreview.css}</style>}

                <div
                  onClick={() => {
                    if (!previewMode) {
                      setSelectedTarget({ kind: 'header' });
                      setInspectorTab('element');
                    }
                  }}
                  className={`rounded-xl transition-all ${
                    !previewMode ? 'cursor-pointer hover:ring-2 hover:ring-[#3462FF]/50' : ''
                  } ${!previewMode && selectedTarget.kind === 'header' ? 'ring-2 ring-[#3462FF]' : ''}`}
                >
                  <ProfileHeaderBanner
                    profileData={previewProfileData}
                    headerOverride={draft.header}
                    theme={draft.themeTokens}
                    onToggleFollow={() => onNotify('Preview mode action')}
                    onOpenMessage={() => onNotify('Preview mode action')}
                    onOpenShareModal={() => onNotify('Publish to share public URL')}
                    onOpenConnections={() => undefined}
                    onBlockUser={() => undefined}
                    onReportUser={() => undefined}
                    onCopyUrl={() => undefined}
                  />
                </div>

                {/* Navigation Preview Bar */}
                <div
                  className="flex gap-1.5 overflow-x-auto border-b pb-2"
                  style={{ borderColor: draft.themeTokens.borderColor }}
                >
                  {[...draft.navigation]
                    .filter((n) => n.visible)
                    .sort((a, b) => a.order - b.order)
                    .map((n, idx) => (
                      <span
                        key={n.key}
                        className="rounded-lg px-3 py-1.5 text-[12px] font-medium"
                        style={{
                          backgroundColor: idx === 0 ? `${draft.themeTokens.accentColor}22` : 'transparent',
                          color: idx === 0 ? draft.themeTokens.textPrimary : draft.themeTokens.textMuted,
                        }}
                      >
                        {n.label}
                      </span>
                    ))}
                </div>

                {/* Live Sections & Draggable Widgets */}
                {draft.sections
                  .filter((s) => s.visible || !previewMode)
                  .map((sec) => (
                    <div
                      key={sec.id}
                      className={`space-y-2 rounded-xl border border-dashed p-3 ${
                        !sec.visible ? 'opacity-45' : ''
                      }`}
                      style={{
                        borderColor:
                          !previewMode &&
                          selectedTarget.kind === 'section' &&
                          selectedTarget.sectionId === sec.id
                            ? '#3462FF'
                            : 'rgba(255,255,255,0.08)',
                      }}
                    >
                      {!previewMode && (
                        <div className="flex items-center justify-between text-[11px] text-white/45">
                          <span className="font-mono">{sec.title} ({sec.columns} cols)</span>
                          <span>Click any widget to inspect · Drag to reorder</span>
                        </div>
                      )}
                      <div
                        className={`grid gap-4 ${
                          sec.columns === 1
                            ? 'grid-cols-1'
                            : sec.columns === 2
                            ? 'grid-cols-1 lg:grid-cols-2'
                            : 'grid-cols-1 lg:grid-cols-3'
                        }`}
                      >
                        {[...sec.widgets]
                          .sort((a, b) => a.order - b.order)
                          .map((widget) => (
                            <div
                              key={widget.id}
                              draggable={!previewMode}
                              onDragStart={() =>
                                setDragWidget({ sectionId: sec.id, widgetId: widget.id })
                              }
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={() => handleWidgetDrop(sec.id, widget.id)}
                              className={
                                widget.columnSpan === 3
                                  ? 'lg:col-span-3'
                                  : widget.columnSpan === 2
                                  ? 'lg:col-span-2'
                                  : 'lg:col-span-1'
                              }
                            >
                              <WidgetRenderer
                                widget={widget}
                                profileData={previewProfileData}
                                theme={draft.themeTokens}
                                publications={allResources.slice(0, 4)}
                                onOpenProject={() => onNotify('Open live profile to view full modal')}
                                onOpenPublication={onOpenResource}
                                isStudioSelected={
                                  !previewMode &&
                                  selectedTarget.kind === 'widget' &&
                                  selectedTarget.widgetId === widget.id
                                }
                                onStudioSelect={
                                  previewMode
                                    ? undefined
                                    : () => {
                                        setSelectedTarget({
                                          kind: 'widget',
                                          sectionId: sec.id,
                                          widgetId: widget.id,
                                        });
                                        setInspectorTab('element');
                                      }
                                }
                              />
                            </div>
                          ))}
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {/* AREA 3: Properties, Theme & Scoped CSS Inspector */}
            {!previewMode && (
              <aside className="space-y-4 rounded-xl border border-white/[0.14] bg-[#07090F] p-4 xl:max-h-[78vh] xl:overflow-y-auto">
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/[0.12] bg-black p-1">
                  {(
                    [
                      ['element', 'Properties', Layers],
                      ['theme', 'Theme', Palette],
                      ['css', 'CSS', Code2],
                    ] as const
                  ).map(([key, label, Icon]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setInspectorTab(key)}
                      className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11.5px] font-medium ${
                        inspectorTab === key ? 'bg-[#1F5EFF] text-white' : 'text-white/55 hover:text-white'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      {label}
                    </button>
                  ))}
                </div>

                {inspectorTab === 'element' && selectedTarget.kind === 'header' && (
                  <div className="space-y-3 text-[12.5px]">
                    <h4 className="font-semibold text-white">Header Customization</h4>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] text-white/50">Alignment</label>
                        <select
                          value={draft.header.alignment}
                          onChange={(e) =>
                            commitDraft((p) => ({
                              ...p,
                              header: {
                                ...p.header,
                                alignment: e.target.value as typeof p.header.alignment,
                              },
                            }))
                          }
                          className="mt-1 h-8 w-full rounded border border-white/[0.14] bg-black px-2 text-white"
                        >
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="split">Split</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] text-white/50">Avatar Shape</label>
                        <select
                          value={draft.header.avatarShape}
                          onChange={(e) =>
                            commitDraft((p) => ({
                              ...p,
                              header: {
                                ...p.header,
                                avatarShape: e.target.value as typeof p.header.avatarShape,
                              },
                            }))
                          }
                          className="mt-1 h-8 w-full rounded border border-white/[0.14] bg-black px-2 text-white"
                        >
                          <option value="rounded">Rounded</option>
                          <option value="circle">Circle</option>
                          <option value="square">Square</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] text-white/50">Header Style</label>
                        <select
                          value={draft.header.position}
                          onChange={(e) =>
                            commitDraft((p) => ({
                              ...p,
                              header: {
                                ...p.header,
                                position: e.target.value as typeof p.header.position,
                              },
                            }))
                          }
                          className="mt-1 h-8 w-full rounded border border-white/[0.14] bg-black px-2 text-white"
                        >
                          <option value="top-banner">Top Banner</option>
                          <option value="hero-editorial">Editorial Hero</option>
                          <option value="compact-bar">Compact Bar</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] text-white/50">Banner Height</label>
                        <select
                          value={draft.header.bannerHeight}
                          onChange={(e) =>
                            commitDraft((p) => ({
                              ...p,
                              header: {
                                ...p.header,
                                bannerHeight: e.target.value as typeof p.header.bannerHeight,
                              },
                            }))
                          }
                          className="mt-1 h-8 w-full rounded border border-white/[0.14] bg-black px-2 text-white"
                        >
                          <option value="compact">Compact</option>
                          <option value="medium">Medium</option>
                          <option value="tall">Tall</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] text-white/50">Banner Background CSS / Gradient</label>
                      <input
                        value={draft.header.bannerBackground}
                        onChange={(e) =>
                          commitDraft((p) => ({
                            ...p,
                            header: { ...p.header, bannerBackground: e.target.value },
                          }))
                        }
                        className="mt-1 h-8 w-full rounded border border-white/[0.14] bg-black px-2 font-mono text-[11px] text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-white/50">Banner Image URL (https:// optional)</label>
                      <input
                        value={draft.header.bannerImageUrl || ''}
                        onChange={(e) =>
                          commitDraft((p) => ({
                            ...p,
                            header: { ...p.header, bannerImageUrl: e.target.value || null },
                          }))
                        }
                        placeholder="https://..."
                        className="mt-1 h-8 w-full rounded border border-white/[0.14] bg-black px-2 text-[11.5px] text-white"
                      />
                    </div>

                    <div className="border-t border-white/[0.1] pt-3">
                      <div className="mb-2 text-[11.5px] font-semibold text-white">Header Element Visibility</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          Object.keys(draft.header.visibility) as Array<
                            keyof typeof draft.header.visibility
                          >
                        ).map((key) => (
                          <label
                            key={key}
                            className="flex cursor-pointer items-center justify-between rounded border border-white/[0.08] bg-black/40 px-2 py-1 text-[11px] capitalize text-white/75"
                          >
                            <span className="truncate">{key.replace(/([A-Z])/g, ' $1')}</span>
                            <input
                              type="checkbox"
                              checked={draft.header.visibility[key]}
                              onChange={(e) =>
                                commitDraft((p) => ({
                                  ...p,
                                  header: {
                                    ...p.header,
                                    visibility: {
                                      ...p.header.visibility,
                                      [key]: e.target.checked,
                                    },
                                  },
                                }))
                              }
                              className="pendiv-clay-checkbox-input"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {inspectorTab === 'element' &&
                  selectedTarget.kind === 'section' &&
                  activeSection && (
                    <div className="space-y-3 text-[12.5px]">
                      <h4 className="font-semibold text-white">Section Properties</h4>
                      <div>
                        <label className="text-[11px] text-white/50">Section Title</label>
                        <input
                          value={activeSection.title}
                          onChange={(e) =>
                            commitDraft((p) => ({
                              ...p,
                              sections: p.sections.map((s) =>
                                s.id === activeSection.id ? { ...s, title: e.target.value } : s
                              ),
                            }))
                          }
                          className="mt-1 h-8 w-full rounded border border-white/[0.14] bg-black px-2.5 text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-white/50">Grid Columns</label>
                        <select
                          value={activeSection.columns}
                          onChange={(e) =>
                            commitDraft((p) => ({
                              ...p,
                              sections: p.sections.map((s) =>
                                s.id === activeSection.id
                                  ? { ...s, columns: Number(e.target.value) as 1 | 2 | 3 }
                                  : s
                              ),
                            }))
                          }
                          className="mt-1 h-8 w-full rounded border border-white/[0.14] bg-black px-2.5 text-white"
                        >
                          <option value={1}>1 Column</option>
                          <option value={2}>2 Columns</option>
                          <option value={3}>3 Columns</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] text-white/50">Section Spacing</label>
                        <select
                          value={activeSection.paddingY}
                          onChange={(e) =>
                            commitDraft((p) => ({
                              ...p,
                              sections: p.sections.map((s) =>
                                s.id === activeSection.id
                                  ? { ...s, paddingY: e.target.value as ProfileLayoutSection['paddingY'] }
                                  : s
                              ),
                            }))
                          }
                          className="mt-1 h-8 w-full rounded border border-white/[0.14] bg-black px-2.5 text-white"
                        >
                          <option value="compact">Compact</option>
                          <option value="normal">Normal</option>
                          <option value="spacious">Spacious</option>
                        </select>
                      </div>
                      {draft.sections.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            commitDraft((p) => ({
                              ...p,
                              sections: p.sections.filter((s) => s.id !== activeSection.id),
                            }));
                            setSelectedTarget({ kind: 'header' });
                          }}
                          className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/35 text-red-300 hover:bg-red-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete Section
                        </button>
                      )}
                    </div>
                  )}

                {inspectorTab === 'element' &&
                  selectedTarget.kind === 'widget' &&
                  activeWidget && (
                    <div className="space-y-3 text-[12.5px]">
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold text-white">Widget: {activeWidget.type}</h4>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              moveWidgetOrder(selectedTarget.sectionId, activeWidget.id, -1)
                            }
                            className="rounded border border-white/[0.14] p-1 text-white/65 hover:text-white"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              moveWidgetOrder(selectedTarget.sectionId, activeWidget.id, 1)
                            }
                            className="rounded border border-white/[0.14] p-1 text-white/65 hover:text-white"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] text-white/50">Widget Title</label>
                        <input
                          value={activeWidget.title}
                          onChange={(e) => updateActiveWidget({ title: e.target.value })}
                          className="mt-1 h-8 w-full rounded border border-white/[0.14] bg-black px-2.5 text-white"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] text-white/50">Column Span</label>
                          <select
                            value={activeWidget.columnSpan}
                            onChange={(e) =>
                              updateActiveWidget({
                                columnSpan: Number(e.target.value) as 1 | 2 | 3,
                              })
                            }
                            className="mt-1 h-8 w-full rounded border border-white/[0.14] bg-black px-2 text-white"
                          >
                            <option value={1}>1 Column</option>
                            <option value={2}>2 Columns</option>
                            <option value={3}>Full Width (3)</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[11px] text-white/50">Card Variant</label>
                          <select
                            value={activeWidget.style.cardVariant || 'default'}
                            onChange={(e) =>
                              updateActiveWidget({
                                style: {
                                  ...activeWidget.style,
                                  cardVariant: e.target.value as 'default' | 'bordered' | 'elevated' | 'glass' | 'minimal',
                                },
                              })
                            }
                            className="mt-1 h-8 w-full rounded border border-white/[0.14] bg-black px-2 text-white"
                          >
                            <option value="default">Default</option>
                            <option value="elevated">Elevated</option>
                            <option value="glass">Glass</option>
                            <option value="minimal">Minimal</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] text-white/50">Radius (px)</label>
                          <input
                            type="number"
                            min={0}
                            max={32}
                            value={activeWidget.style.borderRadiusPx ?? draft.themeTokens.cardRadiusPx}
                            onChange={(e) =>
                              updateActiveWidget({
                                style: {
                                  ...activeWidget.style,
                                  borderRadiusPx: Number(e.target.value),
                                },
                              })
                            }
                            className="mt-1 h-8 w-full rounded border border-white/[0.14] bg-black px-2 text-white"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-white/50">Padding (px)</label>
                          <input
                            type="number"
                            min={8}
                            max={48}
                            value={activeWidget.style.paddingPx ?? draft.themeTokens.cardPaddingPx}
                            onChange={(e) =>
                              updateActiveWidget({
                                style: {
                                  ...activeWidget.style,
                                  paddingPx: Number(e.target.value),
                                },
                              })
                            }
                            className="mt-1 h-8 w-full rounded border border-white/[0.14] bg-black px-2 text-white"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] text-white/50">Background Override</label>
                          <input
                            type="color"
                            value={activeWidget.style.backgroundColor || draft.themeTokens.cardBg}
                            onChange={(e) =>
                              updateActiveWidget({
                                style: { ...activeWidget.style, backgroundColor: e.target.value },
                              })
                            }
                            className="mt-1 h-8 w-full cursor-pointer rounded border border-white/[0.14] bg-black p-0.5"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-white/50">Accent Override</label>
                          <input
                            type="color"
                            value={activeWidget.style.accentColor || draft.themeTokens.accentColor}
                            onChange={(e) =>
                              updateActiveWidget({
                                style: { ...activeWidget.style, accentColor: e.target.value },
                              })
                            }
                            className="mt-1 h-8 w-full cursor-pointer rounded border border-white/[0.14] bg-black p-0.5"
                          />
                        </div>
                      </div>

                      {activeWidget.type === 'custom-text' && (
                        <div className="space-y-2 border-t border-white/[0.1] pt-2">
                          <input
                            value={String(activeWidget.settings.heading || '')}
                            onChange={(e) =>
                              updateActiveWidget({
                                settings: { ...activeWidget.settings, heading: e.target.value },
                              })
                            }
                            placeholder="Heading"
                            className="h-8 w-full rounded border border-white/[0.14] bg-black px-2 text-white"
                          />
                          <textarea
                            rows={3}
                            value={String(activeWidget.settings.body || '')}
                            onChange={(e) =>
                              updateActiveWidget({
                                settings: { ...activeWidget.settings, body: e.target.value },
                              })
                            }
                            placeholder="Body copy"
                            className="w-full rounded border border-white/[0.14] bg-black p-2 text-white"
                          />
                        </div>
                      )}

                      {activeWidget.type === 'video-showcase' && (
                        <div className="space-y-2 border-t border-white/[0.1] pt-2">
                          <input
                            value={String(activeWidget.settings.videoUrl || '')}
                            onChange={(e) =>
                              updateActiveWidget({
                                settings: { ...activeWidget.settings, videoUrl: e.target.value },
                              })
                            }
                            placeholder="Video URL (https://...)"
                            className="h-8 w-full rounded border border-white/[0.14] bg-black px-2 text-white"
                          />
                        </div>
                      )}

                      <label className="flex cursor-pointer items-center justify-between rounded border border-white/[0.1] bg-black/40 px-2.5 py-1.5">
                        <span>Visible on Public Profile</span>
                        <input
                          type="checkbox"
                          checked={activeWidget.visible}
                          onChange={(e) => updateActiveWidget({ visible: e.target.checked })}
                          className="pendiv-clay-checkbox-input"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => {
                          commitDraft((prev) => ({
                            ...prev,
                            sections: prev.sections.map((sec) =>
                              sec.id === selectedTarget.sectionId
                                ? {
                                    ...sec,
                                    widgets: sec.widgets.filter((w) => w.id !== activeWidget.id),
                                  }
                                : sec
                            ),
                          }));
                          setSelectedTarget({ kind: 'header' });
                        }}
                        className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/35 text-red-300 hover:bg-red-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove Widget
                      </button>
                    </div>
                  )}

                {inspectorTab === 'theme' && (
                  <div className="space-y-3 text-[12.5px]">
                    <h4 className="font-semibold text-white">Theme & Design Tokens</h4>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ['canvasBg', 'Canvas'],
                          ['surfaceBg', 'Surface'],
                          ['cardBg', 'Card'],
                          ['accentColor', 'Accent'],
                          ['buttonBg', 'Button'],
                          ['textPrimary', 'Text'],
                        ] as const
                      ).map(([field, label]) => (
                        <div key={field}>
                          <label className="text-[11px] text-white/50">{label}</label>
                          <input
                            type="color"
                            value={
                              draft.themeTokens[field].startsWith('#')
                                ? draft.themeTokens[field]
                                : '#10141F'
                            }
                            onChange={(e) =>
                              commitDraft((p) => ({
                                ...p,
                                themeTokens: { ...p.themeTokens, [field]: e.target.value },
                              }))
                            }
                            className="mt-1 h-8 w-full cursor-pointer rounded border border-white/[0.14] bg-black p-0.5"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] text-white/50">Card Radius (px)</label>
                        <input
                          type="number"
                          min={0}
                          max={32}
                          value={draft.themeTokens.cardRadiusPx}
                          onChange={(e) =>
                            commitDraft((p) => ({
                              ...p,
                              themeTokens: { ...p.themeTokens, cardRadiusPx: Number(e.target.value) },
                            }))
                          }
                          className="mt-1 h-8 w-full rounded border border-white/[0.14] bg-black px-2 text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-white/50">Section Gap (px)</label>
                        <input
                          type="number"
                          min={8}
                          max={48}
                          value={draft.themeTokens.sectionGapPx}
                          onChange={(e) =>
                            commitDraft((p) => ({
                              ...p,
                              themeTokens: { ...p.themeTokens, sectionGapPx: Number(e.target.value) },
                            }))
                          }
                          className="mt-1 h-8 w-full rounded border border-white/[0.14] bg-black px-2 text-white"
                        />
                      </div>
                    </div>

                    <div className="border-t border-white/[0.1] pt-3 space-y-2">
                      <label className="text-[11px] text-white/50">Save as Custom Theme</label>
                      <div className="flex gap-1.5">
                        <input
                          value={customThemeName}
                          onChange={(e) => setCustomThemeName(e.target.value)}
                          placeholder="Custom theme name"
                          className="h-8 flex-1 rounded border border-white/[0.14] bg-black px-2 text-white"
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
                            onNotify('Saved custom theme');
                          }}
                          className="h-8 rounded bg-[#1F5EFF] px-2.5 text-[11.5px] font-medium text-white"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {inspectorTab === 'css' && (
                  <div className="space-y-3 text-[12.5px]">
                    <h4 className="font-semibold text-white">Scoped Custom CSS</h4>
                    <p className="text-[11.5px] text-white/50">
                      All selectors are automatically scoped to your profile canvas. `@import`, scripts, and unsafe URIs are stripped server-side.
                    </p>
                    <textarea
                      rows={10}
                      value={draft.customCss}
                      onChange={(e) =>
                        commitDraft((p) => ({ ...p, customCss: e.target.value }))
                      }
                      placeholder={`.pendiv-profile-header {\n  border-width: 1px;\n}`}
                      className="w-full rounded-lg border border-white/[0.14] bg-black p-3 font-mono text-[11.5px] text-[#9BB8FF]"
                    />
                    {cssPreview.warnings.length > 0 ? (
                      <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                        {cssPreview.warnings.map((w) => (
                          <div key={w}>• {w}</div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-[11.5px] text-emerald-400">
                        <Check className="h-3.5 w-3.5" /> Scoped CSS validated cleanly
                      </div>
                    )}
                  </div>
                )}
              </aside>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
