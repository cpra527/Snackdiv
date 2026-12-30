let inMemorySessionToken: string | null = null;
let inMemorySessionSnapshot: string | null = null;

export function setInMemoryAuthFallback(
  sessionToken: string | null | undefined,
  sessionSnapshot: string | null | undefined
): void {
  inMemorySessionToken = sessionToken?.trim() || null;
  inMemorySessionSnapshot = sessionSnapshot?.trim() || null;
}

export function clearInMemoryAuthFallback(): void {
  inMemorySessionToken = null;
  inMemorySessionSnapshot = null;
}

export function getInMemoryAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  if (inMemorySessionToken) {
    headers.Authorization = `Bearer ${inMemorySessionToken}`;
  }
  if (inMemorySessionSnapshot) {
    headers['X-Pendiv-Session'] = inMemorySessionSnapshot;
  }
  return headers;
}
