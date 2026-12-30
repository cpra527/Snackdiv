import { useRef, useState, type ReactNode } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, X } from 'lucide-react';
import { motion } from 'motion/react';

interface AuthShellProps {
  panelTitle: string;
  panelSubtitle: string;
  onClose: () => void;
  onBack?: () => void;
  children: ReactNode;
}

export function AuthShell({
  panelTitle,
  panelSubtitle,
  onClose,
  onBack,
  children,
}: AuthShellProps) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-[#030a26] p-3 sm:p-6">
      {/* Ambient cobalt-silver outer backdrop matching reference */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(62% 58% at 50% 0%, #5b93ff 0%, #1d4ed8 32%, #071952 68%, #020514 100%)',
        }}
      />

      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={panelTitle}
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.985 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 my-auto grid w-full max-w-[960px] grid-cols-1 overflow-hidden rounded-[22px] border border-white/[0.16] bg-[#07080B] shadow-[0_32px_90px_-18px_rgba(0,0,0,0.88)] [color-scheme:dark] md:min-h-[580px] md:grid-cols-[1.03fr_1fr]"
      >
        {/* Left Atmospheric Cobalt Brand Panel */}
        <div
          className="isolate flex flex-col justify-between overflow-hidden px-6 py-6 md:m-2.5 md:rounded-[16px] md:p-10"
          style={{
            background:
              'radial-gradient(88% 72% at 14% 4%, #9cc8ff 0%, #2d6bff 32%, #0a1f73 68%, #030718 100%)',
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/aistudio/Untitled10_20261229170733_7d1e1203.png"
                alt="Pendiv"
                draggable={false}
                className="h-8 w-8 select-none rounded-[9px] object-cover ring-1 ring-white/25"
              />
              <span className="text-[16px] font-semibold tracking-[-0.02em] text-white">
                Pendiv
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Return to Pendiv"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-black/20 text-white/85 transition-colors hover:bg-black/40 hover:text-white md:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-6 md:my-auto md:text-center">
            <div className="mx-auto mb-5 hidden h-16 w-16 items-center justify-center md:flex">
              <img
                src="/assets/aistudio/Untitled10_20261229170733_7d1e1203.png"
                alt=""
                aria-hidden="true"
                draggable={false}
                className="h-14 w-14 select-none rounded-[16px] object-cover shadow-[0_14px_32px_-8px_rgba(3,10,45,0.85)] ring-1 ring-white/25"
              />
            </div>
            <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.03em] text-white md:text-[31px]">
              {panelTitle}
            </h2>
            <p className="mt-2.5 max-w-[340px] text-[13.5px] leading-relaxed text-blue-100/85 md:mx-auto md:text-[14.5px]">
              {panelSubtitle}
            </p>
          </div>

          <div className="mt-4 hidden items-center justify-center gap-2 text-[12px] text-blue-100/70 md:flex">
            <span>Google</span>
            <span aria-hidden="true">·</span>
            <span>GitHub</span>
            <span aria-hidden="true">·</span>
            <span>Passkey</span>
          </div>
        </div>

        {/* Right Deep Obsidian Form Panel */}
        <div className="relative flex flex-col justify-center bg-[#07080B] px-6 py-7 sm:px-10 sm:py-9">
          <div className="absolute right-4 top-4 hidden items-center gap-1.5 md:flex">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close authentication and return to Pendiv"
              title="Back to Pendiv"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] text-white/55 transition-colors hover:border-white/[0.24] hover:bg-white/[0.06] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="mb-4 inline-flex min-h-[32px] w-fit items-center gap-1.5 text-[12.5px] font-medium text-white/60 transition-colors hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          )}

          <div className="mx-auto w-full max-w-[380px]">{children}</div>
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
          wrapperClass: 'border-[#471A21] bg-[#160B0E] text-[#F3B8BE]',
          iconClass: 'text-[#F3B8BE]',
          Icon: AlertCircle,
        }
      : kind === 'success'
      ? {
          wrapperClass: 'border-[#1B3B2B] bg-[#0A1812] text-[#B8F3D1]',
          iconClass: 'text-[#34D399]',
          Icon: CheckCircle2,
        }
      : {
          wrapperClass: 'border-white/[0.14] bg-[#0E1017] text-[#D4D4D8]',
          iconClass: 'text-[#6B9AFF]',
          Icon: AlertCircle,
        };

  const { Icon } = meta;

  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={`relative flex items-center gap-3 rounded-2xl border px-4 py-3 text-[13.5px] leading-snug shadow-none transition-none ${meta.wrapperClass}`}
    >
      <Icon className={`h-4.5 w-4.5 shrink-0 [animation:none] stroke-[1.75] ${meta.iconClass}`} />
      <div className="min-w-0 flex-1">
        <p className="font-normal">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notice"
          className="-mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white/50 transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          <X className="h-3.5 w-3.5 [animation:none]" />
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
      className={`h-11 w-full rounded-[10px] border border-white/[0.12] bg-[#12141B] px-3.5 text-[13.5px] text-white placeholder-white/35 transition-colors focus:border-[#3B76FF] focus:bg-[#141824] focus:outline-none disabled:opacity-50 ${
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
        className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-white/50 transition-colors hover:bg-white/[0.06] hover:text-white"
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
      className={`flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#1F5EFF] px-4 text-[13.5px] font-semibold text-white shadow-[0_10px_28px_-10px_rgba(31,94,255,0.85)] transition-all hover:bg-[#3271FF] disabled:cursor-not-allowed disabled:opacity-55 ${className}`}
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
          className="h-12 w-full rounded-[10px] border border-white/[0.14] bg-[#12141B] text-center font-mono text-[18px] font-semibold tabular-nums text-white transition-colors focus:border-[#3B76FF] focus:bg-[#141824] focus:outline-none disabled:opacity-50"
        />
      ))}
    </div>
  );
}
