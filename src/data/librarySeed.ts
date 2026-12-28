import type {
  AppSettings,
  CommunityPost,
  DesignSystemTokens,
  DocArticle,
  PlaygroundExperiment,
  ReceiptRecord,
  ResourceCollection,
  ResourceItem,
  WorkspaceProject,
} from '../types/library';

/**
 * Snackdiv UI Library starts completely empty with zero preloaded resources,
 * fictional creators, sample projects, or fabricated activity.
 */
export const INITIAL_RESOURCES: ResourceItem[] = [];

export const INITIAL_DESIGN_SYSTEMS: DesignSystemTokens[] = [];

export const INITIAL_COLLECTIONS: ResourceCollection[] = [];

export const INITIAL_PROJECTS: WorkspaceProject[] = [];

export const INITIAL_DOCS: DocArticle[] = [];

export const INITIAL_COMMUNITY: CommunityPost[] = [];

export const INITIAL_EXPERIMENTS: PlaygroundExperiment[] = [];

export const INITIAL_RECEIPTS: ReceiptRecord[] = [];

export const INITIAL_SETTINGS: AppSettings = {
  defaultPreviewTheme: 'dark',
  defaultFramework: 'all',
  accentPreset: 'blue',
  compactCards: false,
  userName: '',
  userEmail: '',
  workspaceName: 'Snackdiv · INTEC',
};
