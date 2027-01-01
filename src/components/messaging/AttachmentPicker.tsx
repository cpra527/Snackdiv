import { useRef } from 'react';
import { Paperclip } from 'lucide-react';

const ACCEPTED_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'application/pdf',
  'application/zip',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
].join(',');

interface AttachmentPickerProps {
  disabled?: boolean;
  onFilesSelected: (files: File[]) => void;
}

export function AttachmentPicker({ disabled, onFilesSelected }: AttachmentPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPTED_TYPES}
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length > 0) {
            onFilesSelected(files);
          }
          e.target.value = '';
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        aria-label="Attach files or media"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#A1A1AA] transition hover:bg-white/[0.08] hover:text-white disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <Paperclip className="h-[18px] w-[18px]" />
      </button>
    </>
  );
}
