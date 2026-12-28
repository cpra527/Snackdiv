import type {
  CategoryStat,
  FileTypeDefinition,
  FileTypeKey,
  FolderNode,
  NewFileInput,
  SnackFile,
  TagCount,
  ValidationResult,
} from '../types/snackdiv';

/**
 * Collects the given folder ID plus all descendant folder IDs recursively.
 */
export function getDescendantFolderIds(folderId: string, folders: FolderNode[]): string[] {
  const result = new Set<string>([folderId]);
  let added = true;
  while (added) {
    added = false;
    for (const folder of folders) {
      if (folder.parentId && result.has(folder.parentId) && !result.has(folder.id)) {
        result.add(folder.id);
        added = true;
      }
    }
  }
  return Array.from(result);
}

/**
 * Computes item counts for each folder (including items inside nested child folders).
 */
export function computeFolderCounts(
  folders: FolderNode[],
  files: SnackFile[]
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const folder of folders) {
    const scopeIds = new Set(getDescendantFolderIds(folder.id, folders));
    counts[folder.id] = files.filter((file) => scopeIds.has(file.folderId)).length;
  }
  return counts;
}

/**
 * Computes sorted tag frequencies from the provided files list.
 */
export function computeTagCounts(files: SnackFile[]): TagCount[] {
  const map = new Map<string, number>();
  for (const file of files) {
    for (const rawTag of file.tags) {
      const tag = rawTag.trim().toLowerCase();
      if (!tag) continue;
      map.set(tag, (map.get(tag) ?? 0) + 1);
    }
  }
  return Array.from(map.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export interface FilterCriteria {
  folderId: string | null;
  activeTag: string | null;
  activeFileType: FileTypeKey | null;
  query: string;
}

/**
 * Filters files based on folder scope, selected tag, file type card, and search query.
 */
export function filterFiles(
  files: SnackFile[],
  folders: FolderNode[],
  criteria: FilterCriteria
): SnackFile[] {
  const folderScope = criteria.folderId
    ? new Set(getDescendantFolderIds(criteria.folderId, folders))
    : null;
  const normalizedQuery = criteria.query.trim().toLowerCase();
  const normalizedTag = criteria.activeTag ? criteria.activeTag.trim().toLowerCase() : null;

  return files
    .filter((file) => {
      if (folderScope && !folderScope.has(file.folderId)) return false;
      if (criteria.activeFileType && file.fileType !== criteria.activeFileType) return false;
      if (normalizedTag && !file.tags.some((t) => t.toLowerCase() === normalizedTag)) {
        return false;
      }
      if (normalizedQuery) {
        const haystack = [
          file.name,
          file.authorEmail,
          file.authorName,
          file.description,
          ...file.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

/**
 * Computes breakdown statistics across file types.
 */
export function computeCategoryStats(
  fileTypes: FileTypeDefinition[],
  files: SnackFile[]
): CategoryStat[] {
  const total = files.length;
  return fileTypes.map((type) => {
    const matching = files.filter((f) => f.fileType === type.key);
    const totalBytes = matching.reduce((sum, f) => sum + f.sizeBytes, 0);
    const totalDownloads = matching.reduce((sum, f) => sum + f.downloads, 0);
    return {
      key: type.key,
      label: type.label,
      count: matching.length,
      percentage: total === 0 ? 0 : Math.round((matching.length / total) * 100),
      totalBytes,
      totalDownloads,
    };
  });
}

/**
 * Formats byte sizes cleanly for table cells.
 */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Formats ISO dates concisely relative to a reference timestamp.
 */
export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Parses comma-separated tags into normalized unique lowercase tokens.
 */
export function parseTags(raw: string): string[] {
  const unique = new Set<string>();
  for (const part of raw.split(',')) {
    const clean = part.trim().toLowerCase().replace(/^#+/, '');
    if (clean) unique.add(clean);
  }
  return Array.from(unique).slice(0, 6);
}

/**
 * Infers file extension from filename or defaults based on selected file type.
 */
export function inferExtension(fileName: string, fileType: FileTypeKey): string {
  const parts = fileName.trim().split('.');
  if (parts.length > 1 && parts[parts.length - 1].length <= 6) {
    return parts[parts.length - 1].toLowerCase();
  }
  switch (fileType) {
    case 'react':
      return 'tsx';
    case 'figma':
      return 'fig';
    case 'docs':
      return 'pdf';
    case 'archive':
      return 'zip';
  }
}

/**
 * Validates new Snackdiv file creation form inputs.
 */
export function validateNewFileInput(input: NewFileInput): ValidationResult {
  const errors: ValidationResult['errors'] = {};
  const trimmedName = input.name.trim();
  const trimmedEmail = input.authorEmail.trim();

  if (!trimmedName) {
    errors.name = 'File name is required.';
  } else if (trimmedName.length < 3) {
    errors.name = 'File name must be at least 3 characters.';
  } else if (/\s{2,}/.test(trimmedName)) {
    errors.name = 'Avoid consecutive spaces in file names.';
  }

  if (!input.folderId) {
    errors.folderId = 'Select a destination folder.';
  }

  if (!trimmedEmail) {
    errors.authorEmail = 'Author email is required.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.authorEmail = 'Enter a valid email address.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Generates an inline display count string with proper pluralization.
 */
export function formatItemCount(count: number): string {
  return count === 1 ? '1 item' : `${count} items`;
}
