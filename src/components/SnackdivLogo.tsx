import tressleIconWhite from '../assets/tressle-icon-white.png';

interface SnackdivLogoProps {
  className?: string;
  darkInk?: boolean;
}

export function SnackdivLogo({
  className = 'h-6 w-6',
  darkInk = false,
}: SnackdivLogoProps) {
  return (
    <img
      src={tressleIconWhite}
      alt="Tressle"
      draggable={false}
      onError={(e) => {
        if (!e.currentTarget.dataset.fallbackApplied) {
          e.currentTarget.dataset.fallbackApplied = '1';
          e.currentTarget.src = '/assets/tressle-icon-white.png';
        }
      }}
      className={`select-none object-contain ${
        darkInk ? 'invert' : ''
      } ${className}`}
    />
  );
}
