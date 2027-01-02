import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { SnackdivLogo } from './SnackdivLogo';

interface PullToRefreshProps {
  /** Only enabled on bottom-navigation routes (Home, Chats, Profile). */
  enabled: boolean;
  onRefresh: () => Promise<void> | void;
  className?: string;
  children: ReactNode;
}

const THRESHOLD_PX = 64;
const MAX_PULL_PX = 128;
const HOLD_PX = 56;
const MIN_SPIN_MS = 650;

export function PullToRefresh({
  enabled,
  onRefresh,
  className = '',
  children,
}: PullToRefreshProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const pullingRef = useRef(false);
  const pullPxRef = useRef(0);
  const refreshingRef = useRef(false);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  const [pullPx, setPullPx] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const setPull = useCallback((value: number) => {
    pullPxRef.current = value;
    setPullPx(value);
  }, []);

  const triggerRefresh = useCallback(async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setRefreshing(true);
    setPull(HOLD_PX);
    const started = Date.now();
    try {
      await onRefreshRef.current();
    } catch {
      // Keep UI resilient even if refresh fails offline
    }
    const elapsed = Date.now() - started;
    if (elapsed < MIN_SPIN_MS) {
      await new Promise((r) => window.setTimeout(r, MIN_SPIN_MS - elapsed));
    }
    refreshingRef.current = false;
    setRefreshing(false);
    setPull(0);
  }, [setPull]);

  useEffect(() => {
    if (!enabled) {
      startYRef.current = null;
      startXRef.current = null;
      pullingRef.current = false;
      if (!refreshingRef.current) {
        setPull(0);
      }
      return;
    }

    const el = containerRef.current;
    if (!el) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current) return;
      if (e.touches.length !== 1) return;
      if (el.scrollTop > 1) {
        startYRef.current = null;
        return;
      }
      startYRef.current = e.touches[0].clientY;
      startXRef.current = e.touches[0].clientX;
      pullingRef.current = false;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (refreshingRef.current || startYRef.current === null || startXRef.current === null) {
        return;
      }
      const touch = e.touches[0];
      if (!touch) return;
      const dy = touch.clientY - startYRef.current;
      const dx = touch.clientX - startXRef.current;

      if (!pullingRef.current) {
        if (dy <= 4 || el.scrollTop > 1) {
          if (dy < -6) startYRef.current = null;
          return;
        }
        // Ignore mostly horizontal swipes
        if (Math.abs(dx) > dy * 1.1) {
          startYRef.current = null;
          return;
        }
        pullingRef.current = true;
      }

      if (dy <= 0) {
        setPull(0);
        return;
      }

      // Rubber-band damping so pulling feels tactile like Threads
      const damped = Math.min(MAX_PULL_PX, Math.pow(dy, 0.86) * 1.05);
      setPull(damped);

      if (e.cancelable) {
        e.preventDefault();
      }
    };

    const finishTouch = () => {
      if (!pullingRef.current) {
        startYRef.current = null;
        startXRef.current = null;
        return;
      }
      pullingRef.current = false;
      startYRef.current = null;
      startXRef.current = null;

      if (pullPxRef.current >= THRESHOLD_PX) {
        void triggerRefresh();
      } else {
        setPull(0);
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', finishTouch, { passive: true });
    el.addEventListener('touchcancel', finishTouch, { passive: true });

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', finishTouch);
      el.removeEventListener('touchcancel', finishTouch);
    };
  }, [enabled, setPull, triggerRefresh]);

  const progress = Math.min(1, pullPx / THRESHOLD_PX);
  const rotationDeg = pullPx * 4.2; // Rotates smoothly more the further the user pulls down
  const isPulling = pullPx > 0 || refreshing;
  const ready = pullPx >= THRESHOLD_PX || refreshing;

  return (
    <div
      ref={containerRef}
      className={`relative ${enabled ? 'overscroll-y-contain' : ''} ${className}`}
    >
      {/* Threads-style rotating Tressle logo reveal area */}
      <div
        aria-hidden={!refreshing}
        className="pointer-events-none flex w-full items-center justify-center overflow-hidden bg-black"
        style={{
          height: isPulling ? `${pullPx}px` : '0px',
          transition: pullingRef.current ? 'none' : 'height 240ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div
          className="flex h-9 w-9 items-center justify-center rounded-full border border-[#383838] bg-[#151515]"
          style={{
            opacity: refreshing ? 1 : Math.min(1, Math.max(0, progress * 1.15)),
            transform: refreshing ? 'scale(1)' : `scale(${0.65 + progress * 0.35})`,
            borderColor: ready ? '#FFFFFF' : '#383838',
            transition: pullingRef.current
              ? 'border-color 140ms ease'
              : 'opacity 200ms ease, transform 240ms cubic-bezier(0.22, 1, 0.36, 1), border-color 140ms ease',
          }}
        >
          <div
            className={refreshing ? 'animate-spin' : ''}
            style={
              refreshing
                ? undefined
                : {
                    transform: `rotate(${rotationDeg}deg)`,
                  }
            }
          >
            <SnackdivLogo className="h-5 w-5" />
          </div>
        </div>
      </div>

      {children}
    </div>
  );
}
