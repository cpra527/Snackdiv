import type {
  DesignSystemTokens,
  DocArticle,
  DocCategoryId,
  DocOptionRow,
  DocStatus,
  DocValidationResult,
  PlaygroundExperiment,
  ResourceItem,
} from '../types/library';
import { generateCssTokens, slugify } from './libraryLogic';

export interface DocCategoryMeta {
  id: DocCategoryId;
  order: number;
  label: string;
  description: string;
  emptyExplanation: string;
}

export const DOC_CATEGORIES: DocCategoryMeta[] = [
  {
    id: 'introduction',
    order: 1,
    label: 'Introduction',
    description: 'Platform overview, architecture principles, and capabilities across Tressle.',
    emptyExplanation:
      'Documentation for Introduction is not available yet and will appear automatically as corresponding platform capabilities are introduced.',
  },
  {
    id: 'getting-started',
    order: 2,
    label: 'Getting Started',
    description: 'Workspace setup, environment prerequisites, and first component workflow.',
    emptyExplanation:
      'Getting Started documentation is currently empty and will become available automatically as corresponding onboarding features are introduced.',
  },
  {
    id: 'platform-guide',
    order: 3,
    label: 'Platform Guide',
    description: 'Workspace navigation, collections, projects, receipts, and governance.',
    emptyExplanation:
      'Platform Guide documentation is not available yet and will unlock automatically as corresponding Tressle platform features are released.',
  },
  {
    id: 'tool-documentation',
    order: 4,
    label: 'Tool Documentation',
    description: 'Interactive Playground sandbox, live preview controls, and export utilities.',
    emptyExplanation:
      'Tool Documentation is currently empty and will become available automatically as Playground experiments and workspace tools are released.',
  },
  {
    id: 'ui-library',
    order: 5,
    label: 'UI Library',
    description: 'Component, pattern, block, template, and icon specifications.',
    emptyExplanation:
      'UI Library documentation is currently empty and will be generated automatically as components, patterns, blocks, templates, or icons are published.',
  },
  {
    id: 'development-guides',
    order: 6,
    label: 'Development Guides',
    description: 'Implementation patterns, TypeScript conventions, and accessibility standards.',
    emptyExplanation:
      'Development Guides are currently empty and will appear automatically as verified engineering guides are released.',
  },
  {
    id: 'customization',
    order: 7,
    label: 'Customization',
    description: 'Design system tokens, color palettes, typography scales, and CSS variables.',
    emptyExplanation:
      'Customization documentation is currently empty and will be generated automatically when a Design System token configuration is introduced.',
  },
  {
    id: 'integrations',
    order: 8,
    label: 'Integrations',
    description: 'Framework adapters, receipt printer integration, and external service bridges.',
    emptyExplanation:
      'Integrations documentation is currently empty and will become available automatically as Tressle integrations are activated and verified.',
  },
  {
    id: 'api-reference',
    order: 9,
    label: 'API Reference',
    description: 'REST endpoints, request schemas, authentication cookies, and error codes.',
    emptyExplanation:
      'API Reference is currently empty and will appear automatically as backend endpoints and API workflows are exercised and verified.',
  },
  {
    id: 'security-privacy',
    order: 10,
    label: 'Security & Privacy',
    description: 'Sandbox CSP isolation, CSRF checks, session signing, and data handling.',
    emptyExplanation:
      'Security & Privacy documentation is currently empty and will become available automatically as verified security specifications are released.',
  },
  {
    id: 'troubleshooting',
    order: 11,
    label: 'Troubleshooting',
    description: 'Diagnostics for build, styling, sandbox execution, and receipt verification.',
    emptyExplanation:
      'Troubleshooting documentation is currently empty and will appear automatically as diagnostic guides are introduced.',
  },
  {
    id: 'faqs-support',
    order: 12,
    label: 'FAQs & Support',
    description: 'Licensing answers, workspace storage behavior, and support procedures.',
    emptyExplanation:
      'FAQs & Support currently has no published entries and will populate automatically as verified support documentation is released.',
  },
  {
    id: 'changelog',
    order: 13,
    label: 'Changelog',
    description: 'Verified release history for added, updated, and archived Tressle capabilities.',
    emptyExplanation:
      'Changelog is currently empty and will update automatically as real Tressle features, resources, and integrations are added, updated, or removed.',
  },
];

const CATEGORY_MAP = new Map<DocCategoryId, DocCategoryMeta>(
  DOC_CATEGORIES.map((c) => [c.id, c])
);

export function getDocCategoryMeta(categoryId: DocCategoryId): DocCategoryMeta {
  return CATEGORY_MAP.get(categoryId) ?? DOC_CATEGORIES[0];
}

export interface DocCategoryAvailability {
  categoryId: DocCategoryId;
  accessible: boolean;
  publishedCount: number;
  draftCount: number;
  archivedCount: number;
  title: string;
  explanation: string;
}

/**
 * Only categories with at least one PUBLISHED article are accessible to readers.
 * Draft and archived articles keep the category locked while remaining visible.
 */
export function getDocCategoryAvailability(
  categoryId: DocCategoryId,
  docs: DocArticle[]
): DocCategoryAvailability {
  const meta = getDocCategoryMeta(categoryId);
  const inCat = docs.filter((d) => d.categoryId === categoryId);
  const publishedCount = inCat.filter((d) => d.status === 'published').length;
  const draftCount = inCat.filter((d) => d.status === 'draft').length;
  const archivedCount = inCat.filter((d) => d.status === 'archived').length;

  return {
    categoryId,
    accessible: publishedCount > 0,
    publishedCount,
    draftCount,
    archivedCount,
    title: meta.label,
    explanation: meta.emptyExplanation,
  };
}

const FORBIDDEN_PLACEHOLDER_PATTERNS = [
  /\blorem\s+ipsum\b/i,
  /\bTODO\b/,
  /\bTBD\b/,
  /\bcoming\s+soon\b/i,
  /\bplaceholder\s+text\b/i,
];

/**
 * Strictly validates documentation completeness and accuracy markers before publication.
 * Unverified or incomplete drafts cannot be published.
 */
export function validateDocArticle(
  article: Pick<
    DocArticle,
    | 'categoryId'
    | 'title'
    | 'summary'
    | 'usageInstructions'
    | 'requirements'
    | 'supportedOptions'
    | 'limitations'
    | 'sections'
    | 'code'
    | 'sourceType'
    | 'version'
  >
): DocValidationResult {
  const issues: string[] = [];

  if (!CATEGORY_MAP.has(article.categoryId)) {
    issues.push('Select one of the 13 valid Tressle documentation categories.');
  }
  if (!article.title || article.title.trim().length < 4) {
    issues.push('Article title must be at least 4 characters.');
  }
  if (!article.version || !/^v?\d+\.\d+\.\d+/.test(article.version.trim())) {
    issues.push('Version must follow semantic versioning (e.g. v1.0.0).');
  }
  if (!article.summary || article.summary.trim().length < 16) {
    issues.push('Summary must clearly explain the capability in at least 16 characters.');
  }
  if (!article.usageInstructions || article.usageInstructions.trim().length < 20) {
    issues.push('Usage instructions must describe actual implementation steps (20+ characters).');
  }
  const cleanReqs = article.requirements.map((r) => r.trim()).filter(Boolean);
  if (cleanReqs.length === 0) {
    issues.push('Specify at least one concrete requirement or prerequisite.');
  }
  const cleanLimits = article.limitations.map((l) => l.trim()).filter(Boolean);
  if (cleanLimits.length === 0) {
    issues.push('Document at least one known limitation or constraint.');
  }
  const validSections = article.sections.filter(
    (s) => s.heading.trim().length >= 2 && s.body.trim().length >= 10
  );
  if (validSections.length === 0) {
    issues.push('Include at least one detailed reference section.');
  }

  const requiresCodeOrOptions =
    article.sourceType !== 'changelog' && article.categoryId !== 'faqs-support';
  const hasCode = Boolean(article.code && article.code.trim().length >= 10);
  const hasOptions = article.supportedOptions.some((o) => o.name.trim().length > 0);
  if (requiresCodeOrOptions && !hasCode && !hasOptions) {
    issues.push('Provide a verified code example or supported options specification.');
  }

  const textCorpus = [
    article.title,
    article.summary,
    article.usageInstructions,
    ...cleanReqs,
    ...cleanLimits,
    ...article.sections.map((s) => `${s.heading} ${s.body}`),
  ].join('\n');

  for (const pattern of FORBIDDEN_PLACEHOLDER_PATTERNS) {
    if (pattern.test(textCorpus)) {
      issues.push('Remove unverified placeholder text (e.g. TODO, TBD, Lorem Ipsum) before publishing.');
      break;
    }
  }

  return {
    valid: issues.length === 0,
    issues,
    checkedAt: new Date().toISOString(),
  };
}

export function estimateReadTime(
  article: Pick<DocArticle, 'summary' | 'usageInstructions' | 'sections' | 'code'>
): string {
  const words = [
    article.summary,
    article.usageInstructions,
    ...article.sections.map((s) => `${s.heading} ${s.body}`),
    article.code ?? '',
  ]
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const mins = Math.max(1, Math.ceil(words / 180));
  return `${mins} min read`;
}

export interface DocTocEntry {
  id: string;
  label: string;
  level: 2 | 3;
}

export function extractDocToc(article: DocArticle): DocTocEntry[] {
  const entries: DocTocEntry[] = [
    { id: 'doc-usage', label: 'Usage Instructions', level: 2 },
    { id: 'doc-requirements', label: 'Requirements', level: 2 },
  ];

  if (article.supportedOptions.length > 0) {
    entries.push({ id: 'doc-options', label: 'Supported Options', level: 2 });
  }

  for (const sec of article.sections) {
    entries.push({
      id: `doc-sec-${sec.id}`,
      label: sec.heading,
      level: 2,
    });
  }

  if (article.code && article.code.trim()) {
    entries.push({ id: 'doc-example', label: article.codeTitle || 'Code Example', level: 2 });
  }

  entries.push({ id: 'doc-limitations', label: 'Limitations', level: 2 });
  return entries;
}

/**
 * Global search strictly returns PUBLISHED articles only.
 */
export function filterPublishedDocs(
  docs: DocArticle[],
  query: string,
  categoryId: DocCategoryId | 'all' = 'all'
): DocArticle[] {
  const q = query.trim().toLowerCase();
  return docs.filter((d) => {
    if (d.status !== 'published') return false;
    if (categoryId !== 'all' && d.categoryId !== categoryId) return false;
    if (!q) return true;
    const hay = [
      d.title,
      d.section,
      d.summary,
      d.usageInstructions,
      ...d.requirements,
      ...d.limitations,
      ...d.supportedOptions.map((o) => `${o.name} ${o.type} ${o.description}`),
      ...d.sections.map((s) => `${s.heading} ${s.body}`),
      d.code ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });
}

export function bumpSemver(version: string, kind: 'patch' | 'minor' = 'minor'): string {
  const cleaned = version.trim().replace(/^v/, '');
  const parts = cleaned.split('.').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n) || n < 0)) {
    return 'v1.1.0';
  }
  const [maj, min, patch] = parts;
  if (kind === 'minor') return `v${maj}.${min + 1}.0`;
  return `v${maj}.${min}.${patch + 1}`;
}

/**
 * Validates and publishes an automatically generated documentation article within Tressle's release workflow.
 * Articles failing validation remain held as 'draft' and never leak into public sections.
 */
export function publishValidatedDoc(
  article: DocArticle,
  approver = 'Automated Release Pipeline',
  noteOverride?: string,
  nowIso = new Date().toISOString()
): DocArticle {
  const validation = validateDocArticle(article);
  const readTime = estimateReadTime(article);

  if (!validation.valid) {
    return {
      ...article,
      status: 'draft',
      readTime,
      validation,
      updatedAt: nowIso,
      revisions: [
        {
          version: article.version,
          updatedAt: nowIso,
          author: approver,
          note: `Blocked by automated validation: ${validation.issues[0] ?? 'Incomplete fields.'}`,
          status: 'draft',
        },
        ...article.revisions,
      ],
    };
  }

  return {
    ...article,
    status: 'published',
    readTime,
    validation,
    approvedBy: approver,
    publishedAt: article.publishedAt ?? nowIso,
    updatedAt: nowIso,
    archivedAt: undefined,
    archivedReason: undefined,
    revisions: [
      {
        version: article.version,
        updatedAt: nowIso,
        author: approver,
        note: noteOverride ?? `Automatically validated and published (${article.version}).`,
        status: 'published',
      },
      ...article.revisions.filter((r) => r.status !== 'draft' || r.version !== article.version),
    ],
  };
}

/**
 * Automatically prepares a verified Draft doc strictly from a published ResourceItem's real data.
 */
export function prepareResourceDocDraft(
  resource: ResourceItem,
  nowIso = new Date().toISOString()
): DocArticle {
  const meta = getDocCategoryMeta('ui-library');
  const ext = resource.framework === 'SVG' ? 'svg' : resource.language === 'HTML' ? 'html' : 'tsx';
  const supportedOptions: DocOptionRow[] =
    resource.propsSpec.length > 0
      ? resource.propsSpec.map((p) => ({
          name: p.name,
          type: p.type,
          defaultValue: p.defaultValue,
          description: p.description,
        }))
      : [
          {
            name: 'tier',
            type: `'Free' | 'Premium'`,
            defaultValue: `'${resource.tier}'`,
            description:
              resource.tier === 'Premium'
                ? 'Requires a verified purchase receipt before source export.'
                : 'Freely downloadable with a verified download receipt.',
          },
          {
            name: 'responsive',
            type: 'boolean',
            defaultValue: String(resource.responsive),
            description: 'Indicates whether layout rules adapt across desktop and mobile viewports.',
          },
        ];

  const requirements = [
    `Framework: ${resource.framework}`,
    `Language: ${resource.language}`,
    `Styling: ${resource.styling}`,
    `License: ${resource.license}`,
    `Accessibility target: ${resource.accessibility}`,
  ];

  const limitations = [
    resource.propsSpec.length === 0
      ? 'No custom props schema was declared on submission; uses standard component or markup attributes.'
      : `Supports ${resource.propsSpec.length} declared prop(s); additional props are not documented unless added.`,
    resource.tier === 'Premium'
      ? `Premium asset (${resource.currency ?? 'USD'} ${resource.price ?? 29}): source download requires verified checkout completion.`
      : 'Free download generates a non-payment download receipt for audit tracking.',
    'Stored in your local Tressle workspace catalog; remote registry sync requires backend storage.',
  ];

  const usageInstructions = `Copy or download ${resource.title} (${resource.version}) into your ${resource.framework} project configured with ${resource.styling}. ${resource.docsMarkdown}`.trim();

  const sections = [
    {
      id: 'implementation',
      heading: 'Implementation Overview',
      body: `${resource.longDescription} Categorized under ${resource.category} (${resource.subcategory}) with ${resource.accessibility} target compliance.`,
    },
    {
      id: 'licensing',
      heading: 'Licensing & Distribution',
      body: `Distributed under the ${resource.license} license as a ${resource.tier} resource authored by ${resource.creator.name}.`,
    },
  ];

  const draftBase: DocArticle = {
    id: `doc-res-${resource.id}`,
    slug: `ui-library-${slugify(resource.title)}`,
    categoryId: 'ui-library',
    section: meta.label,
    title: resource.title,
    status: 'draft',
    version: resource.version,
    readTime: '2 min read',
    summary: resource.description,
    usageInstructions,
    requirements,
    supportedOptions,
    limitations,
    sections,
    codeTitle: `${resource.slug}.${ext}`,
    codeLanguage: ext,
    code: resource.code,
    sourceType: 'resource',
    sourceId: resource.id,
    sourceVersion: resource.version,
    author: resource.creator.name,
    validation: { valid: false, issues: [], checkedAt: nowIso },
    revisions: [
      {
        version: resource.version,
        updatedAt: nowIso,
        author: resource.creator.name,
        note: `Automatically prepared draft from published ${resource.category} resource.`,
        status: 'draft',
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  draftBase.readTime = estimateReadTime(draftBase);
  draftBase.validation = validateDocArticle(draftBase);
  return draftBase;
}

/**
 * Automatically prepares a verified Draft doc for a Design System's actual tokens.
 */
export function prepareDesignSystemDocDraft(
  ds: DesignSystemTokens,
  nowIso = new Date().toISOString()
): DocArticle {
  const meta = getDocCategoryMeta('customization');
  const css = generateCssTokens(ds);

  const draft: DocArticle = {
    id: `doc-ds-${ds.id}`,
    slug: `customization-${slugify(ds.name)}`,
    categoryId: 'customization',
    section: meta.label,
    title: `${ds.name} Design Tokens`,
    status: 'draft',
    version: ds.version,
    readTime: '2 min read',
    summary: ds.description || `Token specification for ${ds.name} including palette, typography, spacing, and radius variables.`,
    usageInstructions: `Import the generated CSS custom properties into your global stylesheet so components resolve --sd-* tokens consistently in ${ds.defaultMode} mode.`,
    requirements: [
      `Default mode: ${ds.defaultMode}`,
      `Primary font family: ${ds.typography.fontFamily}`,
      `Base font size: ${ds.typography.baseSizePx}px (heading scale ${ds.typography.headingScale}x)`,
      `CSS Custom Properties support in target browsers`,
    ],
    supportedOptions: [
      {
        name: '--sd-canvas',
        type: 'color',
        defaultValue: ds.colors.canvas,
        description: 'Primary page background color token.',
      },
      {
        name: '--sd-primary',
        type: 'color',
        defaultValue: ds.colors.primary,
        description: 'Primary interactive accent color token.',
      },
      {
        name: '--sd-secondary',
        type: 'color',
        defaultValue: ds.colors.secondary,
        description: 'Secondary highlight accent token.',
      },
      {
        name: '--sd-radius',
        type: 'length',
        defaultValue: `${ds.shape.radiusPx}px`,
        description: `Base surface border radius with ${ds.shape.shadowDepth} shadow depth.`,
      },
    ],
    limitations: [
      'Exported CSS variables assume manual dark/light surface alignment if overriding defaultMode.',
      'Changes made in the Design System Builder require documentation review before publishing updated values.',
    ],
    sections: [
      {
        id: 'tokens',
        heading: 'Token Structure',
        body: `Defines canvas (${ds.colors.canvas}), surface (${ds.colors.surface}), border (${ds.colors.border}), and spacing (${ds.spacing.containerPaddingPx}px container padding on a ${ds.spacing.baseUnitPx}px base grid).`,
      },
    ],
    codeTitle: `${slugify(ds.name)}-tokens.css`,
    codeLanguage: 'css',
    code: css,
    sourceType: 'design-system',
    sourceId: ds.id,
    sourceVersion: ds.version,
    author: ds.owner,
    validation: { valid: false, issues: [], checkedAt: nowIso },
    revisions: [
      {
        version: ds.version,
        updatedAt: nowIso,
        author: ds.owner,
        note: 'Automatically prepared draft from Design System tokens.',
        status: 'draft',
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  draft.readTime = estimateReadTime(draft);
  draft.validation = validateDocArticle(draft);
  return draft;
}

/**
 * Automatically prepares a verified Draft doc for a saved Playground experiment.
 */
export function prepareExperimentDocDraft(
  exp: PlaygroundExperiment,
  author: string,
  nowIso = new Date().toISOString()
): DocArticle {
  const meta = getDocCategoryMeta('tool-documentation');
  const combinedCode = `<!-- ${exp.name} -->\n${exp.html}\n\n<style>\n${exp.css}\n</style>`;

  const draft: DocArticle = {
    id: `doc-exp-${exp.id}`,
    slug: `tool-documentation-${slugify(exp.name)}`,
    categoryId: 'tool-documentation',
    section: meta.label,
    title: `Playground: ${exp.name}`,
    status: 'draft',
    version: 'v1.0.0',
    readTime: '2 min read',
    summary: exp.description || `Sandboxed HTML and CSS experiment created in the Tressle Playground.`,
    usageInstructions: `Open the Playground view and select "${exp.name}" to inspect or modify its isolated HTML and CSS inside the sandboxed iframe preview.`,
    requirements: [
      'Tressle Playground sandboxed iframe runtime',
      'Inline HTML and CSS only (no external script or network imports)',
    ],
    supportedOptions: [
      {
        name: 'sandbox',
        type: 'string',
        defaultValue: 'allow-scripts',
        description: 'Iframe isolation attribute preventing host DOM and storage access.',
      },
      {
        name: 'viewport',
        type: `'desktop' | 'tablet' | 'mobile'`,
        defaultValue: 'desktop',
        description: 'Responsive preview width frame inside Playground.',
      },
    ],
    limitations: [
      'Content-Security-Policy restricts external network fetches, styles, and scripts inside the sandbox.',
      'Playground experiments execute HTML/CSS directly rather than bundling React TSX modules.',
    ],
    sections: [
      {
        id: 'sandbox-security',
        heading: 'Sandbox Execution Boundary',
        body: 'The Playground constructs an isolated srcDoc document with strict Content-Security-Policy headers (default-src none; style-src unsafe-inline; script-src unsafe-inline; img-src data:).',
      },
    ],
    codeTitle: `${slugify(exp.name)}.html`,
    codeLanguage: 'html',
    code: combinedCode,
    sourceType: 'experiment',
    sourceId: exp.id,
    sourceVersion: 'v1.0.0',
    author: author.trim() || 'Workspace Owner',
    validation: { valid: false, issues: [], checkedAt: nowIso },
    revisions: [
      {
        version: 'v1.0.0',
        updatedAt: nowIso,
        author: author.trim() || 'Workspace Owner',
        note: 'Automatically prepared draft from saved Playground experiment.',
        status: 'draft',
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  draft.readTime = estimateReadTime(draft);
  draft.validation = validateDocArticle(draft);
  return draft;
}

/**
 * Prepares a verified Draft documenting Tressle's actually implemented Receipt API in server.ts.
 */
export function prepareReceiptApiDocDraft(
  author: string,
  nowIso = new Date().toISOString()
): DocArticle {
  const meta = getDocCategoryMeta('api-reference');
  const draft: DocArticle = {
    id: 'doc-api-receipts',
    slug: 'api-reference-receipt-endpoints',
    categoryId: 'api-reference',
    section: meta.label,
    title: 'Receipts API Reference',
    status: 'draft',
    version: 'v1.0.0',
    readTime: '3 min read',
    summary:
      'Server endpoints for listing session-scoped receipts, issuing download or verified purchase receipts, and processing refunds.',
    usageInstructions:
      'Send requests with credentials: "include" and the X-Requested-With: Pendiv header so HMAC-signed HttpOnly session cookies and CSRF origin checks succeed.',
    requirements: [
      'Tressle Express server running on port 3000 (server.ts)',
      'HttpOnly partitioned sdv_session cookie (issued automatically on first request)',
      'X-Requested-With: Pendiv header or same-host Origin header for state-changing POST/DELETE calls',
    ],
    supportedOptions: [
      {
        name: 'GET /api/session',
        type: 'endpoint',
        defaultValue: '200 OK',
        description: 'Verifies or initializes the HMAC-signed HttpOnly sdv_session cookie.',
      },
      {
        name: 'GET /api/receipts',
        type: 'endpoint',
        defaultValue: '200 OK',
        description: 'Returns receipts belonging to the authenticated session owner.',
      },
      {
        name: 'POST /api/receipts/download',
        type: 'endpoint',
        defaultValue: '201 Created',
        description: 'Issues an idempotent non-payment download receipt for free resources.',
      },
      {
        name: 'POST /api/receipts/purchase',
        type: 'endpoint',
        defaultValue: '201 Created',
        description: 'Issues a purchase receipt only when paymentStatus equals succeeded.',
      },
      {
        name: 'POST /api/receipts/:id/refund',
        type: 'endpoint',
        defaultValue: '200 OK',
        description: 'Marks an eligible payment receipt as refunded while preserving original totals.',
      },
    ],
    limitations: [
      'Receipts are scoped to the active sdv_session cookie and stored in local JSON persistence (data/receipts.json).',
      'Full card numbers and CVV fields are rejected with HTTP 400; only masked last-4 digits are accepted.',
      'Purchase receipts cannot be created when paymentStatus is failed, cancelled, or pending.',
    ],
    sections: [
      {
        id: 'endpoints',
        heading: 'Endpoint Contracts',
        body: 'POST /api/receipts/purchase enforces server-side pricing calculations (8% tax and discount codes), idempotency keys, and payment status verification before writing a record.',
      },
    ],
    codeTitle: 'issue-download-receipt.ts',
    codeLanguage: 'ts',
    code: `const res = await fetch('/api/receipts/download', {
  method: 'POST',
  credentials: 'include',
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'Pendiv',
  },
  body: JSON.stringify({
    resourceId: 'res-example',
    resourceName: 'Command Bar',
    resourceCategory: 'components',
    resourceVersion: 'v1.0.0',
    resourceLicense: 'MIT',
    idempotencyKey: crypto.randomUUID(),
  }),
});`,
    sourceType: 'api',
    sourceId: 'api-receipts-v1',
    sourceVersion: 'v1.0.0',
    author: author.trim() || 'Workspace Owner',
    validation: { valid: false, issues: [], checkedAt: nowIso },
    revisions: [
      {
        version: 'v1.0.0',
        updatedAt: nowIso,
        author: author.trim() || 'Workspace Owner',
        note: 'Prepared API Reference draft matching server.ts receipt routes.',
        status: 'draft',
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  draft.readTime = estimateReadTime(draft);
  draft.validation = validateDocArticle(draft);
  return draft;
}

/**
 * Prepares a verified Changelog draft from an actual platform/library event.
 */
export function prepareChangelogDraft(params: {
  action: 'added' | 'updated' | 'archived';
  subjectTitle: string;
  subjectType: string;
  version: string;
  author: string;
  details: string;
  sourceId?: string;
  nowIso?: string;
}): DocArticle {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const meta = getDocCategoryMeta('changelog');
  const verb =
    params.action === 'added' ? 'Added' : params.action === 'updated' ? 'Updated' : 'Archived';

  const draft: DocArticle = {
    id: `doc-chg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    slug: `changelog-${slugify(`${verb}-${params.subjectTitle}-${params.version}`)}`,
    categoryId: 'changelog',
    section: meta.label,
    title: `${verb}: ${params.subjectTitle} (${params.version})`,
    status: 'draft',
    version: params.version,
    readTime: '1 min read',
    summary: `${verb} ${params.subjectType} "${params.subjectTitle}" at version ${params.version}.`,
    usageInstructions: `Published automatically into Changelog when ${params.subjectType} "${params.subjectTitle}" reached version ${params.version}.`,
    requirements: [`Verified workspace release event: ${params.subjectType} ${params.action}`],
    supportedOptions: [],
    limitations: [
      'Changelog entries reflect verified Tressle workspace releases, updates, and removals.',
    ],
    sections: [
      {
        id: 'release-notes',
        heading: 'Release Summary',
        body: params.details,
      },
    ],
    sourceType: 'changelog',
    sourceId: params.sourceId,
    sourceVersion: params.version,
    author: params.author.trim() || 'Workspace Owner',
    validation: { valid: false, issues: [], checkedAt: nowIso },
    revisions: [
      {
        version: params.version,
        updatedAt: nowIso,
        author: params.author.trim() || 'Workspace Owner',
        note: `${verb} ${params.subjectTitle}.`,
        status: 'draft',
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  draft.readTime = estimateReadTime(draft);
  draft.validation = validateDocArticle(draft);
  return draft;
}

/**
 * Automatically prepares a verified Integration doc for Tressle's Thermal Receipt Printer workflow.
 */
export function prepareReceiptPrinterIntegrationDocDraft(
  author: string,
  nowIso = new Date().toISOString()
): DocArticle {
  const meta = getDocCategoryMeta('integrations');
  const draft: DocArticle = {
    id: 'doc-integration-receipt-printer',
    slug: 'integrations-receipt-printer',
    categoryId: 'integrations',
    section: meta.label,
    title: 'Thermal Receipt Printer Integration',
    status: 'draft',
    version: 'v1.0.0',
    readTime: '2 min read',
    summary:
      'Interactive thermal-paper receipt printer integration with animated printing, tear-off interaction, PDF export, and non-payment vs payment receipt separation.',
    usageInstructions:
      'Invoke a free resource download or complete a verified Premium purchase in Tressle. The ReceiptModal renders ReceiptPrinter with server-issued receipt metadata, allowing animated feed/tear-off, browser printing, and jsPDF export.',
    requirements: [
      'Verified ReceiptRecord returned by /api/receipts/download or /api/receipts/purchase',
      'React Bits Pro Receipt Printer component installed via shadcn CLI with server-side REACTBITS_LICENSE_KEY',
      'jsPDF client library for downloadable PDF receipt archives',
    ],
    supportedOptions: [
      {
        name: 'receipt',
        type: 'ReceiptRecord',
        defaultValue: 'required',
        description: 'Server-verified download or purchase record rendered onto thermal paper.',
      },
      {
        name: 'isPaymentReceipt',
        type: 'boolean',
        defaultValue: 'false | true',
        description: 'Distinguishes non-payment download receipts from paid purchase receipts.',
      },
      {
        name: 'onRequestRefund',
        type: '(id: string, reason: string) => void',
        defaultValue: 'optional',
        description: 'Allows verified purchase receipts to trigger server-side refund recording.',
      },
    ],
    limitations: [
      'Free download receipts cannot be refunded and always display a $0.00 non-payment notice.',
      'REACTBITS_LICENSE_KEY is strictly build/CLI-time only and is never bundled into client assets.',
    ],
    sections: [
      {
        id: 'printer-interaction',
        heading: 'Thermal Feed & Tear-Off Behavior',
        body: 'The receipt sheet slides upward through a realistic thermal slot with serrated paper edges, respecting prefers-reduced-motion user accessibility preferences.',
      },
    ],
    codeTitle: 'ReceiptModalUsage.tsx',
    codeLanguage: 'tsx',
    code: `<ReceiptModal
  receipt={activeReceipt}
  onClose={() => setActiveReceipt(null)}
  onRequestRefund={handleRequestRefund}
/>`,
    sourceType: 'integration',
    sourceId: 'integration-receipt-printer-v1',
    sourceVersion: 'v1.0.0',
    author: author.trim() || 'Workspace Owner',
    validation: { valid: false, issues: [], checkedAt: nowIso },
    revisions: [
      {
        version: 'v1.0.0',
        updatedAt: nowIso,
        author: author.trim() || 'Workspace Owner',
        note: 'Automatically generated documentation for ReceiptPrinter integration.',
        status: 'draft',
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  draft.readTime = estimateReadTime(draft);
  draft.validation = validateDocArticle(draft);
  return draft;
}

/**
 * Reconciles linked documentation when a source resource is updated.
 * Automatically re-validates and updates published documentation (or holds as draft if validation fails)
 * and publishes a verified Changelog entry.
 */
export function reconcileDocsOnResourceUpdate(
  docs: DocArticle[],
  updated: ResourceItem,
  nowIso = new Date().toISOString()
): DocArticle[] {
  const prepared = prepareResourceDocDraft(updated, nowIso);
  let matched = false;
  const nextDocs = docs.map((doc) => {
    if (doc.sourceType === 'resource' && doc.sourceId === updated.id && doc.status !== 'archived') {
      matched = true;
      const mergedBase: DocArticle = {
        ...doc,
        title: prepared.title,
        version: updated.version,
        summary: prepared.summary,
        usageInstructions: prepared.usageInstructions,
        requirements: prepared.requirements,
        supportedOptions: prepared.supportedOptions,
        limitations: prepared.limitations,
        sections: prepared.sections,
        codeTitle: prepared.codeTitle,
        codeLanguage: prepared.codeLanguage,
        code: prepared.code,
        sourceVersion: updated.version,
        updatedAt: nowIso,
      };
      return publishValidatedDoc(
        mergedBase,
        updated.creator.name,
        `Feature updated to ${updated.version}; documentation automatically validated and updated.`,
        nowIso
      );
    }
    return doc;
  });

  if (!matched) {
    nextDocs.unshift(
      publishValidatedDoc(
        prepared,
        updated.creator.name,
        `Automatically generated and validated at ${updated.version}.`,
        nowIso
      )
    );
  }

  const changelogEntry = publishValidatedDoc(
    prepareChangelogDraft({
      action: 'updated',
      subjectTitle: updated.title,
      subjectType: updated.category,
      version: updated.version,
      author: updated.creator.name,
      details: `Updated ${updated.title} (${updated.framework}, ${updated.styling}) to ${updated.version}. Associated UI Library documentation was automatically synchronized and validated.`,
      sourceId: updated.id,
      nowIso,
    }),
    'Automated Release Pipeline',
    `Recorded ${updated.version} update for ${updated.title}.`,
    nowIso
  );

  return [changelogEntry, ...nextDocs];
}

/**
 * Reconciles linked Customization documentation when a Design System token set is updated.
 */
export function reconcileDocsOnDesignSystemUpdate(
  docs: DocArticle[],
  updated: DesignSystemTokens,
  nowIso = new Date().toISOString()
): DocArticle[] {
  const prepared = prepareDesignSystemDocDraft(updated, nowIso);
  let matched = false;
  const nextDocs = docs.map((doc) => {
    if (
      doc.sourceType === 'design-system' &&
      doc.sourceId === updated.id &&
      doc.status !== 'archived'
    ) {
      matched = true;
      return publishValidatedDoc(
        {
          ...prepared,
          id: doc.id,
          createdAt: doc.createdAt,
          publishedAt: doc.publishedAt,
          revisions: doc.revisions,
        },
        updated.owner,
        `Design tokens updated (${updated.version}); documentation automatically synchronized.`,
        nowIso
      );
    }
    return doc;
  });

  if (!matched) {
    nextDocs.unshift(
      publishValidatedDoc(
        prepared,
        updated.owner,
        `Automatically generated and validated token specification.`,
        nowIso
      )
    );
  }

  const changelogEntry = publishValidatedDoc(
    prepareChangelogDraft({
      action: 'updated',
      subjectTitle: updated.name,
      subjectType: 'design-system',
      version: updated.version,
      author: updated.owner,
      details: `Updated design system "${updated.name}" tokens (${updated.colors.primary} primary, ${updated.typography.fontFamily}, ${updated.defaultMode} mode).`,
      sourceId: updated.id,
      nowIso,
    }),
    'Automated Release Pipeline',
    `Recorded design token update for ${updated.name}.`,
    nowIso
  );

  return [changelogEntry, ...nextDocs];
}

/**
 * Archives linked documentation when a feature/resource/system is deleted so no stale instructions stay published,
 * and publishes a verified archival record into Changelog.
 */
export function archiveDocsOnSourceRemoval(
  docs: DocArticle[],
  sourceType: 'resource' | 'design-system' | 'experiment' | 'integration' | 'api',
  sourceId: string,
  subjectTitle: string,
  author: string,
  nowIso = new Date().toISOString()
): DocArticle[] {
  let affectedVersion = 'v1.0.0';
  const nextDocs = docs.map((doc) => {
    if (doc.sourceType === sourceType && doc.sourceId === sourceId && doc.status !== 'archived') {
      affectedVersion = doc.version;
      return {
        ...doc,
        status: 'archived' as DocStatus,
        archivedAt: nowIso,
        updatedAt: nowIso,
        archivedReason: `Linked ${sourceType} "${subjectTitle}" was removed from the workspace.`,
        revisions: [
          {
            version: doc.version,
            updatedAt: nowIso,
            author,
            note: `Automatically archived because ${sourceType} "${subjectTitle}" was removed.`,
            status: 'archived' as DocStatus,
          },
          ...doc.revisions,
        ],
      };
    }
    return doc;
  });

  const changelogEntry = publishValidatedDoc(
    prepareChangelogDraft({
      action: 'archived',
      subjectTitle,
      subjectType: sourceType,
      version: affectedVersion,
      author,
      details: `Removed ${sourceType} "${subjectTitle}" and archived its associated documentation to prevent outdated instructions.`,
      sourceId,
      nowIso,
    }),
    'Automated Release Pipeline',
    `Recorded removal and documentation archival for ${subjectTitle}.`,
    nowIso
  );

  return [changelogEntry, ...nextDocs];
}
