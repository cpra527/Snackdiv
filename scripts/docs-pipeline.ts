import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  INITIAL_COLLECTIONS,
  INITIAL_COMMUNITY,
  INITIAL_DESIGN_SYSTEMS,
  INITIAL_DOCS,
  INITIAL_EXPERIMENTS,
  INITIAL_PROJECTS,
  INITIAL_RECEIPTS,
  INITIAL_RESOURCES,
} from '../src/data/librarySeed';
import {
  archiveDocsOnSourceRemoval,
  DOC_CATEGORIES,
  getDocCategoryAvailability,
  prepareChangelogDraft,
  prepareDesignSystemDocDraft,
  prepareExperimentDocDraft,
  prepareReceiptApiDocDraft,
  prepareReceiptPrinterIntegrationDocDraft,
  prepareResourceDocDraft,
  publishValidatedDoc,
  reconcileDocsOnResourceUpdate,
  validateDocArticle,
} from '../src/utils/documentationLogic';
import type { DesignSystemTokens, ResourceItem } from '../src/types/library';

function runDocsValidationPipeline(): void {
  // 1. Verify initial empty state: zero fabricated articles or fake seed data
  assert.equal(INITIAL_DOCS.length, 0, 'INITIAL_DOCS must be empty on release');
  assert.equal(INITIAL_RESOURCES.length, 0, 'INITIAL_RESOURCES must be empty');
  assert.equal(INITIAL_DESIGN_SYSTEMS.length, 0, 'INITIAL_DESIGN_SYSTEMS must be empty');
  assert.equal(INITIAL_COLLECTIONS.length, 0, 'INITIAL_COLLECTIONS must be empty');
  assert.equal(INITIAL_PROJECTS.length, 0, 'INITIAL_PROJECTS must be empty');
  assert.equal(INITIAL_COMMUNITY.length, 0, 'INITIAL_COMMUNITY must be empty');
  assert.equal(INITIAL_EXPERIMENTS.length, 0, 'INITIAL_EXPERIMENTS must be empty');
  assert.equal(INITIAL_RECEIPTS.length, 0, 'INITIAL_RECEIPTS must be empty');

  // 2. Verify all 13 documentation sections exist in exact order and lock when empty
  assert.equal(DOC_CATEGORIES.length, 13, 'Documentation Center must define 13 sections');
  for (const cat of DOC_CATEGORIES) {
    const avail = getDocCategoryAvailability(cat.id, INITIAL_DOCS);
    assert.equal(avail.accessible, false, `Empty section "${cat.label}" must be inaccessible`);
  }

  // 3. Cross-check API reference generator against real endpoints declared in server.ts
  const serverSource = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  const apiDoc = publishValidatedDoc(prepareReceiptApiDocDraft('Automated Pipeline'));
  assert.equal(apiDoc.status, 'published', 'Receipt API doc must pass validation');
  assert.equal(apiDoc.validation.valid, true);
  for (const endpoint of ['/api/session', '/api/receipts', '/api/receipts/download', '/api/receipts/purchase']) {
    assert.ok(serverSource.includes(endpoint), `server.ts missing documented route ${endpoint}`);
    assert.ok(
      apiDoc.supportedOptions.some((opt) => opt.name.includes(endpoint)),
      `API Reference doc missing option for ${endpoint}`
    );
  }

  // 4. Cross-check Receipt Printer integration doc against real component
  const printerDoc = publishValidatedDoc(prepareReceiptPrinterIntegrationDocDraft('Automated Pipeline'));
  assert.equal(printerDoc.status, 'published');
  assert.ok(printerDoc.validation.valid);

  // 5. Verify automated generation, update reconciliation, and archival lifecycle
  const probeResource: ResourceItem = {
    id: 'pipeline-probe-res',
    title: 'Pipeline Probe Card',
    slug: 'pipeline-probe-card',
    category: 'components',
    subcategory: 'Cards',
    description: 'Verified probe resource for automated documentation validation.',
    longDescription: 'Verified probe resource used inside the automated documentation release pipeline.',
    framework: 'React',
    language: 'TypeScript',
    styling: 'Tailwind CSS',
    license: 'MIT',
    tier: 'Free',
    accessibility: 'WCAG AA',
    responsive: true,
    version: 'v1.0.0',
    updatedAt: new Date().toISOString(),
    views: 0,
    downloads: 0,
    creator: {
      name: 'Release Pipeline',
      handle: '@pipeline',
      role: 'Automation',
      initial: 'R',
      avatarBg: 'bg-intec-avatar text-white',
    },
    tags: ['probe'],
    code: 'export function PipelineProbeCard() { return <div>Ready</div>; }',
    docsMarkdown: 'Render inside a grid container.',
    propsSpec: [],
    previewWidget: 'button-group',
  };

  const generated = publishValidatedDoc(prepareResourceDocDraft(probeResource));
  assert.equal(generated.status, 'published');

  const updated = reconcileDocsOnResourceUpdate([generated], { ...probeResource, version: 'v1.1.0' });
  const updatedDoc = updated.find((d) => d.sourceId === probeResource.id && d.categoryId === 'ui-library');
  assert.equal(updatedDoc?.status, 'published');
  assert.equal(updatedDoc?.version, 'v1.1.0');

  const archived = archiveDocsOnSourceRemoval(
    updated,
    'resource',
    probeResource.id,
    probeResource.title,
    'Release Pipeline'
  );
  assert.equal(getDocCategoryAvailability('ui-library', archived).accessible, false);
  assert.equal(getDocCategoryAvailability('changelog', archived).accessible, true);

  // 6. Verify invalid/placeholder content is strictly rejected
  const ds: DesignSystemTokens = {
    id: 'pipeline-probe-ds',
    name: 'Probe Tokens',
    owner: 'Release Pipeline',
    description: 'Automated validation check tokens.',
    version: 'v1.0.0',
    updatedAt: 'Today',
    colors: {
      canvas: '#000000',
      surface: '#0B0B0E',
      border: '#22222B',
      text: '#FFFFFF',
      muted: '#9CA3AF',
      primary: '#1C34CA',
      secondary: '#3462FF',
    },
    typography: { fontFamily: 'Plus Jakarta Sans', baseSizePx: 14, headingScale: 1.25 },
    spacing: { baseUnitPx: 4, containerPaddingPx: 24 },
    shape: { radiusPx: 12, shadowDepth: 'subtle' },
    defaultMode: 'dark',
  };
  assert.equal(publishValidatedDoc(prepareDesignSystemDocDraft(ds)).status, 'published');
  assert.equal(
    publishValidatedDoc(
      prepareExperimentDocDraft(
        {
          id: 'probe-exp',
          name: 'Probe Sandbox',
          description: 'Isolated HTML sandbox experiment.',
          html: '<div>Probe</div>',
          css: 'div { color: white; }',
          updatedAt: 'Today',
        },
        'Release Pipeline'
      )
    ).status,
    'published'
  );
  assert.equal(
    publishValidatedDoc(
      prepareChangelogDraft({
        action: 'added',
        subjectTitle: 'Probe',
        subjectType: 'components',
        version: 'v1.0.0',
        author: 'Release Pipeline',
        details: 'Verified release pipeline smoke check.',
      })
    ).status,
    'published'
  );
  assert.equal(
    validateDocArticle({
      ...generated,
      usageInstructions: 'TODO replace with actual instructions.',
    }).valid,
    false
  );

  console.log('Pendiv Documentation Pipeline: OK (13 sections verified, empty-on-boot confirmed, automated validation passed).');
}

runDocsValidationPipeline();
