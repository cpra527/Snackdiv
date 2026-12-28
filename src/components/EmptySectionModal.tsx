import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Boxes,
  Code2,
  Compass,
  FolderKanban,
  FolderOpen,
  LayoutGrid,
  LayoutTemplate,
  Layers,
  MessageSquare,
  Palette,
  Receipt,
  Shapes,
  UserCheck,
  X,
} from 'lucide-react';
import type { NavRoute } from '../types/library';

interface EmptySectionModalProps {
  route: NavRoute | null;
  sectionTitle: string;
  explanation: string;
  canSubmitResource?: boolean;
  onClose: () => void;
  onGoToSubmit?: () => void;
}

const ROUTE_ICONS: Partial<Record<NavRoute, typeof Boxes>> = {
  explore: Compass,
  components: Boxes,
  patterns: Layers,
  blocks: LayoutGrid,
  templates: LayoutTemplate,
  icons: Shapes,
  'design-systems': Palette,
  playground: Code2,
  documentation: BookOpen,
  workspace: UserCheck,
  projects: FolderKanban,
  collections: FolderOpen,
  receipts: Receipt,
  community: MessageSquare,
};

export function EmptySectionModal({
  route,
  sectionTitle,
  explanation,
  canSubmitResource = false,
  onClose,
  onGoToSubmit,
}: EmptySectionModalProps) {
  useEffect(() => {
    if (!route) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [route, onClose]);

  const Icon = route ? (ROUTE_ICONS[route] ?? Boxes) : Boxes;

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
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-[420px] rounded-2xl border border-white/[0.22] bg-[#000000] p-6 text-center shadow-2xl"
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
          {sectionTitle}
        </div>

        <h2
          id="empty-section-title"
          className="mt-1 text-[20px] font-semibold tracking-[-0.02em] text-white"
        >
          Nothing here yet
        </h2>

        <p
          id="empty-section-desc"
          className="mx-auto mt-2 max-w-[320px] text-[13.5px] leading-relaxed text-white/75"
        >
          {explanation}
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          {canSubmitResource && onGoToSubmit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoToSubmit();
              }}
              className="btn-intec inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-4 text-[12.5px] font-medium text-white"
            >
              <span>Submit Resource</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className={`inline-flex h-9 items-center justify-center rounded-lg px-5 text-[12.5px] font-medium transition-colors ${
              canSubmitResource && onGoToSubmit
                ? 'border border-white/[0.18] bg-white/[0.03] text-white/90 hover:border-white/[0.36] hover:text-white'
                : 'btn-intec text-white'
            }`}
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
