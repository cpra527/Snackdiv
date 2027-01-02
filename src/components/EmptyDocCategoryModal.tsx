import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  BookOpen,
  Boxes,
  Code2,
  FileCheck2,
  HelpCircle,
  History,
  Layers,
  Palette,
  Plug,
  Rocket,
  ShieldCheck,
  Terminal,
  Wrench,
  X,
} from 'lucide-react';
import type { DocCategoryId } from '../types/library';
import type { DocCategoryAvailability } from '../utils/documentationLogic';

interface EmptyDocCategoryModalProps {
  availability: DocCategoryAvailability | null;
  onClose: () => void;
}

const CATEGORY_ICONS: Record<DocCategoryId, typeof BookOpen> = {
  introduction: BookOpen,
  'getting-started': Rocket,
  'platform-guide': Layers,
  'tool-documentation': Wrench,
  'ui-library': Boxes,
  'development-guides': Code2,
  customization: Palette,
  integrations: Plug,
  'api-reference': Terminal,
  'security-privacy': ShieldCheck,
  troubleshooting: AlertTriangle,
  'faqs-support': HelpCircle,
  changelog: History,
};

export function EmptyDocCategoryModal({
  availability,
  onClose,
}: EmptyDocCategoryModalProps) {
  useEffect(() => {
    if (!availability) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [availability, onClose]);

  const Icon = availability ? (CATEGORY_ICONS[availability.categoryId] ?? BookOpen) : BookOpen;

  return (
    <AnimatePresence>
      {availability && (
        <motion.div
          key="empty-doc-category-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="empty-doc-cat-title"
          aria-describedby="empty-doc-cat-desc"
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
            className="relative w-full max-w-[440px] rounded-2xl border border-white/[0.14] bg-[#000000] shadow-2xl"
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
                id="empty-doc-cat-title"
                className="truncate px-2 text-[14.5px] font-semibold text-white"
              >
                {availability.title}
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
              <Icon className="mx-auto h-7 w-7 text-[#245BFF]" strokeWidth={1.6} />

              <div className="text-[16px] font-semibold tracking-[-0.015em] text-white">
                Nothing here yet
              </div>

              <p
                id="empty-doc-cat-desc"
                className="mx-auto max-w-[340px] text-[13.5px] leading-relaxed text-white/70"
              >
                {availability.explanation}
              </p>

              {availability.draftCount > 0 && (
                <div className="mx-auto flex items-center justify-center gap-2 rounded-xl border border-white/[0.14] bg-[#000000] px-3.5 py-2.5 text-[12px] text-[#FFFFFF]">
                  <FileCheck2 className="h-4 w-4 shrink-0 text-[#B5FF00]" />
                  <span>
                    <span className="tabular-nums font-semibold">{availability.draftCount}</span>{' '}
                    item{availability.draftCount === 1 ? ' is' : 's are'} held by automated validation until complete.
                  </span>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
