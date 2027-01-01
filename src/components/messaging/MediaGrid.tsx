import { FileText, Play, Download } from 'lucide-react';
import type { MessageAttachmentRecord } from '../../types/messaging';
import { formatBytes } from './formatters';

interface MediaGridProps {
  attachments: MessageAttachmentRecord[];
  isOutgoing: boolean;
  onOpenViewer: (attachmentId: string) => void;
}

export function MediaGrid({ attachments, isOutgoing, onOpenViewer }: MediaGridProps) {
  if (!attachments || attachments.length === 0) return null;

  const mediaItems = attachments.filter((a) => a.mediaType === 'image' || a.mediaType === 'video');
  const fileItems = attachments.filter((a) => a.mediaType === 'file');

  const visibleMedia = mediaItems.slice(0, 4);
  const extraCount = mediaItems.length - visibleMedia.length;

  return (
    <div className="space-y-1.5">
      {visibleMedia.length > 0 && (
        <div
          className={`grid gap-1.5 overflow-hidden rounded-xl ${
            visibleMedia.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
          }`}
        >
          {visibleMedia.map((att, idx) => {
            const isLastWithMore = idx === visibleMedia.length - 1 && extraCount > 0;
            return (
              <button
                key={att.id}
                type="button"
                onClick={() => onOpenViewer(att.id)}
                className={`group relative overflow-hidden rounded-lg bg-black/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  visibleMedia.length === 1 ? 'max-h-72 min-h-[140px] w-full' : 'aspect-square w-full'
                }`}
                aria-label={`Open ${att.originalName}`}
              >
                {att.mediaType === 'image' ? (
                  <img
                    src={att.thumbnailUrl || att.url}
                    alt={att.originalName}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.02]"
                  />
                ) : (
                  <div className="relative flex h-full w-full items-center justify-center bg-[#000000]">
                    <video
                      src={att.url}
                      preload="metadata"
                      muted
                      playsInline
                      className="h-full w-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/75 text-white border border-white/25">
                        <Play className="h-5 w-5 translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                )}
                {isLastWithMore && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/65 text-lg font-semibold text-white">
                    +{extraCount}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {fileItems.length > 0 && (
        <div className="space-y-1.5">
          {fileItems.map((file) => (
            <a
              key={file.id}
              href={file.url}
              target="_blank"
              rel="noopener noreferrer"
              download={file.originalName}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                isOutgoing
                  ? 'border-white/25 bg-black/20 hover:bg-black/30 text-white'
                  : 'border-white/[0.12] bg-[#080808] hover:bg-white/[0.06] text-white'
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.08] text-white">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium">{file.originalName}</div>
                <div className="text-[11px] text-white/65">{formatBytes(file.byteSize)}</div>
              </div>
              <Download className="h-4 w-4 shrink-0 text-white/75" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
