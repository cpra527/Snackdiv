import { ArrowRight } from 'lucide-react';
import type { FileTypeDefinition, FileTypeKey, FolderNode, SnackFile } from '../types/snackdiv';
import { computeCategoryStats, formatBytes } from '../utils/vaultLogic';

interface CategoriesViewProps {
  fileTypes: FileTypeDefinition[];
  files: SnackFile[];
  folders: FolderNode[];
  onOpenVaultWithType: (type: FileTypeKey) => void;
  onOpenVaultWithFolder: (folderId: string) => void;
}

const SLICE_COLORS = ['#B5FF00', '#245BFF', '#FF168B', '#FF8A00'];

export function CategoriesView({
  fileTypes,
  files,
  folders,
  onOpenVaultWithType,
  onOpenVaultWithFolder,
}: CategoriesViewProps) {
  const stats = computeCategoryStats(fileTypes, files);
  const totalFiles = files.length;
  const totalStorage = files.reduce((sum, f) => sum + f.sizeBytes, 0);

  // Build SVG donut arc offsets
  const radius = 74;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  const segments = stats.map((stat, idx) => {
    const length = totalFiles === 0 ? 0 : (stat.count / totalFiles) * circumference;
    const segment = {
      ...stat,
      color: SLICE_COLORS[idx % SLICE_COLORS.length],
      dashArray: `${Math.max(length - 3, 0)} ${circumference}`,
      dashOffset: -runningOffset,
    };
    runningOffset += length;
    return segment;
  });

  const rootFolders = folders.filter((f) => f.parentId === null);

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-10 px-6 py-8 md:px-10 md:py-9">
      <div>
        <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-[#FFFFFF]">
          Categories
        </h1>
        <p className="mt-1.5 text-[14px] text-[#BDBDBD]">
          Distribution of files, storage footprint, and downloads across Tressle formats.
        </p>
      </div>

      {/* Split Donut + Breakdown Table */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[340px_1fr]">
        <div className="flex flex-col items-center justify-center rounded-[18px] bg-[#151515] p-8">
          <div className="relative flex h-[200px] w-[200px] items-center justify-center">
            <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90" role="img" aria-label="File distribution chart">
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke="#242424"
                strokeWidth="22"
              />
              {segments.map((seg) => (
                <circle
                  key={seg.key}
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="22"
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  className="cursor-pointer transition-opacity hover:opacity-80"
                  onClick={() => onOpenVaultWithType(seg.key)}
                />
              ))}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[30px] font-semibold tracking-[-0.03em] text-[#FFFFFF] tabular-nums">
                {totalFiles}
              </span>
              <span className="text-[12.5px] text-[#BDBDBD]">total files</span>
            </div>
          </div>
          <div className="mt-6 text-[13px] text-[#BDBDBD] tabular-nums">
            Total storage · {formatBytes(totalStorage)}
          </div>
        </div>

        <div className="overflow-hidden rounded-[18px] bg-[#151515]">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-[#242424] text-[12.5px] text-[#BDBDBD]">
                <th className="py-3.5 pl-5 pr-4 font-medium">Format Group</th>
                <th className="px-4 py-3.5 text-right font-medium">Files</th>
                <th className="px-4 py-3.5 text-right font-medium">Share</th>
                <th className="px-4 py-3.5 text-right font-medium">Storage</th>
                <th className="py-3.5 pl-4 pr-5 text-right font-medium">Downloads</th>
              </tr>
            </thead>
            <tbody>
              {segments.map((seg) => (
                <tr
                  key={seg.key}
                  className="group transition-colors hover:bg-[#242424]"
                >
                  <td className="py-3.5 pl-5 pr-4">
                    <button
                      type="button"
                      onClick={() => onOpenVaultWithType(seg.key)}
                      className="flex items-center gap-3 text-[14px] font-medium text-[#FFFFFF]"
                    >
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span>{seg.label}</span>
                    </button>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-[13px] text-[#FFFFFF] tabular-nums">
                    {seg.count}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-[13px] text-[#BDBDBD] tabular-nums">
                    {seg.percentage}%
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-[13px] text-[#BDBDBD] tabular-nums">
                    {formatBytes(seg.totalBytes)}
                  </td>
                  <td className="py-3.5 pl-4 pr-5 text-right font-mono text-[13px] text-[#BDBDBD] tabular-nums">
                    {seg.totalDownloads.toLocaleString('en-US')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Top-level Folder Groups */}
      <section>
        <h2 className="mb-4 text-[20px] font-semibold tracking-[-0.02em] text-[#FFFFFF]">
          Top-level Folders
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {rootFolders.map((root) => {
            const childCount = folders.filter((f) => f.parentId === root.id).length;
            return (
              <button
                key={root.id}
                type="button"
                onClick={() => onOpenVaultWithFolder(root.id)}
                className="group flex items-center justify-between rounded-[16px] bg-[#151515] px-5 py-4 text-left transition-colors hover:bg-[#242424]"
              >
                <div>
                  <div className="text-[15px] font-medium text-[#FFFFFF]">{root.name}</div>
                  <div className="mt-1 text-[12.5px] text-[#BDBDBD] tabular-nums">
                    {childCount} direct subfolder{childCount === 1 ? '' : 's'}
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[#BDBDBD] transition-colors group-hover:text-[#B5FF00]" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
