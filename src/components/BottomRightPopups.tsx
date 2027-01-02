import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';

export type ToastVariant = 'info' | 'warning' | 'error';

interface TopToastBannerProps {
  message: string;
  toastKey?: string | number;
  durationMs?: number;
  variant?: ToastVariant;
  onDismiss?: () => void;
}

const ACCENT_BAR_CLASS: Record<ToastVariant, string> = {
  info: 'bg-gradient-to-r from-[#7C3AED] via-[#D946EF] to-[#3B82F6]',
  warning: 'bg-gradient-to-r from-[#FACC15] to-[#F97316]',
  error: 'bg-gradient-to-r from-[#EC4899] to-[#EF4444]',
};

export function TopToastBanner({
  message,
  toastKey,
  durationMs = 3200,
  variant = 'info',
  onDismiss,
}: TopToastBannerProps) {
  return (
    <motion.div
      key={toastKey ?? message}
      role={variant === 'error' ? 'alert' : 'status'}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      initial={{ opacity: 0, y: -14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -12, scale: 0.97 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="tressle-glass-strong pointer-events-auto relative w-full overflow-hidden rounded-2xl border border-white/[0.15] text-white shadow-[0_22px_50px_-14px_rgba(0,0,0,0.9),0_0_32px_-18px_rgba(124,58,237,0.5)]"
    >
      <div className="flex items-start justify-between gap-3 px-4 py-3">
        <p className="min-w-0 flex-1 text-[13px] font-medium leading-snug text-white">
          {message}
        </p>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[#A1A1AA] transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {/* Thin visual cooldown bar with no numeric countdown */}
      <div className="h-[2px] w-full bg-white/[0.08]" aria-hidden="true">
        <motion.div
          key={`bar-${toastKey ?? message}`}
          initial={{ scaleX: 1 }}
          animate={{ scaleX: 0 }}
          transition={{ duration: durationMs / 1000, ease: 'linear' }}
          style={{ transformOrigin: 'left center' }}
          className={`h-full w-full ${ACCENT_BAR_CLASS[variant]}`}
        />
      </div>
    </motion.div>
  );
}

interface BottomRightPopupsProps {
  toast: string | null;
  toastId?: number;
  durationMs?: number;
  variant?: ToastVariant;
  onDismiss?: () => void;
}

/**
 * Unified top-center notification popup host with side spacing, pure-black profile-settings
 * popup styling, and a thin cooldown progress bar.
 */
export function BottomRightPopups({
  toast,
  toastId,
  durationMs = 3200,
  variant = 'info',
  onDismiss,
}: BottomRightPopupsProps) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 top-[max(0.75rem,env(safe-area-inset-top))] z-[140] flex w-[calc(100vw-2rem)] max-w-[380px] -translate-x-1/2 flex-col gap-2 sm:top-4"
    >
      <AnimatePresence mode="wait">
        {toast && (
          <TopToastBanner
            key={toastId ?? toast}
            toastKey={toastId ?? toast}
            message={toast}
            durationMs={durationMs}
            variant={variant}
            onDismiss={onDismiss}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
