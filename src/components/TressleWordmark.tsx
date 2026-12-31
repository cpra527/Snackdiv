interface TressleWordmarkProps {
  className?: string;
}

export function TressleWordmark({ className = 'h-6 w-auto' }: TressleWordmarkProps) {
  return (
    <img
      src="/assets/aistudio/file_00000000b32c9211a4fb601d9e73dc55_c2fc0e74.png"
      alt="Tressle"
      draggable={false}
      className={`select-none object-contain ${className}`}
    />
  );
}
