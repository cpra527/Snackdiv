import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, X } from 'lucide-react';
import { motion } from 'motion/react';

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
  panelTitle: string;
  panelHighlight?: string;
  panelSubtitle: string;
  onClose: () => void;
  onBack?: () => void;
  children: ReactNode;
}

const WAVE_PATHS = [
  'M -40 120 C 90 45, 220 195, 360 118 C 500 42, 610 185, 760 112',
  'M -40 134 C 95 56, 225 208, 365 130 C 505 52, 615 198, 760 124',
  'M -40 148 C 100 68, 230 222, 370 142 C 510 62, 620 212, 760 136',
  'M -40 162 C 105 80, 235 236, 375 154 C 515 74, 625 224, 760 148',
  'M -40 176 C 110 92, 240 248, 380 166 C 520 86, 630 236, 760 160',
  'M -40 190 C 115 104, 245 262, 385 178 C 525 98, 635 250, 760 172',
  'M -40 204 C 120 116, 250 274, 390 190 C 530 110, 640 262, 760 184',
  'M -40 218 C 125 128, 255 288, 395 202 C 535 122, 645 276, 760 196',
  'M -40 232 C 130 140, 260 300, 400 214 C 540 134, 650 288, 760 208',
  'M -40 246 C 135 152, 265 314, 405 226 C 545 146, 655 300, 760 220',
  'M -40 260 C 140 164, 270 326, 410 238 C 550 158, 660 314, 760 232',
  'M -40 274 C 145 176, 275 338, 415 250 C 555 170, 665 326, 760 244',
  'M -40 288 C 150 188, 280 352, 420 262 C 560 182, 670 338, 760 256',
  'M -40 302 C 155 200, 285 364, 425 274 C 565 194, 675 350, 760 268',
];

function WaveContourGraphic() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 720 420"
      preserveAspectRatio="xMidYMid slice"
      className="pendiv-auth-wave-svg pointer-events-none absolute inset-0 h-full w-full opacity-55"
    >
      <defs>
        <linearGradient id="pendiv-wave-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(186,214,255,0.08)" />
          <stop offset="42%" stopColor="rgba(218,234,255,0.68)" />
          <stop offset="78%" stopColor="rgba(147,197,253,0.42)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.06)" />
        </linearGradient>
      </defs>
      {WAVE_PATHS.map((d, idx) => (
        <path
          key={idx}
          d={d}
          fill="none"
          stroke="url(#pendiv-wave-stroke)"
          strokeWidth={idx % 3 === 0 ? 1.15 : 0.75}
          opacity={Math.max(0.18, 0.85 - idx * 0.048)}
        />
      ))}
    </svg>
  );
}

export function AuthShell({
  panelTitle,
  panelHighlight,
  panelSubtitle,
  onClose,
  onBack,
  children,
}: AuthShellProps) {
  const isDesktop = useIsDesktop();

  return (
    <div className="fixed inset-0 z-[70] flex items-stretch justify-center overflow-y-auto bg-[#000000] md:items-center md:p-6">
      {/* Ultra-slow drifting blue -> black -> white ambient outer aura (desktop) */}
      <div aria-hidden="true" className="pendiv-auth-backdrop hidden md:block" />

      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={panelTitle}
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.985 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 flex min-h-[100dvh] w-full flex-col overflow-hidden bg-[#000000] [color-scheme:dark] md:grid md:min-h-[610px] md:max-w-[940px] md:grid-cols-[1.05fr_0.95fr] md:rounded-[28px] md:border md:border-white/[0.16] md:bg-[#05060B] md:shadow-[0_38px_100px_-20px_rgba(0,0,0,0.92),inset_0_1px_1px_rgba(255,255,255,0.22)]"
      >
        {/* Mobile Full-Bleed Reference Onboarding Hero / Desktop Left Wave Panel */}
        <div className="pendiv-auth-hero-surface flex flex-1 flex-col justify-between px-6 pb-8 pt-[max(1.5rem,env(safe-area-inset-top))] md:m-2.5 md:rounded-[20px] md:p-9">
          <WaveContourGraphic />

          {/* Bottom soft black scrim for crystal-clear mobile headline & buttons */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] md:h-[52%]"
            style={{
              background:
                'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(2,5,16,0.72) 48%, rgba(0,0,0,0.97) 84%, #000000 100%)',
            }}
          />

          {/* Top brand row */}
          <div className="relative z-10 flex items-center justify-between">
            <motion.div
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              className="flex items-center gap-2.5"
            >
              <img
                src="/assets/aistudio/Untitled10_20261229170733_7d1e1203.png"
                alt="Pendiv"
                draggable={false}
                className="h-8 w-8 select-none rounded-[10px] object-cover shadow-[0_8px_20px_-6px_rgba(0,0,0,0.65)] ring-1 ring-white/30"
              />
              <span className="text-[17px] font-semibold tracking-[-0.02em] text-white">
                Pendiv
              </span>
            </motion.div>

            <div className="flex items-center gap-1.5 md:hidden">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Back"
                  className="pendiv-clay-chip-dark inline-flex h-10 w-10 items-center justify-center rounded-full text-white/90"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Return to Pendiv"
                className="pendiv-clay-chip-dark inline-flex h-10 w-10 items-center justify-center rounded-full text-white/90"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Lower stacked headline + mobile actions right inside the thumb zone */}
          <div className="relative z-10 mt-auto pt-24 md:pt-28">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            >
              <h2 className="text-[32px] font-semibold leading-[1.08] tracking-[-0.03em] text-white [text-wrap:balance] md:text-[36px]">
                <span>{panelTitle}</span>
                {panelHighlight && (
                  <>
                    <br />
                    <span className="text-[#8EB2FF]">{panelHighlight}</span>
                  </>
                )}
              </h2>
              <p className="mt-3 max-w-[340px] text-[14px] leading-relaxed text-white/68 md:text-[14.5px]">
                {panelSubtitle}
              </p>
            </motion.div>

            {/* On mobile, auth controls mount strictly once inside the thumb zone */}
            {!isDesktop && (
              <div className="mt-7 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
                {children}
              </div>
            )}
          </div>
        </div>

        {/* Desktop Right Deep Obsidian Claymorphic Auth Panel */}
        <div className="relative hidden flex-col justify-center bg-[#05060B] px-10 py-10 md:flex">
          <div className="absolute right-5 top-5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close authentication and return to Pendiv"
              title="Back to Pendiv"
              className="pendiv-clay-chip-dark flex h-9 w-9 items-center justify-center rounded-full text-white/70 hover:text-white"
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
          wrapperClass: 'border-[#5c202a] bg-[#1a0b0e]/95 text-[#f7c0c7]',
          iconClass: 'text-[#f87171]',
          Icon: AlertCircle,
        }
      : kind === 'success'
      ? {
          wrapperClass: 'border-[#1d4532] bg-[#0a1b13]/95 text-[#b8f3d1]',
          iconClass: 'text-[#34d399]',
          Icon: CheckCircle2,
        }
      : {
          wrapperClass: 'border-white/[0.16] bg-[#10131d]/95 text-[#e4e4e7]',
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
      className={`h-12 w-full rounded-[14px] border border-white/[0.14] bg-[#0e1018] px-4 text-[14px] text-white placeholder-white/35 shadow-[inset_0_2px_4px_rgba(0,0,0,0.45)] transition-colors focus:border-[#4A80FF] focus:bg-[#121622] focus:outline-none disabled:opacity-50 ${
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
      className={`pendiv-clay-btn-blue flex h-[50px] w-full items-center justify-center gap-2 rounded-[14px] px-4 text-[14px] font-semibold disabled:cursor-not-allowed disabled:opacity-55 ${className}`}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      <span>{children}</span>
    </button>
  );
}

export function OtpDigitInput({
  value,
  onChange,
  disabled,
  idPrefix = 'otp',
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  idPrefix?: string;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '');

  const setChar = (idx: number, char: string) => {
    const clean = char.replace(/\D/g, '');
    if (!clean) {
      const next = digits.slice();
      next[idx] = '';
      onChange(next.join(''));
      return;
    }
    if (clean.length > 1) {
      const merged = clean.slice(0, 6);
      onChange(merged);
      refs.current[Math.min(5, merged.length - 1)]?.focus();
      return;
    }
    const next = digits.slice();
    next[idx] = clean;
    onChange(next.join(''));
    if (idx < 5) refs.current[idx + 1]?.focus();
  };

  return (
    <div className="grid grid-cols-6 gap-2" role="group" aria-label="6-digit verification code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          id={`${idPrefix}-${i}`}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={6}
          disabled={disabled}
          value={d}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => setChar(i, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !d && i > 0) {
              refs.current[i - 1]?.focus();
            } else if (e.key === 'ArrowLeft' && i > 0) {
              refs.current[i - 1]?.focus();
            } else if (e.key === 'ArrowRight' && i < 5) {
              refs.current[i + 1]?.focus();
            }
          }}
          className="h-12 w-full rounded-[12px] border border-white/[0.14] bg-[#0e1018] text-center font-mono text-[18px] font-semibold tabular-nums text-white transition-colors focus:border-[#4A80FF] focus:bg-[#121622] focus:outline-none disabled:opacity-50"
        />
      ))}
    </div>
  );
}
