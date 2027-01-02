import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Star, X } from 'lucide-react';
import type { MessageAttachmentRecord } from '../../types/messaging';
import { isGifFavorited, toggleFavoriteGif } from '../../lib/gifFavorites';
import { formatBytes } from './formatters';

interface MediaViewerProps {
  items: MessageAttachmentRecord[];
  initialAttachmentId: string;
  userId?: string | null;
  onClose: () => void;
}

export function MediaViewer({ items, initialAttachmentId, userId, onClose }: MediaViewerProps) {
  const startIdx = Math.max(
    0,
    items.findIndex((i) => i.id === initialAttachmentId)
  );
  const [index, setIndex] = useState(startIdx);
  const current = items[index];
  const [favorited, setFavorited] = useState(false);

  useEffect(() => {
    if (current && current.mediaType === 'image') {
      setFavorited(isGifFavorited(userId, current.url));
    } else {
      setFavorited(false);
    }
  }, [current, userId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(items.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [items.length, onClose]);

  if (!current) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Media viewer"
    >
      <div className="flex h-14 items-center justify-between px-4">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{current.originalName}</div>
          <div className="text-[11px] text-[#BDBDBD]">
            {formatBytes(current.byteSize)}
            {items.length > 1 ? ` · ${index + 1} / ${items.length}` : ''}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {current.mediaType === 'image' && userId && (
            <button
              type="button"
              onClick={() => {
                const res = toggleFavoriteGif(userId, {
                  url: current.url,
                  name: current.originalName,
                  mimeType: current.mimeType,
                });
                setFavorited(res.favorited);
              }}
              aria-label={favorited ? 'Remove from saved GIFs' : 'Save to GIFs'}
              title={favorited ? 'Saved in GIFs' : 'Save to GIFs'}
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
                favorited
                  ? 'bg-[#FF8A00] text-[#000000]'
                  : 'bg-[#151515] text-white hover:bg-[#242424]'
              }`}
            >
              <Star className={`h-4 w-4 ${favorited ? 'fill-current' : ''}`} />
            </button>
          )}
          <a
            href={current.url}
            download={current.originalName}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#151515] text-white hover:bg-[#242424]"
            aria-label="Download media"
          >
            <Download className="h-4 w-4" />
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close viewer"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#151515] text-white hover:bg-[#242424]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="relative flex flex-1 items-center justify-center p-4">
        {index > 0 && (
          <button
            type="button"
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            aria-label="Previous media"
            className="absolute left-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-[#151515] text-white hover:bg-[#242424]"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        {current.mediaType === 'image' ? (
          <img
            src={current.url}
            alt={current.originalName}
            className="max-h-[82vh] max-w-full rounded-lg object-contain"
          />
        ) : (
          <video
            src={current.url}
            controls
            autoPlay
            playsInline
            className="max-h-[82vh] max-w-full rounded-lg"
          />
        )}

        {index < items.length - 1 && (
          <button
            type="button"
            onClick={() => setIndex((i) => Math.min(items.length - 1, i + 1))}
            aria-label="Next media"
            className="absolute right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-[#151515] text-white hover:bg-[#242424]"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>
    </div>
  );
}
