import crypto from 'node:crypto';
import express, { type Express, type Request, type Response } from 'express';
import type {
  DisplayNameFontId,
  ExternalIntegrationLink,
  MobileAvatarPosition,
  PortfolioProject,
  PortfolioStatus,
  ProfileCollectionSummary,
  ProfileLayoutSnapshot,
  ProfileThemeTokens,
  ProjectRepoMeta,
  ProjectWebsiteMeta,
  TestimonialStatus,
} from '../../src/types/profile';
import { isValidCsrfRequest, resolveAuthenticatedSession } from '../auth/routes.ts';
import { mutateAuthDb, readAuthDb } from '../auth/store.ts';
import { emitChatMessage, emitProfileUpdated } from '../realtime/wsServer.ts';
import { resolveUploadedMediaFile, saveUploadedImageDataUrl } from './media.ts';
import { fetchGitHubRepoMetadata, fetchWebsiteMetadata } from './metadata.ts';
import {
  isValidDetectedLocationFormat,
  isValidLegitWebsiteUrl,
  sanitizeBirthdayIso,
  sanitizeColorValue,
  sanitizeHttpUrl,
  sanitizeLegitWebsiteUrl,
  sanitizeMediaOrHttpUrl,
  sanitizePlainText,
  sanitizeProfileCss,
} from './sanitizers.ts';
import {
  buildAuthorizedPublicProfile,
  buildOwnerBundle,
  ensurePeerProfileStubInDb,
  ensureUserProfileInDb,
  findAccountByUsername,
  mutateProfilesDb,
  normalizeExternalIntegrations,
  readProfilesDb,
  sanitizeLayoutSnapshot,
  syncAccountBadges,
  toCreatorSummaryCard,
} from './store.ts';
import {
  BUILT_IN_THEMES,
  PROFILE_TEMPLATES,
  WIDGET_LIBRARY_CATALOG,
} from './themes.ts';

function getOptionalViewerId(req: Request): string | null {
  try {
    const resolved = resolveAuthenticatedSession(req);
    return resolved ? resolved.user.id : null;
  } catch {
    return null;
  }
}

function hashVisitorFingerprint(req: Request): string {
  const ip =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket?.remoteAddress ||
    'local';
  const ua = (req.headers['user-agent'] as string) || 'browser';
  return crypto.createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 16);
}

function resolveCoarseRegion(req: Request): string {
  const country =
    (req.headers['x-vercel-ip-country'] as string) ||
    (req.headers['cf-ipcountry'] as string) ||
    '';
  if (country && /^[A-Z]{2}$/.test(country.trim().toUpperCase())) {
    return country.trim().toUpperCase();
  }
  const tz = typeof req.body?.timezone === 'string' ? req.body.timezone : '';
  if (tz.includes('/')) {
    return tz.split('/')[0].slice(0, 24);
  }
  return 'Global';
}

export function mountProfileRoutes(app: Express): void {
  const router = express.Router();

  router.use((req, res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      if (!isValidCsrfRequest(req)) {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }
    }
    next();
  });

  // ── Catalog, Themes, Templates & Sitemap ─────────────────────────────────
  router.get('/themes', (_req, res) => {
    res.json({
      themes: Object.values(BUILT_IN_THEMES),
      templates: PROFILE_TEMPLATES.map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        themeId: t.themeId,
        snapshot: t.buildSnapshot(),
      })),
      widgets: WIDGET_LIBRARY_CATALOG,
    });
  });

  router.get('/sitemap.xml', (req, res) => {
    const db = readProfilesDb();
    const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.headers.host || 'tressles.vercel.app';
    const proto = req.headers['x-forwarded-proto'] === 'http' ? 'http' : 'https';
    const baseUrl = `${proto}://${host}`;

    const urls = Object.values(db.accounts)
      .filter((acc) => acc.privacy.profileVisibility === 'public' && acc.privacy.seo.allowSearchIndexing)
      .map(
        (acc) =>
          `  <url><loc>${baseUrl}/@${encodeURIComponent(acc.core.username)}</loc><lastmod>${acc.core.updatedAt.slice(0, 10)}</lastmod></url>`
      )
      .join('\n');

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
  });

  const USERNAME_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
  const VALID_FONT_IDS = new Set<string>([
    'space-grotesk',
    'inter',
    'dm-sans',
    'ibm-plex-sans',
    'manrope',
    'sora',
    'instrument-serif',
    'jetbrains-mono',
  ]);
  const VALID_PROJECT_STATUSES = new Set<string>([
    'Concept',
    'In Development',
    'Beta',
    'Released',
    'Completed',
    'Maintained',
    'On Hold',
    'Archived',
  ]);

  function sanitizeTechTags(raw: unknown): string[] {
    if (!Array.isArray(raw)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of raw) {
      if (out.length >= 12) break;
      const cleaned = sanitizePlainText(item, 32).replace(/\s+/g, '-');
      if (!cleaned) continue;
      const lower = cleaned.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      out.push(cleaned);
    }
    return out;
  }

  function sanitizeWebsiteMeta(raw: unknown): ProjectWebsiteMeta | null {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as Record<string, unknown>;
    const title = sanitizePlainText(obj.title, 140) || undefined;
    const description = sanitizePlainText(obj.description, 260) || undefined;
    const siteName = sanitizePlainText(obj.siteName, 80) || undefined;
    const faviconUrl = typeof obj.faviconUrl === 'string' ? sanitizeHttpUrl(obj.faviconUrl) || undefined : undefined;
    const imageUrl = typeof obj.imageUrl === 'string' ? sanitizeHttpUrl(obj.imageUrl) || undefined : undefined;
    if (!title && !description && !siteName && !faviconUrl && !imageUrl) return null;
    return {
      title,
      description,
      siteName,
      faviconUrl,
      imageUrl,
      fetchedAt: typeof obj.fetchedAt === 'string' ? obj.fetchedAt.slice(0, 40) : new Date().toISOString(),
    };
  }

  function sanitizeRepoMeta(raw: unknown): ProjectRepoMeta | null {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as Record<string, unknown>;
    const fullName = sanitizePlainText(obj.fullName, 140);
    const name = sanitizePlainText(obj.name, 100);
    if (!fullName || !name) return null;
    return {
      fullName,
      name,
      description: sanitizePlainText(obj.description, 260) || undefined,
      avatarUrl: typeof obj.avatarUrl === 'string' ? sanitizeHttpUrl(obj.avatarUrl) || undefined : undefined,
      stars: typeof obj.stars === 'number' && Number.isFinite(obj.stars) && obj.stars >= 0 ? obj.stars : undefined,
      language: sanitizePlainText(obj.language, 48) || undefined,
      fetchedAt: typeof obj.fetchedAt === 'string' ? obj.fetchedAt.slice(0, 40) : new Date().toISOString(),
    };
  }

  // ── Media Upload & Serving ───────────────────────────────────────────────
  router.get('/media/:fileId', (req, res) => {
    const resolved = resolveUploadedMediaFile(req.params.fileId);
    if (!resolved) {
      res.status(404).json({ error: 'Media not found.' });
      return;
    }
    res.setHeader('Content-Type', resolved.contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved.filePath);
  });

  router.post('/me/upload-image', (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const saved = saveUploadedImageDataUrl(req.body?.dataUrl);
    if (!saved.ok) {
      res.status(400).json({ error: saved.error });
      return;
    }
    res.status(201).json({ url: saved.url, fileId: saved.fileId, size: saved.size });
  });

  // ── Safe External Metadata Lookups ───────────────────────────────────────
  router.post('/me/metadata/website', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'Provide a website URL.' });
      return;
    }
    const result = await fetchWebsiteMetadata(rawUrl);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ meta: result.meta });
  });

  router.post('/me/metadata/github', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'Provide a GitHub repository URL.' });
      return;
    }
    const result = await fetchGitHubRepoMetadata(rawUrl);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ meta: result.meta, canonicalUrl: result.canonicalUrl });
  });

  // ── Authenticated Owner Endpoints ────────────────────────────────────────
  router.get('/me', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Sign in to access your Tressle profile.' });
      return;
    }

    const bundle = await mutateProfilesDb((db) => {
      ensureUserProfileInDb(db, authSession.user);
      return buildOwnerBundle(db, authSession.user.id);
    });
    res.setHeader('Cache-Control', 'no-store, must-revalidate');
    res.json(bundle);
  });

  router.post('/me/hydrate', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const body = req.body ?? {};
    const incomingCore = body.core && typeof body.core === 'object' ? (body.core as Record<string, unknown>) : null;
    const incomingIdentity = body.identity && typeof body.identity === 'object' ? (body.identity as Record<string, unknown>) : null;
    const incomingIntegrations = Array.isArray(body.integrations) ? (body.integrations as ExternalIntegrationLink[]) : null;
    const incomingRev = typeof incomingCore?.revision === 'number' && Number.isFinite(incomingCore.revision)
      ? Math.max(0, Math.floor(incomingCore.revision))
      : 1;

    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const currentRev = acc.core.revision ?? 0;
      const nowIso = new Date().toISOString();

      if (currentRev > incomingRev) {
        return buildOwnerBundle(db, acc.core.userId);
      }

      if (incomingCore) {
        if (typeof incomingCore.displayName === 'string') {
          acc.core.displayName = sanitizePlainText(incomingCore.displayName, 80, acc.core.displayName);
        }
        if (typeof incomingCore.displayNameFont === 'string' && VALID_FONT_IDS.has(incomingCore.displayNameFont)) {
          acc.core.displayNameFont = incomingCore.displayNameFont as DisplayNameFontId;
        }
        if (
          typeof incomingCore.mobileAvatarPosition === 'string' &&
          ['left', 'center', 'right'].includes(incomingCore.mobileAvatarPosition)
        ) {
          acc.core.mobileAvatarPosition = incomingCore.mobileAvatarPosition as MobileAvatarPosition;
        }
        if (incomingCore.avatarUrl === null || typeof incomingCore.avatarUrl === 'string') {
          acc.core.avatarUrl = incomingCore.avatarUrl
            ? sanitizeMediaOrHttpUrl(incomingCore.avatarUrl) || acc.core.avatarUrl
            : null;
        }
        if (typeof incomingCore.professionalTitle === 'string') {
          acc.core.professionalTitle = sanitizePlainText(incomingCore.professionalTitle, 100);
          acc.identity.title = acc.core.professionalTitle;
        }
        if (typeof incomingCore.bio === 'string') {
          acc.core.bio = sanitizePlainText(incomingCore.bio, 500);
        }
        if (typeof incomingCore.location === 'string') {
          const loc = sanitizePlainText(incomingCore.location, 80);
          if (!loc || isValidDetectedLocationFormat(loc)) {
            acc.core.location = loc;
          }
        }
        if (typeof incomingCore.website === 'string') {
          const rawSite = incomingCore.website.trim();
          if (!rawSite) {
            acc.core.website = '';
          } else if (isValidLegitWebsiteUrl(rawSite)) {
            acc.core.website = sanitizeLegitWebsiteUrl(rawSite);
          }
        }
        if (typeof incomingCore.organizationAffiliation === 'string') {
          acc.core.organizationAffiliation = sanitizePlainText(incomingCore.organizationAffiliation, 80);
        }
        if (typeof incomingCore.birthday === 'string' && !acc.core.birthdayLocked && !acc.core.birthday) {
          const cleanBirthday = sanitizeBirthdayIso(incomingCore.birthday);
          if (cleanBirthday) {
            acc.core.birthday = cleanBirthday;
            acc.core.birthdayLocked = true;
          }
        }
        if (
          typeof incomingCore.status === 'string' &&
          ['unset', 'available', 'building', 'busy', 'open-to-collab', 'offline'].includes(incomingCore.status)
        ) {
          acc.core.status = incomingCore.status as typeof acc.core.status;
        }
        if (typeof incomingCore.statusMessage === 'string') {
          acc.core.statusMessage = sanitizePlainText(incomingCore.statusMessage, 120);
        }
        if (incomingCore.header && typeof incomingCore.header === 'object') {
          const h = incomingCore.header as Record<string, unknown>;
          const nextBannerUrl =
            h.bannerImageUrl === null
              ? null
              : typeof h.bannerImageUrl === 'string'
              ? sanitizeMediaOrHttpUrl(h.bannerImageUrl) || null
              : acc.core.header.bannerImageUrl;
          acc.core.header = {
            ...acc.core.header,
            accentColor: sanitizeColorValue(h.accentColor, acc.core.header.accentColor),
            surfaceColor: sanitizeColorValue(h.surfaceColor, acc.core.header.surfaceColor),
            textColor: sanitizeColorValue(h.textColor, acc.core.header.textColor),
            bannerBackground: sanitizeColorValue(h.bannerBackground, acc.core.header.bannerBackground),
            bannerImageUrl: nextBannerUrl,
            visibility: {
              ...acc.core.header.visibility,
              ...(h.visibility && typeof h.visibility === 'object' ? (h.visibility as Record<string, boolean>) : {}),
            },
          };
          acc.studio.draft.header = {
            ...acc.studio.draft.header,
            bannerBackground: acc.core.header.bannerBackground,
            bannerImageUrl: nextBannerUrl,
            visibility: { ...acc.core.header.visibility },
          };
          acc.studio.published.header = {
            ...acc.studio.published.header,
            bannerBackground: acc.core.header.bannerBackground,
            bannerImageUrl: nextBannerUrl,
            visibility: { ...acc.core.header.visibility },
          };
        }
      }

      if (incomingIdentity) {
        acc.identity = {
          ...acc.identity,
          ...(incomingIdentity as Partial<typeof acc.identity>),
          title: sanitizePlainText(incomingIdentity.title ?? acc.identity.title, 100),
        };
      }

      if (incomingIntegrations) {
        acc.integrations = normalizeExternalIntegrations(incomingIntegrations);
      }

      acc.core.revision = Math.max(currentRev + 1, incomingRev, 1);
      acc.core.updatedAt = nowIso;
      syncAccountBadges(db, acc.core.userId, nowIso);
      return buildOwnerBundle(db, acc.core.userId);
    });

    await mutateAuthDb((authDb) => {
      const u = authDb.users.find((item) => item.id === authSession.user.id);
      if (u) {
        u.fullName = bundle.core.displayName;
        u.username = bundle.core.username;
        u.displayUsername = bundle.core.displayUsername;
        u.updatedAt = new Date().toISOString();
      }
    }).catch(() => undefined);

    emitProfileUpdated(bundle);
    res.json(bundle);
  });

  router.patch('/me/core', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const body = req.body ?? {};
    const outcome = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const nowIso = new Date().toISOString();

      if (typeof body.username === 'string') {
        const cleaned = body.username.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 24);
        const lower = cleaned.toLowerCase();
        if (lower.length < 3) {
          return { error: 'Username must be at least 3 valid characters.', status: 400 as const };
        }
        if (lower !== acc.core.username) {
          if (acc.core.lastUsernameChangedAt) {
            const lastMs = new Date(acc.core.lastUsernameChangedAt).getTime();
            const elapsedMs = Date.now() - lastMs;
            if (Number.isFinite(lastMs) && elapsedMs < USERNAME_COOLDOWN_MS) {
              const remainingMs = USERNAME_COOLDOWN_MS - elapsedMs;
              const remainingDays = Math.floor(remainingMs / (24 * 60 * 60 * 1000));
              const remainingHours = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)));
              const nextAllowedAt = new Date(lastMs + USERNAME_COOLDOWN_MS).toISOString();
              return {
                error:
                  remainingDays >= 1
                    ? `Username can only be changed once every 7 days. Try again in ${remainingDays} day${remainingDays === 1 ? '' : 's'}.`
                    : `Username can only be changed once every 7 days. Try again in ${remainingHours} hour${remainingHours === 1 ? '' : 's'}.`,
                nextAllowedAt,
                status: 429 as const,
              };
            }
          }
          const taken = Object.values(db.accounts).some(
            (other) => other.core.userId !== acc.core.userId && other.core.username === lower
          );
          if (taken) {
            return { error: `Username @${lower} is already taken.`, status: 409 as const };
          }
          acc.core.username = lower;
          acc.core.displayUsername = cleaned;
          acc.core.lastUsernameChangedAt = nowIso;
        } else if (cleaned !== acc.core.displayUsername) {
          acc.core.displayUsername = cleaned;
        }
      }

      if (typeof body.displayName === 'string') {
        const trimmedName = body.displayName.trim();
        acc.core.displayName = trimmedName ? sanitizePlainText(trimmedName, 80, acc.core.displayName) : '';
      }
      if (typeof body.displayNameFont === 'string' && VALID_FONT_IDS.has(body.displayNameFont)) {
        acc.core.displayNameFont = body.displayNameFont as DisplayNameFontId;
      }
      if (
        typeof body.mobileAvatarPosition === 'string' &&
        ['left', 'center', 'right'].includes(body.mobileAvatarPosition)
      ) {
        acc.core.mobileAvatarPosition = body.mobileAvatarPosition as MobileAvatarPosition;
      }
      if (typeof body.avatarUrl === 'string' || body.avatarUrl === null) {
        acc.core.avatarUrl = body.avatarUrl ? sanitizeMediaOrHttpUrl(body.avatarUrl) || null : null;
      }
      if (typeof body.professionalTitle === 'string') {
        acc.core.professionalTitle = sanitizePlainText(body.professionalTitle, 100);
        acc.identity.title = acc.core.professionalTitle;
      }
      if (typeof body.bio === 'string') {
        acc.core.bio = sanitizePlainText(body.bio, 500);
      }
      if (typeof body.location === 'string') {
        const cleanedLoc = sanitizePlainText(body.location, 80);
        if (cleanedLoc && !isValidDetectedLocationFormat(cleanedLoc)) {
          return { error: 'Please select a valid detected location.', status: 400 as const };
        }
        acc.core.location = cleanedLoc;
      }
      if (typeof body.website === 'string') {
        const rawSite = body.website.trim();
        if (!rawSite || /^https?:\/\/?$/i.test(rawSite)) {
          acc.core.website = '';
        } else {
          if (!isValidLegitWebsiteUrl(rawSite)) {
            return {
              error: 'Enter a valid website domain (e.g. https://example.com).',
              status: 400 as const,
            };
          }
          acc.core.website = sanitizeLegitWebsiteUrl(rawSite);
        }
      }
      if (typeof body.birthday === 'string') {
        const cleanBirthday = sanitizeBirthdayIso(body.birthday);
        if (!cleanBirthday) {
          return { error: 'Enter a valid birthday date.', status: 400 as const };
        }
        if (acc.core.birthdayLocked || (acc.core.birthday && acc.core.birthday.length > 0)) {
          return {
            error: 'Birthday can only be added once and cannot be changed.',
            status: 403 as const,
          };
        }
        acc.core.birthday = cleanBirthday;
        acc.core.birthdayLocked = true;
      }
      if (typeof body.organizationAffiliation === 'string') {
        acc.core.organizationAffiliation = sanitizePlainText(body.organizationAffiliation, 80);
      }
      if (
        typeof body.status === 'string' &&
        ['unset', 'available', 'building', 'busy', 'open-to-collab', 'offline'].includes(body.status)
      ) {
        acc.core.status = body.status;
      }
      if (typeof body.statusMessage === 'string') {
        acc.core.statusMessage = sanitizePlainText(body.statusMessage, 120);
      }
      if (body.header && typeof body.header === 'object') {
        const nextBannerUrl =
          body.header.bannerImageUrl === null
            ? null
            : typeof body.header.bannerImageUrl === 'string'
            ? sanitizeMediaOrHttpUrl(body.header.bannerImageUrl) || null
            : acc.core.header.bannerImageUrl;
        acc.core.header = {
          ...acc.core.header,
          ...body.header,
          accentColor: sanitizeColorValue(body.header.accentColor, acc.core.header.accentColor),
          surfaceColor: sanitizeColorValue(body.header.surfaceColor, acc.core.header.surfaceColor),
          textColor: sanitizeColorValue(body.header.textColor, acc.core.header.textColor),
          bannerBackground: sanitizeColorValue(
            body.header.bannerBackground,
            acc.core.header.bannerBackground
          ),
          bannerImageUrl: nextBannerUrl,
          visibility: {
            ...acc.core.header.visibility,
            ...(body.header.visibility ?? {}),
          },
        };
        // Keep studio draft/published header banner synced cleanly when edited on the single customization page
        acc.studio.draft.header = {
          ...acc.studio.draft.header,
          bannerBackground: acc.core.header.bannerBackground,
          bannerImageUrl: nextBannerUrl,
          visibility: { ...acc.core.header.visibility },
        };
        acc.studio.published.header = {
          ...acc.studio.published.header,
          bannerBackground: acc.core.header.bannerBackground,
          bannerImageUrl: nextBannerUrl,
          visibility: { ...acc.core.header.visibility },
        };
      }
      if (Array.isArray(body.navigation)) {
        acc.core.navigation = body.navigation
          .slice(0, 10)
          .map((item: { key: string; label: string; visible: boolean; order: number }, idx: number) => ({
            key: item.key,
            label: sanitizePlainText(item.label, 28, item.key),
            visible: Boolean(item.visible),
            order: typeof item.order === 'number' ? item.order : idx,
          }));
      }

      acc.core.revision = (acc.core.revision ?? 0) + 1;
      acc.core.updatedAt = nowIso;
      syncAccountBadges(db, acc.core.userId, nowIso);
      return { status: 200 as const, bundle: buildOwnerBundle(db, acc.core.userId) };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({
        error: outcome.error,
        ...('nextAllowedAt' in outcome && outcome.nextAllowedAt
          ? { nextAllowedAt: outcome.nextAllowedAt }
          : {}),
      });
      return;
    }

    // Keep auth store username/fullName synced cleanly when changed
    await mutateAuthDb((authDb) => {
      const u = authDb.users.find((item) => item.id === authSession.user.id);
      if (u) {
        u.fullName = outcome.bundle.core.displayName;
        u.username = outcome.bundle.core.username;
        u.displayUsername = outcome.bundle.core.displayUsername;
        u.updatedAt = new Date().toISOString();
      }
    }).catch(() => undefined);

    emitProfileUpdated(outcome.bundle);
    res.json(outcome.bundle);
  });

  router.patch('/me/identity', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const body = req.body ?? {};
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const nowIso = new Date().toISOString();
      acc.identity = {
        ...acc.identity,
        ...body,
        title: sanitizePlainText(body.title ?? acc.identity.title, 100),
      };
      if (body.title) {
        acc.core.professionalTitle = acc.identity.title;
      }
      acc.core.revision = (acc.core.revision ?? 0) + 1;
      acc.core.updatedAt = nowIso;
      syncAccountBadges(db, acc.core.userId, nowIso);
      return buildOwnerBundle(db, acc.core.userId);
    });
    emitProfileUpdated(bundle);
    res.json(bundle);
  });

  // ── Portfolio CRUD & Publication Linking ─────────────────────────────────
  router.post('/me/projects', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const body = req.body ?? {};
    const title = sanitizePlainText(body.title, 120);
    if (title.length < 2) {
      res.status(400).json({ error: 'Project title must be at least 2 characters.' });
      return;
    }

    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const nowIso = new Date().toISOString();
      const existingCount = db.projects.filter((p) => p.ownerId === acc.core.userId).length;
      const project: PortfolioProject = {
        id: `proj-${crypto.randomUUID()}`,
        ownerId: acc.core.userId,
        title,
        slug:
          title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '') || 'project',
        description: sanitizePlainText(body.description, 1500),
        caseStudy: sanitizePlainText(body.caseStudy, 4000),
        coverImageUrl: sanitizeMediaOrHttpUrl(body.coverImageUrl),
        mediaGallery: Array.isArray(body.mediaGallery)
          ? body.mediaGallery.slice(0, 12).map((m: { id?: string; type?: string; url?: string; caption?: string }) => ({
              id: m.id || `med-${crypto.randomUUID()}`,
              type: m.type === 'video' ? 'video' : 'image',
              url: sanitizeMediaOrHttpUrl(m.url),
              caption: sanitizePlainText(m.caption, 120),
            })).filter((m: { url: string }) => Boolean(m.url))
          : [],
        category: sanitizePlainText(body.category, 60, 'Web Application'),
        techTags: sanitizeTechTags(body.techTags),
        websiteUrl: sanitizeHttpUrl(body.websiteUrl),
        websiteMeta: sanitizeWebsiteMeta(body.websiteMeta),
        repoUrl: sanitizeHttpUrl(body.repoUrl),
        repoMeta: sanitizeRepoMeta(body.repoMeta),
        status: (typeof body.status === 'string' && VALID_PROJECT_STATUSES.has(body.status)
          ? body.status
          : 'Released') as PortfolioStatus,
        startDate: sanitizePlainText(body.startDate, 24),
        endDate: sanitizePlainText(body.endDate, 24),
        collaborators: Array.isArray(body.collaborators) ? body.collaborators.slice(0, 10) : [],
        credits: sanitizePlainText(body.credits, 240),
        linkedPublicationIds: Array.isArray(body.linkedPublicationIds)
          ? body.linkedPublicationIds.slice(0, 20).map(String)
          : [],
        visibility: ['public', 'unlisted', 'private'].includes(body.visibility)
          ? body.visibility
          : 'public',
        featured: Boolean(body.featured),
        pinned: Boolean(body.pinned),
        archived: Boolean(body.archived),
        order: existingCount,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      db.projects.unshift(project);
      if (project.visibility === 'public') {
        db.activities.unshift({
          id: `act-proj-${crypto.randomUUID()}`,
          userId: acc.core.userId,
          category: 'project',
          title: `Added project "${project.title}"`,
          description: project.description || `${project.category} · ${project.status}`,
          isPublic: true,
          createdAt: nowIso,
        });
      }
      syncAccountBadges(db, acc.core.userId, nowIso);
      return buildOwnerBundle(db, acc.core.userId);
    });
    res.status(201).json(bundle);
  });

  router.patch('/me/projects/:id', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const body = req.body ?? {};
    const outcome = await mutateProfilesDb((db) => {
      const idx = db.projects.findIndex(
        (p) => p.id === req.params.id && p.ownerId === authSession.user.id
      );
      if (idx === -1) return null;
      const prev = db.projects[idx];
      const nowIso = new Date().toISOString();
      const nextMediaGallery = Array.isArray(body.mediaGallery)
        ? body.mediaGallery
            .slice(0, 12)
            .map((m: { id?: string; type?: string; url?: string; caption?: string }) => ({
              id: typeof m?.id === 'string' ? sanitizePlainText(m.id, 64) || `med-${crypto.randomUUID()}` : `med-${crypto.randomUUID()}`,
              type: (m?.type === 'video' ? 'video' : 'image') as 'image' | 'video',
              url: sanitizeMediaOrHttpUrl(m?.url),
              caption: sanitizePlainText(m?.caption, 120),
            }))
            .filter((m: { url: string }) => Boolean(m.url))
        : prev.mediaGallery;

      db.projects[idx] = {
        ...prev,
        id: prev.id,
        ownerId: prev.ownerId,
        title: typeof body.title === 'string' ? sanitizePlainText(body.title, 120, prev.title) : prev.title,
        description:
          typeof body.description === 'string'
            ? sanitizePlainText(body.description, 1500)
            : prev.description,
        caseStudy:
          typeof body.caseStudy === 'string'
            ? sanitizePlainText(body.caseStudy, 4000)
            : prev.caseStudy,
        coverImageUrl:
          typeof body.coverImageUrl === 'string'
            ? sanitizeMediaOrHttpUrl(body.coverImageUrl)
            : body.coverImageUrl === null
            ? ''
            : prev.coverImageUrl,
        mediaGallery: nextMediaGallery,
        category:
          typeof body.category === 'string'
            ? sanitizePlainText(body.category, 60, prev.category)
            : prev.category,
        techTags: body.techTags !== undefined ? sanitizeTechTags(body.techTags) : prev.techTags,
        status: (typeof body.status === 'string' && VALID_PROJECT_STATUSES.has(body.status)
          ? body.status
          : prev.status) as PortfolioStatus,
        startDate: typeof body.startDate === 'string' ? sanitizePlainText(body.startDate, 24) : prev.startDate,
        endDate: typeof body.endDate === 'string' ? sanitizePlainText(body.endDate, 24) : prev.endDate,
        credits: typeof body.credits === 'string' ? sanitizePlainText(body.credits, 240) : prev.credits,
        collaborators: Array.isArray(body.collaborators) ? body.collaborators.slice(0, 10) : prev.collaborators,
        linkedPublicationIds: Array.isArray(body.linkedPublicationIds)
          ? body.linkedPublicationIds.slice(0, 20).map(String)
          : prev.linkedPublicationIds,
        visibility:
          typeof body.visibility === 'string' && ['public', 'unlisted', 'private'].includes(body.visibility)
            ? body.visibility
            : prev.visibility,
        featured: typeof body.featured === 'boolean' ? body.featured : prev.featured,
        pinned: typeof body.pinned === 'boolean' ? body.pinned : prev.pinned,
        archived: typeof body.archived === 'boolean' ? body.archived : prev.archived,
        order: typeof body.order === 'number' && Number.isFinite(body.order) ? Math.max(0, Math.floor(body.order)) : prev.order,
        websiteUrl:
          typeof body.websiteUrl === 'string' ? sanitizeHttpUrl(body.websiteUrl) : prev.websiteUrl,
        websiteMeta:
          body.websiteMeta === null
            ? null
            : body.websiteMeta !== undefined
            ? sanitizeWebsiteMeta(body.websiteMeta)
            : prev.websiteMeta,
        repoUrl: typeof body.repoUrl === 'string' ? sanitizeHttpUrl(body.repoUrl) : prev.repoUrl,
        repoMeta:
          body.repoMeta === null
            ? null
            : body.repoMeta !== undefined
            ? sanitizeRepoMeta(body.repoMeta)
            : prev.repoMeta,
        updatedAt: nowIso,
      };
      syncAccountBadges(db, authSession.user.id, nowIso);
      return buildOwnerBundle(db, authSession.user.id);
    });
    if (!outcome) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json(outcome);
  });

  router.delete('/me/projects/:id', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      const before = db.projects.length;
      db.projects = db.projects.filter(
        (p) => !(p.id === req.params.id && p.ownerId === authSession.user.id)
      );
      if (db.projects.length === before) return null;
      return buildOwnerBundle(db, authSession.user.id);
    });
    if (!outcome) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json(outcome);
  });

  router.post('/me/projects/reorder', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const orderedIds = Array.isArray(req.body?.orderedIds) ? (req.body.orderedIds as string[]) : [];
    const bundle = await mutateProfilesDb((db) => {
      orderedIds.forEach((id, idx) => {
        const proj = db.projects.find((p) => p.id === id && p.ownerId === authSession.user.id);
        if (proj) proj.order = idx;
      });
      return buildOwnerBundle(db, authSession.user.id);
    });
    res.json(bundle);
  });

  // ── Profile Studio: Draft, Publish, Versions, Saved Layouts & CSS ────────
  router.post('/me/css-preview', (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const db = readProfilesDb();
    const acc = db.accounts[authSession.user.id];
    const username = acc?.core.username ?? authSession.user.username;
    const result = sanitizeProfileCss(req.body?.css, `#pendiv-profile-canvas-${username}`);
    res.json(result);
  });

  router.patch('/me/studio/draft', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const snapshot = req.body?.draft as ProfileLayoutSnapshot | undefined;
    if (!snapshot || typeof snapshot !== 'object' || !Array.isArray(snapshot.sections)) {
      res.status(400).json({ error: 'Invalid Profile Studio draft payload.' });
      return;
    }

    const result = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const cssCheck = sanitizeProfileCss(
        snapshot.customCss,
        `#pendiv-profile-canvas-${acc.core.username}`
      );
      const sanitized = sanitizeLayoutSnapshot(snapshot, acc.core.username);
      acc.studio.draft = sanitized;
      return {
        bundle: buildOwnerBundle(db, acc.core.userId),
        cssSanitization: cssCheck,
      };
    });
    res.json(result);
  });

  router.post('/me/studio/publish', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const label = sanitizePlainText(req.body?.label, 80, 'Studio Publish');
    const customDraft = req.body?.draft as ProfileLayoutSnapshot | undefined;

    const result = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const nowIso = new Date().toISOString();
      const base = customDraft && Array.isArray(customDraft.sections) ? customDraft : acc.studio.draft;
      const cssCheck = sanitizeProfileCss(
        base.customCss,
        `#pendiv-profile-canvas-${acc.core.username}`
      );
      const sanitized = sanitizeLayoutSnapshot(base, acc.core.username);

      acc.studio.draft = structuredClone(sanitized);
      acc.studio.published = structuredClone(sanitized);
      acc.studio.lastPublishedAt = nowIso;
      acc.core.header = structuredClone(sanitized.header);
      acc.core.navigation = structuredClone(sanitized.navigation);
      acc.core.updatedAt = nowIso;

      acc.studio.versions.unshift({
        id: `ver-${crypto.randomUUID()}`,
        label,
        createdAt: nowIso,
        snapshot: structuredClone(sanitized),
      });
      if (acc.studio.versions.length > 25) {
        acc.studio.versions = acc.studio.versions.slice(0, 25);
      }

      db.activities.unshift({
        id: `act-pub-${crypto.randomUUID()}`,
        userId: acc.core.userId,
        category: 'milestone',
        title: `Published profile layout (${sanitized.layoutVariant ?? 'sidebar'})`,
        description: `Updated live public profile layout: ${label}.`,
        isPublic: true,
        createdAt: nowIso,
      });

      syncAccountBadges(db, acc.core.userId, nowIso);
      return {
        bundle: buildOwnerBundle(db, acc.core.userId),
        cssSanitization: cssCheck,
      };
    });
    res.json(result);
  });

  router.post('/me/studio/versions/:versionId/restore', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const publishImmediately = Boolean(req.body?.publishImmediately);
    const outcome = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const version = acc.studio.versions.find((v) => v.id === req.params.versionId);
      if (!version) return null;
      const restored = structuredClone(version.snapshot);
      restored.updatedAt = new Date().toISOString();
      acc.studio.draft = restored;
      if (publishImmediately) {
        acc.studio.published = structuredClone(restored);
        acc.core.header = structuredClone(restored.header);
        acc.core.navigation = structuredClone(restored.navigation);
        acc.studio.lastPublishedAt = restored.updatedAt;
      }
      return buildOwnerBundle(db, acc.core.userId);
    });
    if (!outcome) {
      res.status(404).json({ error: 'Version snapshot not found.' });
      return;
    }
    res.json(outcome);
  });

  router.post('/me/studio/layouts', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const name = sanitizePlainText(req.body?.name, 60, 'Saved Layout');
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const snap = sanitizeLayoutSnapshot(
        {
          ...acc.studio.draft,
          id: `layout-${crypto.randomUUID()}`,
          name,
        },
        acc.core.username
      );
      acc.studio.savedLayouts.unshift(snap);
      if (acc.studio.savedLayouts.length > 15) {
        acc.studio.savedLayouts = acc.studio.savedLayouts.slice(0, 15);
      }
      return buildOwnerBundle(db, acc.core.userId);
    });
    res.json(bundle);
  });

  router.post('/me/studio/themes', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const theme = req.body?.theme as ProfileThemeTokens | undefined;
    if (!theme || !theme.name) {
      res.status(400).json({ error: 'Invalid custom theme definition.' });
      return;
    }
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const customTheme: ProfileThemeTokens = {
        ...BUILT_IN_THEMES.minimal,
        ...theme,
        id: theme.id && !theme.builtIn ? theme.id : `theme-${crypto.randomUUID()}`,
        name: sanitizePlainText(theme.name, 40, 'Custom Theme'),
        builtIn: false,
      };
      const existingIdx = acc.studio.customThemes.findIndex((t) => t.id === customTheme.id);
      if (existingIdx >= 0) acc.studio.customThemes[existingIdx] = customTheme;
      else acc.studio.customThemes.unshift(customTheme);
      return buildOwnerBundle(db, acc.core.userId);
    });
    res.json(bundle);
  });

  // ── Badges, Collections, Integrations, Privacy & Activity ────────────────
  router.patch('/me/badges/featured', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const featuredIds = Array.isArray(req.body?.featuredIds)
      ? (req.body.featuredIds as string[]).slice(0, 4)
      : [];
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      acc.earnedBadges = acc.earnedBadges.map((b) => ({
        ...b,
        featured: featuredIds.includes(b.badgeId),
      }));
      return buildOwnerBundle(db, acc.core.userId);
    });
    res.json(bundle);
  });

  router.patch('/me/collections', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const incoming = Array.isArray(req.body?.collections)
      ? (req.body.collections as ProfileCollectionSummary[])
      : [];
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      acc.collections = incoming.slice(0, 30).map((col) => ({
        ...col,
        id: col.id || `pcol-${crypto.randomUUID()}`,
        ownerId: acc.core.userId,
        name: sanitizePlainText(col.name, 80, 'Collection'),
        description: sanitizePlainText(col.description, 280),
        coverImageUrl: sanitizeHttpUrl(col.coverImageUrl),
        accentColor: sanitizeColorValue(col.accentColor, '#3462FF'),
        visibility: col.visibility === 'private' ? 'private' : 'public',
        updatedAt: new Date().toISOString(),
      }));
      return buildOwnerBundle(db, acc.core.userId);
    });
    res.json(bundle);
  });

  router.patch('/me/integrations', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const links = Array.isArray(req.body?.integrations)
      ? (req.body.integrations as ExternalIntegrationLink[])
      : [];
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      acc.integrations = normalizeExternalIntegrations(links);
      acc.core.revision = (acc.core.revision ?? 0) + 1;
      acc.core.updatedAt = new Date().toISOString();
      return buildOwnerBundle(db, acc.core.userId);
    });
    emitProfileUpdated(bundle);
    res.json(bundle);
  });

  router.patch('/me/privacy', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const body = req.body ?? {};
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      if (body.privacy && typeof body.privacy === 'object') {
        acc.privacy = {
          ...acc.privacy,
          ...body.privacy,
          seo: {
            ...acc.privacy.seo,
            ...(body.privacy.seo ?? {}),
            customTitle: sanitizePlainText(
              body.privacy.seo?.customTitle ?? acc.privacy.seo.customTitle,
              90
            ),
            metaDescription: sanitizePlainText(
              body.privacy.seo?.metaDescription ?? acc.privacy.seo.metaDescription,
              220
            ),
            ogImageUrl:
              body.privacy.seo?.ogImageUrl !== undefined
                ? sanitizeHttpUrl(body.privacy.seo.ogImageUrl)
                : acc.privacy.seo.ogImageUrl,
          },
          customDomain: {
            ...acc.privacy.customDomain,
            ...(body.privacy.customDomain ?? {}),
            domain: sanitizePlainText(
              body.privacy.customDomain?.domain ?? acc.privacy.customDomain.domain,
              120
            ).toLowerCase(),
          },
          activeActivityCategories: {
            ...acc.privacy.activeActivityCategories,
            ...(body.privacy.activeActivityCategories ?? {}),
          },
          allowFriendRequests: ['everyone', 'followers', 'friends-of-friends', 'none'].includes(
            body.privacy.allowFriendRequests
          )
            ? body.privacy.allowFriendRequests
            : acc.privacy.allowFriendRequests || 'everyone',
          showFriendsList:
            typeof body.privacy.showFriendsList === 'boolean'
              ? body.privacy.showFriendsList
              : acc.privacy.showFriendsList !== false,
          autoAcceptMutualFriendRequests:
            typeof body.privacy.autoAcceptMutualFriendRequests === 'boolean'
              ? body.privacy.autoAcceptMutualFriendRequests
              : Boolean(acc.privacy.autoAcceptMutualFriendRequests),
        };
      }
      if (body.publicStatsConfig && typeof body.publicStatsConfig === 'object') {
        acc.publicStatsConfig = {
          ...acc.publicStatsConfig,
          ...body.publicStatsConfig,
        };
      }
      if (body.publicationStats && typeof body.publicationStats === 'object') {
        acc.publicationStats = {
          publicationsCount: Math.max(0, Number(body.publicationStats.publicationsCount) || 0),
          publicationViews: Math.max(0, Number(body.publicationStats.publicationViews) || 0),
          publicationDownloads: Math.max(0, Number(body.publicationStats.publicationDownloads) || 0),
          publicationLikes: Math.max(0, Number(body.publicationStats.publicationLikes) || 0),
        };
      }
      return buildOwnerBundle(db, acc.core.userId);
    });
    res.json(bundle);
  });

  router.patch('/me/activity/:activityId', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      const act = db.activities.find(
        (a) => a.id === req.params.activityId && a.userId === authSession.user.id
      );
      if (!act) return null;
      act.isPublic = Boolean(req.body?.isPublic);
      return buildOwnerBundle(db, authSession.user.id);
    });
    if (!outcome) {
      res.status(404).json({ error: 'Activity item not found.' });
      return;
    }
    res.json(outcome);
  });

  router.get('/me/export', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const bundle = await mutateProfilesDb((db) => {
      ensureUserProfileInDb(db, authSession.user);
      return buildOwnerBundle(db, authSession.user.id);
    });
    res.setHeader('Content-Disposition', `attachment; filename="${bundle.core.username}-pendiv-data.json"`);
    res.json(bundle);
  });

  router.delete('/me', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const userId = authSession.user.id;
    await mutateProfilesDb((db) => {
      delete db.accounts[userId];
      db.projects = db.projects.filter((p) => p.ownerId !== userId);
      db.follows = db.follows.filter((f) => f.followerId !== userId && f.followingId !== userId);
      db.endorsements = db.endorsements.filter(
        (e) => e.targetUserId !== userId && e.endorserUserId !== userId
      );
      db.testimonials = db.testimonials.filter(
        (t) => t.targetUserId !== userId && t.authorUserId !== userId
      );
      db.activities = db.activities.filter((a) => a.userId !== userId);
      db.visits = db.visits.filter((v) => v.targetUserId !== userId);
    });
    res.json({ ok: true, deleted: true });
  });

  // ── Owner Testimonial Moderation & Invites & Blocks ──────────────────────
  router.patch('/me/testimonials/:id', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const status = req.body?.status as TestimonialStatus;
    if (!['approved', 'hidden', 'pending'].includes(status)) {
      res.status(400).json({ error: 'Invalid moderation status.' });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      const item = db.testimonials.find(
        (t) => t.id === req.params.id && t.targetUserId === authSession.user.id
      );
      if (!item) return null;
      item.status = status;
      syncAccountBadges(db, authSession.user.id);
      return buildOwnerBundle(db, authSession.user.id);
    });
    if (!outcome) {
      res.status(404).json({ error: 'Testimonial not found.' });
      return;
    }
    res.json(outcome);
  });

  router.delete('/me/testimonials/:id', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      const before = db.testimonials.length;
      db.testimonials = db.testimonials.filter(
        (t) => !(t.id === req.params.id && t.targetUserId === authSession.user.id)
      );
      if (db.testimonials.length === before) return null;
      return buildOwnerBundle(db, authSession.user.id);
    });
    if (!outcome) {
      res.status(404).json({ error: 'Testimonial not found.' });
      return;
    }
    res.json(outcome);
  });

  router.patch('/me/invites/:id', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const status = req.body?.status;
    if (status !== 'accepted' && status !== 'declined') {
      res.status(400).json({ error: 'Invalid invite action.' });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      const inv = db.collaborationInvites.find(
        (i) => i.id === req.params.id && i.toUserId === authSession.user.id
      );
      if (!inv) return null;
      inv.status = status;
      return buildOwnerBundle(db, authSession.user.id);
    });
    if (!outcome) {
      res.status(404).json({ error: 'Invitation not found.' });
      return;
    }
    res.json(outcome);
  });

  router.delete('/me/blocks/:targetUserId', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      acc.blockedUsers = acc.blockedUsers.filter((b) => b.userId !== req.params.targetUserId);
      return buildOwnerBundle(db, acc.core.userId);
    });
    res.json(bundle);
  });

  // ── Public People Directory & Offline Peer Stub Sync ─────────────────────
  router.get('/directory', (req, res) => {
    const viewerId = getOptionalViewerId(req);
    const rawQ = typeof req.query.q === 'string' ? req.query.q.slice(0, 80) : '';
    const q = rawQ.replace(/^@/, '').trim().toLowerCase();
    const db = readProfilesDb();
    const authDb = readAuthDb();
    const viewerAcc = viewerId ? db.accounts[viewerId] : null;
    const seen = new Set<string>();
    const results: Array<{
      userId: string;
      username: string;
      displayUsername: string;
      displayName: string;
      avatarUrl: string | null;
      professionalTitle: string;
      goldBadge: boolean;
      followerCount: number;
      allowFriendRequests: string;
      allowDirectMessages: string;
    }> = [];

    for (const acc of Object.values(db.accounts)) {
      if (acc.privacy.profileVisibility === 'private' && acc.core.userId !== viewerId) continue;
      if (viewerId && acc.blockedUsers.some((b) => b.userId === viewerId && !b.restrictedOnly)) continue;
      if (viewerAcc?.blockedUsers.some((b) => b.userId === acc.core.userId && !b.restrictedOnly)) continue;
      if (q) {
        const hay = `${acc.core.username} ${acc.core.displayUsername} ${acc.core.displayName} ${acc.core.professionalTitle}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      seen.add(acc.core.userId);
      const card = toCreatorSummaryCard(db, acc, viewerId);
      results.push({
        userId: card.userId,
        username: card.username,
        displayUsername: card.displayUsername,
        displayName: card.displayName,
        avatarUrl: card.avatarUrl,
        professionalTitle: card.professionalTitle,
        goldBadge: Boolean(acc.core.goldBadge),
        followerCount: card.followersCount,
        allowFriendRequests: acc.privacy.allowFriendRequests || 'everyone',
        allowDirectMessages: acc.privacy.allowDirectMessages || 'everyone',
      });
      if (results.length >= 25) break;
    }

    if (results.length < 25) {
      for (const u of authDb.users) {
        if (seen.has(u.id)) continue;
        if (viewerAcc?.blockedUsers.some((b) => b.userId === u.id && !b.restrictedOnly)) continue;
        if (q) {
          const hay = `${u.username} ${u.displayUsername} ${u.fullName}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        seen.add(u.id);
        results.push({
          userId: u.id,
          username: u.username,
          displayUsername: u.displayUsername || u.username,
          displayName: u.fullName || u.displayUsername || u.username,
          avatarUrl: u.avatarUrl ?? null,
          professionalTitle: '',
          goldBadge: false,
          followerCount: 0,
          allowFriendRequests: 'everyone',
          allowDirectMessages: 'everyone',
        });
        if (results.length >= 25) break;
      }
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json({ users: results });
  });

  router.post('/ensure-peer', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const userId = sanitizePlainText(body.userId, 128);
    const username = sanitizePlainText(body.username, 60);
    if (!userId || !username) {
      res.status(400).json({ error: 'Valid peer identity is required.' });
      return;
    }
    const created = await mutateProfilesDb((db) => {
      ensureUserProfileInDb(db, authSession.user);
      return ensurePeerProfileStubInDb(db, {
        userId,
        username,
        displayUsername: sanitizePlainText(body.displayUsername, 60) || undefined,
        displayName: sanitizePlainText(body.displayName, 100) || undefined,
        avatarUrl: typeof body.avatarUrl === 'string' ? sanitizeMediaOrHttpUrl(body.avatarUrl) : null,
        professionalTitle: sanitizePlainText(body.professionalTitle, 120) || undefined,
        bio: sanitizePlainText(body.bio, 600) || undefined,
        allowFriendRequests:
          body.allowFriendRequests === 'everyone' ||
          body.allowFriendRequests === 'followers' ||
          body.allowFriendRequests === 'friends-of-friends' ||
          body.allowFriendRequests === 'none'
            ? body.allowFriendRequests
            : undefined,
        allowDirectMessages:
          body.allowDirectMessages === 'everyone' ||
          body.allowDirectMessages === 'followers' ||
          body.allowDirectMessages === 'none'
            ? body.allowDirectMessages
            : undefined,
      });
    });
    if (!created) {
      res.status(400).json({ error: 'Could not register directory peer.' });
      return;
    }
    const dbAfter = readProfilesDb();
    const authProfile = buildAuthorizedPublicProfile(dbAfter, created, authSession.user.id);
    res.json({
      ok: true,
      username: created.core.username,
      userId: created.core.userId,
      profile: authProfile.allowed ? authProfile.data : undefined,
    });
  });

  // ── Public Profile Views, Social Actions & Privacy Enforcement ───────────
  const resolveTargetAccount = async (req: Request, usernameParam: string) => {
    const authSession = resolveAuthenticatedSession(req);
    const viewerId = authSession ? authSession.user.id : null;
    let db = readProfilesDb();
    let target = findAccountByUsername(db, usernameParam);
    if (!target) {
      const cleaned = usernameParam.replace(/^@/, '').trim().toLowerCase();
      if (
        cleaned &&
        authSession &&
        (cleaned === authSession.user.username.toLowerCase() ||
          cleaned === authSession.user.displayUsername.toLowerCase())
      ) {
        await mutateProfilesDb((d) => {
          ensureUserProfileInDb(d, authSession.user);
        });
        db = readProfilesDb();
        target = findAccountByUsername(db, usernameParam) ?? db.accounts[authSession.user.id] ?? null;
      } else if (cleaned) {
        const authDb = readAuthDb();
        const matchedAuthUser = authDb.users.find(
          (u) =>
            u.username.toLowerCase() === cleaned ||
            u.displayUsername.toLowerCase() === cleaned
        );
        if (matchedAuthUser) {
          await mutateProfilesDb((d) => {
            ensureUserProfileInDb(d, matchedAuthUser);
          });
          db = readProfilesDb();
          target = findAccountByUsername(db, usernameParam) ?? db.accounts[matchedAuthUser.id] ?? null;
        }
      }
    }
    return { db, target, viewerId };
  };

  const handleGetPublicProfile = async (req: Request, res: Response) => {
    const usernameParam = req.params.username;
    const { db, target, viewerId } = await resolveTargetAccount(req, usernameParam);
    if (!target) {
      res.status(404).json({ error: `Profile @${usernameParam.replace(/^@/, '')} was not found.` });
      return;
    }
    const authorized = buildAuthorizedPublicProfile(db, target, viewerId);
    if (!authorized.allowed) {
      res.status(403).json({
        error:
          authorized.reason === 'blocked'
            ? 'This profile is unavailable.'
            : 'This profile is set to private.',
        reason: authorized.reason,
      });
      return;
    }
    res.setHeader('Cache-Control', 'no-store, must-revalidate');
    res.json(authorized.data);
  };

  router.get('/by-username/:username', handleGetPublicProfile);
  router.get('/@:username', handleGetPublicProfile);

  router.get('/by-username/:username/export', async (req, res) => {
    const { db, target, viewerId } = await resolveTargetAccount(req, req.params.username);
    if (!target) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const authorized = buildAuthorizedPublicProfile(db, target, viewerId);
    if (!authorized.allowed) {
      res.status(403).json({ error: 'Profile export unavailable due to privacy settings.' });
      return;
    }
    res.json({
      exportedAt: new Date().toISOString(),
      platform: 'Tressle',
      profileUrl: `https://tressles.vercel.app/@${authorized.data.profile.username}`,
      ...authorized.data,
    });
  });

  router.get('/by-username/:username/connections', async (req, res) => {
    const { db, target, viewerId } = await resolveTargetAccount(req, req.params.username);
    if (!target) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const authorized = buildAuthorizedPublicProfile(db, target, viewerId);
    if (!authorized.allowed) {
      res.status(403).json({ error: 'Profile is unavailable.' });
      return;
    }
    const isOwner = viewerId === target.core.userId;
    const followers =
      target.privacy.showFollowersList || isOwner
        ? db.follows
            .filter((f) => f.followingId === target.core.userId)
            .map((f) => db.accounts[f.followerId])
            .filter(Boolean)
            .map((a) => toCreatorSummaryCard(db, a!, viewerId))
        : [];
    const following =
      target.privacy.showFollowingList || isOwner
        ? db.follows
            .filter((f) => f.followerId === target.core.userId)
            .map((f) => db.accounts[f.followingId])
            .filter(Boolean)
            .map((a) => toCreatorSummaryCard(db, a!, viewerId))
        : [];
    res.json({
      followersVisible: target.privacy.showFollowersList || isOwner,
      followingVisible: target.privacy.showFollowingList || isOwner,
      followers,
      following,
    });
  });

  router.post('/by-username/:username/visit', async (req, res) => {
    const dbSnap = readProfilesDb();
    const target = findAccountByUsername(dbSnap, req.params.username);
    if (!target) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const viewerId = getOptionalViewerId(req);
    if (viewerId === target.core.userId) {
      res.json({ recorded: false, reason: 'owner' });
      return;
    }

    const visitorHash = hashVisitorFingerprint(req);
    const source = sanitizePlainText(req.body?.source, 48, 'Direct');
    const region = resolveCoarseRegion(req);
    const nowIso = new Date().toISOString();

    await mutateProfilesDb((db) => {
      const acc = db.accounts[target.core.userId];
      if (!acc || acc.privacy.profileVisibility === 'private') return;
      db.visits.push({
        id: `vis-${crypto.randomUUID()}`,
        targetUserId: acc.core.userId,
        visitorHash,
        source,
        region,
        createdAt: nowIso,
      });
      syncAccountBadges(db, acc.core.userId, nowIso);
    });
    res.json({ recorded: true });
  });

  router.post('/by-username/:username/follow', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Sign in to follow creators.' });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      ensureUserProfileInDb(db, authSession.user);
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: 'Profile not found.', status: 404 as const };
      if (target.core.userId === authSession.user.id) {
        return { error: 'You cannot follow your own profile.', status: 400 as const };
      }
      if (target.blockedUsers.some((b) => b.userId === authSession.user.id && !b.restrictedOnly)) {
        return { error: 'Action unavailable.', status: 403 as const };
      }
      const existingIdx = db.follows.findIndex(
        (f) => f.followerId === authSession.user.id && f.followingId === target.core.userId
      );
      const nowIso = new Date().toISOString();
      if (existingIdx >= 0) {
        db.follows.splice(existingIdx, 1);
      } else {
        db.follows.push({
          followerId: authSession.user.id,
          followingId: target.core.userId,
          createdAt: nowIso,
        });
        db.activities.unshift({
          id: `act-fol-${crypto.randomUUID()}`,
          userId: authSession.user.id,
          category: 'social',
          title: `Followed @${target.core.displayUsername}`,
          description: target.core.professionalTitle,
          isPublic: true,
          createdAt: nowIso,
        });
      }
      syncAccountBadges(db, target.core.userId, nowIso);
      const authView = buildAuthorizedPublicProfile(db, target, authSession.user.id);
      return { status: 200 as const, profile: authView.allowed ? authView.data : null };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.profile);
  });

  // ── Friends & Friend Requests (privacy-enforced) ──────────────────────────
  router.get('/me/friends', (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const db = readProfilesDb();
    const myId = authSession.user.id;
    const toCard = (uid: string) => {
      const acc = db.accounts[uid];
      if (!acc) return null;
      return {
        userId: acc.core.userId,
        username: acc.core.username,
        displayUsername: acc.core.displayUsername,
        displayName: acc.core.displayName,
        avatarUrl: acc.core.avatarUrl,
        professionalTitle: acc.core.professionalTitle,
      };
    };
    const friends = db.friends
      .filter((f) => f.userA === myId || f.userB === myId)
      .map((f) => toCard(f.userA === myId ? f.userB : f.userA))
      .filter(Boolean);
    const incomingRequests = db.friendRequests
      .filter((r) => r.toUserId === myId && r.status === 'pending')
      .map((r) => ({ id: r.id, createdAt: r.createdAt, user: toCard(r.fromUserId) }))
      .filter((r) => Boolean(r.user));
    const outgoingRequests = db.friendRequests
      .filter((r) => r.fromUserId === myId && r.status === 'pending')
      .map((r) => ({ id: r.id, createdAt: r.createdAt, user: toCard(r.toUserId) }))
      .filter((r) => Boolean(r.user));
    res.json({ friends, incomingRequests, outgoingRequests });
  });

  router.post('/by-username/:username/friend-request', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Sign in to add friends.' });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      ensureUserProfileInDb(db, authSession.user);
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: 'Profile not found.', status: 404 as const };
      const myId = authSession.user.id;
      const targetId = target.core.userId;
      if (targetId === myId) return { error: 'You cannot add yourself as a friend.', status: 400 as const };
      if (
        target.blockedUsers.some((b) => b.userId === myId && !b.restrictedOnly) ||
        db.accounts[myId]?.blockedUsers.some((b) => b.userId === targetId && !b.restrictedOnly)
      ) {
        return { error: 'Action unavailable.', status: 403 as const };
      }

      const [userA, userB] = myId < targetId ? [myId, targetId] : [targetId, myId];
      const nowIso = new Date().toISOString();
      if (db.friends.some((f) => f.userA === userA && f.userB === userB)) {
        const authView = buildAuthorizedPublicProfile(db, target, myId);
        return { status: 200 as const, profile: authView.allowed ? authView.data : null, accepted: true };
      }

      // Check incoming pending request from target — auto-accept!
      const incoming = db.friendRequests.find(
        (r) => r.fromUserId === targetId && r.toUserId === myId && r.status === 'pending'
      );
      if (incoming) {
        incoming.status = 'accepted';
        incoming.updatedAt = nowIso;
        db.friends.push({ userA, userB, createdAt: nowIso });
        const authView = buildAuthorizedPublicProfile(db, target, myId);
        return { status: 200 as const, profile: authView.allowed ? authView.data : null, accepted: true };
      }

      // Enforce target's "Who can add me as friend" privacy setting
      const scope = target.privacy.allowFriendRequests || 'everyone';
      const isFollowing = db.follows.some((f) => f.followerId === myId && f.followingId === targetId);
      const targetFollowsMe = db.follows.some((f) => f.followerId === targetId && f.followingId === myId);
      const targetFriends = new Set(
        db.friends
          .filter((f) => f.userA === targetId || f.userB === targetId)
          .map((f) => (f.userA === targetId ? f.userB : f.userA))
      );
      const hasMutualFriend = db.friends.some((f) => {
        if (f.userA !== myId && f.userB !== myId) return false;
        const other = f.userA === myId ? f.userB : f.userA;
        return targetFriends.has(other);
      });
      const allowed =
        scope === 'everyone' ||
        (scope === 'followers' && isFollowing) ||
        (scope === 'friends-of-friends' && hasMutualFriend);
      if (!allowed) {
        return {
          error:
            scope === 'none'
              ? 'This user is not accepting friend requests.'
              : scope === 'followers'
              ? 'Follow this user before sending a friend request.'
              : 'Only friends of friends can add this user.',
          status: 403 as const,
        };
      }

      // Auto-accept when target enabled mutual follower auto-accept
      if (target.privacy.autoAcceptMutualFriendRequests && isFollowing && targetFollowsMe) {
        db.friends.push({ userA, userB, createdAt: nowIso });
        const authView = buildAuthorizedPublicProfile(db, target, myId);
        return { status: 200 as const, profile: authView.allowed ? authView.data : null, accepted: true };
      }

      const existingOut = db.friendRequests.find(
        (r) => r.fromUserId === myId && r.toUserId === targetId && r.status === 'pending'
      );
      if (!existingOut) {
        db.friendRequests.push({
          id: `fr-${crypto.randomUUID()}`,
          fromUserId: myId,
          toUserId: targetId,
          status: 'pending',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
      const authView = buildAuthorizedPublicProfile(db, target, myId);
      return { status: 200 as const, profile: authView.allowed ? authView.data : null, accepted: false };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.profile);
  });

  router.post('/by-username/:username/friend-accept', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: 'Profile not found.', status: 404 as const };
      const myId = authSession.user.id;
      const targetId = target.core.userId;
      const reqRec = db.friendRequests.find(
        (r) => r.fromUserId === targetId && r.toUserId === myId && r.status === 'pending'
      );
      if (!reqRec) return { error: 'No pending friend request found.', status: 404 as const };
      const nowIso = new Date().toISOString();
      reqRec.status = 'accepted';
      reqRec.updatedAt = nowIso;
      const [userA, userB] = myId < targetId ? [myId, targetId] : [targetId, myId];
      if (!db.friends.some((f) => f.userA === userA && f.userB === userB)) {
        db.friends.push({ userA, userB, createdAt: nowIso });
      }
      const authView = buildAuthorizedPublicProfile(db, target, myId);
      return { status: 200 as const, profile: authView.allowed ? authView.data : null };
    });
    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.profile);
  });

  router.post('/by-username/:username/friend-decline', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: 'Profile not found.', status: 404 as const };
      const myId = authSession.user.id;
      const targetId = target.core.userId;
      const reqRec = db.friendRequests.find(
        (r) => r.fromUserId === targetId && r.toUserId === myId && r.status === 'pending'
      );
      if (reqRec) {
        reqRec.status = 'declined';
        reqRec.updatedAt = new Date().toISOString();
      }
      const authView = buildAuthorizedPublicProfile(db, target, myId);
      return { status: 200 as const, profile: authView.allowed ? authView.data : null };
    });
    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.profile);
  });

  router.delete('/by-username/:username/friend', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: 'Profile not found.', status: 404 as const };
      const myId = authSession.user.id;
      const targetId = target.core.userId;
      const [userA, userB] = myId < targetId ? [myId, targetId] : [targetId, myId];
      db.friends = db.friends.filter((f) => !(f.userA === userA && f.userB === userB));
      db.friendRequests = db.friendRequests.filter(
        (r) =>
          !(
            r.status === 'pending' &&
            ((r.fromUserId === myId && r.toUserId === targetId) ||
              (r.fromUserId === targetId && r.toUserId === myId))
          )
      );
      const authView = buildAuthorizedPublicProfile(db, target, myId);
      return { status: 200 as const, profile: authView.allowed ? authView.data : null };
    });
    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.profile);
  });

  router.post('/by-username/:username/endorse', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Sign in to endorse skills.' });
      return;
    }
    const skillId = typeof req.body?.skillId === 'string' ? req.body.skillId : '';
    if (!skillId) {
      res.status(400).json({ error: 'Missing skill ID.' });
      return;
    }

    const outcome = await mutateProfilesDb((db) => {
      ensureUserProfileInDb(db, authSession.user);
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: 'Profile not found.', status: 404 as const };
      const authView = buildAuthorizedPublicProfile(db, target, authSession.user.id);
      if (!authView.allowed || !authView.data.social.canEndorse) {
        return { error: 'Skill endorsements are restricted for this profile.', status: 403 as const };
      }
      const existingIdx = db.endorsements.findIndex(
        (e) =>
          e.targetUserId === target.core.userId &&
          e.skillId === skillId &&
          e.endorserUserId === authSession.user.id
      );
      const nowIso = new Date().toISOString();
      if (existingIdx >= 0) {
        db.endorsements.splice(existingIdx, 1);
      } else {
        db.endorsements.push({
          id: `end-${crypto.randomUUID()}`,
          targetUserId: target.core.userId,
          skillId,
          endorserUserId: authSession.user.id,
          endorserName: authSession.user.fullName,
          endorserUsername: authSession.user.username,
          createdAt: nowIso,
        });
      }
      syncAccountBadges(db, target.core.userId, nowIso);
      const refreshed = buildAuthorizedPublicProfile(db, target, authSession.user.id);
      return { status: 200 as const, profile: refreshed.allowed ? refreshed.data : null };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.profile);
  });

  router.post('/by-username/:username/testimonials', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Sign in to write a recommendation.' });
      return;
    }
    const text = sanitizePlainText(req.body?.text, 600);
    const relationship = sanitizePlainText(req.body?.relationship, 80, 'Community peer');
    if (text.length < 10) {
      res.status(400).json({ error: 'Recommendation must be at least 10 characters.' });
      return;
    }

    const outcome = await mutateProfilesDb((db) => {
      const authorAcc = ensureUserProfileInDb(db, authSession.user);
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: 'Profile not found.', status: 404 as const };
      const authView = buildAuthorizedPublicProfile(db, target, authSession.user.id);
      if (!authView.allowed || !authView.data.social.canRecommend) {
        return { error: 'Recommendations are disabled or restricted by this creator.', status: 403 as const };
      }
      const nowIso = new Date().toISOString();
      const status: TestimonialStatus = target.privacy.requireTestimonialApproval
        ? 'pending'
        : 'approved';
      db.testimonials.unshift({
        id: `test-${crypto.randomUUID()}`,
        targetUserId: target.core.userId,
        authorUserId: authSession.user.id,
        authorName: authorAcc.core.displayName,
        authorUsername: authorAcc.core.username,
        authorTitle: authorAcc.core.professionalTitle,
        authorAvatarUrl: authorAcc.core.avatarUrl,
        relationship,
        text,
        status,
        createdAt: nowIso,
      });
      syncAccountBadges(db, target.core.userId, nowIso);
      const refreshed = buildAuthorizedPublicProfile(db, target, authSession.user.id);
      return {
        status: 201 as const,
        moderationPending: status === 'pending',
        profile: refreshed.allowed ? refreshed.data : null,
      };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.status(201).json(outcome);
  });

  router.post('/by-username/:username/messages', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Sign in to message creators.' });
      return;
    }
    const bodyText = sanitizePlainText(req.body?.body, 1200);
    const kind = req.body?.kind === 'collaboration-invite' ? 'collaboration-invite' : 'message';
    if (bodyText.length < 2) {
      res.status(400).json({ error: 'Enter a message before sending.' });
      return;
    }

    const outcome = await mutateProfilesDb((db) => {
      const senderAcc = ensureUserProfileInDb(db, authSession.user);
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: 'Profile not found.', status: 404 as const };
      const authView = buildAuthorizedPublicProfile(db, target, authSession.user.id);
      if (!authView.allowed || !authView.data.social.canMessage) {
        return { error: 'Direct messaging is restricted for this profile.', status: 403 as const };
      }
      const nowIso = new Date().toISOString();
      const ids: [string, string] =
        senderAcc.core.userId < target.core.userId
          ? [senderAcc.core.userId, target.core.userId]
          : [target.core.userId, senderAcc.core.userId];

      let thread = db.threads.find(
        (t) => t.participantIds[0] === ids[0] && t.participantIds[1] === ids[1]
      );
      if (!thread) {
        thread = {
          id: `thr-${crypto.randomUUID()}`,
          participantIds: ids,
          participants: [
            {
              userId: senderAcc.core.userId,
              username: senderAcc.core.username,
              displayName: senderAcc.core.displayName,
              avatarUrl: senderAcc.core.avatarUrl,
            },
            {
              userId: target.core.userId,
              username: target.core.username,
              displayName: target.core.displayName,
              avatarUrl: target.core.avatarUrl,
            },
          ],
          lastMessageAt: nowIso,
          lastMessagePreview: bodyText.slice(0, 90),
          unreadCount: 1,
        };
        db.threads.unshift(thread);
      } else {
        thread.lastMessageAt = nowIso;
        thread.lastMessagePreview = bodyText.slice(0, 90);
        thread.unreadCount += 1;
      }

      const chatMsg = {
        id: `msg-${crypto.randomUUID()}`,
        threadId: thread.id,
        senderId: senderAcc.core.userId,
        senderName: senderAcc.core.displayName,
        senderUsername: senderAcc.core.username,
        recipientId: target.core.userId,
        body: bodyText,
        kind: kind as 'message' | 'collaboration-invite' | 'mention',
        projectRef: sanitizePlainText(req.body?.projectTitle, 90) || undefined,
        createdAt: nowIso,
        readAt: null,
      };
      db.messages.push(chatMsg);

      if (kind === 'collaboration-invite') {
        db.collaborationInvites.unshift({
          id: `inv-${crypto.randomUUID()}`,
          fromUserId: senderAcc.core.userId,
          fromName: senderAcc.core.displayName,
          fromUsername: senderAcc.core.username,
          toUserId: target.core.userId,
          projectTitle: sanitizePlainText(req.body?.projectTitle, 90, 'New Collaboration'),
          roleProposed: sanitizePlainText(req.body?.roleProposed, 60, 'Co-creator'),
          message: bodyText,
          status: 'pending',
          createdAt: nowIso,
        });
      }

      return { status: 201 as const, threadId: thread.id, recipientId: target.core.userId, message: chatMsg };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    emitChatMessage(outcome.threadId, outcome.recipientId, outcome.message);
    res.status(201).json({ ok: true, threadId: outcome.threadId });
  });

  router.post('/by-username/:username/block', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const restrictedOnly = Boolean(req.body?.restrictedOnly);
    const outcome = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: 'Target profile not found.', status: 404 as const };
      if (target.core.userId === acc.core.userId) {
        return { error: 'You cannot block yourself.', status: 400 as const };
      }
      acc.blockedUsers = acc.blockedUsers.filter((b) => b.userId !== target.core.userId);
      acc.blockedUsers.unshift({
        userId: target.core.userId,
        username: target.core.username,
        displayName: target.core.displayName,
        restrictedOnly,
        blockedAt: new Date().toISOString(),
      });
      if (!restrictedOnly) {
        db.follows = db.follows.filter(
          (f) =>
            !(f.followerId === acc.core.userId && f.followingId === target.core.userId) &&
            !(f.followerId === target.core.userId && f.followingId === acc.core.userId)
        );
        const [userA, userB] =
          acc.core.userId < target.core.userId
            ? [acc.core.userId, target.core.userId]
            : [target.core.userId, acc.core.userId];
        db.friends = db.friends.filter((f) => !(f.userA === userA && f.userB === userB));
        db.friendRequests = db.friendRequests.filter(
          (r) =>
            !(
              r.status === 'pending' &&
              ((r.fromUserId === acc.core.userId && r.toUserId === target.core.userId) ||
                (r.fromUserId === target.core.userId && r.toUserId === acc.core.userId))
            )
        );
      }
      return { status: 200 as const, bundle: buildOwnerBundle(db, acc.core.userId) };
    });

    if ('error' in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.bundle);
  });

  router.post('/by-username/:username/report', async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: 'Sign in to submit a report.' });
      return;
    }
    const reason = sanitizePlainText(req.body?.reason, 80, 'Inappropriate content');
    const details = sanitizePlainText(req.body?.details, 500);
    const outcome = await mutateProfilesDb((db) => {
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return null;
      db.reports.unshift({
        id: `rep-${crypto.randomUUID()}`,
        reporterUserId: authSession.user.id,
        targetUserId: target.core.userId,
        targetUsername: target.core.username,
        reason,
        details,
        createdAt: new Date().toISOString(),
        status: 'submitted',
      });
      return true;
    });
    if (!outcome) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    res.status(201).json({ ok: true });
  });

  app.use('/api/profiles', router);
}
