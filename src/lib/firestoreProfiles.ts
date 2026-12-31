import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import {
  db,
  firebaseAuth,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from './firebase';
import type {
  ExternalIntegrationLink,
  OwnerProfileBundle,
  ProfessionalIdentity,
  PublicProfileCore,
} from '../types/profile';

export interface FirestoreUserProfileDoc {
  uid: string;
  displayName: string;
  username: string;
  displayUsername?: string;
  displayNameFont?: string;
  mobileAvatarPosition?: 'left' | 'center' | 'right';
  avatarUrl?: string;
  bannerImageUrl?: string;
  bannerBackground?: string;
  accentColor?: string;
  professionalTitle?: string;
  bio?: string;
  location?: string;
  website?: string;
  organizationAffiliation?: string;
  birthday?: string;
  birthdayLocked?: boolean;
  status?: PublicProfileCore['status'];
  statusMessage?: string;
  availability?: ProfessionalIdentity['availability'];
  specializations?: string[];
  skills?: ProfessionalIdentity['skills'];
  programmingLanguages?: string[];
  frameworksAndTech?: string[];
  integrations?: ExternalIntegrationLink[];
  revision?: number;
  defaultPreviewTheme?: 'dark' | 'light';
  createdAt: string;
  updatedAt: string;
}

let connectionTested = false;

export async function ensureFirestoreConnected(): Promise<boolean> {
  if (!connectionTested) {
    connectionTested = true;
    return await testFirestoreConnection();
  }
  return true;
}

function getVerifiedFirebaseUid(): string | null {
  const user = firebaseAuth.currentUser;
  if (!user || !user.uid || !user.emailVerified) return null;
  return user.uid;
}

export function bundleToFirestoreProfile(
  uid: string,
  bundle: OwnerProfileBundle,
  createdAtOverride?: string
): FirestoreUserProfileDoc {
  return {
    uid,
    displayName: (bundle.core.displayName || bundle.core.displayUsername || bundle.core.username || 'User').slice(0, 100),
    username: (bundle.core.username || 'user').slice(0, 40),
    displayUsername: (bundle.core.displayUsername || bundle.core.username || 'user').slice(0, 40),
    displayNameFont: bundle.core.displayNameFont || 'space-grotesk',
    mobileAvatarPosition: bundle.core.mobileAvatarPosition || 'left',
    avatarUrl: (bundle.core.avatarUrl || '').slice(0, 360000),
    bannerImageUrl: (bundle.core.header.bannerImageUrl || '').slice(0, 360000),
    bannerBackground: (bundle.core.header.bannerBackground || '#0A0A0A').slice(0, 160),
    accentColor: (bundle.core.header.accentColor || '#1C34CA').slice(0, 64),
    professionalTitle: (bundle.core.professionalTitle || '').slice(0, 120),
    bio: (bundle.core.bio || '').slice(0, 600),
    location: (bundle.core.location || '').slice(0, 100),
    website: (bundle.core.website || '').slice(0, 500),
    organizationAffiliation: (bundle.core.organizationAffiliation || '').slice(0, 100),
    birthday: (bundle.core.birthday || '').slice(0, 20),
    birthdayLocked: Boolean(bundle.core.birthdayLocked || bundle.core.birthday),
    status: bundle.core.status || 'unset',
    statusMessage: (bundle.core.statusMessage || '').slice(0, 140),
    availability: bundle.identity.availability,
    specializations: (bundle.identity.specializations || []).slice(0, 30),
    skills: (bundle.identity.skills || []).slice(0, 50),
    programmingLanguages: (bundle.identity.programmingLanguages || []).slice(0, 40),
    frameworksAndTech: (bundle.identity.frameworksAndTech || []).slice(0, 50),
    integrations: (bundle.integrations || []).slice(0, 15),
    revision: Math.max(0, Math.floor(bundle.core.revision ?? 0)),
    defaultPreviewTheme: 'dark',
    createdAt: createdAtOverride || bundle.core.joinDate || new Date().toISOString(),
    updatedAt: bundle.core.updatedAt || new Date().toISOString(),
  };
}

export async function loadFirestoreOwnerProfile(): Promise<FirestoreUserProfileDoc | null> {
  const uid = getVerifiedFirebaseUid();
  if (!uid) return null;

  await ensureFirestoreConnected();
  const path = `userProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'userProfiles', uid));
    if (!snap.exists()) return null;
    return snap.data() as FirestoreUserProfileDoc;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.GET, path);
    }
    return null;
  }
}

export async function saveFirestoreOwnerProfile(bundle: OwnerProfileBundle): Promise<boolean> {
  const uid = getVerifiedFirebaseUid();
  if (!uid) return false;

  await ensureFirestoreConnected();
  const path = `userProfiles/${uid}`;
  const docRef = doc(db, 'userProfiles', uid);

  try {
    const existingSnap = await getDoc(docRef);
    if (!existingSnap.exists()) {
      const payload = bundleToFirestoreProfile(uid, bundle);
      await setDoc(docRef, payload);
      return true;
    }

    const existing = existingSnap.data() as FirestoreUserProfileDoc;
    const payload = bundleToFirestoreProfile(uid, bundle, existing.createdAt);
    const {
      uid: _uid,
      createdAt: _createdAt,
      birthday: nextBirthday,
      birthdayLocked: nextLocked,
      ...restUpdate
    } = payload;

    const updatePayload: Record<string, unknown> = {
      ...restUpdate,
    };
    if (existing.birthdayLocked && existing.birthday) {
      updatePayload.birthday = existing.birthday;
      updatePayload.birthdayLocked = true;
    } else {
      updatePayload.birthday = nextBirthday;
      updatePayload.birthdayLocked = nextLocked;
    }

    await updateDoc(docRef, updatePayload);
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('missing or insufficient permissions')) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    return false;
  }
}
