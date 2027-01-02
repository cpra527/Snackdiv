import { FileText, RotateCw, X } from 'lucide-react';
import type { StagedAttachmentUpload } from '../../contexts/MessagingContext';
import { formatBytes } from './formatters';

interface UploadProgressProps {
  items: StagedAttachmentUpload[];
  onCancelOrRemove: (localId: string) => void;
  onRetry: (localId: string) => void;
}

export function UploadProgress({ items, onCancelOrRemove, onRetry }: UploadProgressProps) {
  if (items.length === 0) return null;
  return (
    <div className="flex gap-2 overflow-x-auto border-b border-white/[0.08] bg-[#000000] px-3 py-2.5">
      {items.map((item) => (
        <div
          key={item.localId}
          className="relative flex w-44 shrink-0 items-center gap-2.5 rounded-xl border border-white/[0.12] bg-[#000000] p-2"
        >
          {item.previewUrl && item.mediaType === 'image' ? (
            <img
              src={item.previewUrl}
              alt={item.fileName}
              className="h-10 w-10 shrink-0 rounded-lg object-cover"
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/[0.08] text-[#BDBDBD]">
              <FileText className="h-4 w-4" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium text-white">{item.fileName}</div>
            {item.status === 'uploading' && (
              <div className="mt-1">
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.1]">
                  <div
                    className="h-full bg-[#FFFFFF] transition-all duration-150"
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
                <span className="mt-0.5 block tabular-nums text-[10px] text-[#BDBDBD]">
                  {item.progress}%
                </span>
              </div>
            )}
            {item.status === 'ready' && (
              <div className="text-[10px] text-[#BDBDBD]">{formatBytes(item.byteSize)}</div>
            )}
            {item.status === 'failed' && (
              <div className="mt-0.5 flex items-center gap-1.5">
                <span className="truncate text-[10px] text-[#BDBDBD]">
                  {item.error || 'Failed'}
                </span>
                <button
                  type="button"
                  onClick={() => onRetry(item.localId)}
                  aria-label="Retry upload"
                  className="shrink-0 text-white hover:text-[#FFFFFF]"
                >
                  <RotateCw className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onCancelOrRemove(item.localId)}
            aria-label={item.status === 'uploading' ? 'Cancel upload' : 'Remove attachment'}
            className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-white/[0.2] bg-[#000000] text-white hover:bg-[#BDBDBD]"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ))}
    </div>
  );
}
