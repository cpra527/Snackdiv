import { Briefcase, Eye, Shield, SlidersHorizontal, X } from 'lucide-react';
import type { ResourceItem } from '../../types/library';
import type {
  OwnerProfileBundle,
  ProfileLayoutSnapshot,
} from '../../types/profile';
import { DrawerInfoPanel, DrawerManagePanel, DrawerWorkPanel } from './ProfileManagePanels';

export type EditorTabKey = 'info' | 'work' | 'manage';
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
  onCommitDraft: (updater: (prev: ProfileLayoutSnapshot) => ProfileLayoutSnapshot) => void;
  onSaveDraft: () => void;
  onPublish: () => void;
  saving: boolean;
  publishing: boolean;
  onPreviewToggle: () => void;
  onClose: () => void;
  onSavedOwnerData: () => void;
  onExitEditor: () => void;
  onSelectUsername: (username: string) => void;
  onNotify: (msg: string) => void;
}

export function ProfileEditorDrawer({
  bundle,
  draft,
  allResources,
  editorTab,
  onChangeEditorTab,
  onCommitDraft,
  onPreviewToggle,
  onClose,
  onSavedOwnerData,
  onExitEditor,
  onSelectUsername,
  onNotify,
}: ProfileEditorDrawerProps) {
  const headerTitle =
    editorTab === 'work'
      ? 'Work'
      : editorTab === 'manage'
      ? 'Profile Settings'
      : 'Customize Profile';
  const headerSubtitle =
    editorTab === 'work'
      ? 'Create and manage your portfolio projects, skills, and career'
      : editorTab === 'manage'
      ? 'Analytics, messages, moderation, and privacy controls'
      : 'Identity, media, typography, stack, and sections on one page';

  return (
    <aside
      aria-label={headerTitle}
      className="flex h-full w-full flex-col border-l border-[#202020] bg-[#000000] text-white"
    >
      {/* Top Drawer Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-[#202020] bg-[#0A0A0A] px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate font-['Space_Grotesk',sans-serif] text-[15px] font-semibold tracking-tight text-white">
            {headerTitle}
          </h2>
          <p className="truncate text-[11px] text-[#71717A]">{headerSubtitle}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onPreviewToggle}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-[#202020] bg-[#000000] px-2.5 text-[11.5px] text-white/85 hover:border-[#343434] lg:hidden"
          >
            <Eye className="h-3.5 w-3.5" /> Preview
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="flex h-8 w-8 items-center justify-center text-[#A1A1AA] transition-colors hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 3 Focused Top Tabs (No separate Layout tab) */}
      <div className="grid shrink-0 grid-cols-3 border-b border-[#202020] bg-[#0A0A0A] px-2">
        {(
          [
            ['info', 'Customize', SlidersHorizontal],
            ['work', 'Work', Briefcase],
            ['manage', 'Settings', Shield],
          ] as const
        ).map(([key, label, Icon]) => {
          const active = editorTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChangeEditorTab(key)}
              className={`relative flex items-center justify-center gap-1.5 py-2.5 text-[12px] font-medium transition-colors ${
                active ? 'text-white' : 'text-[#71717A] hover:text-white/85'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#2563EB]' : ''}`} />
              <span>{label}</span>
              {active && (
                <span className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#2563EB]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Scrollable Page Content */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#000000] p-4 pb-10">
        {editorTab === 'info' && (
          <DrawerInfoPanel
            bundle={bundle}
            draft={draft}
            onCommitDraft={onCommitDraft}
            onSaved={onSavedOwnerData}
            onExitEditor={onExitEditor}
            onNotify={onNotify}
          />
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
      </div>
    </aside>
  );
}
