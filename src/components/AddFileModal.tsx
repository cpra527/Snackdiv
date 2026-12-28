import { useState } from 'react';
import { X } from 'lucide-react';
import type { FileTypeDefinition, FileTypeKey, FolderNode, NewFileInput } from '../types/snackdiv';
import { validateNewFileInput } from '../utils/vaultLogic';

interface AddFileModalProps {
  open: boolean;
  folders: FolderNode[];
  fileTypes: FileTypeDefinition[];
  defaultFolderId: string;
  onClose: () => void;
  onCreate: (input: NewFileInput) => void;
}

export function AddFileModal({
  open,
  folders,
  fileTypes,
  defaultFolderId,
  onClose,
  onCreate,
}: AddFileModalProps) {
  const [name, setName] = useState('');
  const [folderId, setFolderId] = useState(defaultFolderId || folders[0]?.id || 'components');
  const [fileType, setFileType] = useState<FileTypeKey>('react');
  const [authorEmail, setAuthorEmail] = useState('mira.chen@snackdiv.io');
  const [tagsRaw, setTagsRaw] = useState('');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof NewFileInput, string>>>({});

  if (!open) return null;

  const resetAndClose = () => {
    setName('');
    setTagsRaw('');
    setDescription('');
    setContent('');
    setErrors({});
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: NewFileInput = {
      name,
      folderId,
      fileType,
      authorEmail,
      tagsRaw,
      description,
      content,
    };
    const result = validateNewFileInput(payload);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    onCreate(payload);
    resetAndClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-file-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) resetAndClose();
      }}
    >
      <div className="w-full max-w-[500px] overflow-hidden rounded-[20px] border border-white/[0.18] bg-white/[0.03] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.14] px-6 py-4">
          <h2 id="add-file-title" className="text-[16px] font-semibold text-white">
            Add New File
          </h2>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close modal"
            className="flex h-7 w-7 items-center justify-center rounded-md text-white/60 hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 px-6 py-5">
          <div>
            <label htmlFor="new-file-name" className="mb-1.5 block text-[12.5px] font-medium text-white/75">
              File name
            </label>
            <input
              id="new-file-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder="e.g. toast-banner.tsx"
              className={`h-9 w-full rounded-lg border bg-[#000000] px-3 text-[13.5px] text-white placeholder-white/40 focus:outline-none ${
                errors.name ? 'border-[#E53935]' : 'border-white/[0.18] focus:border-white/30'
              }`}
            />
            {errors.name && (
              <p className="mt-1 text-[12px] text-[#EF5350]" role="alert">
                {errors.name}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-file-folder" className="mb-1.5 block text-[12.5px] font-medium text-white/75">
                Folder
              </label>
              <select
                id="new-file-folder"
                value={folderId}
                onChange={(e) => setFolderId(e.target.value)}
                className="h-9 w-full rounded-lg border border-white/[0.18] bg-[#000000] px-3 text-[13.5px] text-white focus:border-white/30 focus:outline-none"
              >
                {folders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="new-file-type" className="mb-1.5 block text-[12.5px] font-medium text-white/75">
                File type
              </label>
              <select
                id="new-file-type"
                value={fileType}
                onChange={(e) => setFileType(e.target.value as FileTypeKey)}
                className="h-9 w-full rounded-lg border border-white/[0.18] bg-[#000000] px-3 text-[13.5px] text-white focus:border-white/30 focus:outline-none"
              >
                {fileTypes.map((type) => (
                  <option key={type.key} value={type.key}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="new-file-author" className="mb-1.5 block text-[12.5px] font-medium text-white/75">
                Author email
              </label>
              <input
                id="new-file-author"
                type="email"
                value={authorEmail}
                onChange={(e) => {
                  setAuthorEmail(e.target.value);
                  if (errors.authorEmail) {
                    setErrors((prev) => ({ ...prev, authorEmail: undefined }));
                  }
                }}
                placeholder="you@snackdiv.io"
                className={`h-9 w-full rounded-lg border bg-[#000000] px-3 text-[13.5px] text-white placeholder-white/40 focus:outline-none ${
                  errors.authorEmail ? 'border-[#E53935]' : 'border-white/[0.18] focus:border-white/30'
                }`}
              />
              {errors.authorEmail && (
                <p className="mt-1 text-[12px] text-[#EF5350]" role="alert">
                  {errors.authorEmail}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="new-file-tags" className="mb-1.5 block text-[12.5px] font-medium text-white/75">
                Tags (comma-separated)
              </label>
              <input
                id="new-file-tags"
                type="text"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="react, toast, dark-ui"
                className="h-9 w-full rounded-lg border border-white/[0.18] bg-[#000000] px-3 text-[13.5px] text-white placeholder-white/40 focus:border-white/30 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="new-file-desc" className="mb-1.5 block text-[12.5px] font-medium text-white/75">
              Description
            </label>
            <input
              id="new-file-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of this component or asset"
              className="h-9 w-full rounded-lg border border-white/[0.18] bg-[#000000] px-3 text-[13.5px] text-white placeholder-white/40 focus:border-white/30 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="new-file-content" className="mb-1.5 block text-[12.5px] font-medium text-white/75">
              Snippet or notes
            </label>
            <textarea
              id="new-file-content"
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="export function Example() { return <div />; }"
              className="w-full rounded-lg border border-white/[0.18] bg-[#000000] p-3 font-mono text-[12.5px] text-white placeholder-white/40 focus:border-white/30 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.14] pt-4">
            <button
              type="button"
              onClick={resetAndClose}
              className="rounded-lg border border-white/[0.18] bg-white/[0.03] px-4 py-2 text-[13px] font-medium text-white/90 hover:bg-white/[0.12] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-white px-4 py-2 text-[13px] font-medium text-black hover:opacity-90"
            >
              Save file
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
