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
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-[440px] rounded-2xl border border-white/[0.22] bg-[#000000] p-6 text-center shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="bg-intec-soft mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#3462FF]/35 text-[#8CB4FF]">
              <Icon className="h-6 w-6" strokeWidth={1.6} />
            </div>

            <div className="mt-4 text-[11.5px] font-medium tracking-[0.02em] text-white/60">
              {availability.title}
            </div>

            <h2
              id="empty-doc-cat-title"
              className="mt-1 text-[20px] font-semibold tracking-[-0.02em] text-white"
            >
              Nothing here yet
            </h2>

            <p
              id="empty-doc-cat-desc"
              className="mx-auto mt-2 max-w-[340px] text-[13.5px] leading-relaxed text-white/75"
            >
              {availability.explanation}
            </p>

            {availability.draftCount > 0 && (
              <div className="mx-auto mt-4 flex items-center justify-center gap-2 rounded-xl border border-[#3462FF]/35 bg-[#060B1A] px-3.5 py-2.5 text-[12px] text-[#B8D0FF]">
                <FileCheck2 className="h-4 w-4 shrink-0 text-[#6B97FF]" />
                <span>
                  <span className="tabular-nums font-semibold">{availability.draftCount}</span>{' '}
                  item{availability.draftCount === 1 ? ' is' : 's are'} held by automated validation until complete.
                </span>
              </div>
            )}

            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={onClose}
                autoFocus
                className="btn-intec inline-flex h-9 items-center justify-center rounded-lg px-6 text-[12.5px] font-medium text-white whitespace-nowrap"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
