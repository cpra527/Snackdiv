import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { highlightCodeLine } from '../utils/libraryLogic';

interface CodeViewerProps {
  title?: string;
  language?: string;
  code: string;
  filename?: string;
  downloadLabel?: string;
  onDownload?: () => void;
}

export function CodeViewer({
  title = 'Source',
  language = 'tsx',
  code,
  filename = 'snippet.tsx',
  downloadLabel = 'Download',
  onDownload,
}: CodeViewerProps) {
  const [copied, setCopied] = useState(false);
  const lines = code.split('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    if (onDownload) {
      onDownload();
      return;
    }
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full min-w-0 overflow-hidden rounded-xl border border-white/[0.18] bg-[#000000]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.14] bg-white/[0.03] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="truncate text-[12.5px] font-medium text-white/90">{title}</span>
          <span className="shrink-0 text-[11px] font-medium text-white/45 uppercase">
            {language}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.18] bg-white/[0.03] px-2.5 py-1 text-[11.5px] font-medium text-white/90 transition-colors hover:border-white/[0.36] hover:text-white"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            aria-label={`${downloadLabel} ${filename}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.18] bg-white/[0.03] px-2.5 py-1 text-[11.5px] font-medium text-white/90 transition-colors hover:border-white/[0.36] hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{downloadLabel}</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto p-4 font-code-mono text-[12.5px] leading-[1.65]">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, i) => (
              <tr key={i}>
                <td className="w-8 select-none pr-4 text-right text-[11.5px] text-white/45 tabular-nums">
                  {i + 1}
                </td>
                <td
                  className="whitespace-pre text-white/90"
                  dangerouslySetInnerHTML={{ __html: highlightCodeLine(line) }}
                />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
