import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApiApp } from '../app.ts';
import { evaluateAchievementProgress } from './achievements.ts';
import { sanitizeHttpUrl, sanitizeProfileCss } from './sanitizers.ts';
import {
  buildAuthorizedPublicProfile,
  readProfilesDb,
  setProfileDbFileForTests,
} from './store.ts';

test('CSS sanitizer strips dangerous vectors and scopes rules to profile canvas', () => {
  const malicious = `
    @import url("https://evil.example/a.css");
    body { background: url(javascript:alert(1)); position: fixed; }
    .card { color: #ffffff; width: expression(alert(1)); }
    </style><script>alert(1)</script>
    @media (min-width: 768px) { .grid { gap: 24px; } }
  `;
  const result = sanitizeProfileCss(malicious, '#pendiv-profile-canvas-alice');
  assert.ok(!result.css.includes('@import'));
  assert.ok(!result.css.includes('javascript:'));
  assert.ok(!result.css.includes('expression('));
  assert.ok(!result.css.includes('<script'));
  assert.ok(!result.css.includes('position: fixed'));
  assert.ok(result.css.includes('#pendiv-profile-canvas-alice .card'));
  assert.ok(result.css.includes('color: #ffffff'));
  assert.ok(result.blockedPatterns >= 4);
});

test('URL sanitizer permits http/https and rejects javascript/data URIs', () => {
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeHttpUrl('https://pendiv.vercel.app/@alice'), 'https://pendiv.vercel.app/@alice');
});

test('Server-side privacy and blocking gates filter unauthorized profile access', () => {
  const tmpFile = path.join(os.tmpdir(), `pendiv-prof-test-${Date.now()}.json`);
  setProfileDbFileForTests(tmpFile);
  try {
    const db = readProfilesDb();
    const elena = db.accounts['creator-elena'];
    assert.ok(elena);

    // Public view works for anonymous viewer
    const pubRes = buildAuthorizedPublicProfile(db, elena, null);
    assert.equal(pubRes.allowed, true);

    // Blocked user gets denied server-side
    elena.blockedUsers.push({
      userId: 'usr-blocked',
      username: 'blockeduser',
      displayName: 'Blocked User',
      restrictedOnly: false,
      blockedAt: new Date().toISOString(),
    });
    const blockedRes = buildAuthorizedPublicProfile(db, elena, 'usr-blocked');
    assert.deepEqual(blockedRes, { allowed: false, reason: 'blocked' });

    // Private profile denies non-owner, allows owner
    elena.privacy.profileVisibility = 'private';
    const privViewer = buildAuthorizedPublicProfile(db, elena, 'usr-other');
    assert.deepEqual(privViewer, { allowed: false, reason: 'private' });

    const privOwner = buildAuthorizedPublicProfile(db, elena, elena.core.userId);
    assert.equal(privOwner.allowed, true);
  } finally {
    setProfileDbFileForTests(null);
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('Achievements unlock deterministically from verified milestones only', () => {
  const res = evaluateAchievementProgress(
    {
      hasCompleteIdentity: true,
      skillsCount: 5,
      publicProjectsCount: 3,
      publishedStudioVersions: 1,
      endorsementsAndTestimonials: 3,
      followersCount: 5,
      profileViews: 100,
      verified: true,
    },
    [],
    '2026-12-30T00:00:00.000Z'
  );
  assert.equal(res.newlyUnlocked.length, 8);
  assert.ok(res.progress.every((p) => p.unlocked && p.percent === 100));
});

test('Profile HTTP endpoints enforce auth on /me and serve public /@username & sitemap', async () => {
  const tmpFile = path.join(os.tmpdir(), `pendiv-api-test-${Date.now()}.json`);
  setProfileDbFileForTests(tmpFile);
  const app = createApiApp();
  const server = app.listen(0);
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const base = `http://127.0.0.1:${port}`;

  try {
    // Unauthenticated /me must return 401
    const meRes = await fetch(`${base}/api/profiles/me`);
    assert.equal(meRes.status, 401);

    // Public creator discovery returns seeded profiles
    const discRes = await fetch(`${base}/api/profiles/discover`);
    assert.equal(discRes.status, 200);
    const discJson = (await discRes.json()) as { creators: Array<{ username: string }> };
    assert.ok(discJson.creators.some((c) => c.username === 'elenavance'));

    // Public /@elenavance endpoint returns authorized public profile
    const elenaRes = await fetch(`${base}/api/profiles/by-username/elenavance`);
    assert.equal(elenaRes.status, 200);
    const elenaJson = (await elenaRes.json()) as { profile: { username: string }; badges: unknown[] };
    assert.equal(elenaJson.profile.username, 'elenavance');
    assert.ok(elenaJson.badges.length >= 1);

    // Visit recording increments analytics cleanly
    const visitRes = await fetch(`${base}/api/profiles/by-username/elenavance/visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'Pendiv' },
      body: JSON.stringify({ source: 'Direct' }),
    });
    assert.equal(visitRes.status, 200);

    // Dynamic sitemap outputs XML with /@elenavance
    const sitemapRes = await fetch(`${base}/api/profiles/sitemap.xml`);
    assert.equal(sitemapRes.status, 200);
    const xml = await sitemapRes.text();
    assert.ok(xml.includes('/@elenavance'));
  } finally {
    server.close();
    setProfileDbFileForTests(null);
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});
