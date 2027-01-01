const DRAFT_PREFIX = 'tressle_msg_draft_v1:';
const LAST_SEQ_PREFIX = 'tressle_msg_seq_v1:';

function draftKey(userId: string, conversationId: string): string {
  return `${DRAFT_PREFIX}${userId}:${conversationId}`;
}

export function loadConversationDraft(userId: string, conversationId: string): string {
  if (!userId || !conversationId) return '';
  try {
    return window.localStorage.getItem(draftKey(userId, conversationId)) || '';
  } catch {
    return '';
  }
}

export function saveConversationDraft(userId: string, conversationId: string, text: string): void {
  if (!userId || !conversationId) return;
  try {
    const key = draftKey(userId, conversationId);
    if (!text) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, text.slice(0, 4000));
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadAllDraftsForUser(userId: string): Record<string, string> {
  if (!userId) return {};
  const result: Record<string, string> = {};
  const prefix = `${DRAFT_PREFIX}${userId}:`;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        const convId = key.slice(prefix.length);
        const val = window.localStorage.getItem(key);
        if (convId && val) {
          result[convId] = val;
        }
      }
    }
  } catch {
    // Ignore storage failures
  }
  return result;
}

export function loadLastEventSeq(userId: string): number {
  if (!userId) return 0;
  try {
    const raw = window.localStorage.getItem(`${LAST_SEQ_PREFIX}${userId}`);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

export function saveLastEventSeq(userId: string, seq: number): void {
  if (!userId || !Number.isFinite(seq) || seq < 0) return;
  try {
    window.localStorage.setItem(`${LAST_SEQ_PREFIX}${userId}`, String(Math.floor(seq)));
  } catch {
    // Ignore storage failures
  }
}
