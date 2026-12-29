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
      src="/assets/aistudio/Untitled10_20261229172957_91905700.png"
      alt="Pendiv"
      draggable={false}
      className={`select-none object-contain transition-transform duration-200 ${
        darkInk ? 'invert mix-blend-multiply' : 'mix-blend-screen'
      } ${className}`}
    />
  );
}

