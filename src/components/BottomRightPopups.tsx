import { AnimatePresence, motion } from 'motion/react';

interface BottomRightPopupsProps {
  toast: string | null;
}

export function BottomRightPopups({ toast }: BottomRightPopupsProps) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-[65] flex w-[calc(100vw-2rem)] max-w-[368px] flex-col-reverse gap-2.5"
    >
      {/* Transient action toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="app-toast"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto rounded-xl border border-white/[0.2] bg-[#0B0D13] px-4 py-2.5 text-[12.5px] font-medium text-white shadow-none"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
