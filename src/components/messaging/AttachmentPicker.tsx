import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Image as ImageIcon, MoreVertical, Plus, Sparkles, Trash2, Video, X } from 'lucide-react';
import {
  loadFavoriteGifs,
  saveFavoriteGifs,
  toggleFavoriteGif,
  type FavoriteGifItem,
} from '../../lib/gifFavorites';
import { canRequestNativePermissions, requestNativePermissions } from '../../lib/nativePermissions';
import { isRunningInAndroidApp, notifyAppUpdateRequired } from '../../utils/androidApp';

interface AttachmentPickerProps {
  disabled?: boolean;
  userId?: string | null;
  onFilesSelected: (files: File[]) => void;
  onSendFavoriteGifUrl?: (url: string) => void;
}

export function AttachmentPicker({
  disabled,
  userId,
  onFilesSelected,
  onSendFavoriteGifUrl,
}: AttachmentPickerProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [gifsOpen, setGifsOpen] = useState(false);
  const [favorites, setFavorites] = useState<FavoriteGifItem[]>([]);
  const [gifUrlInput, setGifUrlInput] = useState('');
  const [gifError, setGifError] = useState<string | null>(null);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const gifFileInputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (gifsOpen) {
      setFavorites(loadFavoriteGifs(userId));
    }
  }, [gifsOpen, userId]);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
    };
  }, [menuOpen]);

  const handleOpenMediaPicker = async (kind: 'photo' | 'video') => {
    setMenuOpen(false);
    if (isRunningInAndroidApp() && !canRequestNativePermissions()) {
      notifyAppUpdateRequired();
    } else {
      const perm = await requestNativePermissions('media');
      if (!perm.granted) {
        return;
      }
    }
    if (kind === 'photo') {
      photoInputRef.current?.click();
    } else {
      videoInputRef.current?.click();
    }
  };

  const handleAddGifUrl = () => {
    const raw = gifUrlInput.trim();
    if (!raw) return;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        setGifError('Enter a valid http(s) GIF or sticker URL.');
        return;
      }
      const next = toggleFavoriteGif(userId, {
        url: parsed.toString(),
        name: parsed.pathname.split('/').pop() || 'Saved GIF',
        mimeType: parsed.pathname.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/gif',
      });
      setFavorites(next.items);
      setGifUrlInput('');
      setGifError(null);
    } catch {
      setGifError('Enter a valid GIF or sticker URL.');
    }
  };

  const handleRemoveFavorite = (id: string) => {
    const next = favorites.filter((f) => f.id !== id);
    setFavorites(next);
    saveFavoriteGifs(userId, next);
  };

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <input
        ref={photoInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,image/gif,image/*"
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length > 0) onFilesSelected(files);
          e.target.value = '';
        }}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,video/*"
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length > 0) onFilesSelected(files);
          e.target.value = '';
        }}
      />
      <input
        ref={gifFileInputRef}
        type="file"
        accept="image/gif,image/webp"
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length > 0) {
            onFilesSelected(files);
            setGifsOpen(false);
          }
          e.target.value = '';
        }}
      />

      <button
        type="button"
        disabled={disabled}
        onClick={() => setMenuOpen((v) => !v)}
        aria-label="Open media options"
        aria-expanded={menuOpen}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#BDBDBD] transition hover:bg-white/[0.08] hover:text-white disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <MoreVertical className="h-[18px] w-[18px]" />
      </button>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.94 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            role="menu"
            aria-label="Attach media"
            className="absolute bottom-14 left-0 z-40 w-44 overflow-hidden rounded-2xl border border-white/[0.14] bg-[#000000] p-1 text-xs text-white shadow-2xl"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleOpenMediaPicker('photo')}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/[0.08]"
            >
              <ImageIcon className="h-4 w-4 text-[#BDBDBD]" />
              <span className="font-medium">Photo</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleOpenMediaPicker('video')}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/[0.08]"
            >
              <Video className="h-4 w-4 text-[#BDBDBD]" />
              <span className="font-medium">Video</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                setGifsOpen(true);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/[0.08]"
            >
              <Sparkles className="h-4 w-4 text-[#BDBDBD]" />
              <span className="font-medium">GIFs</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Favorited GIFs & Stickers Tray */}
      <AnimatePresence>
        {gifsOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-[135] flex items-end justify-center bg-black/75 p-3 sm:items-center sm:p-4"
            onClick={() => setGifsOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Favorite GIFs and stickers"
              className="w-full max-w-md overflow-hidden rounded-2xl border border-white/[0.14] bg-[#000000] text-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/[0.1] px-4 py-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#BDBDBD]" />
                  <h3 className="text-sm font-semibold">Saved GIFs</h3>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => gifFileInputRef.current?.click()}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.14] px-2.5 text-[11.5px] font-medium text-white hover:bg-white/[0.08]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Upload
                  </button>
                  <button
                    type="button"
                    onClick={() => setGifsOpen(false)}
                    aria-label="Close GIFs tray"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#BDBDBD] hover:bg-white/[0.08] hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="border-b border-white/[0.08] px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={gifUrlInput}
                    onChange={(e) => {
                      setGifUrlInput(e.target.value);
                      setGifError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddGifUrl();
                      }
                    }}
                    placeholder="Save a GIF or sticker URL..."
                    className="h-9 flex-1 rounded-xl border border-white/[0.12] bg-[#000000] px-3 text-xs text-white placeholder-[#BDBDBD] focus:border-[#BDBDBD] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddGifUrl}
                    className="h-9 shrink-0 rounded-xl bg-[#FFFFFF] px-3 text-xs font-semibold text-[#000000] hover:bg-[#BDBDBD]/90"
                  >
                    Save
                  </button>
                </div>
                {gifError && <p className="mt-1.5 text-[11px] text-[#BDBDBD]">{gifError}</p>}
                <p className="mt-1.5 text-[11px] text-[#BDBDBD]">
                  You can also paste GIFs or stickers straight from your keyboard.
                </p>
              </div>

              <div className="max-h-72 overflow-y-auto p-3">
                {favorites.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 text-center">
                    <Sparkles className="mb-2 h-5 w-5 text-white/30" />
                    <p className="text-xs font-medium text-white/80">No favorited GIFs yet</p>
                    <p className="mt-1 text-[11px] text-[#BDBDBD]">
                      Save a GIF URL above or star any GIF in chat to keep it here.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {favorites.map((gif) => (
                      <div
                        key={gif.id}
                        className="group relative overflow-hidden rounded-xl border border-white/[0.1] bg-[#000000]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSendFavoriteGifUrl?.(gif.url);
                            setGifsOpen(false);
                          }}
                          className="block aspect-square w-full overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BDBDBD]"
                          aria-label={`Send ${gif.name}`}
                        >
                          <img
                            src={gif.url}
                            alt={gif.name}
                            loading="lazy"
                            className="h-full w-full object-cover transition group-hover:scale-105"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveFavorite(gif.id)}
                          aria-label={`Remove ${gif.name} from favorites`}
                          className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white/80 opacity-0 transition hover:bg-[#FFFFFF] hover:text-[#000000] group-hover:opacity-100"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
