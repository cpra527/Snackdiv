import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import type { NavRoute } from '../types/library';
import { ClayIcon } from './ClayIcon';

interface EmptySectionModalProps {
  route: NavRoute | null;
  sectionTitle: string;
  explanation: string;
  onClose: () => void;
}

export function EmptySectionModal({
  route,
  sectionTitle,
  explanation,
  onClose,
}: EmptySectionModalProps) {
  useEffect(() => {
    if (!route) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [route, onClose]);

  return (
    <AnimatePresence>
      {route && (
        <motion.div
          key="empty-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="empty-section-title"
          aria-describedby="empty-section-desc"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-[440px] rounded-2xl border border-white/[0.14] bg-[#0A0A0A] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.1] px-4 py-3.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="no-btn-shadow flex h-8 w-8 items-center justify-center text-white/60 transition-colors hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <h2
                id="empty-section-title"
                className="truncate px-2 text-[14.5px] font-semibold text-white"
              >
                {sectionTitle}
              </h2>

              <button
                type="button"
                onClick={onClose}
                autoFocus
                className="no-btn-shadow inline-flex min-w-[48px] cursor-pointer items-center justify-end bg-transparent px-1 py-1 text-[14px] font-semibold text-white transition-colors"
              >
                Okay
              </button>
            </div>

            <div className="space-y-4 p-5 text-center">
              <div className="mx-auto flex justify-center">
                <ClayIcon route={route} size="lg" />
              </div>

              <div className="text-[16px] font-semibold tracking-[-0.015em] text-white">
                Nothing here yet
              </div>

              <p
                id="empty-section-desc"
                className="mx-auto max-w-[320px] text-[13.5px] leading-relaxed text-white/70"
              >
                {explanation}
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
