import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCategoryStats,
  computeFolderCounts,
  computeTagCounts,
  filterFiles,
  formatBytes,
  formatItemCount,
  getDescendantFolderIds,
  parseTags,
  validateNewFileInput,
} from './vaultLogic';
import { FILE_TYPES, INITIAL_FILES, INITIAL_FOLDERS } from '../data/seedData';

test('getDescendantFolderIds returns parent and all nested children', () => {
  const ids = getDescendantFolderIds('components', INITIAL_FOLDERS);
  assert.ok(ids.includes('components'));
  assert.ok(ids.includes('layout-blocks'));
  assert.ok(ids.includes('uploaded'));
  assert.ok(ids.includes('navigation'));
  assert.ok(ids.includes('overlays'));
  assert.ok(!ids.includes('design-kits'));
});

test('computeFolderCounts aggregates descendant items accurately', () => {
  const counts = computeFolderCounts(INITIAL_FOLDERS, INITIAL_FILES);
  assert.equal(counts['components'], 12);
  assert.equal(counts['navigation'], 4);
  assert.equal(counts['overlays'], 2);
  assert.equal(counts['design-kits'], 3);
  assert.equal(counts['templates'], 1);
});

test('computeTagCounts sorts descending by frequency and deduplicates per file', () => {
  const tags = computeTagCounts(INITIAL_FILES);
  assert.ok(tags.length > 0);
  const reactTag = tags.find((t) => t.tag === 'react');
  assert.ok(reactTag && reactTag.count >= 8);
  assert.ok(tags[0].count >= tags[tags.length - 1].count);
});

test('filterFiles filters by folder, tag, file type, and query together', () => {
  const byFolder = filterFiles(INITIAL_FILES, INITIAL_FOLDERS, {
    folderId: 'navigation',
    activeTag: null,
    activeFileType: null,
    query: '',
  });
  assert.equal(byFolder.length, 4);

  const byTag = filterFiles(INITIAL_FILES, INITIAL_FOLDERS, {
    folderId: null,
    activeTag: 'figma',
    activeFileType: null,
    query: '',
  });
  assert.equal(byTag.length, 2);

  const byQuery = filterFiles(INITIAL_FILES, INITIAL_FOLDERS, {
    folderId: null,
    activeTag: null,
    activeFileType: null,
    query: 'modal',
  });
  assert.equal(byQuery.length, 1);
  assert.equal(byQuery[0].name, 'glass-modal-dialog.tsx');
});

test('computeCategoryStats sums to total file count', () => {
  const stats = computeCategoryStats(FILE_TYPES, INITIAL_FILES);
  const sum = stats.reduce((acc, s) => acc + s.count, 0);
  assert.equal(sum, INITIAL_FILES.length);
});

test('formatBytes and formatItemCount produce clean human-readable output', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(4096), '4.0 KB');
  assert.equal(formatBytes(14820400), '14.1 MB');
  assert.equal(formatItemCount(0), '0 items');
  assert.equal(formatItemCount(1), '1 item');
  assert.equal(formatItemCount(8), '8 items');
});

test('parseTags trims, lowercases, strips hashes, and deduplicates', () => {
  assert.deepEqual(parseTags('React, #tailwind, react,  Glass '), ['react', 'tailwind', 'glass']);
});

test('validateNewFileInput catches empty and malformed fields', () => {
  const invalid = validateNewFileInput({
    name: '',
    folderId: '',
    fileType: 'react',
    authorEmail: 'bad-email',
    tagsRaw: '',
    description: '',
    content: '',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.folderId);
  assert.ok(invalid.errors.authorEmail);

  const valid = validateNewFileInput({
    name: 'toast-banner.tsx',
    folderId: 'overlays',
    fileType: 'react',
    authorEmail: 'dev@snackdiv.io',
    tagsRaw: 'react, toast',
    description: 'Compact notification toast',
    content: 'export const Toast = () => null;',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});
