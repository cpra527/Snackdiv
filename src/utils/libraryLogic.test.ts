import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSandboxDocument,
  DEFAULT_FILTERS,
  filterAndSortResources,
  formatCompactNumber,
  generateCssTokens,
  generateJsonTokens,
  getSectionAvailability,
  slugify,
  toggleIdInList,
  validateSubmission,
} from './libraryLogic';
import type {
  DesignSystemTokens,
  NavRoute,
  ResourceItem,
} from '../types/library';
import {
  INITIAL_COLLECTIONS,
  INITIAL_COMMUNITY,
  INITIAL_DESIGN_SYSTEMS,
  INITIAL_DOCS,
  INITIAL_EXPERIMENTS,
  INITIAL_PROJECTS,
  INITIAL_RESOURCES,
  INITIAL_SETTINGS,
} from '../data/librarySeed';

const TEST_CREATOR = {
  name: 'Test Author',
  handle: '@testauthor',
  role: 'Engineer',
  initial: 'T',
  avatarBg: 'bg-violet-950/90 text-violet-200 ring-violet-500/30',
};

const TEST_RESOURCES: ResourceItem[] = [
  {
    id: 'res-command-palette',
    title: 'Command Palette',
    slug: 'command-palette',
    category: 'components',
    subcategory: 'Overlays',
    description: 'Keyboard-driven command palette modal for quick navigation.',
    longDescription: 'Keyboard-driven command palette modal for quick navigation.',
    framework: 'React',
    language: 'TypeScript',
    styling: 'Tailwind CSS',
    license: 'MIT',
    tier: 'Free',
    accessibility: 'WCAG AA',
    responsive: true,
    version: 'v1.0.0',
    updatedAt: '2026-01-12T10:00:00Z',
    views: 420,
    downloads: 185,
    creator: TEST_CREATOR,
    tags: ['search', 'keyboard', 'modal'],
    code: 'export function CommandPalette() { return <div />; }',
    docsMarkdown: 'Docs text.',
    propsSpec: [],
    previewWidget: 'command-palette',
  },
  {
    id: 'res-button-group',
    title: 'Button Group',
    slug: 'button-group',
    category: 'components',
    subcategory: 'Actions',
    description: 'Segmented control and action group buttons.',
    longDescription: 'Segmented control and action group buttons.',
    framework: 'React',
    language: 'TypeScript',
    styling: 'Tailwind CSS',
    license: 'MIT',
    tier: 'Free',
    accessibility: 'WCAG AAA',
    responsive: true,
    version: 'v1.1.0',
    updatedAt: '2026-01-15T10:00:00Z',
    views: 300,
    downloads: 240,
    creator: TEST_CREATOR,
    tags: ['buttons', 'toolbar'],
    code: 'export function ButtonGroup() { return <div />; }',
    docsMarkdown: 'Docs text.',
    propsSpec: [],
    previewWidget: 'button-group',
  },
  {
    id: 'res-auth-pattern',
    title: 'Auth Split Flow',
    slug: 'auth-split-flow',
    category: 'patterns',
    subcategory: 'Authentication',
    description: 'Split-screen sign-in and verification workflow.',
    longDescription: 'Split-screen sign-in and verification workflow.',
    framework: 'Next.js',
    language: 'TypeScript',
    styling: 'Tailwind CSS',
    license: 'INTEC Pro',
    tier: 'Premium',
    accessibility: 'WCAG AA',
    responsive: true,
    version: 'v2.0.0',
    updatedAt: '2026-01-20T10:00:00Z',
    views: 510,
    downloads: 95,
    creator: TEST_CREATOR,
    tags: ['auth', 'login'],
    code: 'export function AuthSplitFlow() { return <div />; }',
    docsMarkdown: 'Docs text.',
    propsSpec: [],
    previewWidget: 'auth-flow',
  },
];

const TEST_DESIGN_SYSTEM: DesignSystemTokens = {
  id: 'ds-test',
  name: 'Test Obsidian',
  owner: 'Test Author',
  description: 'Unit test design system tokens.',
  version: 'v1.0.0',
  updatedAt: 'Today',
  colors: {
    canvas: '#0A0A0C',
    surface: '#111116',
    border: '#22222B',
    text: '#F4F4F5',
    muted: '#848491',
    primary: '#7C3AED',
    secondary: '#3B82F6',
  },
  typography: {
    fontFamily: 'Inter',
    baseSizePx: 14,
    headingScale: 1.25,
  },
  spacing: {
    baseUnitPx: 4,
    containerPaddingPx: 24,
  },
  shape: {
    radiusPx: 12,
    shadowDepth: 'subtle',
  },
  defaultMode: 'dark',
};

const EMPTY_ACCESS_STATE = {
  resources: [],
  favorites: [],
  designSystems: [],
  collections: [],
  projects: [],
  docs: [],
  community: [],
  experiments: [],
  receipts: [],
};

test('initial library seed exports are strictly empty with blank profile', () => {
  assert.equal(INITIAL_RESOURCES.length, 0);
  assert.equal(INITIAL_DESIGN_SYSTEMS.length, 0);
  assert.equal(INITIAL_COLLECTIONS.length, 0);
  assert.equal(INITIAL_PROJECTS.length, 0);
  assert.equal(INITIAL_DOCS.length, 0);
  assert.equal(INITIAL_COMMUNITY.length, 0);
  assert.equal(INITIAL_EXPERIMENTS.length, 0);
  assert.equal(INITIAL_SETTINGS.userName, '');
  assert.equal(INITIAL_SETTINGS.userEmail, '');
});

test('getSectionAvailability locks all 13 content sections when empty and unlocks dynamically', () => {
  const alwaysOpen: NavRoute[] = ['overview', 'documentation', 'settings', 'terms', 'privacy', 'cookies', 'license'];
  const lockedWhenEmpty: NavRoute[] = [
    'explore',
    'components',
    'patterns',
    'blocks',
    'templates',
    'icons',
    'design-systems',
    'playground',
    'workspace',
    'projects',
    'collections',
    'receipts',
    'community',
  ];

  for (const route of alwaysOpen) {
    assert.equal(getSectionAvailability(route, EMPTY_ACCESS_STATE).accessible, true, `${route} should be accessible`);
  }
  for (const route of lockedWhenEmpty) {
    assert.equal(getSectionAvailability(route, EMPTY_ACCESS_STATE).accessible, false, `${route} should be locked when empty`);
  }

  // Publishing one component and favoriting it unlocks explore, components, and workspace only
  const withComponent = {
    ...EMPTY_ACCESS_STATE,
    resources: [TEST_RESOURCES[0]],
    favorites: [TEST_RESOURCES[0].id],
  };
  assert.equal(getSectionAvailability('explore', withComponent).accessible, true);
  assert.equal(getSectionAvailability('components', withComponent).accessible, true);
  assert.equal(getSectionAvailability('workspace', withComponent).accessible, true);

  for (const stillLocked of [
    'patterns',
    'blocks',
    'templates',
    'icons',
    'design-systems',
    'playground',
    'projects',
    'collections',
    'receipts',
    'community',
  ] as NavRoute[]) {
    assert.equal(
      getSectionAvailability(stillLocked, withComponent).accessible,
      false,
      `${stillLocked} should remain locked`
    );
  }

  // Removing the component re-locks explore, components, and workspace
  assert.equal(getSectionAvailability('explore', EMPTY_ACCESS_STATE).accessible, false);
  assert.equal(getSectionAvailability('components', EMPTY_ACCESS_STATE).accessible, false);
  assert.equal(getSectionAvailability('workspace', EMPTY_ACCESS_STATE).accessible, false);
});

test('filterAndSortResources narrows by category, tier, framework, and search', () => {
  const components = filterAndSortResources(TEST_RESOURCES, {
    ...DEFAULT_FILTERS,
    category: 'components',
  });
  assert.equal(components.length, 2);
  assert.ok(components.every((item) => item.category === 'components'));

  const freeReact = filterAndSortResources(TEST_RESOURCES, {
    ...DEFAULT_FILTERS,
    category: 'components',
    tier: 'Free',
    framework: 'React',
  });
  assert.equal(freeReact.length, 2);
  assert.ok(freeReact.every((item) => item.tier === 'Free' && item.framework === 'React'));

  const searched = filterAndSortResources(TEST_RESOURCES, {
    ...DEFAULT_FILTERS,
    search: 'command palette',
  });
  assert.equal(searched.length, 1);
  assert.equal(searched[0].id, 'res-command-palette');
});

test('filterAndSortResources sorts by name and downloads descending', () => {
  const byPopular = filterAndSortResources(TEST_RESOURCES, {
    ...DEFAULT_FILTERS,
    sort: 'popular',
  });
  assert.ok(byPopular[0].downloads >= byPopular[byPopular.length - 1].downloads);

  const byName = filterAndSortResources(TEST_RESOURCES, {
    ...DEFAULT_FILTERS,
    sort: 'name',
  });
  assert.ok(byName[0].title.localeCompare(byName[1].title) <= 0);
});

test('generateCssTokens and generateJsonTokens output valid token formats', () => {
  const css = generateCssTokens(TEST_DESIGN_SYSTEM);
  assert.ok(css.includes('--sd-primary: #7C3AED;'));
  assert.ok(css.includes('--sd-radius: 12px;'));

  const parsed = JSON.parse(generateJsonTokens(TEST_DESIGN_SYSTEM));
  assert.equal(parsed.name, TEST_DESIGN_SYSTEM.name);
  assert.equal(parsed.color.canvas, '#0A0A0C');
});

test('validateSubmission rejects incomplete input and accepts valid resource', () => {
  const bad = validateSubmission({
    title: 'Hi',
    category: 'components',
    subcategory: '',
    description: 'short',
    framework: 'React',
    language: 'TypeScript',
    styling: 'Tailwind CSS',
    license: 'MIT',
    tier: 'Free',
    tagsRaw: '',
    code: 'x',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.title && bad.errors.subcategory && bad.errors.description && bad.errors.code);

  const good = validateSubmission({
    title: 'Metric Spark Card',
    category: 'components',
    subcategory: 'Cards',
    description: 'Compact sparkline stat tile built for obsidian dashboards.',
    framework: 'React',
    language: 'TypeScript',
    styling: 'Tailwind CSS',
    license: 'MIT',
    tier: 'Free',
    tagsRaw: 'kpi, stats',
    code: 'export const SparkCard = () => <div className="p-4">42</div>;',
  });
  assert.equal(good.valid, true);
});

test('toggleIdInList, formatCompactNumber, slugify, and buildSandboxDocument behave cleanly', () => {
  assert.deepEqual(toggleIdInList(['a', 'b'], 'b'), ['a']);
  assert.deepEqual(toggleIdInList(['a'], 'c'), ['a', 'c']);
  assert.equal(formatCompactNumber(850), '850');
  assert.equal(formatCompactNumber(4320), '4.3k');
  assert.equal(formatCompactNumber(15420), '15k');
  assert.equal(slugify('SSO & Email Auth Flow!'), 'sso-email-auth-flow');

  const doc = buildSandboxDocument('<h1>Hi</h1>', 'body { color: white; }');
  assert.ok(doc.includes('Content-Security-Policy'));
  assert.ok(doc.includes('<h1>Hi</h1>'));
  assert.ok(doc.includes('body { color: white; }'));
});
