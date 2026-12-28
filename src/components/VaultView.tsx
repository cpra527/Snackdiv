import { FileCode2, FileArchive, FileText, Layers, Plus, RotateCcw } from 'lucide-react';
import type { FileTypeDefinition, FileTypeKey, FolderNode, SnackFile } from '../types/snackdiv';
import { formatBytes, formatItemCount, formatShortDate } from '../utils/vaultLogic';
import { AvatarBadge } from './AvatarBadge';
import { GlassFolderIcon } from './GlassFolderIcon';

interface VaultViewProps {
  fileTypes: FileTypeDefinition[];
  allScopedFiles: SnackFile[];
  visibleFiles: SnackFile[];
  folders: FolderNode[];
  selectedFileType: FileTypeKey | null;
  onSelectFileType: (type: FileTypeKey | null) => void;
  selectedFileId: string | null;
  onSelectFile: (file: SnackFile) => void;
  hasActiveFilters: boolean;
  filterSummary: string | null;
  onResetFilters: () => void;
  onOpenAddModal: () => void;
}

function FileRowIcon({ extension }: { extension: string }) {
  if (extension === 'tsx' || extension === 'jsx' || extension === 'ts' || extension === 'css') {
    return <FileCode2 className="h-[17px] w-[17px] shrink-0 text-white/45" strokeWidth={1.6} />;
  }
  if (extension === 'fig' || extension === 'svg') {
    return <Layers className="h-[17px] w-[17px] shrink-0 text-white/45" strokeWidth={1.6} />;
  }
  if (extension === 'zip' || extension === 'json') {
    return <FileArchive className="h-[17px] w-[17px] shrink-0 text-white/45" strokeWidth={1.6} />;
  }
  return <FileText className="h-[17px] w-[17px] shrink-0 text-white/45" strokeWidth={1.6} />;
}

export function VaultView({
  fileTypes,
  allScopedFiles,
  visibleFiles,
  folders,
  selectedFileType,
  onSelectFileType,
  selectedFileId,
  onSelectFile,
  hasActiveFilters,
  filterSummary,
  onResetFilters,
  onOpenAddModal,
}: VaultViewProps) {
  const folderNameById = new Map(folders.map((f) => [f.id, f.name]));

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-10 px-6 py-8 md:px-10 md:py-9">
      {/* File Types frosted glass folder cards */}
      <section aria-labelledby="file-types-heading">
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <h1
            id="file-types-heading"
            className="text-[28px] font-semibold tracking-[-0.025em] text-white"
          >
            File Types
          </h1>
          {selectedFileType && (
            <button
              type="button"
              onClick={() => onSelectFileType(null)}
              className="text-[13px] text-white/75 underline-offset-4 transition-colors hover:text-white hover:underline whitespace-nowrap"
            >
              Show all types
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
          {fileTypes.map((type) => {
            const count = allScopedFiles.filter((f) => f.fileType === type.key).length;
            const isActive = selectedFileType === type.key;
            return (
              <button
                key={type.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectFileType(isActive ? null : type.key)}
                className={`group flex flex-col items-center rounded-[20px] px-4 pb-6 pt-7 text-center transition-all duration-200 ${
                  isActive
                    ? 'folder-card-active border border-white/25 bg-white/[0.03]'
                    : 'border border-transparent bg-white/[0.03] hover:border-white/[0.18] hover:bg-white/[0.07]'
                }`}
              >
                <div className="mb-5 flex w-full items-center justify-center">
                  <GlassFolderIcon variant={type.sheetVariant} />
                </div>
                <span className="text-[15.5px] font-semibold tracking-[-0.01em] text-white">
                  {type.label}
                </span>
                <span className="mt-1 text-[13px] text-white/60 tabular-nums">
                  {formatItemCount(count)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recently Added high-density dark table */}
      <section aria-labelledby="recently-added-heading">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2
              id="recently-added-heading"
              className="text-[26px] font-semibold tracking-[-0.025em] text-white"
            >
              Recently Added
            </h2>
            {filterSummary && (
              <span className="text-[13px] text-white/60 tabular-nums">
                {filterSummary}
              </span>
            )}
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 text-[13px] text-white/75 transition-colors hover:text-white whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset filters</span>
            </button>
          )}
        </div>

        <div className="overflow-hidden rounded-[18px] border border-white/[0.14] bg-[#000000]">
          {visibleFiles.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="mb-4 opacity-70">
                <GlassFolderIcon variant="single" compact />
              </div>
              <h3 className="text-[16px] font-semibold text-white">No matching files found</h3>
              <p className="mt-1.5 max-w-sm text-[13.5px] text-white/60">
                Try clearing your active search or folder filter, or add a new Snackdiv snippet to this collection.
              </p>
              <div className="mt-6 flex items-center gap-3">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="rounded-lg border border-white/[0.18] bg-white/[0.03] px-4 py-2 text-[13px] font-medium text-white/90 transition-colors hover:bg-white/[0.12] hover:text-white whitespace-nowrap"
                  >
                    Clear filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenAddModal}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-[13px] font-medium text-black transition-opacity hover:opacity-90 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add file</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full table-fixed border-collapse text-left sm:table-auto">
                <thead>
                  <tr className="border-b border-white/[0.14] text-[12.5px] font-medium text-white/60">
                    <th className="py-3.5 pl-4 pr-2 font-medium sm:pl-5 sm:pr-4">File</th>
                    <th className="hidden px-4 py-3.5 font-medium sm:table-cell">Author</th>
                    <th className="hidden px-4 py-3.5 font-medium md:table-cell">Folder</th>
                    <th className="hidden px-4 py-3.5 text-right font-medium sm:table-cell">Size</th>
                    <th className="w-[76px] py-3.5 pl-2 pr-4 text-right font-medium sm:w-auto sm:pl-4 sm:pr-5">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.12]">
                  {visibleFiles.map((file) => {
                    const isSelected = selectedFileId === file.id;
                    return (
                      <tr
                        key={file.id}
                        className={`group transition-colors ${
                          isSelected
                            ? 'bg-white/[0.06]'
                            : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className="py-3.5 pl-4 pr-3 sm:pl-5 sm:pr-4">
                          <button
                            type="button"
                            onClick={() => onSelectFile(file)}
                            className="flex w-full items-center gap-3 text-left text-[14px] text-white/90 transition-colors group-hover:text-white"
                          >
                            <FileRowIcon extension={file.extension} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium tracking-[-0.005em]">
                                {file.name}
                              </span>
                              <span className="mt-0.5 block truncate text-[12px] text-white/60 sm:hidden">
                                {file.authorName} · {formatBytes(file.sizeBytes)}
                              </span>
                            </span>
                          </button>
                        </td>
                        <td className="hidden px-4 py-3.5 sm:table-cell">
                          <button
                            type="button"
                            onClick={() => onSelectFile(file)}
                            className="flex items-center gap-2.5 text-left text-[13.5px] text-white/90 transition-colors group-hover:text-white"
                          >
                            <AvatarBadge email={file.authorEmail} name={file.authorName} size="sm" />
                            <span className="truncate">{file.authorEmail}</span>
                          </button>
                        </td>
                        <td className="hidden px-4 py-3.5 text-[13px] text-white/60 whitespace-nowrap md:table-cell">
                          {folderNameById.get(file.folderId) ?? 'Vault'}
                        </td>
                        <td className="hidden px-4 py-3.5 text-right font-mono text-[12.5px] text-white/60 tabular-nums whitespace-nowrap sm:table-cell">
                          {formatBytes(file.sizeBytes)}
                        </td>
                        <td className="py-3.5 pl-3 pr-4 text-right text-[13px] text-white/60 tabular-nums whitespace-nowrap sm:pl-4 sm:pr-5">
                          {formatShortDate(file.updatedAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
