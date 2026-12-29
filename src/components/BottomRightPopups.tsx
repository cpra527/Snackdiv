import { useEffect, useState } from 'react';
import { FileText, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CURRENT_LEGAL_UPDATE,
  CURRENT_PLATFORM_UPDATE,
} from '../data/platformUpdates';

const PLATFORM_SEEN_KEY = 'pendiv_seen_platform_updates_v1';
const LEGAL_SEEN_KEY = 'pendiv_seen_legal_updates_v1';
const PLATFORM_AUTO_CLOSE_SECONDS = 5;

function getSeenIds(storageKey: string): string[] {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function markIdSeen(storageKey: string, id: string): void {
  try {
    const existing = getSeenIds(storageKey);
    if (existing.includes(id)) return;
    window.localStorage.setItem(storageKey, JSON.stringify([...existing, id]));
  } catch {
    // Ignore storage quota errors
  }
}

interface BottomRightPopupsProps {
  toast: string | null;
  onOpenLegal: (tab: 'terms' | 'privacy' | 'cookies' | 'license') => void;
  onOpenUpdates: () => void;
}

export function BottomRightPopups({
  toast,
  onOpenLegal,
  onOpenUpdates,
}: BottomRightPopupsProps) {
  const [platformOpen, setPlatformOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return !getSeenIds(PLATFORM_SEEN_KEY).includes(CURRENT_PLATFORM_UPDATE.id);
  });
  const [secondsLeft, setSecondsLeft] = useState(PLATFORM_AUTO_CLOSE_SECONDS);

  const [legalOpen, setLegalOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return !getSeenIds(LEGAL_SEEN_KEY).includes(CURRENT_LEGAL_UPDATE.id);
  });

  // Persist that these update versions have been presented so refreshing never pops them up twice
  useEffect(() => {
    if (platformOpen) {
      markIdSeen(PLATFORM_SEEN_KEY, CURRENT_PLATFORM_UPDATE.id);
    }
  }, [platformOpen]);

  useEffect(() => {
    if (legalOpen) {
      markIdSeen(LEGAL_SEEN_KEY, CURRENT_LEGAL_UPDATE.id);
    }
  }, [legalOpen]);

  useEffect(() => {
    if (!platformOpen) return;

    const intervalId = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          setPlatformOpen(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [platformOpen]);

  const dismissLegalNotice = () => {
    markIdSeen(LEGAL_SEEN_KEY, CURRENT_LEGAL_UPDATE.id);
    setLegalOpen(false);
  };

  const dismissPlatformNotice = () => {
    markIdSeen(PLATFORM_SEEN_KEY, CURRENT_PLATFORM_UPDATE.id);
    setPlatformOpen(false);
  };

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-[65] flex w-[calc(100vw-2rem)] max-w-[368px] flex-col-reverse gap-2.5"
    >
      {/* Terms, Privacy & Cookie Policy Updates Pop-up (closable, show-once per version, no auto-close timer) */}
      <AnimatePresence>
        {legalOpen && (
          <motion.section
            key="legal-updates-popup"
            aria-label="Terms, Privacy, and Cookie Policy updates"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto rounded-xl border border-white/[0.16] bg-[#11131A] p-3.5 shadow-none"
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-[#6B9AFF] [animation:none]" />
                <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-white">
                  {CURRENT_LEGAL_UPDATE.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={dismissLegalNotice}
                aria-label="Close legal policy updates"
                className="-mr-1 -mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white/50 transition-colors hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-3.5 w-3.5 [animation:none]" />
              </button>
            </div>

            <p className="mt-1 text-[11.5px] text-white/50">
              Effective {CURRENT_LEGAL_UPDATE.effectiveDate}
            </p>
            <p className="mt-2 text-[12px] leading-relaxed text-[#D4D4D8]">
              {CURRENT_LEGAL_UPDATE.summary}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  dismissLegalNotice();
                  onOpenLegal('terms');
                }}
                className="inline-flex h-7 items-center justify-center rounded-md bg-[#1F5EFF] px-2.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#3271FF] whitespace-nowrap"
              >
                Terms
              </button>
              <button
                type="button"
                onClick={() => {
                  dismissLegalNotice();
                  onOpenLegal('privacy');
                }}
                className="inline-flex h-7 items-center justify-center rounded-md border border-white/[0.16] bg-white/[0.04] px-2.5 text-[11.5px] font-medium text-white/85 transition-colors hover:bg-white/[0.09] hover:text-white whitespace-nowrap"
              >
                Privacy
              </button>
              <button
                type="button"
                onClick={() => {
                  dismissLegalNotice();
                  onOpenLegal('cookies');
                }}
                className="inline-flex h-7 items-center justify-center rounded-md border border-white/[0.16] bg-white/[0.04] px-2.5 text-[11.5px] font-medium text-white/85 transition-colors hover:bg-white/[0.09] hover:text-white whitespace-nowrap"
              >
                Cookies
              </button>
              <button
                type="button"
                onClick={() => {
                  dismissLegalNotice();
                  onOpenLegal('license');
                }}
                className="inline-flex h-7 items-center justify-center rounded-md border border-white/[0.16] bg-white/[0.04] px-2.5 text-[11.5px] font-medium text-white/85 transition-colors hover:bg-white/[0.09] hover:text-white whitespace-nowrap"
              >
                License
              </button>
              <button
                type="button"
                onClick={dismissLegalNotice}
                className="ml-auto inline-flex h-7 items-center justify-center rounded-md px-2 text-[11.5px] font-medium text-white/55 transition-colors hover:text-white whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Platform Updates Pop-up (closable, show-once per version, 5-second auto-close timer) */}
      <AnimatePresence>
        {platformOpen && (
          <motion.section
            key="platform-updates-popup"
            aria-label="Platform updates"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto overflow-hidden rounded-xl border border-white/[0.16] bg-[#11131A] shadow-none"
          >
            <div className="p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 shrink-0 text-[#6B9AFF] [animation:none]" />
                  <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-white">
                    Platform updates
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="tabular-nums text-[11px] font-medium text-white/50">
                    Closes in {secondsLeft}s
                  </span>
                  <button
                    type="button"
                    onClick={dismissPlatformNotice}
                    aria-label="Close platform updates"
                    className="-mr-1 -mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white/50 transition-colors hover:bg-white/[0.08] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5 [animation:none]" />
                  </button>
                </div>
              </div>

              <ul className="mt-2.5 space-y-1.5 border-t border-white/[0.08] pt-2.5 text-[12px] leading-snug text-[#D4D4D8]">
                {CURRENT_PLATFORM_UPDATE.changes.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span aria-hidden="true" className="text-white/40">
                      -
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-2.5 flex items-center justify-between pt-0.5 text-[11.5px]">
                <span className="font-mono text-white/45 tabular-nums">
                  {CURRENT_PLATFORM_UPDATE.version} · {CURRENT_PLATFORM_UPDATE.date}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    dismissPlatformNotice();
                    onOpenUpdates();
                  }}
                  className="font-medium text-[#6B9AFF] hover:text-[#98B9FF] hover:underline whitespace-nowrap"
                >
                  Read in Docs
                </button>
              </div>
            </div>

            <div className="h-[2px] w-full bg-white/[0.08]">
              <div
                className="h-full w-full origin-left bg-[#3462FF] transition-transform duration-1000 ease-linear"
                style={{
                  transform: `scaleX(${Math.max(0, secondsLeft / PLATFORM_AUTO_CLOSE_SECONDS)})`,
                }}
              />
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Transient action toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="app-toast"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto rounded-xl border border-white/[0.2] bg-[#0B0D13] px-4 py-2.5 text-[12.5px] font-medium text-white shadow-none"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
