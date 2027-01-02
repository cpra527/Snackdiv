import { useState } from 'react';
import { X } from 'lucide-react';

const REASONS = [
  'Spam or scam',
  'Harassment or abuse',
  'Impersonation',
  'Unsafe link or media',
  'Other',
];

interface ReportModalProps {
  title: string;
  onSubmit: (reason: string, details: string) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

export function ReportModal({ title, onSubmit, onClose }: ReportModalProps) {
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    setSubmitting(true);
    const res = await onSubmit(reason, details.trim());
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Could not submit report.');
      return;
    }
    setDone(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-sm rounded-2xl bg-[#151515] text-white">
        <div className="flex items-center justify-between px-4 py-3.5">
          <h2 className="text-base font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#BDBDBD] hover:bg-[#242424] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {done ? (
          <div className="p-5 text-center">
            <p className="text-sm font-medium text-white">Report submitted</p>
            <p className="mt-1.5 text-xs text-[#BDBDBD]">
              Thank you. Our team will review this report shortly.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 min-h-[40px] rounded-xl bg-[#245BFF] px-5 text-xs font-medium text-[#FFFFFF]"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="space-y-4 p-4">
            {error && (
              <div className="rounded-xl bg-[#242424] px-3 py-2 text-xs text-[#E50045]">
                {error}
              </div>
            )}
            <div className="space-y-1.5">
              {REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(r)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium transition ${
                    reason === r
                      ? 'bg-[#E50045] text-[#FFFFFF]'
                      : 'bg-[#242424] text-[#BDBDBD] hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value.slice(0, 500))}
              placeholder="Optional context..."
              className="w-full resize-none rounded-xl bg-[#000000] px-3 py-2 text-xs text-white placeholder-[#BDBDBD] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] rounded-xl bg-[#242424] px-4 text-xs font-medium text-white hover:bg-[#383838]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit()}
                className="min-h-[40px] rounded-xl bg-[#E50045] px-4 text-xs font-medium text-[#FFFFFF] hover:bg-[#E50045]/90 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit report'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
