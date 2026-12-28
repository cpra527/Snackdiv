"use client";

import * as React from "react";
import { Lock } from "lucide-react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { cn } from "@/lib/utils";
import { usePrefersReducedMotion } from "@/components/ui/tree-nav-utils/use-typewriter";

export interface TreeNavItem {
  label: string;
  href: string;
  /** Small pill or numeric count after the label, e.g. "New" or "2". */
  badge?: string;
  /** Opens in a new tab. */
  external?: boolean;
  /** Optional leading icon node for sidebar integration. */
  icon?: React.ReactNode;
  /** Marks the destination as currently locked/empty while keeping it visible. */
  locked?: boolean;
  /** Accessible label override (e.g. "Patterns (empty)"). */
  ariaLabel?: string;
}

type LinkComponent =
  | "a"
  | React.ComponentType<
      React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
    >;

export interface TreeNavProps {
  items: TreeNavItem[];
  /** href of the current page; the marker and background rest on this row. */
  activeHref?: string;
  /** Slide the marker and background to the hovered row and spring back on leave. */
  followHover?: boolean;
  /** Element used for links, e.g. Next's Link. Defaults to a plain anchor. */
  linkComponent?: LinkComponent;
  onSelect?: (
    item: TreeNavItem,
    event: React.MouseEvent<HTMLAnchorElement>,
  ) => void;
  className?: string;
}

const ROW_H = 32;
const MARKER = 7;
/** Horizontal centre of the rail inside the 24px gutter. */
const RAIL_X = 10;

// Critically damped (no overshoot) with a ~0.22s response: tightened for hover
// highlights. Springs re-target from the live value and carry velocity, so
// sweeping the pointer down the list never stutters or snaps.
const GLIDE = { type: "spring", visualDuration: 0.22, bounce: 0 } as const;
const FADE = { duration: 0.14, ease: "easeOut" } as const;

export function TreeNav({
  items,
  activeHref,
  followHover = true,
  linkComponent: Link = "a",
  onSelect,
  className,
}: TreeNavProps) {
  const listRef = React.useRef<HTMLUListElement>(null);
  const rowRefs = React.useRef<(HTMLLIElement | null)[]>([]);
  const centersRef = React.useRef<number[]>([]);
  const hoveredRef = React.useRef<number | null>(null);
  const reduced = usePrefersReducedMotion();

  const activeIndex = items.findIndex((item) => item.href === activeHref);

  // Handlers and the measurer read these through refs so they never go stale
  // and never need to be re-created; the sync runs before the measure effect.
  const reducedRef = React.useRef(reduced);
  const activeRef = React.useRef(activeIndex);
  React.useLayoutEffect(() => {
    reducedRef.current = reduced;
    activeRef.current = activeIndex;
  });

  // Rail length is the only measurement that renders; everything that moves is
  // a motion value, so hovering never re-renders the list.
  const [end, setEnd] = React.useState(0);
  const [measured, setMeasured] = React.useState(false);

  const centerY = useMotionValue(0);
  const visibility = useMotionValue(0);
  const pillY = useTransform(centerY, (v) => v - ROW_H / 2);
  const markerY = useTransform(centerY, (v) => v - MARKER / 2);
  const accentScale = useTransform(centerY, (v) =>
    end > 0 ? Math.min(1, v / end) : 0,
  );

  const moveTo = React.useCallback(
    (index: number | null, immediate = false) => {
      const centers = centersRef.current;
      if (index === null || index < 0 || index >= centers.length) {
        animate(visibility, 0, FADE);
        return;
      }
      const target = centers[index];
      // Coming back from hidden: appear on the row instead of travelling from
      // wherever the marker was last parked.
      const jump = immediate || reducedRef.current || visibility.get() < 0.05;
      if (jump) centerY.jump(target);
      else animate(centerY, target, GLIDE);
      animate(visibility, 1, FADE);
    },
    [centerY, visibility],
  );

  React.useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      const next = rowRefs.current
        .slice(0, items.length)
        .map((el) => (el ? el.offsetTop + el.offsetHeight / 2 : 0));
      centersRef.current = next;
      setEnd(next.length > 0 ? next[next.length - 1] : 0);
      setMeasured(true);
      // A re-measure is a layout change, not motion: settle instantly.
      moveTo(hoveredRef.current ?? activeRef.current, true);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [items.length, moveTo]);

  // Route changes glide; a hover in progress keeps priority.
  React.useEffect(() => {
    if (hoveredRef.current === null) moveTo(activeIndex);
  }, [activeIndex, moveTo]);

  const enter = (index: number) => {
    if (!followHover) return;
    hoveredRef.current = index;
    moveTo(index);
  };

  const leave = () => {
    if (!followHover) return;
    hoveredRef.current = null;
    moveTo(activeRef.current);
  };

  return (
    <ul
      ref={listRef}
      className={cn("relative flex flex-col gap-0.5 ps-6", className)}
      onPointerLeave={leave}
    >
      {/* Tree rail with a dot terminal, an accent run that grows to the marked
          row, and the diamond marker. All motion is transform + opacity. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 start-0 w-5"
      >
        <span
          className="absolute top-0 w-px bg-neutral-200 dark:bg-white/[0.2]"
          style={{ insetInlineStart: RAIL_X - 0.5, height: end }}
        />
        <span
          className="absolute size-1 rounded-full bg-neutral-200 dark:bg-white/[0.35]"
          style={{ insetInlineStart: RAIL_X - 2, top: Math.max(0, end - 2) }}
        />
        <motion.span
          className="absolute top-0 w-px origin-top bg-neutral-900 will-change-transform dark:bg-gradient-to-b dark:from-[#3462FF] dark:to-[#6B97FF]"
          style={{
            insetInlineStart: RAIL_X - 0.5,
            height: end,
            scaleY: accentScale,
            opacity: visibility,
          }}
        />
        <motion.span
          className="absolute top-0 rounded-[1px] bg-neutral-900 will-change-transform dark:bg-[#6B97FF] dark:shadow-[0_0_8px_rgba(52,98,255,0.85)]"
          style={{
            insetInlineStart: RAIL_X - MARKER / 2,
            width: MARKER,
            height: MARKER,
            y: markerY,
            rotate: 45,
            opacity: visibility,
          }}
        />
      </span>

      {/* One shared background: rests on the active row, follows the pointer,
          springs back on leave. */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute end-0 start-6 top-0 rounded-lg bg-black/4 will-change-transform dark:border dark:border-[#3462FF]/25 dark:bg-white/[0.06]"
        style={{ height: ROW_H, y: pillY, opacity: visibility }}
      />

      {items.map((item, index) => {
        const isActive = index === activeIndex;
        return (
          <li
            key={item.href}
            ref={(el) => {
              rowRefs.current[index] = el;
            }}
            className="relative"
            onPointerEnter={() => enter(index)}
          >
            <Link
              href={item.href}
              target={item.external ? "_blank" : undefined}
              rel={item.external ? "noreferrer" : undefined}
              aria-current={isActive ? "page" : undefined}
              aria-label={item.ariaLabel}
              onClick={onSelect ? (event) => onSelect(item, event) : undefined}
              onFocus={() => enter(index)}
              onBlur={leave}
              className={cn(
                "group flex h-8 items-center justify-between gap-2 rounded-lg px-2.5 text-[13px] leading-5 antialiased transition-colors duration-150 ease-out",
                // Before the first measurement the pill has no position yet, so
                // the active row paints its own background for that one frame.
                isActive && !measured && "bg-black/4 dark:bg-white/[0.06]",
                isActive
                  ? "font-medium text-neutral-900 dark:text-white"
                  : item.locked
                  ? "font-normal text-neutral-500 hover:text-neutral-900 dark:text-white/45 dark:hover:text-white/75"
                  : "font-normal text-neutral-500 hover:text-neutral-900 dark:text-white/60 dark:hover:text-neutral-100",
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                {item.icon && (
                  <span
                    className={cn(
                      "flex shrink-0 items-center justify-center transition-colors",
                      isActive
                        ? "text-[#6B97FF]"
                        : item.locked
                        ? "text-white/45 group-hover:text-white/60"
                        : "text-white/45 group-hover:text-white/75",
                    )}
                  >
                    {item.icon}
                  </span>
                )}
                <span className="truncate">{item.label}</span>
              </span>
              {item.locked ? (
                <Lock
                  aria-hidden="true"
                  className="ml-1.5 h-3 w-3 shrink-0 text-white/45 group-hover:text-white/45"
                  strokeWidth={1.75}
                />
              ) : item.badge ? (
                <span className="inline-flex h-[18px] shrink-0 items-center rounded-[6px] bg-[#2b7fff]/10 px-[5px] font-mono text-[10.5px] font-medium leading-none tabular-nums text-[#1447e6] dark:bg-[#2b7fff]/[0.16] dark:text-[#8CB4FF]">
                  {item.badge}
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default TreeNav;
