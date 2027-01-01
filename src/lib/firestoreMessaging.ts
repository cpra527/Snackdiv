import { doc, getDoc, setDoc } from 'firebase/firestore';
import {
  db,
  firebaseAuth,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { ensureFirestoreConnected } from './firestoreProfiles';
import type { UserMessagePreferences } from '../types/messaging';

function getVerifiedFirebaseUid(): string | null {
  const user = firebaseAuth.currentUser;
  if (!user || !user.uid || !user.emailVerified) return null;
  return user.uid;
}

export async function loadFirestoreMessagePrefs(): Promise<Partial<UserMessagePreferences> | null> {
  const uid = getVerifiedFirebaseUid();
  if (!uid) return null;

  await ensureFirestoreConnected();
  const path = `userMessagePrefs/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'userMessagePrefs', uid));
    if (!snap.exists()) return null;
    return snap.data() as Partial<UserMessagePreferences>;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.GET, path);
    }
    return null;
  }
}

export async function saveFirestoreMessagePrefs(prefs: UserMessagePreferences): Promise<boolean> {
  const uid = getVerifiedFirebaseUid();
  if (!uid) return false;

  await ensureFirestoreConnected();
  const path = `userMessagePrefs/${uid}`;
  try {
    await setDoc(doc(db, 'userMessagePrefs', uid), {
      userId: uid,
      readReceiptsEnabled: Boolean(prefs.readReceiptsEnabled),
      presenceEnabled: Boolean(prefs.presenceEnabled),
      previewEnabled: Boolean(prefs.previewEnabled),
      quietHoursEnabled: Boolean(prefs.quietHoursEnabled),
      quietHoursStart: prefs.quietHoursStart,
      quietHoursEnd: prefs.quietHoursEnd,
      allowDirectMessagesFrom: prefs.allowDirectMessagesFrom,
      updatedAt: prefs.updatedAt || new Date().toISOString(),
    });
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    return false;
  }
}
