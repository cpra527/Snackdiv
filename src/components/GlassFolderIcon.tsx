import type { FileTypeDefinition } from '../types/snackdiv';

interface GlassFolderIconProps {
  variant: FileTypeDefinition['sheetVariant'];
  compact?: boolean;
}

/**
 * Flat dark folder illustration with angled document sheets (no gradients, no glows).
 */
export function GlassFolderIcon({ variant, compact = false }: GlassFolderIconProps) {
  const sizeClass = compact
    ? 'w-full max-w-[112px] aspect-[156/118]'
    : 'w-full max-w-[156px] aspect-[156/118]';

  return (
    <div
      className={`relative mx-auto select-none ${sizeClass}`}
      aria-hidden="true"
    >
      {/* Back folder body with rounded top-left tab */}
      <svg
        viewBox="0 0 156 118"
        className="absolute inset-0 h-full w-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M0.5 16C0.5 7.43959 7.43959 0.5 16 0.5H54.5C59.6 0.5 64.4 3.05 67.2 7.3L70 11.45C71.9 14.3 75.05 16 78.4 16H140C148.56 16 155.5 22.9396 155.5 31.5V102C155.5 110.56 148.56 117.5 140 117.5H16C7.43959 117.5 0.5 110.56 0.5 102V16Z"
          fill="#151515"
          stroke="rgba(255, 255, 255, 0.22)"
        />
      </svg>

      {/* Peeking white document sheets */}
      {variant === 'triple' && (
        <>
          <div className="glass-folder-sheet glass-folder-sheet-1 absolute left-[12%] top-[10%] h-[58%] w-[48%] -rotate-[6deg] rounded-[6px] bg-[#BDBDBD]" />
          <div className="glass-folder-sheet glass-folder-sheet-2 absolute left-[24%] top-[6%] h-[60%] w-[46%] -rotate-[1deg] rounded-[6px] bg-[#FFFFFF]" />
          <div className="glass-folder-sheet glass-folder-sheet-3 absolute right-[10%] top-[8%] h-[60%] w-[44%] rotate-[10deg] rounded-[6px] bg-[#FFFFFF]" />
        </>
      )}

      {variant === 'single' && (
        <div
          className="glass-folder-sheet glass-folder-sheet-2 absolute left-[31%] top-[6%] h-[64%] w-[43%] rounded-[4px] bg-[#FFFFFF]"
          style={{
            clipPath: 'polygon(0 0, 74% 0, 100% 24%, 100% 100%, 0 100%)',
          }}
        >
          <div
            className="absolute right-0 top-0 h-[24%] w-[26%] bg-[#BDBDBD]"
            style={{ clipPath: 'polygon(0 0, 0 100%, 100% 100%)' }}
          />
        </div>
      )}

      {variant === 'double' && (
        <>
          <div className="glass-folder-sheet glass-folder-sheet-1 absolute left-[14%] top-[8%] h-[60%] w-[48%] -rotate-[8deg] rounded-[6px] bg-[#BDBDBD]" />
          <div className="glass-folder-sheet glass-folder-sheet-3 absolute right-[13%] top-[9%] h-[60%] w-[48%] rotate-[7deg] rounded-[6px] bg-[#FFFFFF]" />
        </>
      )}

      {variant === 'stacked' && (
        <>
          <div className="glass-folder-sheet glass-folder-sheet-1 absolute left-[16%] top-[6%] h-[58%] w-[68%] rounded-[6px] bg-[#BDBDBD]" />
          <div className="glass-folder-sheet glass-folder-sheet-2 absolute left-[20%] top-[10%] h-[58%] w-[60%] rounded-[6px] bg-[#FFFFFF]" />
        </>
      )}

      {/* Flat front plate */}
      <div className="glass-folder-front absolute inset-x-0 bottom-0 h-[76%] rounded-[16px] border border-white/25">
        <span
          className={`absolute bottom-[16%] left-[12%] border-b border-white/30 pb-[1px] font-medium leading-none tracking-[-0.01em] text-white/45 ${
            compact ? 'text-[9px]' : 'text-[10px] sm:text-[12px]'
          }`}
        >
          Snackdiv
        </span>
      </div>
    </div>
  );
}
