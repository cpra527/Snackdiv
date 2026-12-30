import type {
  CommunityPost,
  DesignSystemTokens,
  DocArticle,
  FilterState,
  NavRoute,
  PlaygroundExperiment,
  ReceiptRecord,
  ResourceCollection,
  ResourceItem,
  SubmitResourceInput,
  WorkspaceProject,
} from '../types/library';

export interface LibraryAccessState {
  resources: ResourceItem[];
  favorites: string[];
  designSystems: DesignSystemTokens[];
  collections: ResourceCollection[];
  projects: WorkspaceProject[];
  docs: DocArticle[];
  community: CommunityPost[];
  experiments: PlaygroundExperiment[];
  receipts: ReceiptRecord[];
}

export interface SectionAvailability {
  accessible: boolean;
  count: number;
  title: string;
  explanation: string;
}

/**
 * Determines whether a navigation route contains real usable content and may be entered.
 * Always-open routes: overview (empty-state dashboard), documentation, settings.
 */
export function getSectionAvailability(
  route: NavRoute,
  state: LibraryAccessState
): SectionAvailability {
  const byCategory = (cat: ResourceItem['category']) =>
    state.resources.filter((r) => r.category === cat).length;

  switch (route) {
    case 'overview':
      return {
        accessible: true,
        count: state.resources.length,
        title: 'Overview',
        explanation: '',
      };
    case 'settings':
      return {
        accessible: true,
        count: 0,
        title: 'Settings',
        explanation: '',
      };
    case 'explore':
      return {
        accessible: state.resources.length > 0,
        count: state.resources.length,
        title: 'Explore',
        explanation:
          'This section has no published resources yet. It will unlock automatically once resources are published.',
      };
    case 'components':
      return {
        accessible: byCategory('components') > 0,
        count: byCategory('components'),
        title: 'Components',
        explanation:
          'There are no components available right now. Once a component is published, this section opens automatically.',
      };
    case 'patterns':
      return {
        accessible: byCategory('patterns') > 0,
        count: byCategory('patterns'),
        title: 'Patterns',
        explanation:
          'There are no interface patterns available yet. This catalog will unlock once patterns are published.',
      };
    case 'blocks':
      return {
        accessible: byCategory('blocks') > 0,
        count: byCategory('blocks'),
        title: 'Blocks & Sections',
        explanation:
          'This section currently contains no blocks or sections. It will open once blocks are published.',
      };
    case 'templates':
      return {
        accessible: byCategory('templates') > 0,
        count: byCategory('templates'),
        title: 'Templates',
        explanation:
          'No templates have been added yet. This section unlocks once full-page templates are published.',
      };
    case 'icons':
      return {
        accessible: byCategory('icons') > 0,
        count: byCategory('icons'),
        title: 'Icons & Illustrations',
        explanation:
          'There are no icons or illustrations published yet. This collection opens once vector assets are added.',
      };
    case 'design-systems':
      return {
        accessible: state.designSystems.length > 0,
        count: state.designSystems.length,
        title: 'Design Systems',
        explanation:
          'No design systems exist in this workspace yet. This section becomes accessible once a design system is added.',
      };
    case 'playground':
      return {
        accessible: state.experiments.length > 0,
        count: state.experiments.length,
        title: 'Playground',
        explanation:
          'No playground experiments are available yet. This section unlocks once real code snippets or experiments are present.',
      };
    case 'documentation': {
      const publishedCount = state.docs.filter((d) => d.status === 'published').length;
      return {
        accessible: true,
        count: publishedCount,
        title: 'Documentation',
        explanation:
          'No documentation guides have been published yet. Guides will appear here once approved and published.',
      };
    }
    case 'workspace': {
      const total =
        state.favorites.length +
        state.collections.length +
        state.projects.length +
        state.experiments.length +
        state.receipts.length;
      return {
        accessible: total > 0,
        count: total,
        title: 'My Workspace',
        explanation:
          'You have no saved resources, collections, projects, experiments, or receipts yet. Saved or downloaded content will unlock My Workspace.',
      };
    }
    case 'projects':
      return {
        accessible: state.projects.length > 0,
        count: state.projects.length,
        title: 'Projects',
        explanation:
          'No projects have been created yet. Projects will become accessible here once added.',
      };
    case 'collections':
      return {
        accessible: state.collections.length > 0,
        count: state.collections.length,
        title: 'Collections',
        explanation:
          'No collections have been created yet. Collections will unlock once at least one collection exists.',
      };
    case 'receipts':
      return {
        accessible: state.receipts.length > 0,
        count: state.receipts.length,
        title: 'Receipts & Transactions',
        explanation:
          'No download or purchase receipts have been generated yet. Download a free resource or complete a verified Premium purchase to generate your first receipt.',
      };
    case 'community':
      return {
        accessible: state.community.length > 0,
        count: state.community.length,
        title: 'Community',
        explanation:
          'No discussions, showcases, or feature requests have been posted yet. This section opens once community content is available.',
      };
    case 'creators':
      return {
        accessible: true,
        count: 0,
        title: 'Creator Directory',
        explanation: '',
      };
    case 'profile':
      return {
        accessible: true,
        count: 0,
        title: 'Public Profile',
        explanation: '',
      };
    case 'profile-studio':
      return {
        accessible: true,
        count: 0,
        title: 'Profile Studio',
        explanation: '',
      };
    case 'terms':
      return {
        accessible: true,
        count: 0,
        title: 'Terms of Service',
        explanation: '',
      };
    case 'privacy':
      return {
        accessible: true,
        count: 0,
        title: 'Privacy Policy',
        explanation: '',
      };
    case 'cookies':
      return {
        accessible: true,
        count: 0,
        title: 'Cookie Policy',
        explanation: '',
      };
    case 'license':
      return {
        accessible: true,
        count: 0,
        title: 'License Agreement',
        explanation: '',
      };
  }
}

export const DEFAULT_FILTERS: FilterState = {
  search: '',
  category: 'all',
  framework: 'all',
  language: 'all',
  styling: 'all',
  license: 'all',
  tier: 'all',
  accessibility: 'all',
  responsiveOnly: false,
  sort: 'popular',
};

/**
 * Multi-facet filter and sort engine for Pendiv UI Library catalog views.
 */
export function filterAndSortResources(
  resources: ResourceItem[],
  filters: FilterState
): ResourceItem[] {
  const query = filters.search.trim().toLowerCase();

  const filtered = resources.filter((item) => {
    if (filters.category !== 'all' && item.category !== filters.category) return false;
    if (filters.framework !== 'all' && item.framework !== filters.framework) return false;
    if (filters.language !== 'all' && item.language !== filters.language) return false;
    if (filters.styling !== 'all' && item.styling !== filters.styling) return false;
    if (filters.license !== 'all' && item.license !== filters.license) return false;
    if (filters.tier !== 'all' && item.tier !== filters.tier) return false;
    if (
      filters.accessibility !== 'all' &&
      item.accessibility !== filters.accessibility
    ) {
      return false;
    }
    if (filters.responsiveOnly && !item.responsive) return false;

    if (query) {
      const hay = [
        item.title,
        item.description,
        item.subcategory,
        item.framework,
        item.language,
        item.styling,
        item.creator.name,
        ...item.tags,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(query)) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (filters.sort) {
      case 'recent':
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      case 'name':
        return a.title.localeCompare(b.title);
      case 'views':
        return b.views - a.views;
      case 'popular':
      default:
        return b.downloads - a.downloads;
    }
  });
}

/**
 * Formats CSS custom properties export from a Design System token set.
 */
export function generateCssTokens(ds: DesignSystemTokens): string {
  const shadow =
    ds.shape.shadowDepth === 'none'
      ? 'none'
      : ds.shape.shadowDepth === 'subtle'
      ? '0 8px 24px -10px rgba(0, 0, 0, 0.55)'
      : '0 18px 40px -12px rgba(0, 0, 0, 0.72)';

  return `:root {
  /* ${ds.name} (${ds.version}) — Pendiv UI Library by INTEC */
  --sd-canvas: ${ds.colors.canvas};
  --sd-surface: ${ds.colors.surface};
  --sd-border: ${ds.colors.border};
  --sd-text: ${ds.colors.text};
  --sd-muted: ${ds.colors.muted};
  --sd-primary: ${ds.colors.primary};
  --sd-secondary: ${ds.colors.secondary};

  --sd-font-family: "${ds.typography.fontFamily}", system-ui, sans-serif;
  --sd-font-size-base: ${ds.typography.baseSizePx}px;
  --sd-heading-scale: ${ds.typography.headingScale};

  --sd-space-unit: ${ds.spacing.baseUnitPx}px;
  --sd-container-pad: ${ds.spacing.containerPaddingPx}px;

  --sd-radius: ${ds.shape.radiusPx}px;
  --sd-shadow: ${shadow};
}`;
}

/**
 * Formats JSON token export from a Design System token set.
 */
export function generateJsonTokens(ds: DesignSystemTokens): string {
  return JSON.stringify(
    {
      name: ds.name,
      owner: ds.owner,
      version: ds.version,
      defaultMode: ds.defaultMode,
      color: ds.colors,
      typography: ds.typography,
      spacing: ds.spacing,
      shape: ds.shape,
    },
    null,
    2
  );
}

/**
 * Validates new resource submission form inputs.
 */
export function validateSubmission(input: SubmitResourceInput): {
  valid: boolean;
  errors: Partial<Record<keyof SubmitResourceInput, string>>;
} {
  const errors: Partial<Record<keyof SubmitResourceInput, string>> = {};
  if (input.title.trim().length < 3) {
    errors.title = 'Enter a title of at least 3 characters.';
  }
  if (input.subcategory.trim().length < 2) {
    errors.subcategory = 'Specify a subcategory (e.g. Buttons, Modals).';
  }
  if (input.description.trim().length < 12) {
    errors.description = 'Provide a short description (12+ characters).';
  }
  if (input.code.trim().length < 10) {
    errors.code = 'Include a valid source code snippet.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Toggles membership of an ID inside a string array without mutating input.
 */
export function toggleIdInList(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

/**
 * Builds an isolated HTML document string for rendering user code safely inside a sandboxed iframe.
 */
export function buildSandboxDocument(html: string, css: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:;" />
    <style>${css}</style>
  </head>
  <body>${html}</body>
</html>`;
}

/**
 * Formats large counts cleanly for cards and KPIs (e.g. 12840 -> 12.8k).
 */
export function formatCompactNumber(num: number): string {
  if (num < 1000) return num.toString();
  if (num < 10000) return `${(num / 1000).toFixed(1)}k`;
  return `${Math.round(num / 1000)}k`;
}

/**
 * Simple zero-dependency regex syntax highlighter returning HTML-escaped spans.
 */
export function highlightCodeLine(line: string): string {
  const escaped = line
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const trimmed = escaped.trim();
  if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
    return `<span class="tok-cmt">${escaped}</span>`;
  }

  return escaped
    .replace(/(&quot;|'|")([^'"]*?)(&quot;|'|")/g, '<span class="tok-str">$1$2$3</span>')
    .replace(
      /\b(import|export|from|function|return|const|let|type|interface|default|true|false|null|undefined)\b/g,
      '<span class="tok-kw">$1</span>'
    )
    .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>');
}

export function slugify(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
