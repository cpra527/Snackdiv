import { formatDateDividerLabel } from './formatters';

interface DateDividerProps {
  isoDate: string;
}

export function DateDivider({ isoDate }: DateDividerProps) {
  const label = formatDateDividerLabel(isoDate);
  if (!label) return null;
  return (
    <div className="my-4 flex items-center justify-center" role="separator" aria-label={label}>
      <span className="rounded-lg border border-white/[0.1] bg-[#000000] px-3 py-1 text-[11px] font-medium text-[#BDBDBD]">
        {label}
      </span>
    </div>
  );
}
