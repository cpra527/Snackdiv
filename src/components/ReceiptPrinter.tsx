import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';

export interface ReceiptPrinterHandle {
  print: () => void;
  tear: () => void;
}

export interface ReceiptPrinterProps {
  width?: number;
  speed?: number;
  hold?: number;
  autoplay?: boolean;
  intro?: boolean;
  curl?: number;
  tearable?: boolean;
  theme?: 'auto' | 'light' | 'dark';
  paperColor?: string;
  inkColor?: string;
  printerColor?: string;
  onTear?: () => void;
  onPrinted?: () => void;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

type PrinterPhase = 'idle' | 'printing' | 'ready' | 'tearing' | 'torn';

/**
 * Interactive thermal Receipt Printer matching the React Bits Pro Receipt Printer API.
 * Swap directly with `@reactbits-starter/receipt-printer-tw` after configuring REACTBITS_LICENSE_KEY.
 */
export const ReceiptPrinter = forwardRef<ReceiptPrinterHandle, ReceiptPrinterProps>(
  function ReceiptPrinter(
    {
      width = 304,
      speed = 1,
      hold = 2600,
      autoplay = false,
      intro = true,
      curl = 0.45,
      tearable = true,
      theme = 'dark',
      paperColor = '#F7F3EA',
      inkColor = '#1F1F24',
      printerColor = '#1A1A20',
      onTear,
      onPrinted,
      children,
      className = '',
      style,
    },
    ref
  ) {
    const [prefersReduced, setPrefersReduced] = useState(false);
    const [phase, setPhase] = useState<PrinterPhase>('idle');
    const [feedProgress, setFeedProgress] = useState(0);
    const [dragY, setDragY] = useState(0);
    const [dragRot, setDragRot] = useState(0);
    const dragStartYRef = useRef<number | null>(null);
    const dragStartTimeRef = useRef<number>(0);
    const rafRef = useRef<number | null>(null);
    const holdTimerRef = useRef<number | null>(null);
    const tearTimerRef = useRef<number | null>(null);

    useEffect(() => {
      if (typeof window === 'undefined' || !window.matchMedia) return;
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setPrefersReduced(mq.matches);
      const listener = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
      mq.addEventListener?.('change', listener);
      return () => mq.removeEventListener?.('change', listener);
    }, []);

    const clearTimers = useCallback(() => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      if (tearTimerRef.current !== null) {
        window.clearTimeout(tearTimerRef.current);
        tearTimerRef.current = null;
      }
    }, []);

    const startTear = useCallback(() => {
      clearTimers();
      setPhase((curr) => {
        if (curr === 'torn' || curr === 'tearing') return curr;
        return 'tearing';
      });
      setDragY(prefersReduced ? 0 : 120);
      setDragRot(prefersReduced ? 0 : -4);
      tearTimerRef.current = window.setTimeout(
        () => {
          setPhase('torn');
          setDragY(0);
          setDragRot(0);
          onTear?.();
        },
        prefersReduced ? 0 : 420
      );
    }, [clearTimers, onTear, prefersReduced]);

    const startPrint = useCallback(() => {
      clearTimers();
      setDragY(0);
      setDragRot(0);

      if (prefersReduced) {
        setFeedProgress(1);
        setPhase('ready');
        onPrinted?.();
        return;
      }

      setFeedProgress(0.06);
      setPhase('printing');

      const durationMs = Math.max(380, Math.round(1350 / Math.max(0.25, speed)));
      const startedAt = performance.now();

      const tick = (now: number) => {
        const elapsed = now - startedAt;
        const linear = Math.min(1, elapsed / durationMs);
        // Slightly stepped thermal motor easing
        const eased = 1 - Math.pow(1 - linear, 2.1);
        setFeedProgress(Math.max(0.06, eased));

        if (linear < 1) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          rafRef.current = null;
          setPhase('ready');
          onPrinted?.();
          if (autoplay) {
            holdTimerRef.current = window.setTimeout(() => {
              startTear();
            }, hold);
          }
        }
      };

      rafRef.current = requestAnimationFrame(tick);
    }, [autoplay, clearTimers, hold, onPrinted, prefersReduced, speed, startTear]);

    useImperativeHandle(
      ref,
      () => ({
        print: startPrint,
        tear: startTear,
      }),
      [startPrint, startTear]
    );

    useEffect(() => {
      const startDelay = window.setTimeout(startPrint, prefersReduced ? 0 : intro ? 220 : 40);
      return () => {
        window.clearTimeout(startDelay);
        clearTimers();
      };
    }, [clearTimers, intro, prefersReduced, startPrint]);

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!tearable || phase !== 'ready') return;
      dragStartYRef.current = e.clientY;
      dragStartTimeRef.current = performance.now();
      e.currentTarget.setPointerCapture?.(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (dragStartYRef.current === null || phase !== 'ready') return;
      const delta = Math.max(0, Math.min(150, e.clientY - dragStartYRef.current));
      setDragY(delta);
      setDragRot(delta * -0.045);
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      if (dragStartYRef.current === null) return;
      const delta = e.clientY - dragStartYRef.current;
      const elapsed = Math.max(1, performance.now() - dragStartTimeRef.current);
      const velocity = delta / elapsed; // px/ms
      dragStartYRef.current = null;

      if (delta > 56 || velocity > 0.45) {
        startTear();
      } else {
        setDragY(0);
        setDragRot(0);
      }
    };

    const clampedCurl = Math.max(0, Math.min(1, curl));
    const tiltDeg = prefersReduced || phase === 'torn' ? 0 : clampedCurl * 4.5 * (1 - feedProgress * 0.65);

    const chassisWidth = width + 44;
    const isLight = theme === 'light';

    const ledColorClass =
      phase === 'printing'
        ? 'bg-[#6B97FF] sd-printer-led-active shadow-[0_0_9px_rgba(52,98,255,0.9)]'
        : phase === 'torn'
        ? 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.65)]'
        : 'bg-emerald-400 shadow-[0_0_7px_rgba(52,211,153,0.75)]';

    return (
      <div
        className={`relative mx-auto flex flex-col items-center select-none ${
          intro && !prefersReduced ? 'sd-printer-intro' : ''
        } ${className}`}
        style={{
          width: `min(100%, ${chassisWidth}px)`,
          ...style,
          ['--receipt-paper-bg' as string]: paperColor,
        }}
      >
        {/* Thermal Printer Head / Chassis */}
        <div
          className="relative z-20 w-full rounded-2xl border px-5 pt-3 pb-3.5 shadow-2xl"
          style={{
            background: isLight
              ? 'linear-gradient(180deg, #E4E4E9 0%, #D2D2DA 100%)'
              : `linear-gradient(180deg, #25252D 0%, ${printerColor} 58%, #101014 100%)`,
            borderColor: isLight ? '#C4C4CC' : '#2E2E38',
          }}
        >
          {/* Status bar & LED */}
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full transition-colors ${ledColorClass}`}
              />
              <span
                className={`font-mono text-[9.5px] font-medium tracking-[0.12em] uppercase ${
                  isLight ? 'text-zinc-700' : 'text-[#9A9AA8]'
                }`}
              >
                {phase === 'printing'
                  ? 'Printing'
                  : phase === 'tearing'
                  ? 'Tearing'
                  : phase === 'torn'
                  ? 'Detached'
                  : 'Snackdiv Thermal'}
              </span>
            </div>
            <span
              className={`font-mono text-[9px] tracking-[0.1em] uppercase ${
                isLight ? 'text-zinc-500' : 'text-[#62626E]'
              }`}
            >
              80mm · INTEC
            </span>
          </div>

          {/* Paper Exit Slot */}
          <div
            className="mx-auto h-3 w-full rounded-full border shadow-inner"
            style={{
              background: '#050507',
              borderColor: isLight ? '#9CA3AF' : '#262630',
            }}
          />
        </div>

        {/* Receipt Paper Feed Window */}
        <div
          className="relative z-10 -mt-2.5 flex w-full justify-center overflow-hidden px-3 pb-4"
          style={{
            perspective: '900px',
            minHeight: '110px',
          }}
        >
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            role={tearable && phase === 'ready' ? 'region' : undefined}
            aria-label={
              tearable && phase === 'ready'
                ? 'Thermal receipt. Drag downward or use Tear Off button to detach.'
                : 'Thermal receipt'
            }
            className={`sd-printable-receipt sd-receipt-paper relative w-full ${
              tearable && phase === 'ready' ? 'cursor-grab active:cursor-grabbing' : ''
            } ${phase === 'tearing' || phase === 'torn' ? 'sd-receipt-torn' : ''}`}
            style={{
              maxWidth: `${width}px`,
              backgroundColor: paperColor,
              color: inkColor,
              backgroundImage:
                'linear-gradient(180deg, rgba(0,0,0,0.06) 0%, rgba(255,255,255,0) 24px, rgba(0,0,0,0.025) 100%)',
              transform: `translateY(${
                phase === 'torn'
                  ? 18
                  : -((1 - feedProgress) * 100) + (dragY / 3.5)
              }%) translateY(${phase === 'torn' ? 0 : dragY}px) rotate(${
                phase === 'torn' ? -1.5 : dragRot
              }deg) rotateX(${tiltDeg}deg)`,
              opacity: phase === 'tearing' ? 0.45 : phase === 'torn' ? 1 : feedProgress > 0.01 ? 1 : 0,
              marginTop: phase === 'torn' ? '14px' : '0px',
            }}
          >
            {/* Top serrated tear edge when torn off */}
            {(phase === 'torn' || phase === 'tearing') && (
              <div
                aria-hidden="true"
                className="sd-receipt-serrated-top absolute -top-[9px] inset-x-0"
              />
            )}

            <div className="px-5 pt-4 pb-3 font-mono text-[10.5px] leading-[1.38]">
              {children}
            </div>

            {/* Bottom serrated edge */}
            <div
              aria-hidden="true"
              className="sd-receipt-serrated-bottom w-full"
              style={{
                backgroundColor: 'transparent',
                transform: 'translateY(1px)',
              }}
            />
          </div>
        </div>

        {/* Helpful quiet hint */}
        {tearable && phase === 'ready' && (
          <div className="mt-1 font-mono text-[10.5px] tracking-[0.02em] text-[#6E6E7C]">
            Drag receipt down to tear off
          </div>
        )}
      </div>
    );
  }
);

/**
 * Deterministic thermal barcode generated from a receipt or transaction number.
 */
export function ReceiptBarcode({ code, color = '#1F1F24' }: { code: string; color?: string }) {
  const bars = useMemo(() => {
    const out: { x: number; w: number }[] = [];
    let x = 0;
    const source = code || 'SNACKDIV';
    for (let i = 0; i < 42; i++) {
      const charCode = source.charCodeAt(i % source.length);
      const val = (charCode * 31 + i * 17) % 7;
      const w = val === 0 || val === 3 ? 2.5 : val === 5 ? 2 : 1.1;
      const gap = val % 2 === 0 ? 1.8 : 2.8;
      if (x + w > 190) break;
      out.push({ x, w });
      x += w + gap;
    }
    return { bars: out, width: Math.max(120, x) };
  }, [code]);

  return (
    <div className="flex flex-col items-center pt-1">
      <svg
        width={bars.width}
        height="28"
        viewBox={`0 0 ${bars.width} 28`}
        aria-hidden="true"
        className="max-w-full"
      >
        {bars.bars.map((b, idx) => (
          <rect key={idx} x={b.x} y={0} width={b.w} height={28} fill={color} />
        ))}
      </svg>
      <div className="mt-1 text-[9px] tracking-[0.16em] opacity-75">{code}</div>
    </div>
  );
}
