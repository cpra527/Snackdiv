export type NavRoute =
  | 'overview'
  | 'explore'
  | 'components'
  | 'patterns'
  | 'blocks'
  | 'templates'
  | 'icons'
  | 'design-systems'
  | 'playground'
  | 'documentation'
  | 'workspace'
  | 'projects'
  | 'collections'
  | 'receipts'
  | 'community'
  | 'creators'
  | 'profile'
  | 'profile-studio'
  | 'settings'
  | 'terms'
  | 'privacy'
  | 'cookies'
  | 'license';

export type ResourceCategory =
  | 'components'
  | 'patterns'
  | 'blocks'
  | 'templates'
  | 'icons';

export type FrameworkOption = 'React' | 'Next.js' | 'Vue' | 'HTML/CSS' | 'SVG';
export type LanguageOption = 'TypeScript' | 'JavaScript' | 'HTML' | 'SVG';
export type StylingOption = 'Tailwind CSS' | 'CSS Variables' | 'CSS Modules';
export type LicenseOption = 'MIT' | 'Apache-2.0' | 'INTEC Pro';
export type TierOption = 'Free' | 'Premium';
export type AccessibilityLevel = 'WCAG AA' | 'WCAG AAA';
export type SortOption = 'popular' | 'recent' | 'name' | 'views';
export type PreviewViewport = 'desktop' | 'tablet' | 'mobile';
export type PreviewTheme = 'dark' | 'light';

export interface ResourcePropSpec {
  name: string;
  type: string;
  defaultValue: string;
  description: string;
}

export interface CreatorInfo {
  name: string;
  handle: string;
  role: string;
  initial: string;
  avatarBg: string;
}

export type PreviewWidgetKey =
  | 'button-group'
  | 'command-palette'
  | 'data-table'
  | 'modal-dialog'
  | 'tabs-bar'
  | 'toast-stack'
  | 'input-field'
  | 'dropdown-menu'
  | 'auth-flow'
  | 'onboarding-stepper'
  | 'empty-state'
  | 'checkout-summary'
  | 'hero-split'
  | 'pricing-matrix'
  | 'feature-bento'
  | 'footer-grid'
  | 'template-saas'
  | 'template-docs'
  | 'template-commerce'
  | 'icon-pack-folders'
  | 'icon-pack-ui'
  | 'icon-pack-empty';

export interface ResourceItem {
  id: string;
  title: string;
  slug: string;
  category: ResourceCategory;
  subcategory: string;
  description: string;
  longDescription: string;
  framework: FrameworkOption;
  language: LanguageOption;
  styling: StylingOption;
  license: LicenseOption;
  tier: TierOption;
  accessibility: AccessibilityLevel;
  responsive: boolean;
  version: string;
  updatedAt: string;
  views: number;
  downloads: number;
  creator: CreatorInfo;
  tags: string[];
  code: string;
  cssSnippet?: string;
  docsMarkdown: string;
  propsSpec: ResourcePropSpec[];
  previewWidget: PreviewWidgetKey;
  sandboxHtml?: string;
  price?: number;
  currency?: string;
}

export interface FilterState {
  search: string;
  category: ResourceCategory | 'all';
  framework: FrameworkOption | 'all';
  language: LanguageOption | 'all';
  styling: StylingOption | 'all';
  license: LicenseOption | 'all';
  tier: TierOption | 'all';
  accessibility: AccessibilityLevel | 'all';
  responsiveOnly: boolean;
  sort: SortOption;
}

export interface DesignSystemTokens {
  id: string;
  name: string;
  owner: string;
  description: string;
  version: string;
  updatedAt: string;
  colors: {
    canvas: string;
    surface: string;
    border: string;
    text: string;
    muted: string;
    primary: string;
    secondary: string;
  };
  typography: {
    fontFamily: string;
    baseSizePx: number;
    headingScale: number;
  };
  spacing: {
    baseUnitPx: number;
    containerPaddingPx: number;
  };
  shape: {
    radiusPx: number;
    shadowDepth: 'none' | 'subtle' | 'elevated';
  };
  defaultMode: 'dark' | 'light';
}

export interface ResourceCollection {
  id: string;
  name: string;
  description: string;
  accentColor: string;
  resourceIds: string[];
  updatedAt: string;
}

export interface WorkspaceProject {
  id: string;
  name: string;
  client: string;
  description: string;
  color: string;
  resourceIds: string[];
  updatedAt: string;
}

export type DocCategoryId =
  | 'introduction'
  | 'getting-started'
  | 'platform-guide'
  | 'tool-documentation'
  | 'ui-library'
  | 'development-guides'
  | 'customization'
  | 'integrations'
  | 'api-reference'
  | 'security-privacy'
  | 'troubleshooting'
  | 'faqs-support'
  | 'changelog';

export type DocStatus = 'draft' | 'published' | 'archived';

export type DocSourceType =
  | 'resource'
  | 'design-system'
  | 'experiment'
  | 'integration'
  | 'api'
  | 'platform'
  | 'security'
  | 'changelog'
  | 'manual';

export interface DocSectionBlock {
  id: string;
  heading: string;
  body: string;
  codeTitle?: string;
  codeLanguage?: string;
  code?: string;
}

export interface DocOptionRow {
  name: string;
  type: string;
  defaultValue: string;
  description: string;
}

export interface DocRevision {
  version: string;
  updatedAt: string;
  author: string;
  note: string;
  status: DocStatus;
}

export interface DocValidationResult {
  valid: boolean;
  issues: string[];
  checkedAt: string;
}

export interface DocArticle {
  id: string;
  slug: string;
  categoryId: DocCategoryId;
  /** Human-readable section title synchronized with categoryId */
  section: string;
  title: string;
  status: DocStatus;
  version: string;
  readTime: string;
  summary: string;
  usageInstructions: string;
  requirements: string[];
  supportedOptions: DocOptionRow[];
  limitations: string[];
  sections: DocSectionBlock[];
  codeTitle?: string;
  codeLanguage?: string;
  code?: string;
  sourceType: DocSourceType;
  sourceId?: string;
  sourceVersion?: string;
  author: string;
  approvedBy?: string;
  validation: DocValidationResult;
  revisions: DocRevision[];
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  archivedAt?: string;
  archivedReason?: string;
}

export interface CommunityPost {
  id: string;
  kind: 'Discussion' | 'Feature Request' | 'Showcase';
  title: string;
  body: string;
  author: CreatorInfo;
  createdAt: string;
  upvotes: number;
  comments: number;
  upvotedByMe?: boolean;
}

export interface PlaygroundExperiment {
  id: string;
  name: string;
  description: string;
  html: string;
  css: string;
  updatedAt: string;
}

export interface SubmitResourceInput {
  title: string;
  category: ResourceCategory;
  subcategory: string;
  description: string;
  framework: FrameworkOption;
  language: LanguageOption;
  styling: StylingOption;
  license: LicenseOption;
  tier: TierOption;
  tagsRaw: string;
  code: string;
  price?: number;
  currency?: string;
}

export type ReceiptKind = 'download' | 'purchase';
export type ReceiptStatus = 'completed' | 'refunded';
export type ReceiptFilterTab = 'all' | 'downloads' | 'purchases' | 'refunds';

export interface ReceiptRecord {
  id: string;
  receiptNumber: string;
  ownerId: string;
  kind: ReceiptKind;
  status: ReceiptStatus;
  /** Clearly false for free downloads so they are never confused with payment receipts */
  isPaymentReceipt: boolean;
  /** Server-verified idempotency key to prevent duplicate receipts on retries */
  idempotencyKey: string;
  /** Download reference or backend payment transaction ID */
  transactionId: string;
  issuedAt: string;
  resourceId: string;
  resourceName: string;
  resourceCategory: ResourceCategory | 'collection';
  resourceVersion: string;
  resourceLicense: string;
  /** Customer metadata (non-sensitive) */
  customerName: string;
  customerEmail: string;
  /** Purchase pricing details (omitted/zero for free downloads) */
  quantity: number;
  currency: string;
  originalPrice: number;
  discountAmount: number;
  discountCode?: string;
  taxAmount: number;
  feeAmount: number;
  totalPaid: number;
  /** Masked payment summary only (never raw card numbers or CVV) */
  paymentMethodBrand?: string;
  paymentLast4?: string;
  paymentStatus?: 'succeeded';
  /** Refund metadata preserving original purchase fields */
  refundedAt?: string;
  refundAmount?: number;
  refundReference?: string;
  refundReason?: string;
  verifiedByServer: boolean;
}

export interface AppSettings {
  defaultPreviewTheme: PreviewTheme;
  defaultFramework: FrameworkOption | 'all';
  accentPreset: 'violet' | 'blue' | 'zinc';
  compactCards: boolean;
  userName: string;
  userEmail: string;
  workspaceName: string;
}
