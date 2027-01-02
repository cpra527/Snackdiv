import { useEffect, useState, type ReactNode } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, X } from 'lucide-react';
import { motion } from 'motion/react';
import { SnackdivLogo } from '../SnackdivLogo';

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isDesktop;
}

interface AuthShellProps {
  panelTitle?: string;
  panelHighlight?: string;
  panelSubtitle?: string;
  onClose: () => void;
  onBack?: () => void;
  hideClose?: boolean;
  children: ReactNode;
}

/*
 * Accurate multi-curve wave topography matching reference 511b194b3fce9758d23448bac4561f49:
 * 32 graceful undulating curves fanning out across the sapphire horizon.
 */
const WAVE_CURVES: string[] = Array.from({ length: 32 }, (_, i) => {
  const t = i / 31;
  const startY = 160 + t * 40;
  const cp1X = 140 + t * 24;
  const cp1Y = 75 + t * 68;
  const cp2X = 310 + t * 30;
  const cp2Y = 250 + t * 36;
  const cp3X = 490 - t * 20;
  const cp3Y = 130 + t * 78;
  const endX = 720;
  const endY = 95 + t * 115;
  return `M -30 ${startY.toFixed(1)} C ${cp1X.toFixed(1)} ${cp1Y.toFixed(1)}, ${cp2X.toFixed(1)} ${cp2Y.toFixed(1)}, ${cp3X.toFixed(1)} ${cp3Y.toFixed(1)} T ${endX} ${endY.toFixed(1)}`;
});

export function WaveRibbonGraphic() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <svg
        viewBox="0 0 700 440"
        preserveAspectRatio="xMidYMid slice"
        className="pendiv-auth-wave-svg absolute inset-0 h-full w-full opacity-65"
      >
        <defs>
          <linearGradient id="waveStrokeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(191,219,254,0.12)" />
            <stop offset="35%" stopColor="rgba(255,255,255,0.72)" />
            <stop offset="70%" stopColor="rgba(147,197,253,0.55)" />
            <stop offset="100%" stopColor="rgba(59,130,246,0.15)" />
          </linearGradient>
        </defs>
        {WAVE_CURVES.map((d, idx) => (
          <path
            key={idx}
            d={d}
            fill="none"
            stroke="url(#waveStrokeGradient)"
            strokeWidth={idx % 4 === 0 ? 1.2 : 0.8}
            opacity={Math.max(0.18, 0.88 - idx * 0.022)}
          />
        ))}
      </svg>
    </div>
  );
}

export function AuthShell({
  panelTitle = 'Your entire',
  panelHighlight = 'One tap away.',
  panelSubtitle = 'Access your design library, components, and profile from anywhere, with real-time sync across web and Android.',
  onClose,
  onBack,
  hideClose = false,
  children,
}: AuthShellProps) {
  const isDesktop = useIsDesktop();

  return (
    <div className="fixed inset-0 z-[70] flex items-stretch justify-center overflow-y-auto bg-[#050508] md:items-center md:p-6">
      {/* Rich obsidian violet/magenta/blue ambient aura */}
      <div aria-hidden="true" className="pendiv-auth-backdrop hidden md:block" />

      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={panelTitle}
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 340, damping: 28, mass: 0.88 }}
        className="tressle-glass-strong relative z-10 flex min-h-[100dvh] w-full flex-col overflow-hidden [color-scheme:dark] md:grid md:min-h-[620px] md:max-w-[940px] md:grid-cols-[1.05fr_0.95fr] md:rounded-[30px] md:border md:border-white/[0.14] md:shadow-[0_32px_90px_-24px_rgba(0,0,0,0.92),0_0_56px_-24px_rgba(124,58,237,0.45)]"
      >
        {/* Full-Bleed Gradient Hero Surface (Ref 3/4 inspired) */}
        <div className="pendiv-auth-hero-surface relative flex flex-1 flex-col justify-between px-6 pb-8 pt-[max(1.5rem,env(safe-area-inset-top))] sm:px-8 md:m-2.5 md:rounded-[24px] md:p-9">
          <WaveRibbonGraphic />

          {/* Smooth obsidian gradient fade at bottom for crisp contrast */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[66%] md:h-[58%]"
            style={{
              background:
                'linear-gradient(180deg, rgba(5,5,8,0) 0%, rgba(11,9,20,0.68) 46%, rgba(7,6,12,0.96) 84%, #050508 100%)',
            }}
          />

          {/* Top Brand Bar */}
          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center">
              <SnackdivLogo className="h-7 w-7 text-white" />
            </div>

            <div className="flex items-center gap-1.5 md:hidden">
              {onBack && (
                <motion.button
                  type="button"
                  onClick={onBack}
                  aria-label="Back"
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.88 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/14 bg-white/[0.08] text-white/90 hover:bg-white/[0.15] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                </motion.button>
              )}
              {!hideClose && (
                <motion.button
                  type="button"
                  onClick={onClose}
                  aria-label="Return to Tressle"
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.88 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-transparent text-white/85 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </motion.button>
              )}
            </div>
          </div>

          {/* Headline + Subtitle + Action buttons in natural mobile thumb zone */}
          <div className="relative z-10 mt-auto pt-24 md:pt-28">
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 330, damping: 24, delay: 0.04 }}
            >
              <h2 className="text-[33px] font-bold leading-[1.08] tracking-[-0.03em] text-white sm:text-[38px]">
                {panelTitle}
                <br />
                workspace.
                <br />
                <span className="bg-gradient-to-r from-[#C4B5FD] via-[#F472B6] to-[#FDBA74] bg-clip-text text-transparent">
                  {panelHighlight}
                </span>
              </h2>
              <p className="mt-3.5 max-w-[340px] text-[14px] leading-relaxed text-white/70 sm:text-[14.5px]">
                {panelSubtitle}
              </p>
            </motion.div>

            {/* Mobile Actions: Rendered cleanly once inside mobile viewport */}
            {!isDesktop && (
              <div className="mt-7 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                {children}
              </div>
            )}
          </div>
        </div>

        {/* Desktop Right Glass Form Panel */}
        <div className="relative hidden flex-col justify-center bg-[#090811]/92 px-10 py-10 md:flex">
          {!hideClose && (
            <div className="absolute right-5 top-5 flex items-center gap-1.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close authentication"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-transparent text-white/75 hover:text-white transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          )}

          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="mb-5 inline-flex min-h-[34px] w-fit items-center gap-1.5 text-[13px] font-medium text-white/60 transition-colors hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          )}

          {isDesktop && (
            <div className="mx-auto w-full max-w-[356px]">{children}</div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export function AuthNotice({
  kind,
  message,
  onDismiss,
}: {
  kind: 'error' | 'success' | 'info';
  message: string;
  onDismiss?: () => void;
}) {
  const meta =
    kind === 'error'
      ? {
          wrapperClass: 'border-[#5c202a] bg-[#1a0b0e] text-[#f7c0c7]',
          iconClass: 'text-[#f87171]',
          Icon: AlertCircle,
        }
      : kind === 'success'
      ? {
          wrapperClass: 'border-[#1d4532] bg-[#0a1b13] text-[#b8f3d1]',
          iconClass: 'text-[#34d399]',
          Icon: CheckCircle2,
        }
      : {
          wrapperClass: 'border-[#8B5CF6]/30 bg-[#171226]/90 text-[#F4F2FF]',
          iconClass: 'text-[#C4B5FD]',
          Icon: AlertCircle,
        };

  const { Icon } = meta;

  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={`relative flex items-center gap-3 rounded-2xl border px-4 py-3 text-[13px] leading-snug ${meta.wrapperClass}`}
    >
      <Icon className={`h-4 w-4 shrink-0 stroke-[1.85] ${meta.iconClass}`} />
      <p className="min-w-0 flex-1">{message}</p>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notice"
          className="-mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white/50 transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function AuthField({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="block text-[12.5px] font-medium text-white/85">
          {label}
        </label>
        {hint && <span className="text-[11.5px] text-white/45">{hint}</span>}
      </div>
      {children}
      {error && <p className="text-[11.5px] text-red-300">{error}</p>}
    </div>
  );
}

export function AuthInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`h-12 w-full rounded-xl border border-white/[0.13] bg-[#131120] px-4 text-[14px] text-white placeholder-white/35 transition-colors focus:border-[#8B5CF6] focus:bg-[#191629] focus:outline-none disabled:opacity-50 ${
        props.className ?? ''
      }`}
    />
  );
}

export function AuthCheckbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex cursor-pointer select-none items-start gap-2.5 text-[12px] leading-snug text-white/65 hover:text-white/85">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#8B5CF6]/70 ${
          checked
            ? 'border-[#8B5CF6] bg-[#7C3AED] text-white'
            : 'border-white/25 bg-[#151322] text-transparent'
        }`}
      >
        <svg viewBox="0 0 12 10" className="h-2.5 w-2.5 fill-none stroke-current stroke-[2]">
          <path d="M1 5.2L4.2 8.4L11 1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span>{label}</span>
    </label>
  );
}

export function AuthPasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <AuthInput
        {...props}
        type={visible ? 'text' : 'password'}
        className={`pr-11 ${props.className ?? ''}`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-white/50 transition-colors hover:bg-white/[0.06] hover:text-white"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function AuthPrimaryButton({
  loading,
  children,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={`tressle-cta-violet flex h-12 w-full items-center justify-center gap-2 rounded-full border border-[#C4B5FD]/25 px-4 text-[14px] font-semibold text-white active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer ${className}`}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      <span>{children}</span>
    </button>
  );
}
