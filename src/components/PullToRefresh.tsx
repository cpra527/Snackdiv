import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

export const TRESSLE_PULL_EVENT = 'tressle:pull-state';
export const PULL_THRESHOLD_PX = 68;
const MAX_PULL_PX = 148;
const HOLD_PX = 68;
const MIN_SPIN_MS = 700;

export interface PullStateDetail {
  pullPx: number;
  refreshing: boolean;
  pulling: boolean;
  threshold: number;
}

function dispatchPullState(detail: PullStateDetail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<PullStateDetail>(TRESSLE_PULL_EVENT, { detail }));
}

interface PullToRefreshProps {
  /** Only enabled on bottom-navigation routes (Home, Chats, Profile). */
  enabled: boolean;
  onRefresh: () => Promise<void> | void;
  /** Shift wrapped page content down by pullPx (disable when outer shell shifts). */
  shiftContent?: boolean;
  className?: string;
  children: ReactNode;
}

export function PullToRefresh({
  enabled,
  onRefresh,
  shiftContent = true,
  className = '',
  children,
}: PullToRefreshProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const pullingRef = useRef(false);
  const pullPxRef = useRef(0);
  const refreshingRef = useRef(false);
  const wheelRawRef = useRef(0);
  const wheelResetTimerRef = useRef<number | null>(null);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  const [pullPx, setPullPx] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const emitState = useCallback(
    (nextPullPx: number, nextRefreshing: boolean, nextPulling: boolean) => {
      dispatchPullState({
        pullPx: nextPullPx,
        refreshing: nextRefreshing,
        pulling: nextPulling,
        threshold: PULL_THRESHOLD_PX,
      });
    },
    []
  );

  const setPull = useCallback(
    (value: number, draggingNow = pullingRef.current) => {
      pullPxRef.current = value;
      setPullPx(value);
      setIsDragging(draggingNow);
      emitState(value, refreshingRef.current, draggingNow);
    },
    [emitState]
  );

  const triggerRefresh = useCallback(async () => {
    if (refreshingRef.current) return;
    if (wheelResetTimerRef.current !== null) {
      window.clearTimeout(wheelResetTimerRef.current);
      wheelResetTimerRef.current = null;
    }
    wheelRawRef.current = 0;
    refreshingRef.current = true;
    pullingRef.current = false;
    setRefreshing(true);
    setIsDragging(false);
    pullPxRef.current = HOLD_PX;
    setPullPx(HOLD_PX);
    emitState(HOLD_PX, true, false);

    const started = Date.now();
    try {
      await onRefreshRef.current();
    } catch {
      // Keep UI resilient if offline
    }
    const elapsed = Date.now() - started;
    if (elapsed < MIN_SPIN_MS) {
      await new Promise((r) => window.setTimeout(r, MIN_SPIN_MS - elapsed));
    }

    refreshingRef.current = false;
    setRefreshing(false);
    pullPxRef.current = 0;
    setPullPx(0);
    emitState(0, false, false);
  }, [emitState]);

  useEffect(() => {
    if (!enabled) {
      startYRef.current = null;
      startXRef.current = null;
      pullingRef.current = false;
      wheelRawRef.current = 0;
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
        wheelResetTimerRef.current = null;
      }
      if (!refreshingRef.current) {
        pullPxRef.current = 0;
        setPullPx(0);
        setIsDragging(false);
        emitState(0, false, false);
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
        if (Math.abs(dx) > dy * 1.1) {
          startYRef.current = null;
          return;
        }
        pullingRef.current = true;
      }

      if (dy <= 0) {
        setPull(0, false);
        return;
      }

      const damped = Math.min(MAX_PULL_PX, Math.pow(dy, 0.88) * 1.12);
      setPull(damped, true);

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

      if (pullPxRef.current >= PULL_THRESHOLD_PX) {
        void triggerRefresh();
      } else {
        setPull(0, false);
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (refreshingRef.current) return;
      if (el.scrollTop > 1 && wheelRawRef.current <= 0) return;

      // User is pulling down at scroll top (deltaY < 0) or reversing while mid-pull
      if ((el.scrollTop <= 1 && e.deltaY < -1) || wheelRawRef.current > 0) {
        const nextRaw = Math.max(0, wheelRawRef.current - e.deltaY * 0.65);
        wheelRawRef.current = nextRaw;

        if (nextRaw > 1) {
          pullingRef.current = true;
          const damped = Math.min(MAX_PULL_PX, Math.pow(nextRaw, 0.88) * 1.12);
          setPull(damped, true);
          if (e.cancelable) e.preventDefault();

          if (wheelResetTimerRef.current !== null) {
            window.clearTimeout(wheelResetTimerRef.current);
          }
          wheelResetTimerRef.current = window.setTimeout(() => {
            wheelResetTimerRef.current = null;
            wheelRawRef.current = 0;
            pullingRef.current = false;
            if (pullPxRef.current >= PULL_THRESHOLD_PX) {
              void triggerRefresh();
            } else {
              setPull(0, false);
            }
          }, 170);
        } else {
          wheelRawRef.current = 0;
          pullingRef.current = false;
          setPull(0, false);
        }
      }
    };

    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', finishTouch, { passive: true });
    el.addEventListener('touchcancel', finishTouch, { passive: true });
    el.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', finishTouch);
      el.removeEventListener('touchcancel', finishTouch);
      el.removeEventListener('wheel', handleWheel);
      if (wheelResetTimerRef.current !== null) {
        window.clearTimeout(wheelResetTimerRef.current);
        wheelResetTimerRef.current = null;
      }
      if (!refreshingRef.current) {
        emitState(0, false, false);
      }
    };
  }, [enabled, emitState, setPull, triggerRefresh]);

  return (
    <div
      ref={containerRef}
      className={`relative ${enabled ? 'overscroll-y-contain' : ''} ${className}`}
    >
      <div
        className="flex min-h-full flex-col"
        style={{
          transform: shiftContent && pullPx > 0 ? `translate3d(0, ${pullPx}px, 0)` : 'none',
          transition: isDragging ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: pullPx > 0 ? 'transform' : 'auto',
        }}
      >
        {children}
      </div>
    </div>
  );
}
