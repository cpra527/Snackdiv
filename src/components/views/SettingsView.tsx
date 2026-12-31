import { Database, Download, Pencil, RotateCcw, Shield } from 'lucide-react';
import type { AppSettings, PreviewTheme } from '../../types/library';
import { AccountSecurityPanel } from '../auth/AccountSecurityPanel';
import { SocialLinks } from '../SocialLinks';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (next: Partial<AppSettings>) => void;
  onExportWorkspace: () => void;
  onResetWorkspace: () => void;
  onOpenProfileEditor?: () => void;
  onNotify?: (msg: string) => void;
}

export function SettingsView({
  settings,
  onUpdateSettings,
  onExportWorkspace,
  onResetWorkspace,
  onOpenProfileEditor,
  onNotify,
}: SettingsViewProps) {
  return (
    <div className="mx-auto flex w-full max-w-[820px] flex-col gap-6 px-5 py-6 md:px-8 md:py-7">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-white">
          Settings
        </h1>
        <p className="mt-1 text-[13.5px] text-white/60">
          Manage your account security, workspace profile, preview defaults, and local backup.
        </p>
      </div>

      {/* Account & Security Management */}
      <AccountSecurityPanel onNotify={onNotify} />

      {/* Profile & Workspace */}
      <section className="space-y-4 rounded-xl border border-[#202020] bg-[#0A0A0A] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-white">Profile &amp; Workspace</h2>
            <p className="mt-0.5 text-[12px] text-white/55">
              Edit your public Sidebar Layout profile, banner, bio, skills, and portfolio.
            </p>
          </div>
          {onOpenProfileEditor && (
            <button
              type="button"
              onClick={onOpenProfileEditor}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Customize Profile</span>
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-[12px] text-white/75">
            <span className="block">Display Name</span>
            <input
              value={settings.userName}
              onChange={(e) => onUpdateSettings({ userName: e.target.value })}
              placeholder="Your name"
              className="h-9 w-full rounded-lg border border-white/[0.18] bg-[#000000] px-3 text-[13px] text-white placeholder-white/40 focus:outline-none"
            />
          </label>
          <label className="space-y-1.5 text-[12px] text-white/75">
            <span className="block">Email</span>
            <input
              value={settings.userEmail}
              onChange={(e) => onUpdateSettings({ userEmail: e.target.value })}
              placeholder="you@organization.com"
              className="h-9 w-full rounded-lg border border-white/[0.18] bg-[#000000] px-3 text-[13px] text-white placeholder-white/40 focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* Preview Preferences */}
      <section className="space-y-4 rounded-2xl border border-white/[0.18] bg-white/[0.03] p-6">
        <h2 className="text-[15px] font-semibold text-white">Preview Defaults</h2>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[13.5px] font-medium text-white/95">
              Default preview canvas theme
            </div>
            <div className="text-[12px] text-white/60">
              Applies when inspecting components and blocks.
            </div>
          </div>
          <div className="inline-flex rounded-lg border border-white/[0.18] bg-[#000000] p-0.5">
            {(['dark', 'light'] as PreviewTheme[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateSettings({ defaultPreviewTheme: mode })}
                className={`rounded-md px-3.5 py-1 text-[12px] font-medium capitalize ${
                  settings.defaultPreviewTheme === mode
                    ? 'bg-white/[0.09] text-white'
                    : 'text-white/60'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Integration Status Transparency */}
      <section className="space-y-3 rounded-2xl border border-white/[0.18] bg-white/[0.03] p-6">
        <h2 className="text-[15px] font-semibold text-white">Storage &amp; Integrations</h2>
        <div className="space-y-2.5 text-[13px]">
          <div className="flex items-start gap-3 rounded-xl border border-white/[0.18] bg-white/[0.03] p-3.5">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#6B97FF]" />
            <div>
              <div className="font-medium text-white">Local Browser Storage (Active)</div>
              <div className="mt-0.5 text-[12px] text-white/60">
                Favorites, collections, projects, design systems, experiments, and submitted resources persist automatically in this browser.
              </div>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-white/[0.18] bg-white/[0.03] p-3.5">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#70A0FF]" />
            <div>
              <div className="font-medium text-white/95">
                Tressle Authentication &amp; Firebase Firestore (Active)
              </div>
              <div className="mt-0.5 text-[12px] text-white/60">
                Google OAuth, GitHub OAuth, and WebAuthn passkeys are active with Firebase Firestore sync.
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-2">
          <button
            type="button"
            onClick={onExportWorkspace}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.18] bg-white/[0.03] px-4 py-2 text-[12.5px] font-medium text-white/95 hover:bg-white/[0.12]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export workspace JSON</span>
          </button>
          <button
            type="button"
            onClick={onResetWorkspace}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#3F2022] bg-[#1B1012] px-4 py-2 text-[12.5px] font-medium text-red-200 hover:bg-[#261417]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Clear workspace data</span>
          </button>
        </div>
      </section>

      {/* Creator & Organization Attribution */}
      <section className="space-y-3 rounded-2xl border border-white/[0.18] bg-white/[0.03] p-6">
        <div>
          <h2 className="text-[15px] font-semibold text-white">Created by</h2>
          <p className="mt-0.5 text-[12px] text-white/60">
            Meet the creator and organization behind Tressle.
          </p>
        </div>
        <SocialLinks variant="cards" />
      </section>
    </div>
  );
}
