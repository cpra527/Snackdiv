import { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
  type PanInfo,
} from 'motion/react';
import { ArrowLeft, ArrowRight, ChevronRight, X } from 'lucide-react';
import { SnackdivLogo } from '../SnackdivLogo';
import { AuthShell } from './AuthShell';
import { SignInForm } from './AuthViews';

interface OnboardingSlide {
  id: string;
  label: string;
  title: string;
  subtitle: string;
}

const SLIDES: OnboardingSlide[] = [
  {
    id: 'system',
    label: 'Cross-Platform',
    title: 'ONE DESIGN SYSTEM',
    subtitle:
      'Reusable components, tokens, and live docs engineered to feel crisp on Web, iOS, and Android.',
  },
  {
    id: 'sync',
    label: 'Real-Time Sync',
    title: 'SHIP WITH SPEED',
    subtitle:
      'Inspect variants, customize themes, and keep every collection synced across all your devices.',
  },
  {
    id: 'team',
    label: 'Ready',
    title: 'BUILT FOR TEAMS',
    subtitle:
      'Publish once, preview anywhere, and continue with Google, GitHub, or a passkey in one tap.',
  },
];

const BOUNCY_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 26,
  mass: 0.85,
};

const SLIDE_VARIANTS = {
  enter: (direction: number) => ({
    x: direction > 0 ? 48 : -48,
    opacity: 0,
    scale: 0.97,
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
    transition: {
      x: { type: 'spring' as const, stiffness: 320, damping: 28, mass: 0.9 },
      opacity: { duration: 0.2, ease: 'easeOut' as const },
      scale: { type: 'spring' as const, stiffness: 340, damping: 26 },
    },
  },
  exit: (direction: number) => ({
    x: direction > 0 ? -48 : 48,
    opacity: 0,
    scale: 0.97,
    transition: { duration: 0.16, ease: 'easeIn' as const },
  }),
};

interface MobileOnboardingFlowProps {
  onComplete: () => void;
  initialStage?: 'slides' | 'auth';
  requireAuth?: boolean;
}

export function MobileOnboardingFlow({
  onComplete,
  initialStage = 'slides',
  requireAuth = false,
}: MobileOnboardingFlowProps) {
  const [stage, setStage] = useState<'slides' | 'auth'>(initialStage);
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const wheelLockRef = useRef(0);
  const knobDraggedRef = useRef(false);
  const knobX = useMotionValue(0);
  const hintOpacity = useTransform(knobX, [0, 90], [1, 0]);

  const goNext = () => {
    setStep((prev) => {
      if (prev < SLIDES.length - 1) {
        setDirection(1);
        return prev + 1;
      }
      setStage('auth');
      return prev;
    });
  };

  const goPrev = () => {
    setStep((prev) => {
      if (prev > 0) {
        setDirection(-1);
        return prev - 1;
      }
      return prev;
    });
  };

  // Prevent browser built-in back/forward swipe popup on desktop & mobile while onboarding is open
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    const prevHtmlOverscrollX = html.style.overscrollBehaviorX;
    const prevBodyOverscroll = body.style.overscrollBehavior;
    const prevBodyOverscrollX = body.style.overscrollBehaviorX;

    html.style.overscrollBehavior = 'none';
    html.style.overscrollBehaviorX = 'none';
    body.style.overscrollBehavior = 'none';
    body.style.overscrollBehaviorX = 'none';

    const el = containerRef.current;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 6) {
        e.preventDefault();
        const now = Date.now();
        if (now - wheelLockRef.current < 420) return;
        wheelLockRef.current = now;
        if (e.deltaX > 18) {
          goNext();
        } else if (e.deltaX < -18) {
          goPrev();
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      // Stop edge-swipe browser navigation gesture while interacting with onboarding slides
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    if (el) {
      el.addEventListener('wheel', onWheel, { passive: false });
      el.addEventListener('touchmove', onTouchMove, { passive: false });
    }

    return () => {
      html.style.overscrollBehavior = prevHtmlOverscroll;
      html.style.overscrollBehaviorX = prevHtmlOverscrollX;
      body.style.overscrollBehavior = prevBodyOverscroll;
      body.style.overscrollBehaviorX = prevBodyOverscrollX;
      if (el) {
        el.removeEventListener('wheel', onWheel);
        el.removeEventListener('touchmove', onTouchMove);
      }
    };
  }, []);

  const handleSlideDragEnd = (_e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -50 || info.velocity.x < -360) {
      goNext();
    } else if (info.offset.x > 50 || info.velocity.x > 360) {
      goPrev();
    }
  };

  const handleKnobDragEnd = (_e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x > 68 || info.velocity.x > 300) {
      knobDraggedRef.current = true;
      goNext();
      window.setTimeout(() => {
        knobDraggedRef.current = false;
      }, 260);
    } else if (Math.abs(info.offset.x) > 8) {
      knobDraggedRef.current = true;
      window.setTimeout(() => {
        knobDraggedRef.current = false;
      }, 160);
    }
  };

  const current = SLIDES[step];
  const isLast = step === SLIDES.length - 1;

  if (stage === 'auth') {
    return (
      <AuthShell
        key="onboard-auth"
        panelTitle="Your entire"
        panelHighlight="One tap away."
        panelSubtitle="Access your design library, components, and profile from anywhere, synced across Web, iOS, and Android."
        onBack={() => setStage('slides')}
        hideClose={requireAuth}
        onClose={onComplete}
      >
        <SignInForm
          onExploreAsGuest={requireAuth ? undefined : onComplete}
          onSignedIn={onComplete}
        />
      </AuthShell>
    );
  }

  return (
    <motion.div
      ref={containerRef}
      key="onboard-slides"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Tressle"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="pendiv-no-overscroll fixed inset-0 z-[70] flex min-h-[100dvh] w-full flex-col justify-between overflow-hidden bg-[#000000] px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] text-white [color-scheme:dark] select-none"
    >
      {/* Clean non-glowing royal blue to pure black background gradient */}
      <div aria-hidden="true" className="pendiv-onboard-beam" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%]"
        style={{
          background:
            'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.72) 40%, #000000 84%)',
        }}
      />

      {/* Top Brand Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-[960px] items-center justify-between">
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={BOUNCY_SPRING}
          className="flex items-center"
        >
          <SnackdivLogo className="h-7 w-7 text-white" />
        </motion.div>

        {!requireAuth && (
          <motion.button
            type="button"
            onClick={onComplete}
            aria-label="Skip onboarding"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.9 }}
            transition={BOUNCY_SPRING}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-transparent text-white/85 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </motion.button>
        )}
      </header>

      {/* Center / Bottom Slide Copy with Cross-Platform Mouse & Touch Drag */}
      <div className="relative z-10 mx-auto mt-auto flex w-full max-w-[460px] flex-col items-center text-center">
        <motion.div
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.18}
          onDragEnd={handleSlideDragEnd}
          className="w-full cursor-grab active:cursor-grabbing"
        >
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={current.id}
              custom={direction}
              variants={SLIDE_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              className="flex flex-col items-center px-2"
            >
              <span className="mb-4 inline-flex items-center rounded-full border border-white/[0.18] bg-white/[0.08] px-4 py-1 text-[12px] font-medium text-white/95">
                {current.label}
              </span>

              <h1 className="max-w-[360px] text-[28px] font-bold leading-[1.14] tracking-[0.02em] text-white text-balance sm:text-[34px]">
                {current.title}
              </h1>

              <p className="mt-3.5 max-w-[340px] text-[14.5px] leading-[1.55] text-white/70">
                {current.subtitle}
              </p>
            </motion.div>
          </AnimatePresence>
        </motion.div>

        {/* Minimal Progress Indicator Bars */}
        <div
          className="mt-8 flex items-center justify-center gap-1.5"
          role="tablist"
          aria-label="Onboarding steps"
        >
          {SLIDES.map((s, idx) => {
            const active = idx === step;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Go to step ${idx + 1}: ${s.title}`}
                onClick={() => {
                  setDirection(idx > step ? 1 : -1);
                  setStep(idx);
                }}
                className="flex h-6 items-center px-0.5 cursor-pointer"
              >
                <span
                  className={`block h-[3px] rounded-full transition-all duration-200 ${
                    active ? 'w-7 bg-white' : 'w-2.5 bg-white/30'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Bottom Capsule Swipe-to-Right Control Track (Mouse + Touch) */}
        <motion.div
          ref={trackRef}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...BOUNCY_SPRING, delay: 0.06 }}
          className="relative mt-6 flex w-full max-w-[360px] items-center gap-2 rounded-full border border-white/[0.14] bg-[#0A0C10] p-1.5 overflow-hidden"
        >
          {/* Back arrow button */}
          <motion.button
            type="button"
            onClick={goPrev}
            disabled={step === 0}
            aria-label="Previous slide"
            whileHover={step > 0 ? { scale: 1.06 } : undefined}
            whileTap={step > 0 ? { scale: 0.9 } : undefined}
            transition={BOUNCY_SPRING}
            className={`relative z-20 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border transition-colors ${
              step > 0
                ? 'border-white/[0.16] bg-white/[0.08] text-white hover:bg-white/[0.14] cursor-pointer'
                : 'border-white/[0.08] bg-white/[0.03] text-white/30 cursor-not-allowed'
            }`}
          >
            <ArrowLeft className="h-[18px] w-[18px]" />
          </motion.button>

          {/* Swipe Track with Draggable White Circular Knob */}
          <div className="relative flex h-12 flex-1 items-center">
            <motion.button
              type="button"
              drag="x"
              dragConstraints={{ left: 0, right: 150 }}
              dragElastic={0.08}
              dragSnapToOrigin
              style={{ x: knobX }}
              onDragStart={() => {
                knobDraggedRef.current = false;
              }}
              onDragEnd={handleKnobDragEnd}
              onClick={() => {
                if (knobDraggedRef.current) return;
                goNext();
              }}
              aria-label={isLast ? 'Swipe right or tap to continue to sign in' : 'Swipe right or tap for next slide'}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              transition={BOUNCY_SPRING}
              className="relative z-20 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-[#050505] hover:bg-[#eef2ff] cursor-grab active:cursor-grabbing"
            >
              <ArrowRight className="h-5 w-5" strokeWidth={2.2} />
            </motion.button>

            <motion.button
              type="button"
              style={{ opacity: hintOpacity }}
              onClick={() => setStage('auth')}
              className="relative z-10 flex h-full flex-1 items-center justify-between pl-4 pr-3 text-[13.5px] font-medium text-white/70 transition-colors hover:text-white cursor-pointer whitespace-nowrap"
            >
              <span>{isLast ? 'Swipe to start' : 'Swipe or skip'}</span>
              <span aria-hidden="true" className="flex items-center -space-x-1.5 text-white/40">
                <ChevronRight className="h-3.5 w-3.5 pendiv-chevron-nudge" style={{ animationDelay: '0ms' }} />
                <ChevronRight className="h-3.5 w-3.5 pendiv-chevron-nudge" style={{ animationDelay: '180ms' }} />
                <ChevronRight className="h-3.5 w-3.5 pendiv-chevron-nudge" style={{ animationDelay: '360ms' }} />
              </span>
            </motion.button>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
