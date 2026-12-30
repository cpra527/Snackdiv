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
      {/* Radiant sapphire glow behind the wave crest */}
      <div
        className="absolute left-[35%] top-[25%] h-[320px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-65 blur-[72px]"
        style={{
          background: 'radial-gradient(circle, #2563EB 0%, #1D4ED8 45%, transparent 75%)',
        }}
      />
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
  children,
}: AuthShellProps) {
  const isDesktop = useIsDesktop();

  return (
    <div className="fixed inset-0 z-[70] flex items-stretch justify-center overflow-y-auto bg-[#000000] md:items-center md:p-6">
      {/* Slow-moving deep ambient aura */}
      <div aria-hidden="true" className="pendiv-auth-backdrop hidden md:block" />

      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={panelTitle}
        initial={{ opacity: 0, y: 16, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.985 }}
        transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 flex min-h-[100dvh] w-full flex-col overflow-hidden bg-[#000000] [color-scheme:dark] md:grid md:min-h-[620px] md:max-w-[940px] md:grid-cols-[1.05fr_0.95fr] md:rounded-[28px] md:border md:border-white/[0.16] md:bg-[#060810] md:shadow-[0_38px_100px_-20px_rgba(0,0,0,0.92)]"
      >
        {/* Mobile Full-Bleed Reference Onboarding Hero / Desktop Left Wave Surface */}
        <div className="pendiv-auth-hero-surface relative flex flex-1 flex-col justify-between px-6 pb-8 pt-[max(1.5rem,env(safe-area-inset-top))] sm:px-8 md:m-2.5 md:rounded-[22px] md:p-9">
          <WaveRibbonGraphic />

          {/* Smooth black gradient fade at bottom to ensure 100% legibility */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[65%] md:h-[55%]"
            style={{
              background:
                'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(2,4,14,0.68) 45%, rgba(0,0,0,0.98) 84%, #000000 100%)',
            }}
          />

          {/* Top Brand Bar */}
          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-white/[0.12] ring-1 ring-white/25">
                <SnackdivLogo className="h-4.5 w-4.5 text-white" />
              </div>
              <span className="text-[17px] font-semibold tracking-[-0.02em] text-white">
                Pendiv
              </span>
            </div>

            <div className="flex items-center gap-1.5 md:hidden">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Back"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/12 bg-white/[0.08] text-white/90 hover:bg-white/[0.15] transition-colors"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Return to Pendiv"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/12 bg-white/[0.08] text-white/90 hover:bg-white/[0.15] transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Headline + Subtitle + Action buttons in natural mobile thumb zone */}
          <div className="relative z-10 mt-auto pt-24 md:pt-28">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            >
              <h2 className="text-[33px] font-bold leading-[1.08] tracking-[-0.03em] text-white sm:text-[38px]">
                {panelTitle}
                <br />
                workspace.
                <br />
                <span className="text-[#96BBFF]">{panelHighlight}</span>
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

        {/* Desktop Right Form Panel */}
        <div className="relative hidden flex-col justify-center bg-[#060810] px-10 py-10 md:flex">
          <div className="absolute right-5 top-5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close authentication"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/12 bg-white/[0.06] text-white/70 hover:bg-white/[0.12] hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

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
          wrapperClass: 'border-white/[0.16] bg-[#10131d] text-[#e4e4e7]',
          iconClass: 'text-[#7ca5ff]',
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
      className={`h-12 w-full rounded-xl border border-white/[0.14] bg-[#0e1018] px-4 text-[14px] text-white placeholder-white/35 transition-colors focus:border-[#4A80FF] focus:bg-[#121622] focus:outline-none disabled:opacity-50 ${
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
        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#3B76FF]/70 ${
          checked
            ? 'border-[#3B76FF] bg-[#1F5EFF] text-white'
            : 'border-white/25 bg-[#12141B] text-transparent'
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
      className={`flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#1F5EFF] px-4 text-[14px] font-semibold text-white transition-all duration-150 hover:bg-[#3271FF] hover:shadow-[0_4px_20px_rgba(31,94,255,0.4)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer ${className}`}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      <span>{children}</span>
    </button>
  );
}
