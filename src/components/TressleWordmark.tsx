import tressleWordmarkWhite from '../assets/tressle-wordmark-white.png';

interface TressleWordmarkProps {
  className?: string;
}

export function TressleWordmark({ className = 'h-6 w-auto' }: TressleWordmarkProps) {
  return (
    <img
      src={tressleWordmarkWhite}
      alt="Tressle"
      draggable={false}
      onError={(e) => {
        if (!e.currentTarget.dataset.fallbackApplied) {
          e.currentTarget.dataset.fallbackApplied = '1';
          e.currentTarget.src = '/assets/tressle-wordmark-white.png';
        }
      }}
      className={`select-none object-contain ${className}`}
    />
  );
}
