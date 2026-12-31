import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import type {
  AuthenticationResponseJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/server';
import type { Request } from 'express';
import { decryptSecret, encryptSecret } from './crypto.ts';
import type { PasskeyRecord, UserRecord } from './types.ts';

interface PendingChallenge {
  challenge: string;
  userId: string | null;
  type: 'register' | 'authenticate';
  rpID: string;
  expectedOrigin: string;
  expiresAt: number;
}

const CHALLENGE_TTL_MS = 5 * 60 * 1000;

declare global {
  var __pendivWebAuthnChallenges: Map<string, PendingChallenge> | undefined;
}

function getChallengeStore(): Map<string, PendingChallenge> {
  if (!globalThis.__pendivWebAuthnChallenges) {
    globalThis.__pendivWebAuthnChallenges = new Map();
  }
  const store = globalThis.__pendivWebAuthnChallenges;
  const now = Date.now();
  for (const [key, val] of store.entries()) {
    if (val.expiresAt < now) store.delete(key);
  }
  return store;
}

export function sealChallengePayload(payload: PendingChallenge): string {
  return encryptSecret(JSON.stringify(payload));
}

export function unsealChallengePayload(token: string | undefined): PendingChallenge | null {
  if (!token) return null;
  const decrypted = decryptSecret(token);
  if (!decrypted) return null;
  try {
    const parsed = JSON.parse(decrypted) as Partial<PendingChallenge>;
    if (
      !parsed ||
      typeof parsed.challenge !== 'string' ||
      (parsed.type !== 'register' && parsed.type !== 'authenticate') ||
      typeof parsed.rpID !== 'string' ||
      typeof parsed.expectedOrigin !== 'string' ||
      typeof parsed.expiresAt !== 'number' ||
      parsed.expiresAt < Date.now()
    ) {
      return null;
    }
    return {
      challenge: parsed.challenge,
      userId: typeof parsed.userId === 'string' ? parsed.userId : null,
      type: parsed.type,
      rpID: parsed.rpID,
      expectedOrigin: parsed.expectedOrigin,
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}

export const DEFAULT_ALLOWED_ORIGINS = ['https://tressles.vercel.app'] as const;

export function getAllowedOrigins(): string[] {
  const set = new Set<string>(DEFAULT_ALLOWED_ORIGINS);
  for (const hostEnv of [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]) {
    const cleanHost = hostEnv?.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    if (cleanHost) {
      set.add(`https://${cleanHost}`);
    }
  }
  const appUrl = process.env.APP_URL?.trim().replace(/\/+$/, '');
  if (appUrl && /^https?:\/\//i.test(appUrl)) {
    try {
      set.add(new URL(appUrl).origin);
    } catch {
      // ignore invalid APP_URL
    }
  }
  const extra = process.env.ALLOWED_ORIGINS?.split(',') ?? [];
  for (const raw of extra) {
    const cleaned = raw.trim().replace(/\/+$/, '');
    if (cleaned && /^https?:\/\//i.test(cleaned)) {
      try {
        set.add(new URL(cleaned).origin);
      } catch {
        // ignore invalid entry
      }
    }
  }
  return Array.from(set);
}

export function getAppBaseUrl(req?: Request): string {
  if (req) {
    const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.headers.host;
    if (host) {
      const normalizedHost = host.toLowerCase();
      for (const allowedOrigin of getAllowedOrigins()) {
        try {
          if (new URL(allowedOrigin).host.toLowerCase() === normalizedHost) {
            return allowedOrigin;
          }
        } catch {
          // ignore invalid entry
        }
      }
    }
  }
  const configured = process.env.APP_URL?.trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  if (req) {
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
    const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.headers.host || 'localhost:3000';
    return `${proto}://${host}`;
  }
  return 'http://localhost:3000';
}

export function getRpConfig(req: Request): { rpID: string; expectedOrigin: string } {
  const originHeader = req.headers.origin;
  const baseUrl = getAppBaseUrl(req);
  let targetUrl = baseUrl;
  if (originHeader && /^https?:\/\//i.test(originHeader)) {
    try {
      const originParsed = new URL(originHeader);
      const baseParsed = new URL(baseUrl);
      if (originParsed.hostname === baseParsed.hostname || originParsed.hostname === 'localhost') {
        targetUrl = originParsed.origin;
      }
    } catch {
      targetUrl = baseUrl;
    }
  }
  const parsed = new URL(targetUrl);
  return {
    rpID: parsed.hostname,
    expectedOrigin: parsed.origin,
  };
}

export async function createPasskeyRegistrationOptions(
  req: Request,
  user: UserRecord,
  existingPasskeys: PasskeyRecord[]
) {
  const { rpID, expectedOrigin } = getRpConfig(req);
  const options = await generateRegistrationOptions({
    rpName: 'Tressle',
    rpID,
    userName: user.email,
    userDisplayName: user.fullName,
    userID: new TextEncoder().encode(user.id),
    attestationType: 'none',
    excludeCredentials: existingPasskeys.map((p) => ({
      id: p.id,
      transports: p.transports as AuthenticatorTransport[] | undefined,
    })),
    authenticatorSelection: {
      residentKey: 'preferred',
      userVerification: 'preferred',
    },
  });

  const pending: PendingChallenge = {
    challenge: options.challenge,
    userId: user.id,
    type: 'register',
    rpID,
    expectedOrigin,
    expiresAt: Date.now() + CHALLENGE_TTL_MS,
  };

  const store = getChallengeStore();
  const challengeKey = `reg:${user.id}`;
  store.set(challengeKey, pending);

  return {
    options,
    challengeKey,
    sealedChallenge: sealChallengePayload(pending),
  };
}

export async function verifyPasskeyRegistration(params: {
  userId: string;
  response: RegistrationResponseJSON;
  sealedChallenge?: string;
}): Promise<{
  verified: boolean;
  credentialId?: string;
  publicKeyBase64?: string;
  counter?: number;
  deviceType?: string;
  backedUp?: boolean;
  transports?: string[];
  error?: string;
}> {
  const store = getChallengeStore();
  const challengeKey = `reg:${params.userId}`;
  const inMemory = store.get(challengeKey);
  store.delete(challengeKey);

  const sealed = unsealChallengePayload(params.sealedChallenge);
  const pending =
    inMemory && inMemory.type === 'register' && inMemory.expiresAt >= Date.now()
      ? inMemory
      : sealed && sealed.type === 'register' && sealed.userId === params.userId
      ? sealed
      : null;

  if (!pending) {
    return { verified: false, error: 'Passkey registration challenge expired. Please try again.' };
  }

  try {
    const verification = await verifyRegistrationResponse({
      response: params.response,
      expectedChallenge: pending.challenge,
      expectedOrigin: pending.expectedOrigin,
      expectedRPID: pending.rpID,
      requireUserVerification: false,
    });
    if (!verification.verified || !verification.registrationInfo) {
      return { verified: false, error: 'Passkey verification failed.' };
    }
    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
    return {
      verified: true,
      credentialId: credential.id,
      publicKeyBase64: Buffer.from(credential.publicKey).toString('base64'),
      counter: credential.counter,
      deviceType: credentialDeviceType,
      backedUp: credentialBackedUp,
      transports: credential.transports ?? [],
    };
  } catch (err) {
    return {
      verified: false,
      error: err instanceof Error ? err.message : 'Unable to verify passkey response.',
    };
  }
}

export async function createPasskeyAuthenticationOptions(
  req: Request,
  challengeSessionId: string,
  allowCredentials: PasskeyRecord[]
) {
  const { rpID, expectedOrigin } = getRpConfig(req);
  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: 'preferred',
    allowCredentials:
      allowCredentials.length > 0
        ? allowCredentials.map((p) => ({
            id: p.id,
            transports: p.transports as AuthenticatorTransport[] | undefined,
          }))
        : undefined,
  });

  const pending: PendingChallenge = {
    challenge: options.challenge,
    userId: null,
    type: 'authenticate',
    rpID,
    expectedOrigin,
    expiresAt: Date.now() + CHALLENGE_TTL_MS,
  };

  const store = getChallengeStore();
  store.set(`auth:${challengeSessionId}`, pending);

  return {
    options,
    sealedChallenge: sealChallengePayload(pending),
  };
}

export async function verifyPasskeyAuthentication(params: {
  challengeSessionId: string;
  response: AuthenticationResponseJSON;
  credential: PasskeyRecord;
  sealedChallenge?: string;
}): Promise<{ verified: boolean; newCounter?: number; error?: string }> {
  const store = getChallengeStore();
  const key = `auth:${params.challengeSessionId}`;
  const inMemory = store.get(key);
  store.delete(key);

  const sealed = unsealChallengePayload(params.sealedChallenge);
  const pending =
    inMemory && inMemory.type === 'authenticate' && inMemory.expiresAt >= Date.now()
      ? inMemory
      : sealed && sealed.type === 'authenticate'
      ? sealed
      : null;

  if (!pending) {
    return { verified: false, error: 'Passkey sign-in challenge expired. Please try again.' };
  }

  try {
    const verification = await verifyAuthenticationResponse({
      response: params.response,
      expectedChallenge: pending.challenge,
      expectedOrigin: pending.expectedOrigin,
      expectedRPID: pending.rpID,
      requireUserVerification: false,
      credential: {
        id: params.credential.id,
        publicKey: new Uint8Array(Buffer.from(params.credential.publicKeyBase64, 'base64')),
        counter: params.credential.counter,
        transports: params.credential.transports as AuthenticatorTransport[] | undefined,
      },
    });
    if (!verification.verified) {
      return { verified: false, error: 'Passkey authentication failed.' };
    }
    return {
      verified: true,
      newCounter: verification.authenticationInfo.newCounter,
    };
  } catch (err) {
    return {
      verified: false,
      error: err instanceof Error ? err.message : 'Unable to verify passkey assertion.',
    };
  }
}
