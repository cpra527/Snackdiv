export type NavSection = 'home' | 'vault' | 'categories' | 'analytics';

export type SidebarTab = 'folders' | 'tags';

export type FileTypeKey = 'react' | 'figma' | 'docs' | 'archive';

export type TimeframeKey = '7d' | '30d' | '90d';

export interface FolderNode {
  id: string;
  name: string;
  parentId: string | null;
}

export interface FileTypeDefinition {
  key: FileTypeKey;
  label: string;
  extensions: string[];
  description: string;
  sheetVariant: 'triple' | 'single' | 'double' | 'stacked';
}

export interface AuthorProfile {
  email: string;
  name: string;
  initial: string;
  accentBg: string;
}

export interface SnackFile {
  id: string;
  name: string;
  extension: string;
  folderId: string;
  fileType: FileTypeKey;
  authorEmail: string;
  authorName: string;
  sizeBytes: number;
  downloads: number;
  updatedAt: string;
  tags: string[];
  description: string;
  content: string;
  previewKind: 'bento' | 'modal' | 'nav' | 'tokens' | 'pricing' | 'command' | 'cards' | 'form';
}

export interface NewFileInput {
  name: string;
  folderId: string;
  fileType: FileTypeKey;
  authorEmail: string;
  tagsRaw: string;
  description: string;
  content: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof NewFileInput, string>>;
}

export interface TagCount {
  tag: string;
  count: number;
}

export interface CategoryStat {
  key: FileTypeKey;
  label: string;
  count: number;
  percentage: number;
  totalBytes: number;
  totalDownloads: number;
}

export interface ActivityPoint {
  label: string;
  uploads: number;
  downloads: number;
}
