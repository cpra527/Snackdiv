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
      src="/assets/aistudio/file_0000000084d892118cde5533bb60fe18_88bdcfe2.png"
      alt="Tressle"
      draggable={false}
      className={`select-none object-contain ${
        darkInk ? 'invert' : ''
      } ${className}`}
    />
  );
}
