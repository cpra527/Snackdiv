import type React from 'react';
import type { NavRoute } from '../types/library';

export const ROUTE_PATHS: Record<NavRoute, string> = {
  overview: '/',
  explore: '/explore',
  components: '/components',
  patterns: '/patterns',
  blocks: '/blocks',
  templates: '/templates',
  icons: '/icons',
  'design-systems': '/design-systems',
  playground: '/playground',
  documentation: '/documentation',
  workspace: '/workspace',
  projects: '/projects',
  collections: '/collections',
  receipts: '/receipts',
  community: '/community',
  messages: '/messages',
  profile: '/profile',
  settings: '/settings',
  terms: '/terms',
  privacy: '/privacy',
  cookies: '/cookies',
  license: '/license',
  'gold-badge': '/gold-badge',
};

const PATH_TO_ROUTE = new Map<string, NavRoute>(
  (Object.entries(ROUTE_PATHS) as Array<[NavRoute, string]>).map(([route, path]) => [path, route])
);

export function getRoutePath(
  route: NavRoute,
  options?: { username?: string | null; projectId?: string | null; conversationId?: string | null }
): string {
  if (route === 'messages' && options?.conversationId) {
    return `/messages/${encodeURIComponent(options.conversationId)}`;
  }
  if (route === 'profile' && options?.username) {
    const clean = options.username.replace(/^@/, '').trim().toLowerCase();
    if (clean) return `/@${clean}`;
  }
  if (route === 'projects' && options?.projectId) {
    return `/projects?id=${encodeURIComponent(options.projectId)}`;
  }
  return ROUTE_PATHS[route] ?? '/';
}

export function extractUsernameFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const pathMatch = window.location.pathname.match(/^\/@([a-zA-Z0-9._-]+)\/?$/);
  if (pathMatch) return pathMatch[1].toLowerCase();
  const hashMatch = window.location.hash.match(/^#\/?@([a-zA-Z0-9._-]+)\/?$/);
  if (hashMatch) return hashMatch[1].toLowerCase();
  return null;
}

export function extractProjectIdFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  if (window.location.pathname.replace(/\/+$/, '') === '/projects' && id) {
    return id;
  }
  if (window.location.hash.startsWith('#proj-')) {
    return window.location.hash.slice(6) || null;
  }
  return null;
}

export function extractConversationIdFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/^\/messages\/([^/]+)\/?$/i);
  if (match) return decodeURIComponent(match[1]);
  return null;
}

export function resolveRouteFromLocation(): NavRoute | null {
  if (typeof window === 'undefined') return null;
  if (extractUsernameFromLocation()) return 'profile';
  if (extractConversationIdFromLocation()) return 'messages';

  const normalizedPath = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const byPath = PATH_TO_ROUTE.get(normalizedPath);
  if (byPath) return byPath;

  const h = window.location.hash.toLowerCase();
  if (h === '#gold-badge' || h === '#/gold-badge') return 'gold-badge';
  if (h === '#terms' || h === '#legal/terms') return 'terms';
  if (h === '#privacy' || h === '#legal/privacy') return 'privacy';
  if (h === '#cookies' || h === '#legal/cookies') return 'cookies';
  if (h === '#license' || h === '#legal/license') return 'license';
  if (h.startsWith('#nav-')) {
    const candidate = h.slice(5) as NavRoute;
    if (candidate in ROUTE_PATHS) return candidate;
  }
  if (h.startsWith('#proj-')) return 'projects';

  return null;
}

/**
 * Returns true only for plain primary left-clicks without modifier keys,
 * so Ctrl/Cmd/Shift/Alt/middle-click and browser long-press context menus
 * ("Open in new tab", "Copy link") always work natively on <a> links.
 */
export function shouldHandleSpaClick(event: React.MouseEvent<HTMLAnchorElement>): boolean {
  if (event.defaultPrevented) return false;
  if (event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  return true;
}
