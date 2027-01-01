import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApiApp } from '../app.ts';
import { generateOpaqueToken, sha256Hex } from '../auth/crypto.ts';
import { AUTH_SESSION_COOKIE } from '../auth/routes.ts';
import { mutateAuthDb, setAuthDbFileForTests } from '../auth/store.ts';
import type { UserRecord } from '../auth/types.ts';
import { evaluateAchievementProgress } from './achievements.ts';
import { sanitizeHttpUrl, sanitizeProfileCss } from './sanitizers.ts';
import {
  buildAuthorizedPublicProfile,
  createAccountForUser,
  ensureUserProfileInDb,
  mutateProfilesDb,
  readProfilesDb,
  setProfileDbFileForTests,
} from './store.ts';

async function createSignedSessionCookie(params: {
  userId: string;
  username: string;
  email: string;
  fullName?: string;
}): Promise<string> {
  const rawToken = generateOpaqueToken(32);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 3600_000).toISOString();

  const userRecord: UserRecord = {
    id: params.userId,
    fullName: params.fullName ?? '',
    username: params.username,
    displayUsername: params.username,
    email: params.email,
    avatarUrl: null,
    role: 'member',
    emailVerified: true,
    emailVerifiedAt: now,
    acceptedTermsAt: now,
    acceptedPrivacyAt: now,
    lastLoginAt: now,
    failedLoginAttempts: 0,
    lockedUntil: null,
    createdAt: now,
    updatedAt: now,
  };

  await mutateAuthDb((db) => {
    db.users.push(userRecord);
    db.sessions.push({
      id: `sess-${params.userId}-${Date.now()}`,
      userId: params.userId,
      tokenHash: sha256Hex(rawToken),
      stage: 'authenticated',
      authMethod: 'google',
      deviceLabel: 'Test Runner',
      browser: 'Chrome',
      os: 'Linux',
      ipAddress: '127.0.0.1',
      userAgent: 'node-test',
      createdAt: now,
      lastActiveAt: now,
      expiresAt,
      revokedAt: null,
    });
  });

  await mutateProfilesDb((db) => {
    ensureUserProfileInDb(db, userRecord);
  });

  return `${AUTH_SESSION_COOKIE}=${rawToken}`;
}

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
  assert.equal(sanitizeHttpUrl('https://tressles.vercel.app/@alice'), 'https://tressles.vercel.app/@alice');
});

test('Empty database starts with zero demo accounts and scrubs legacy seeded accounts', () => {
  const tmpFile = path.join(os.tmpdir(), `pendiv-empty-test-${Date.now()}.json`);
  setProfileDbFileForTests(tmpFile);
  try {
    const emptyDb = readProfilesDb();
    assert.equal(Object.keys(emptyDb.accounts).length, 0);
    assert.equal(emptyDb.projects.length, 0);

    // Simulate legacy disk data containing seeded creator-elena record
    fs.writeFileSync(
      tmpFile,
      JSON.stringify({
        version: 1,
        accounts: {
          'creator-elena': createAccountForUser({
            userId: 'creator-elena',
            username: 'elenavance',
            displayUsername: 'elenavance',
            displayName: 'Elena Vance',
            avatarUrl: null,
          }),
        },
        projects: [
          {
            id: 'proj-elena-1',
            ownerId: 'creator-elena',
            slug: 'demo',
            title: 'Demo',
          },
        ],
        testimonials: [],
        activities: [],
        visits: [],
        follows: [],
        endorsements: [],
        threads: [],
        messages: [],
        collaborationInvites: [],
      }),
      'utf8'
    );

    const scrubbed = readProfilesDb();
    assert.equal(Object.keys(scrubbed.accounts).length, 0);
    assert.equal(scrubbed.projects.length, 0);
  } finally {
    setProfileDbFileForTests(null);
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('New accounts initialize empty optional fields and server privacy gates redact hidden details', async () => {
  const tmpFile = path.join(os.tmpdir(), `pendiv-prof-test-${Date.now()}.json`);
  setProfileDbFileForTests(tmpFile);
  try {
    const alice = createAccountForUser({
      userId: 'usr-alice',
      username: 'alice',
      displayUsername: 'alice',
      displayName: '',
      avatarUrl: null,
    });
    assert.equal(alice.core.displayName, '');
    assert.equal(alice.core.professionalTitle, '');
    assert.equal(alice.core.bio, '');
    assert.equal(alice.core.location, '');
    assert.equal(alice.core.website, '');
    assert.equal(alice.core.organizationAffiliation, '');
    assert.equal(alice.core.status, 'unset');
    assert.deepEqual(alice.identity.skills, []);
    assert.deepEqual(alice.integrations, []);
    assert.deepEqual(alice.studio.versions, []);

    alice.core.bio = 'Private draft bio';
    alice.core.location = 'Tokyo';
    alice.core.website = 'https://alice.example';
    alice.core.organizationAffiliation = 'Acme Lab';
    alice.core.status = 'available';
    alice.core.statusMessage = 'Available';
    alice.privacy.customDomain.dnsTxtRecord = 'pendiv-verify=secret-token';
    alice.core.header.visibility.location = false;
    alice.core.header.visibility.bio = false;
    alice.core.header.visibility.website = false;
    alice.core.header.visibility.organization = false;
    alice.core.header.visibility.status = false;
    alice.core.header.visibility.joinDate = false;
    alice.core.header.visibility.socialLinks = false;

    await mutateProfilesDb((db) => {
      db.accounts[alice.core.userId] = alice;
    });

    const db = readProfilesDb();

    // Guest sees empty redacted values for hidden header visibility fields & no dnsTxtRecord
    const guestRes = buildAuthorizedPublicProfile(db, alice, null);
    assert.equal(guestRes.allowed, true);
    if (guestRes.allowed) {
      assert.equal(guestRes.data.viewerIsOwner, false);
      assert.equal(guestRes.data.profile.location, '');
      assert.equal(guestRes.data.profile.bio, '');
      assert.equal(guestRes.data.profile.website, '');
      assert.equal(guestRes.data.profile.organizationAffiliation, '');
      assert.equal(guestRes.data.profile.status, 'unset');
      assert.equal(guestRes.data.profile.statusMessage, '');
      assert.equal(guestRes.data.profile.joinDate, '');
      assert.deepEqual(guestRes.data.integrations, []);
      assert.equal(guestRes.data.customDomain.dnsTxtRecord, '');
    }

    // Owner sees their own unredacted fields
    const ownerRes = buildAuthorizedPublicProfile(db, alice, alice.core.userId);
    assert.equal(ownerRes.allowed, true);
    if (ownerRes.allowed) {
      assert.equal(ownerRes.data.viewerIsOwner, true);
      assert.equal(ownerRes.data.profile.location, 'Tokyo');
      assert.equal(ownerRes.data.profile.bio, 'Private draft bio');
    }

    // Blocked user gets denied server-side
    alice.blockedUsers.push({
      userId: 'usr-blocked',
      username: 'blockeduser',
      displayName: '',
      restrictedOnly: false,
      blockedAt: new Date().toISOString(),
    });
    const blockedRes = buildAuthorizedPublicProfile(db, alice, 'usr-blocked');
    assert.deepEqual(blockedRes, { allowed: false, reason: 'blocked' });

    // Private profile denies non-owner, allows owner
    alice.privacy.profileVisibility = 'private';
    const privViewer = buildAuthorizedPublicProfile(db, alice, 'usr-other');
    assert.deepEqual(privViewer, { allowed: false, reason: 'private' });
    const privOwner = buildAuthorizedPublicProfile(db, alice, alice.core.userId);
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

test('Auth isolation across guest, signed-in owner, account switching, and sign-out', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pendiv-e2e-prof-'));
  const tmpProfileFile = path.join(tmpDir, 'profiles.json');
  const tmpAuthFile = path.join(tmpDir, 'auth.json');
  setProfileDbFileForTests(tmpProfileFile);
  setAuthDbFileForTests(tmpAuthFile);

  const app = createApiApp();
  const server = app.listen(0);
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Guest requests: /me is 401, removed demo profiles are 404
    const guestMe = await fetch(`${base}/api/profiles/me`);
    assert.equal(guestMe.status, 401);

    const guestDemo = await fetch(`${base}/api/profiles/by-username/elenavance`);
    assert.equal(guestDemo.status, 404);

    const draftUnauth = await fetch(`${base}/api/profiles/me/studio/draft`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'Pendiv' },
      body: JSON.stringify({}),
    });
    assert.equal(draftUnauth.status, 401);

    // 2. Sign in as Alice (new empty account)
    const aliceCookie = await createSignedSessionCookie({
      userId: 'usr-alice-1',
      username: 'alice',
      email: 'alice@example.com',
    });

    const aliceMeRes = await fetch(`${base}/api/profiles/me`, {
      headers: { Cookie: aliceCookie },
    });
    assert.equal(aliceMeRes.status, 200);
    const aliceMe = (await aliceMeRes.json()) as {
      core: { username: string; bio: string; status: string };
      identity: { skills: unknown[] };
    };
    assert.equal(aliceMe.core.username, 'alice');
    assert.equal(aliceMe.core.bio, '');
    assert.equal(aliceMe.core.status, 'unset');
    assert.deepEqual(aliceMe.identity.skills, []);

    // Owner updates Alice's core profile
    const patchAlice = await fetch(`${base}/api/profiles/me/core`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        Cookie: aliceCookie,
      },
      body: JSON.stringify({
        displayName: 'Alice Chen',
        bio: 'Systems Engineer',
        status: 'available',
      }),
    });
    assert.equal(patchAlice.status, 200);

    const alicePubAsOwner = await fetch(`${base}/api/profiles/by-username/alice`, {
      headers: { Cookie: aliceCookie },
    });
    assert.equal(alicePubAsOwner.status, 200);
    const aliceOwnerJson = (await alicePubAsOwner.json()) as {
      viewerIsOwner: boolean;
      profile: { displayName: string; bio: string };
    };
    assert.equal(aliceOwnerJson.viewerIsOwner, true);
    assert.equal(aliceOwnerJson.profile.displayName, 'Alice Chen');

    // Guest viewing public Alice gets viewerIsOwner=false
    const alicePubAsGuest = await fetch(`${base}/api/profiles/by-username/alice`);
    assert.equal(alicePubAsGuest.status, 200);
    const aliceGuestJson = (await alicePubAsGuest.json()) as { viewerIsOwner: boolean };
    assert.equal(aliceGuestJson.viewerIsOwner, false);

    // 3. Switch to Bob's session: /me loads Bob cleanly without retaining Alice's fields
    const bobCookie = await createSignedSessionCookie({
      userId: 'usr-bob-2',
      username: 'bob',
      email: 'bob@example.com',
    });

    const bobMeRes = await fetch(`${base}/api/profiles/me`, {
      headers: { Cookie: bobCookie },
    });
    assert.equal(bobMeRes.status, 200);
    const bobMe = (await bobMeRes.json()) as {
      core: { username: string; displayName: string; bio: string };
    };
    assert.equal(bobMe.core.username, 'bob');
    assert.equal(bobMe.core.displayName, '');
    assert.equal(bobMe.core.bio, '');

    // Bob viewing Alice gets viewerIsOwner=false
    const aliceViewedByBob = await fetch(`${base}/api/profiles/by-username/alice`, {
      headers: { Cookie: bobCookie },
    });
    assert.equal(aliceViewedByBob.status, 200);
    const aliceByBobJson = (await aliceViewedByBob.json()) as { viewerIsOwner: boolean };
    assert.equal(aliceByBobJson.viewerIsOwner, false);

    // Alice switches her profile to private; guest & Bob are blocked with 403 while Alice still sees 200
    const privPatch = await fetch(`${base}/api/profiles/me/privacy`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        Cookie: aliceCookie,
      },
      body: JSON.stringify({ privacy: { profileVisibility: 'private' } }),
    });
    assert.equal(privPatch.status, 200);

    const alicePrivateForBob = await fetch(`${base}/api/profiles/by-username/alice`, {
      headers: { Cookie: bobCookie },
    });
    assert.equal(alicePrivateForBob.status, 403);

    const alicePrivateForOwner = await fetch(`${base}/api/profiles/by-username/alice`, {
      headers: { Cookie: aliceCookie },
    });
    assert.equal(alicePrivateForOwner.status, 200);

    // 4. Sign out Alice -> session token revoked immediately; /me returns 401 and private profile returns 403
    const logoutRes = await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: { 'X-Requested-With': 'Pendiv', Cookie: aliceCookie },
    });
    assert.equal(logoutRes.status, 200);

    const aliceMeAfterLogout = await fetch(`${base}/api/profiles/me`, {
      headers: { Cookie: aliceCookie },
    });
    assert.equal(aliceMeAfterLogout.status, 401);

    const alicePrivateAfterLogout = await fetch(`${base}/api/profiles/by-username/alice`, {
      headers: { Cookie: aliceCookie },
    });
    assert.equal(alicePrivateAfterLogout.status, 403);

    // 5. Single Sidebar Layout enforcement across initial state, draft, publish, and public view
    const bobInitialPublic = (await (
      await fetch(`${base}/api/profiles/by-username/bob`)
    ).json()) as { publishedLayout: { layoutVariant?: string } };
    assert.equal(bobInitialPublic.publishedLayout.layoutVariant, 'sidebar');

    const bobDraftMe = (await (
      await fetch(`${base}/api/profiles/me`, { headers: { Cookie: bobCookie } })
    ).json()) as { studio: { draft: Record<string, unknown> } };
    const bobDraft = { ...bobDraftMe.studio.draft, layoutVariant: 'magazine' };

    const draftSaveRes = await fetch(`${base}/api/profiles/me/studio/draft`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        Cookie: bobCookie,
      },
      body: JSON.stringify({ draft: bobDraft }),
    });
    assert.equal(draftSaveRes.status, 200);
    const savedBundle = (await draftSaveRes.json()) as {
      bundle: { studio: { draft: { layoutVariant?: string } } };
    };
    assert.equal(savedBundle.bundle.studio.draft.layoutVariant, 'sidebar');

    const pubLayoutRes = await fetch(`${base}/api/profiles/me/studio/publish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        Cookie: bobCookie,
      },
      body: JSON.stringify({ label: 'Sidebar publish', draft: { ...bobDraft, layoutVariant: 'classic' } }),
    });
    assert.equal(pubLayoutRes.status, 200);

    const bobPublic = (await (
      await fetch(`${base}/api/profiles/by-username/bob`)
    ).json()) as { publishedLayout: { layoutVariant?: string } };
    assert.equal(bobPublic.publishedLayout.layoutVariant, 'sidebar');

    // Sitemap only exposes public indexable accounts (Bob is public, Alice is private)
    const sitemapRes = await fetch(`${base}/api/profiles/sitemap.xml`);
    assert.equal(sitemapRes.status, 200);
    const xml = await sitemapRes.text();
    assert.ok(xml.includes('/@bob'));
    assert.ok(!xml.includes('/@alice'));
    assert.ok(!xml.includes('/@elenavance'));
  } finally {
    server.close();
    setProfileDbFileForTests(null);
    setAuthDbFileForTests(null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Username 7-day cooldown, media upload validation, metadata safety, and project fields', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pendiv-features-test-'));
  const tmpProfileFile = path.join(tmpDir, 'profiles.json');
  const tmpAuthFile = path.join(tmpDir, 'auth.json');
  setProfileDbFileForTests(tmpProfileFile);
  setAuthDbFileForTests(tmpAuthFile);

  const app = createApiApp();
  const server = app.listen(0);
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const base = `http://127.0.0.1:${port}`;

  let uploadedFileId: string | null = null;
  try {
    const cookie = await createSignedSessionCookie({
      userId: 'usr-carol-3',
      username: 'carol_init',
      email: 'carol@example.com',
    });

    // 1. Username 7-day cooldown: first rename succeeds
    const rename1 = await fetch(`${base}/api/profiles/me/core`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        Cookie: cookie,
      },
      body: JSON.stringify({
        username: 'carol_dev',
        displayNameFont: 'dm-sans',
        mobileAvatarPosition: 'center',
      }),
    });
    assert.equal(rename1.status, 200);
    const rename1Json = (await rename1.json()) as {
      core: {
        username: string;
        displayNameFont?: string;
        mobileAvatarPosition?: string;
        lastUsernameChangedAt?: string;
      };
    };
    assert.equal(rename1Json.core.username, 'carol_dev');
    assert.equal(rename1Json.core.displayNameFont, 'dm-sans');
    assert.equal(rename1Json.core.mobileAvatarPosition, 'center');
    assert.ok(rename1Json.core.lastUsernameChangedAt);

    // Non-owner public view must NOT leak lastUsernameChangedAt
    const pubAsGuest = (await (
      await fetch(`${base}/api/profiles/by-username/carol_dev`)
    ).json()) as { profile: { lastUsernameChangedAt?: string; displayNameFont?: string; mobileAvatarPosition?: string } };
    assert.equal(pubAsGuest.profile.lastUsernameChangedAt, undefined);
    assert.equal(pubAsGuest.profile.displayNameFont, 'dm-sans');
    assert.equal(pubAsGuest.profile.mobileAvatarPosition, 'center');

    // Second rename within 7 days is blocked with 429 + nextAllowedAt
    const rename2 = await fetch(`${base}/api/profiles/me/core`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        Cookie: cookie,
      },
      body: JSON.stringify({ username: 'carol_second' }),
    });
    assert.equal(rename2.status, 429);
    const rename2Json = (await rename2.json()) as { nextAllowedAt?: string; error?: string };
    assert.ok(rename2Json.nextAllowedAt);
    assert.ok(rename2Json.error);

    // Same username casing/no-op change is still allowed during cooldown
    const sameNameRes = await fetch(`${base}/api/profiles/me/core`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        Cookie: cookie,
      },
      body: JSON.stringify({ username: 'CAROL_DEV', bio: 'Updated bio' }),
    });
    assert.equal(sameNameRes.status, 200);

    // 2. Image upload validation: reject spoofed PNG magic bytes
    const spoofedUpload = await fetch(`${base}/api/profiles/me/upload-image`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        Cookie: cookie,
      },
      body: JSON.stringify({
        purpose: 'avatar',
        dataUrl: `data:image/png;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`,
      }),
    });
    assert.equal(spoofedUpload.status, 400);

    // Valid 1x1 PNG succeeds and is served with nosniff
    const validPngBytes = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c63f8cfc0f01f00050001ff89993d1d0000000049454e44ae426082',
      'hex'
    );
    const validUpload = await fetch(`${base}/api/profiles/me/upload-image`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        Cookie: cookie,
      },
      body: JSON.stringify({
        purpose: 'banner',
        dataUrl: `data:image/png;base64,${validPngBytes.toString('base64')}`,
      }),
    });
    assert.equal(validUpload.status, 201);
    const validUploadJson = (await validUpload.json()) as { url: string; fileId: string };
    uploadedFileId = validUploadJson.fileId;
    assert.match(validUploadJson.url, /^\/api\/profiles\/media\/[0-9a-f-]+\.png$/i);

    const mediaRes = await fetch(`${base}${validUploadJson.url}`);
    assert.equal(mediaRes.status, 200);
    assert.equal(mediaRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(mediaRes.headers.get('content-type'), 'image/png');

    // Path traversal attempts are rejected
    const traversalRes = await fetch(`${base}/api/profiles/media/..%2F..%2Fprofiles.json`);
    assert.ok(traversalRes.status === 400 || traversalRes.status === 404);

    // 3. Metadata SSRF & host protection
    for (const blockedUrl of [
      'http://127.0.0.1/admin',
      'http://169.254.169.254/latest/meta-data',
      'http://localhost:3000/api/profiles/me',
    ]) {
      const ssrfRes = await fetch(`${base}/api/profiles/me/metadata/website`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'Pendiv',
          Cookie: cookie,
        },
        body: JSON.stringify({ url: blockedUrl }),
      });
      assert.equal(ssrfRes.status, 400, `Expected 400 for blocked URL ${blockedUrl}`);
    }

    const badGithubRes = await fetch(`${base}/api/profiles/me/metadata/github`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        Cookie: cookie,
      },
      body: JSON.stringify({ url: 'https://evil.example/owner/repo' }),
    });
    assert.equal(badGithubRes.status, 400);

    // 4. Project creation and PATCH persist On Hold, long description, sanitized tags, banner, websiteMeta, repoMeta
    const longDesc = 'A'.repeat(600);
    const createProj = await fetch(`${base}/api/profiles/me/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        Cookie: cookie,
      },
      body: JSON.stringify({
        title: 'Pendiv Engine',
        category: 'Web Application',
        status: 'On Hold',
        description: longDesc,
        techTags: ['React', 'react', 'TypeScript', '  Node.js  '],
        coverImageUrl: validUploadJson.url,
        websiteUrl: 'https://example.com',
        repoUrl: 'https://github.com/vercel/next.js',
        websiteMeta: {
          title: 'Example App',
          siteName: 'Example',
          faviconUrl: 'https://example.com/favicon.ico',
        },
        repoMeta: {
          name: 'next.js',
          fullName: 'vercel/next.js',
          avatarUrl: 'https://avatars.githubusercontent.com/u/14985020',
        },
        visibility: 'public',
      }),
    });
    assert.equal(createProj.status, 201);
    const createProjJson = (await createProj.json()) as {
      projects: Array<{
        id: string;
        status: string;
        description: string;
        techTags: string[];
        coverImageUrl: string;
        websiteMeta?: { siteName?: string; faviconUrl?: string | null } | null;
        repoMeta?: { fullName?: string; avatarUrl?: string | null } | null;
      }>;
    };
    const created = createProjJson.projects[0];
    assert.ok(created);
    assert.equal(created.status, 'On Hold');
    assert.equal(created.description.length, 600);
    assert.deepEqual(created.techTags, ['React', 'TypeScript', 'Node.js']);
    assert.equal(created.coverImageUrl, validUploadJson.url);
    assert.equal(created.websiteMeta?.siteName, 'Example');
    assert.equal(created.repoMeta?.fullName, 'vercel/next.js');

    const patchProj = await fetch(`${base}/api/profiles/me/projects/${created.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        Cookie: cookie,
      },
      body: JSON.stringify({
        status: 'On Hold',
        description: 'B'.repeat(900),
        techTags: ['TypeScript', 'typescript', 'Vite'],
        coverImageUrl: validUploadJson.url,
        websiteMeta: {
          title: 'Updated Example',
          siteName: 'Example',
          faviconUrl: 'javascript:alert(1)',
        },
        repoMeta: {
          name: 'next.js',
          fullName: 'vercel/next.js',
          avatarUrl: 'data:image/svg+xml,<svg/>',
        },
      }),
    });
    assert.equal(patchProj.status, 200);
    const patchProjJson = (await patchProj.json()) as {
      projects: Array<{
        id: string;
        status: string;
        description: string;
        techTags: string[];
        websiteMeta?: { title?: string; faviconUrl?: string | null } | null;
        repoMeta?: { avatarUrl?: string | null } | null;
      }>;
    };
    const patched = patchProjJson.projects.find((p) => p.id === created.id);
    assert.ok(patched);
    assert.equal(patched.status, 'On Hold');
    assert.equal(patched.description.length, 900);
    assert.deepEqual(patched.techTags, ['TypeScript', 'Vite']);
    assert.equal(patched.websiteMeta?.title, 'Updated Example');
    assert.equal(patched.websiteMeta?.faviconUrl ?? null, null);
    assert.equal(patched.repoMeta?.avatarUrl ?? null, null);
  } finally {
    server.close();
    setProfileDbFileForTests(null);
    setAuthDbFileForTests(null);
    if (uploadedFileId) {
      const uploadPath = path.resolve(process.cwd(), 'data', 'uploads', uploadedFileId);
      if (fs.existsSync(uploadPath)) fs.unlinkSync(uploadPath);
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Gold Badge is granted strictly server-side to the designated verified account', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pendiv-gold-test-'));
  const tmpProfileFile = path.join(tmpDir, 'profiles.json');
  const tmpAuthFile = path.join(tmpDir, 'auth.json');
  setProfileDbFileForTests(tmpProfileFile);
  setAuthDbFileForTests(tmpAuthFile);

  const app = createApiApp();
  const server = app.listen(0);
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const base = `http://127.0.0.1:${port}`;

  try {
    const regularCookie = await createSignedSessionCookie({
      userId: 'usr-regular',
      username: 'regularuser',
      email: 'someoneelse@example.com',
    });

    // Regular user attempts to self-grant goldBadge via PATCH
    const spoofRes = await fetch(`${base}/api/profiles/me/core`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        Cookie: regularCookie,
      },
      body: JSON.stringify({ goldBadge: true, bio: 'Trying to spoof' }),
    });
    assert.equal(spoofRes.status, 200);
    const regularPub = (await (
      await fetch(`${base}/api/profiles/by-username/regularuser`)
    ).json()) as { profile: { goldBadge?: boolean } };
    assert.equal(regularPub.profile.goldBadge, false);

    // Designated verified account receives goldBadge automatically
    await createSignedSessionCookie({
      userId: 'usr-pendiv-rep',
      username: 'chanaus',
      email: 'ausachristianpaul@gmail.com',
    });
    const repPub = (await (
      await fetch(`${base}/api/profiles/by-username/chanaus`)
    ).json()) as { profile: { goldBadge?: boolean } };
    assert.equal(repPub.profile.goldBadge, true);
  } finally {
    server.close();
    setProfileDbFileForTests(null);
    setAuthDbFileForTests(null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Friends lifecycle and allowFriendRequests privacy enforcement', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pendiv-friends-test-'));
  const tmpProfileFile = path.join(tmpDir, 'profiles.json');
  const tmpAuthFile = path.join(tmpDir, 'auth.json');
  setProfileDbFileForTests(tmpProfileFile);
  setAuthDbFileForTests(tmpAuthFile);

  const app = createApiApp();
  const server = app.listen(0);
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const base = `http://127.0.0.1:${port}`;

  try {
    const aCookie = await createSignedSessionCookie({
      userId: 'usr-fr-a',
      username: 'frienda',
      email: 'frienda@example.com',
    });
    const bCookie = await createSignedSessionCookie({
      userId: 'usr-fr-b',
      username: 'friendb',
      email: 'friendb@example.com',
    });

    // Ensure both profiles exist
    await fetch(`${base}/api/profiles/me`, { headers: { Cookie: aCookie } });
    await fetch(`${base}/api/profiles/me`, { headers: { Cookie: bCookie } });

    // A sends friend request to B
    const reqRes = await fetch(`${base}/api/profiles/by-username/friendb/friend-request`, {
      method: 'POST',
      headers: { 'X-Requested-With': 'Pendiv', Cookie: aCookie },
    });
    assert.equal(reqRes.status, 200);
    const reqProfile = (await reqRes.json()) as { social: { friendStatus?: string } };
    assert.equal(reqProfile.social.friendStatus, 'outgoing-pending');

    // B sees incoming-pending and accepts
    const bViewA = (await (
      await fetch(`${base}/api/profiles/by-username/frienda`, { headers: { Cookie: bCookie } })
    ).json()) as { social: { friendStatus?: string } };
    assert.equal(bViewA.social.friendStatus, 'incoming-pending');

    const accRes = await fetch(`${base}/api/profiles/by-username/frienda/friend-accept`, {
      method: 'POST',
      headers: { 'X-Requested-With': 'Pendiv', Cookie: bCookie },
    });
    assert.equal(accRes.status, 200);
    const accProfile = (await accRes.json()) as { social: { friendStatus?: string; friendsCount?: number } };
    assert.equal(accProfile.social.friendStatus, 'friends');
    assert.equal(accProfile.social.friendsCount, 1);

    // Unfriend removes friendship
    const delRes = await fetch(`${base}/api/profiles/by-username/friendb/friend`, {
      method: 'DELETE',
      headers: { 'X-Requested-With': 'Pendiv', Cookie: aCookie },
    });
    assert.equal(delRes.status, 200);
    const delProfile = (await delRes.json()) as { social: { friendStatus?: string; friendsCount?: number } };
    assert.equal(delProfile.social.friendStatus, 'none');
    assert.equal(delProfile.social.friendsCount, 0);

    // B disables friend requests
    const privRes = await fetch(`${base}/api/profiles/me/privacy`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        Cookie: bCookie,
      },
      body: JSON.stringify({ privacy: { allowFriendRequests: 'none' } }),
    });
    assert.equal(privRes.status, 200);

    const deniedRes = await fetch(`${base}/api/profiles/by-username/friendb/friend-request`, {
      method: 'POST',
      headers: { 'X-Requested-With': 'Pendiv', Cookie: aCookie },
    });
    assert.equal(deniedRes.status, 403);
  } finally {
    server.close();
    setProfileDbFileForTests(null);
    setAuthDbFileForTests(null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Auto-resolves authDb users by username, returns profile from ensure-peer, normalizes PUBLIC_WS_URL, and serves Tressle.apk metadata', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tressle-dir-resolve-'));
  const tmpProfileFile = path.join(tmpDir, 'profiles.json');
  const tmpAuthFile = path.join(tmpDir, 'auth.json');
  setProfileDbFileForTests(tmpProfileFile);
  setAuthDbFileForTests(tmpAuthFile);

  const prevPublicWsUrl = process.env.PUBLIC_WS_URL;
  process.env.PUBLIC_WS_URL = 'tressle-ws.onrender.com';

  const app = createApiApp();
  const server = app.listen(0);
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const base = `http://127.0.0.1:${port}`;

  try {
    const viewerCookie = await createSignedSessionCookie({
      userId: 'usr-viewer-dir',
      username: 'viewer_dir',
      email: 'viewerdir@example.com',
      fullName: 'Viewer Dir',
    });
    // Register chanaus only in authDb (not yet materialized in profiles.json)
    await createSignedSessionCookie({
      userId: 'usr-chanaus-1',
      username: 'chanaus',
      email: 'chanaus@example.com',
      fullName: 'Chanaus',
    });

    // 1. Direct lookup on /by-username/chanaus must resolve from authDb without 404
    const lookupRes = await fetch(`${base}/api/profiles/by-username/chanaus`, {
      headers: { Cookie: viewerCookie },
    });
    assert.equal(lookupRes.status, 200);
    const lookupJson = (await lookupRes.json()) as { profile: { username: string; displayName: string } };
    assert.equal(lookupJson.profile.username, 'chanaus');
    assert.equal(lookupJson.profile.displayName, 'Chanaus');

    // 2. ensure-peer returns full profile payload directly
    const peerRes = await fetch(`${base}/api/profiles/ensure-peer`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Pendiv',
        Cookie: viewerCookie,
      },
      body: JSON.stringify({
        userId: 'fb-uid-remote-1',
        username: 'remotepeer',
        displayUsername: 'remotepeer',
        displayName: 'Remote Peer',
      }),
    });
    assert.equal(peerRes.status, 200);
    const peerJson = (await peerRes.json()) as {
      ok: boolean;
      username: string;
      profile?: { profile: { username: string; displayName: string } };
    };
    assert.equal(peerJson.ok, true);
    assert.equal(peerJson.username, 'remotepeer');
    assert.equal(peerJson.profile?.profile.username, 'remotepeer');

    // 3. /api/realtime/info normalizes scheme-less PUBLIC_WS_URL
    const infoRes = await fetch(`${base}/api/realtime/info`);
    assert.equal(infoRes.status, 200);
    const infoJson = (await infoRes.json()) as { wsSupported: boolean; wsUrl: string | null };
    assert.equal(infoJson.wsSupported, true);
    assert.equal(infoJson.wsUrl, 'wss://tressle-ws.onrender.com/ws');

    // 4. /api/app/android-status reports Tressle.apk download path and filename
    const apkStatusRes = await fetch(`${base}/api/app/android-status`);
    assert.equal(apkStatusRes.status, 200);
    const apkStatusJson = (await apkStatusRes.json()) as {
      fileName: string;
      downloadUrl: string | null;
    };
    assert.equal(apkStatusJson.fileName, 'Tressle.apk');
    assert.equal(apkStatusJson.downloadUrl, '/api/app/android-download/Tressle.apk');
  } finally {
    if (prevPublicWsUrl === undefined) {
      delete process.env.PUBLIC_WS_URL;
    } else {
      process.env.PUBLIC_WS_URL = prevPublicWsUrl;
    }
    server.close();
    setProfileDbFileForTests(null);
    setAuthDbFileForTests(null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
