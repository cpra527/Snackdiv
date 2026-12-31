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
      src="/assets/aistudio/Untitled22_20261231164236_0f4c4078.png"
      alt="Tressle"
      draggable={false}
      className={`select-none object-contain ${
        darkInk ? 'invert' : ''
      } ${className}`}
    />
  );
}
