import test from 'node:test';
import assert from 'node:assert/strict';
import {
  archiveDocsOnSourceRemoval,
  bumpSemver,
  DOC_CATEGORIES,
  extractDocToc,
  filterPublishedDocs,
  getDocCategoryAvailability,
  prepareChangelogDraft,
  prepareDesignSystemDocDraft,
  prepareExperimentDocDraft,
  prepareReceiptApiDocDraft,
  prepareReceiptPrinterIntegrationDocDraft,
  prepareResourceDocDraft,
  publishValidatedDoc,
  reconcileDocsOnDesignSystemUpdate,
  reconcileDocsOnResourceUpdate,
  validateDocArticle,
} from './documentationLogic';
import type { DesignSystemTokens, DocArticle, ResourceItem } from '../types/library';

const SAMPLE_RESOURCE: ResourceItem = {
  id: 'res-cobalt-btn',
  title: 'Cobalt Action Button',
  slug: 'cobalt-action-button',
  category: 'components',
  subcategory: 'Actions',
  description: 'Accessible royal cobalt action button with loading state.',
  longDescription: 'Accessible royal cobalt action button engineered for pure black surfaces.',
  framework: 'React',
  language: 'TypeScript',
  styling: 'Tailwind CSS',
  license: 'MIT',
  tier: 'Free',
  accessibility: 'WCAG AA',
  responsive: true,
  version: 'v1.0.0',
  updatedAt: '2026-02-01T10:00:00Z',
  views: 1,
  downloads: 0,
  creator: {
    name: 'Snackdiv Team',
    handle: '@snackdiv',
    role: 'Publisher',
    initial: 'S',
    avatarBg: 'bg-intec-avatar text-white',
  },
  tags: ['button', 'cobalt'],
  code: `export function CobaltActionButton({ label }: { label: string }) {\n  return <button className="btn-intec px-4 py-2">{label}</button>;\n}`,
  docsMarkdown: 'Use inside primary modal and form actions.',
  propsSpec: [
    {
      name: 'label',
      type: 'string',
      defaultValue: '""',
      description: 'Visible action button label.',
    },
  ],
  previewWidget: 'button-group',
};

const SAMPLE_DESIGN_SYSTEM: DesignSystemTokens = {
  id: 'ds-obsidian',
  name: 'Obsidian Cobalt',
  owner: 'Snackdiv Team',
  description: 'Pure black canvas tokens paired with royal cobalt accents.',
  version: 'v1.0.0',
  updatedAt: 'Today',
  colors: {
    canvas: '#000000',
    surface: '#000000',
    border: '#242424',
    text: '#FFFFFF',
    muted: '#BDBDBD',
    primary: '#FFFFFF',
    secondary: '#BDBDBD',
  },
  typography: {
    fontFamily: 'Plus Jakarta Sans',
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

test('DOC_CATEGORIES defines all 13 required sections in exact order', () => {
  assert.equal(DOC_CATEGORIES.length, 13);
  assert.deepEqual(
    DOC_CATEGORIES.map((c) => c.label),
    [
      'Introduction',
      'Getting Started',
      'Platform Guide',
      'Tool Documentation',
      'UI Library',
      'Development Guides',
      'Customization',
      'Integrations',
      'API Reference',
      'Security & Privacy',
      'Troubleshooting',
      'FAQs & Support',
      'Changelog',
    ]
  );
});

test('all 13 categories start locked and unlock automatically when validated docs publish', () => {
  const emptyDocs: DocArticle[] = [];
  for (const cat of DOC_CATEGORIES) {
    const avail = getDocCategoryAvailability(cat.id, emptyDocs);
    assert.equal(avail.accessible, false, `${cat.label} must be locked when empty`);
    assert.equal(avail.publishedCount, 0);
  }

  // Invalid draft must remain blocked from publication
  const invalidDraft = {
    ...prepareResourceDocDraft(SAMPLE_RESOURCE),
    usageInstructions: 'TBD usage instructions',
  };
  const blocked = publishValidatedDoc(invalidDraft);
  assert.equal(blocked.status, 'draft');
  assert.equal(blocked.validation.valid, false);
  assert.equal(getDocCategoryAvailability('ui-library', [blocked]).accessible, false);

  // Valid auto-generated doc publishes immediately via pipeline without manual intervention
  const published = publishValidatedDoc(prepareResourceDocDraft(SAMPLE_RESOURCE));
  assert.equal(published.status, 'published');
  assert.equal(published.categoryId, 'ui-library');
  assert.equal(getDocCategoryAvailability('ui-library', [published]).accessible, true);
  assert.equal(getDocCategoryAvailability('api-reference', [published]).accessible, false);

  // Archiving re-locks UI Library
  const archived: DocArticle = { ...published, status: 'archived' };
  assert.equal(getDocCategoryAvailability('ui-library', [archived]).accessible, false);
});

test('validateDocArticle blocks unverified or incomplete drafts and placeholder text', () => {
  const validDraft = prepareResourceDocDraft(SAMPLE_RESOURCE);
  assert.equal(validateDocArticle(validDraft).valid, true);

  const missingFields = validateDocArticle({
    ...validDraft,
    summary: 'Short',
    usageInstructions: 'Too brief',
    requirements: [],
    limitations: [],
    code: '',
    supportedOptions: [],
  });
  assert.equal(missingFields.valid, false);
  assert.ok(missingFields.issues.length >= 4);

  const withTodo = validateDocArticle({
    ...validDraft,
    usageInstructions: 'TODO add real usage steps after launch of feature.',
  });
  assert.equal(withTodo.valid, false);
  assert.ok(withTodo.issues.some((i) => i.includes('placeholder')));
});

test('automatic generators accurately reflect implemented features without fabrication', () => {
  const resDoc = publishValidatedDoc(prepareResourceDocDraft(SAMPLE_RESOURCE));
  assert.equal(resDoc.status, 'published');
  assert.ok(resDoc.requirements.some((r) => r.includes('React')));
  assert.ok(resDoc.requirements.some((r) => r.includes('MIT')));
  assert.equal(resDoc.supportedOptions[0].name, 'label');
  assert.ok(resDoc.code?.includes('CobaltActionButton'));

  const dsDoc = publishValidatedDoc(prepareDesignSystemDocDraft(SAMPLE_DESIGN_SYSTEM));
  assert.equal(dsDoc.categoryId, 'customization');
  assert.equal(dsDoc.status, 'published');
  assert.ok(dsDoc.code?.includes('--sd-primary: #FFFFFF;'));

  const expDoc = publishValidatedDoc(
    prepareExperimentDocDraft(
      {
        id: 'exp-1',
        name: 'Glass Banner',
        description: 'Minimal obsidian glass alert container.',
        html: '<div class="banner">Ready</div>',
        css: '.banner { border: 1px solid rgba(255,255,255,0.2); }',
        updatedAt: 'Today',
      },
      'Snackdiv Team'
    )
  );
  assert.equal(expDoc.categoryId, 'tool-documentation');
  assert.equal(expDoc.status, 'published');

  const apiDoc = publishValidatedDoc(prepareReceiptApiDocDraft('Snackdiv Team'));
  assert.equal(apiDoc.categoryId, 'api-reference');
  assert.equal(apiDoc.status, 'published');
  assert.ok(apiDoc.supportedOptions.some((o) => o.name.includes('/api/session')));
  assert.ok(apiDoc.code?.includes('/api/receipts/download'));

  const printerDoc = publishValidatedDoc(prepareReceiptPrinterIntegrationDocDraft('Snackdiv Team'));
  assert.equal(printerDoc.categoryId, 'integrations');
  assert.equal(printerDoc.status, 'published');
  assert.ok(printerDoc.code?.includes('ReceiptModal'));
});

test('automated update reconciliation syncs docs and removal archives outdated docs with changelog', () => {
  const published = publishValidatedDoc(prepareResourceDocDraft(SAMPLE_RESOURCE));

  const updatedResource: ResourceItem = {
    ...SAMPLE_RESOURCE,
    version: bumpSemver(SAMPLE_RESOURCE.version, 'minor'),
    code: `export function CobaltActionButton({ label, disabled }: { label: string; disabled?: boolean }) {\n  return <button disabled={disabled}>{label}</button>;\n}`,
  };

  const afterUpdate = reconcileDocsOnResourceUpdate([published], updatedResource);
  const updatedDoc = afterUpdate.find(
    (d) => d.sourceId === SAMPLE_RESOURCE.id && d.categoryId === 'ui-library'
  );
  assert.ok(updatedDoc);
  assert.equal(updatedDoc.status, 'published');
  assert.equal(updatedDoc.version, 'v1.1.0');
  assert.ok(updatedDoc.revisions.length >= 2);
  const updateChg = afterUpdate.find(
    (d) => d.categoryId === 'changelog' && d.title.includes('Updated:')
  );
  assert.equal(updateChg?.status, 'published');

  // Design system update reconciliation
  const dsPublished = publishValidatedDoc(prepareDesignSystemDocDraft(SAMPLE_DESIGN_SYSTEM));
  const afterDsUpdate = reconcileDocsOnDesignSystemUpdate([dsPublished], {
    ...SAMPLE_DESIGN_SYSTEM,
    version: 'v1.1.0',
  });
  const dsUpdatedDoc = afterDsUpdate.find((d) => d.sourceId === SAMPLE_DESIGN_SYSTEM.id);
  assert.equal(dsUpdatedDoc?.status, 'published');
  assert.equal(dsUpdatedDoc?.version, 'v1.1.0');

  // Remove resource -> doc must archive automatically and lock UI Library
  const afterRemoval = archiveDocsOnSourceRemoval(
    afterUpdate,
    'resource',
    SAMPLE_RESOURCE.id,
    SAMPLE_RESOURCE.title,
    'Snackdiv Team'
  );
  const archivedDoc = afterRemoval.find((d) => d.id === updatedDoc.id);
  assert.equal(archivedDoc?.status, 'archived');
  assert.ok(archivedDoc?.archivedReason?.includes('removed'));
  assert.equal(getDocCategoryAvailability('ui-library', afterRemoval).accessible, false);
  const archiveChg = afterRemoval.find(
    (d) => d.categoryId === 'changelog' && d.title.includes('Archived:')
  );
  assert.equal(archiveChg?.status, 'published');
});

test('filterPublishedDocs excludes drafts/archived and extractDocToc matches structured sections', () => {
  const draft = prepareResourceDocDraft(SAMPLE_RESOURCE);
  const pub = publishValidatedDoc(draft);
  const arch = {
    ...publishValidatedDoc(
      prepareChangelogDraft({
        action: 'added',
        subjectTitle: 'Button',
        subjectType: 'component',
        version: 'v1.0.0',
        author: 'Team',
        details: 'Added initial component release.',
      })
    ),
    status: 'archived' as const,
  };

  const results = filterPublishedDocs([draft, pub, arch], 'cobalt');
  assert.equal(results.length, 1);
  assert.equal(results[0].status, 'published');

  const toc = extractDocToc(pub);
  assert.ok(toc.some((entry) => entry.id === 'doc-usage'));
  assert.ok(toc.some((entry) => entry.id === 'doc-options'));
  assert.ok(toc.some((entry) => entry.id === 'doc-limitations'));
});
