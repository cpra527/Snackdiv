import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import { requestNativePermissions } from '../../lib/nativePermissions';
import { sanitizeMediaOrHttpUrl } from '../../utils/profileSanitizer';

interface ImageUploadFieldProps {
  label: string;
  value: string | null | undefined;
  variant: 'avatar' | 'banner';
  helperText?: string;
  dimensionsHint?: string;
  aspectClass?: string;
  maxWidth?: number;
  maxHeight?: number;
  onUpload: (dataUrl: string) => Promise<{ ok: true; url: string } | { ok: false; error: string }>;
  onChangeUrl: (url: string | null) => void;
  onNotify?: (msg: string) => void;
}

const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const MAX_RAW_BYTES = 8 * 1024 * 1024;

function compressImageToDataUrl(file: File, maxWidth: number, maxHeight: number): Promise<string> {
  return new Promise((resolve, reject) => {
    // Keep animated GIFs intact if under 3.5MB
    if (file.type === 'image/gif' && file.size <= 3.5 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read image file.'));
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const outType = file.type === 'image/png' ? 'image/png' : 'image/webp';
        let dataUrl = canvas.toDataURL(outType, 0.86);
        // Fallback to jpeg if browser does not encode webp
        if (outType === 'image/webp' && !dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.86);
        }
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Could not decode selected image.'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

export function ImageUploadField({
  label,
  value,
  variant,
  helperText,
  dimensionsHint,
  aspectClass = 'aspect-[16/6]',
  maxWidth,
  maxHeight,
  onUpload,
  onChangeUrl,
  onNotify,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const safePreview = sanitizeMediaOrHttpUrl(value || '');

  const openImagePicker = async () => {
    const perm = await requestNativePermissions('media');
    if (!perm.granted) {
      const msg = 'Photos permission was denied. Enable Photos & Videos access in Android settings.';
      setError(msg);
      onNotify?.(msg);
      return;
    }
    inputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);

    if (!ALLOWED_TYPES.has(file.type)) {
      const msg = 'Please select a PNG, JPG, WebP, or GIF image.';
      setError(msg);
      return;
    }
    if (file.size > MAX_RAW_BYTES) {
      const msg = 'Image must be smaller than 8 MB.';
      setError(msg);
      return;
    }

    setUploading(true);
    try {
      const targetW = maxWidth ?? (variant === 'avatar' ? 512 : 1600);
      const targetH = maxHeight ?? (variant === 'avatar' ? 512 : 720);
      const dataUrl = await compressImageToDataUrl(file, targetW, targetH);
      const res = await onUpload(dataUrl);
      if (!res.ok) {
        setError(res.error);
        onNotify?.(res.error);
      } else {
        onChangeUrl(res.url);
        onNotify?.(`${label} uploaded`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed.';
      setError(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11.5px] font-medium text-[#A1A1AA]">{label}</label>
        {safePreview && (
          <button
            type="button"
            disabled={uploading}
            onClick={() => onChangeUrl(null)}
            className="inline-flex items-center gap-1 text-[11px] text-[#71717A] transition-colors hover:text-red-400"
          >
            <Trash2 className="h-3 w-3" />
            Remove
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={handleFileChange}
        className="hidden"
      />

      {variant === 'avatar' ? (
        <div className="flex items-center gap-3.5 rounded-lg border border-[#202020] bg-[#0A0A0A] p-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#202020] bg-[#090811]">
            {safePreview ? (
              <img src={safePreview} alt={label} className="h-full w-full object-cover" />
            ) : (
              <ImagePlus className="h-5 w-5 text-[#71717A]" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <button
              type="button"
              disabled={uploading}
              onClick={() => void openImagePicker()}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#202020] bg-[#090811] px-3 text-[12px] font-medium text-white transition-colors hover:border-[#343434] disabled:opacity-50"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Uploading…
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" />
                  {safePreview ? 'Change Picture' : 'Upload Picture'}
                </>
              )}
            </button>
            <p className="text-[10.5px] leading-relaxed text-[#71717A]">
              {dimensionsHint || helperText || 'Recommended: 512 × 512 px (1:1) · PNG, JPG, WebP, or GIF (max 8 MB)'}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="overflow-hidden rounded-lg border border-[#202020] bg-[#0A0A0A]">
            {safePreview ? (
              <div className={`relative ${aspectClass} w-full overflow-hidden bg-[#090811]`}>
                <img src={safePreview} alt={label} className="h-full w-full object-cover" />
                <div className="absolute inset-0 flex items-end justify-end bg-gradient-to-t from-black/70 via-transparent to-transparent p-2.5">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => void openImagePicker()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/20 bg-black/80 px-3 text-[12px] font-medium text-white backdrop-blur-sm transition-colors hover:bg-black disabled:opacity-50"
                  >
                    {uploading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Uploading…
                      </>
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5" />
                        Replace Banner
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={uploading}
                onClick={() => void openImagePicker()}
                className={`flex ${aspectClass} w-full flex-col items-center justify-center gap-1.5 px-4 text-center transition-colors hover:bg-[#111111] disabled:opacity-50`}
              >
                {uploading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[#2563EB]" />
                ) : (
                  <ImagePlus className="h-5 w-5 text-[#71717A]" />
                )}
                <span className="text-[12.5px] font-medium text-white">
                  {uploading ? 'Uploading banner…' : 'Upload Banner from Device'}
                </span>
                {helperText && (
                  <span className="text-[10.5px] text-[#71717A]">{helperText}</span>
                )}
              </button>
            )}
          </div>
          {dimensionsHint && (
            <p className="text-[10.5px] leading-relaxed text-[#71717A]">{dimensionsHint}</p>
          )}
        </div>
      )}

      {error && <p className="text-[11px] text-red-400">{error}</p>}
    </div>
  );
}
