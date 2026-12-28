import { useState } from 'react';
import { Check, Copy, Download, Plus, Trash2, X } from 'lucide-react';
import type { FolderNode, SnackFile } from '../types/snackdiv';
import { formatBytes, formatShortDate } from '../utils/vaultLogic';
import { AvatarBadge } from './AvatarBadge';

interface FilePreviewDrawerProps {
  file: SnackFile | null;
  folders: FolderNode[];
  onClose: () => void;
  onMoveFolder: (fileId: string, folderId: string) => void;
  onAddTag: (fileId: string, tag: string) => void;
  onRemoveTag: (fileId: string, tag: string) => void;
  onDownload: (file: SnackFile) => void;
  onDelete: (fileId: string) => void;
}

export function FilePreviewDrawer({
  file,
  folders,
  onClose,
  onMoveFolder,
  onAddTag,
  onRemoveTag,
  onDownload,
  onDelete,
}: FilePreviewDrawerProps) {
  const [copied, setCopied] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  if (!file) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleAddTagSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tagDraft.trim().toLowerCase().replace(/^#+/, '');
    if (!cleaned) return;
    onAddTag(file.id, cleaned);
    setTagDraft('');
  };

  return (
    <>
      <div
        aria-hidden="true"
        onClick={() => {
          setConfirmingDelete(false);
          onClose();
        }}
        className="fixed inset-0 z-30 bg-black/45 backdrop-blur-[1px]"
      />
      <aside
        aria-label="File inspector"
        className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[400px] flex-col border-l border-white/[0.18] bg-[#000000] shadow-2xl"
      >
      {/* Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/[0.14] px-5">
        <span className="truncate pr-3 font-mono text-[13.5px] font-medium text-white">
          {file.name}
        </span>
        <button
          type="button"
          onClick={() => {
            setConfirmingDelete(false);
            onClose();
          }}
          aria-label="Close inspector"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/60 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Inspector Content */}
      <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
        <div>
          <p className="text-[13.5px] leading-relaxed text-white/75">
            {file.description}
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onDownload(file)}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-white px-4 py-2 text-[13px] font-medium text-black transition-opacity hover:opacity-90 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2C2C32] bg-white/[0.03] px-3.5 py-2 text-[13px] font-medium text-white/90 transition-colors hover:border-white/[0.36] hover:text-white whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        {/* Metadata Table */}
        <dl className="divide-y divide-white/[0.12] border-y border-white/[0.14] text-[13px]">
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-white/60">Author</dt>
            <dd className="flex items-center gap-2 text-white/90">
              <AvatarBadge email={file.authorEmail} name={file.authorName} size="sm" />
              <span>{file.authorName}</span>
            </dd>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-white/60">Size</dt>
            <dd className="font-mono text-white/90 tabular-nums">{formatBytes(file.sizeBytes)}</dd>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-white/60">Downloads</dt>
            <dd className="font-mono text-white/90 tabular-nums">
              {file.downloads.toLocaleString('en-US')}
            </dd>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-white/60">Updated</dt>
            <dd className="text-white/90 tabular-nums">{formatShortDate(file.updatedAt)}</dd>
          </div>
        </dl>

        {/* Move Folder */}
        <div>
          <label
            htmlFor="inspector-folder-select"
            className="mb-1.5 block text-[12.5px] font-medium text-white/60"
          >
            Folder
          </label>
          <select
            id="inspector-folder-select"
            value={file.folderId}
            onChange={(e) => onMoveFolder(file.id, e.target.value)}
            className="h-9 w-full rounded-lg border border-white/[0.18] bg-white/[0.03] px-3 text-[13.5px] text-white/95 focus:border-white/30 focus:outline-none"
          >
            {folders.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
        </div>

        {/* Tags Editor */}
        <div>
          <div className="mb-2 text-[12.5px] font-medium text-white/60">Tags</div>
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {file.tags.length === 0 ? (
              <span className="text-[12.5px] text-white/45">No tags added</span>
            ) : (
              file.tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onRemoveTag(file.id, tag)}
                  aria-label={`Remove tag ${tag}`}
                  className="inline-flex items-center gap-1 rounded-md border border-white/[0.18] bg-white/[0.03] px-2 py-1 text-[12px] text-white/75 transition-colors hover:border-white/25 hover:text-white"
                >
                  <span>{tag}</span>
                  <X className="h-3 w-3 text-white/60" />
                </button>
              ))
            )}
          </div>
          <form onSubmit={handleAddTagSubmit} className="flex gap-2">
            <input
              type="text"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              placeholder="Add tag..."
              aria-label="New tag name"
              className="h-8 flex-1 rounded-lg border border-white/[0.18] bg-white/[0.03] px-2.5 text-[13px] text-white/95 placeholder-white/40 focus:border-white/30 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Add tag"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.18] bg-white/[0.03] text-white/75 transition-colors hover:bg-white/[0.12] hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>

        {/* Source Preview */}
        <div>
          <div className="mb-2 flex items-center justify-between text-[12.5px] font-medium text-white/60">
            <span>Preview</span>
            <span className="font-mono text-[11.5px] uppercase">{file.extension}</span>
          </div>
          <pre className="max-h-[260px] overflow-auto rounded-xl border border-white/[0.14] bg-[#000000] p-3.5 font-mono text-[12px] leading-relaxed text-white/90">
            <code>{file.content}</code>
          </pre>
        </div>

        {/* Inline Delete Confirmation */}
        <div className="border-t border-white/[0.14] pt-4">
          {confirmingDelete ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#3F1E1E] bg-[#1A0D0D] px-3 py-2.5">
              <span className="text-[12.5px] text-red-200">Delete this file?</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="text-[12px] text-white/60 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(file.id);
                    setConfirmingDelete(false);
                  }}
                  className="rounded-md bg-[#E53935] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-[#D32F2F]"
                >
                  Confirm
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="inline-flex items-center gap-1.5 text-[12.5px] text-white/60 transition-colors hover:text-[#EF5350]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete file</span>
            </button>
          )}
        </div>
      </div>
    </aside>
    </>
  );
}
