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
  assert.equal(sanitizeHttpUrl('https://pendiv.vercel.app/@alice'), 'https://pendiv.vercel.app/@alice');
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
