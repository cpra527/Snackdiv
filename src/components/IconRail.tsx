import { BarChart3, Database, Home, PieChart } from 'lucide-react';
import type { NavSection } from '../types/snackdiv';
import { SnackdivLogo } from './SnackdivLogo';

interface IconRailProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home overview', icon: Home },
  { id: 'vault', label: 'File vault', icon: Database },
  { id: 'categories', label: 'Category breakdown', icon: PieChart },
  { id: 'analytics', label: 'Usage analytics', icon: BarChart3 },
];

export function IconRail({ activeSection, onSelectSection }: IconRailProps) {
  return (
    <aside
      aria-label="Primary navigation"
      className="flex w-[48px] shrink-0 flex-col items-center border-r border-white/[0.14] bg-[#141414] sm:w-[58px]"
    >
      {/* Top logo slot aligned with header row */}
      <button
        type="button"
        onClick={() => onSelectSection('home')}
        aria-label="Go to Snackdiv home"
        className="flex h-14 w-full shrink-0 items-center justify-center border-b border-white/[0.14] text-white transition-opacity hover:opacity-80"
      >
        <SnackdivLogo className="h-[22px] w-[22px]" />
      </button>

      {/* Primary vertical navigation icons */}
      <nav className="flex w-full flex-col items-center gap-2.5 py-3.5">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeSection === id;
          return (
            <div key={id} className="relative flex w-full items-center justify-center">
              {/* Signature subtle crimson active notch along left rail edge */}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 h-5 w-[3.5px] rounded-r-full bg-[#E53935] shadow-[0_0_10px_rgba(229,57,53,0.65)]"
                />
              )}
              <button
                type="button"
                aria-label={label}
                aria-current={isActive ? 'page' : undefined}
                title={label}
                onClick={() => onSelectSection(id)}
                className={`flex h-10 w-10 items-center justify-center rounded-[11px] transition-colors ${
                  isActive
                    ? 'rail-active-btn text-white ring-1 ring-white/10'
                    : 'text-white/60 hover:bg-white/[0.04] hover:text-white/90'
                }`}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={1.65} />
              </button>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
