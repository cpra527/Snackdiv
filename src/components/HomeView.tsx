import { ArrowRight, ArrowUpRight, Plus } from 'lucide-react';
import type { FileTypeDefinition, FileTypeKey, FolderNode, SnackFile } from '../types/snackdiv';
import { formatBytes, formatItemCount, formatShortDate } from '../utils/vaultLogic';
import { AvatarBadge } from './AvatarBadge';
import { GlassFolderIcon } from './GlassFolderIcon';

interface HomeViewProps {
  files: SnackFile[];
  folders: FolderNode[];
  fileTypes: FileTypeDefinition[];
  onOpenVault: (fileType?: FileTypeKey) => void;
  onSelectFile: (file: SnackFile) => void;
  onOpenAddModal: () => void;
}

export function HomeView({
  files,
  folders,
  fileTypes,
  onOpenVault,
  onSelectFile,
  onOpenAddModal,
}: HomeViewProps) {
  const totalDownloads = files.reduce((sum, f) => sum + f.downloads, 0);
  const contributors = new Set(files.map((f) => f.authorEmail)).size;
  const featured = [...files]
    .sort((a, b) => b.downloads - a.downloads)
    .slice(0, 4);

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-12 px-6 py-10 md:px-10 md:py-12">
      {/* Clean obsidian hero section */}
      <section className="flex flex-col gap-6 border-b border-white/[0.14] pb-12">
        <div className="max-w-2xl">
          <p className="text-[13px] font-medium text-white/60">Snackdiv Library</p>
          <h1
            className="mt-3 text-[clamp(2.1rem,4vw,3.35rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-white"
            style={{ textWrap: 'balance' }}
          >
            Bite-sized UI components and design files, organized cleanly.
          </h1>
          <p className="mt-4 max-w-xl text-[15.5px] leading-relaxed text-white/60">
            Browse dark-first React blocks, Figma surface kits, layout specs, and starter bundles from one quiet workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onOpenVault()}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-[14px] font-medium text-black transition-opacity hover:opacity-90 whitespace-nowrap"
          >
            <span>Open Vault</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.18] bg-white/[0.03] px-5 py-2.5 text-[14px] font-medium text-white/90 transition-colors hover:border-white/[0.36] hover:text-white whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Add File</span>
          </button>
        </div>
      </section>

      {/* Full-width 4-column summary strip */}
      <section
        aria-label="Workspace summary"
        className="grid grid-cols-2 gap-6 md:grid-cols-4"
      >
        {[
          { label: 'Published Files', value: files.length.toString() },
          { label: 'Folder Groups', value: folders.filter((f) => f.parentId === null).length.toString() },
          { label: 'Contributors', value: contributors.toString() },
          { label: 'Total Downloads', value: totalDownloads.toLocaleString('en-US') },
        ].map((metric) => (
          <div key={metric.label} className="border-t border-white/[0.14] pt-4">
            <div className="text-[28px] font-semibold tracking-[-0.025em] text-white tabular-nums">
              {metric.value}
            </div>
            <div className="mt-1 text-[13px] text-white/60">{metric.label}</div>
          </div>
        ))}
      </section>

      {/* Quick-jump frosted glass collections */}
      <section aria-labelledby="home-collections">
        <div className="mb-5 flex items-baseline justify-between">
          <h2 id="home-collections" className="text-[22px] font-semibold tracking-[-0.02em] text-white">
            Collections
          </h2>
          <button
            type="button"
            onClick={() => onOpenVault()}
            className="text-[13px] text-white/60 transition-colors hover:text-white whitespace-nowrap"
          >
            View all files
          </button>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {fileTypes.map((type) => {
            const count = files.filter((f) => f.fileType === type.key).length;
            return (
              <button
                key={type.key}
                type="button"
                onClick={() => onOpenVault(type.key)}
                className="group flex flex-col items-center rounded-[20px] border border-transparent bg-white/[0.03] px-4 pb-5 pt-6 text-center transition-colors hover:border-white/[0.18] hover:bg-white/[0.07]"
              >
                <div className="mb-4">
                  <GlassFolderIcon variant={type.sheetVariant} compact />
                </div>
                <span className="text-[15px] font-semibold text-white">{type.label}</span>
                <span className="mt-1 text-[12.5px] text-white/60 tabular-nums">
                  {formatItemCount(count)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Most downloaded snacks */}
      <section aria-labelledby="home-featured">
        <h2 id="home-featured" className="mb-4 text-[22px] font-semibold tracking-[-0.02em] text-white">
          Most Downloaded
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {featured.map((file) => (
            <button
              key={file.id}
              type="button"
              onClick={() => onSelectFile(file)}
              className="group flex flex-col justify-between rounded-[18px] border border-white/[0.14] bg-[#000000] p-5 text-left transition-colors hover:border-white/[0.36] hover:bg-white/[0.07]"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <span className="truncate font-mono text-[14px] font-medium text-white">
                    {file.name}
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-white/45 transition-colors group-hover:text-white" />
                </div>
                <p className="mt-2 line-clamp-2 text-[13.5px] leading-relaxed text-white/60">
                  {file.description}
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-white/[0.14] pt-3.5 text-[12.5px] text-white/60">
                <span className="flex items-center gap-2">
                  <AvatarBadge email={file.authorEmail} name={file.authorName} size="sm" />
                  <span>{file.authorName}</span>
                </span>
                <span className="tabular-nums">
                  {formatBytes(file.sizeBytes)} · {file.downloads} dl · {formatShortDate(file.updatedAt)}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
