interface TressleWordmarkProps {
  className?: string;
}

export function TressleWordmark({ className = 'h-6 w-auto' }: TressleWordmarkProps) {
  return (
    <img
      src="/assets/tressle-wordmark-white.png"
      alt="Tressle"
      draggable={false}
      className={`select-none object-contain ${className}`}
    />
  );
}
