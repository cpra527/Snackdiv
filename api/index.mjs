// server/app.ts
import crypto17 from "node:crypto";
import fs9 from "node:fs";
import os7 from "node:os";
import path9 from "node:path";
import dotenv from "dotenv";
import express5 from "express";

// src/utils/receiptLogic.ts
var KNOWN_DISCOUNT_RATES = {
  INTEC10: 0.1,
  PENDIV20: 0.2,
  SNACKDIV20: 0.2
};
function calculatePurchasePricing(unitPrice, quantity, discountCode, taxRate = 0.08, feeFlat = 0) {
  const safePrice = Number.isFinite(unitPrice) && unitPrice > 0 ? unitPrice : 0;
  const safeQty = Math.max(1, Math.min(100, Math.floor(quantity || 1)));
  const originalPrice = roundMoney(safePrice * safeQty);
  const normalizedCode = discountCode?.trim().toUpperCase() ?? "";
  const rate = KNOWN_DISCOUNT_RATES[normalizedCode] ?? 0;
  const discountAmount = roundMoney(originalPrice * rate);
  const taxable = Math.max(0, originalPrice - discountAmount);
  const taxAmount = roundMoney(taxable * Math.max(0, taxRate));
  const feeAmount = roundMoney(Math.max(0, feeFlat));
  const totalPaid = roundMoney(taxable + taxAmount + feeAmount);
  return {
    originalPrice,
    discountAmount,
    taxAmount,
    feeAmount,
    totalPaid
  };
}
function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
function generateReceiptNumber(kind, suffixHex, now = /* @__PURE__ */ new Date()) {
  const y = now.getUTCFullYear().toString();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const prefix = kind === "purchase" ? "TX" : "DL";
  const cleanSuffix = suffixHex.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 6).padEnd(6, "0");
  return `SDV-${prefix}-${y}${m}${d}-${cleanSuffix}`;
}
function isEligibleForPurchaseReceipt(paymentStatus) {
  return paymentStatus === "succeeded";
}
function extractLastFourDigits(raw) {
  if (!raw) return "0000";
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 0) return "0000";
  return digits.slice(-4).padStart(4, "0");
}

// src/data/locationsCatalog.ts
var FALLBACK_DETECTED_LOCATIONS = [
  { label: "Manila, Philippines", city: "Manila", country: "Philippines" },
  { label: "Quezon City, Philippines", city: "Quezon City", country: "Philippines" },
  { label: "Makati, Philippines", city: "Makati", country: "Philippines" },
  { label: "Cebu City, Philippines", city: "Cebu City", country: "Philippines" },
  { label: "Davao City, Philippines", city: "Davao City", country: "Philippines" },
  { label: "Baguio, Philippines", city: "Baguio", country: "Philippines" },
  { label: "Tokyo, Japan", city: "Tokyo", country: "Japan" },
  { label: "Osaka, Japan", city: "Osaka", country: "Japan" },
  { label: "Kyoto, Japan", city: "Kyoto", country: "Japan" },
  { label: "Seoul, South Korea", city: "Seoul", country: "South Korea" },
  { label: "Busan, South Korea", city: "Busan", country: "South Korea" },
  { label: "Singapore, Singapore", city: "Singapore", country: "Singapore" },
  { label: "Bangkok, Thailand", city: "Bangkok", country: "Thailand" },
  { label: "Kuala Lumpur, Malaysia", city: "Kuala Lumpur", country: "Malaysia" },
  { label: "Jakarta, Indonesia", city: "Jakarta", country: "Indonesia" },
  { label: "Ho Chi Minh City, Vietnam", city: "Ho Chi Minh City", country: "Vietnam" },
  { label: "Hanoi, Vietnam", city: "Hanoi", country: "Vietnam" },
  { label: "Taipei, Taiwan", city: "Taipei", country: "Taiwan" },
  { label: "Hong Kong, China", city: "Hong Kong", country: "China" },
  { label: "Shanghai, China", city: "Shanghai", country: "China" },
  { label: "Beijing, China", city: "Beijing", country: "China" },
  { label: "Bengaluru, India", city: "Bengaluru", country: "India" },
  { label: "Mumbai, India", city: "Mumbai", country: "India" },
  { label: "New Delhi, India", city: "New Delhi", country: "India" },
  { label: "Dubai, United Arab Emirates", city: "Dubai", country: "United Arab Emirates" },
  { label: "Sydney, Australia", city: "Sydney", country: "Australia" },
  { label: "Melbourne, Australia", city: "Melbourne", country: "Australia" },
  { label: "Auckland, New Zealand", city: "Auckland", country: "New Zealand" },
  { label: "London, United Kingdom", city: "London", country: "United Kingdom" },
  { label: "Manchester, United Kingdom", city: "Manchester", country: "United Kingdom" },
  { label: "Edinburgh, United Kingdom", city: "Edinburgh", country: "United Kingdom" },
  { label: "Dublin, Ireland", city: "Dublin", country: "Ireland" },
  { label: "Paris, France", city: "Paris", country: "France" },
  { label: "Berlin, Germany", city: "Berlin", country: "Germany" },
  { label: "Munich, Germany", city: "Munich", country: "Germany" },
  { label: "Amsterdam, Netherlands", city: "Amsterdam", country: "Netherlands" },
  { label: "Zurich, Switzerland", city: "Zurich", country: "Switzerland" },
  { label: "Stockholm, Sweden", city: "Stockholm", country: "Sweden" },
  { label: "Oslo, Norway", city: "Oslo", country: "Norway" },
  { label: "Copenhagen, Denmark", city: "Copenhagen", country: "Denmark" },
  { label: "Helsinki, Finland", city: "Helsinki", country: "Finland" },
  { label: "Madrid, Spain", city: "Madrid", country: "Spain" },
  { label: "Barcelona, Spain", city: "Barcelona", country: "Spain" },
  { label: "Lisbon, Portugal", city: "Lisbon", country: "Portugal" },
  { label: "Milan, Italy", city: "Milan", country: "Italy" },
  { label: "Rome, Italy", city: "Rome", country: "Italy" },
  { label: "Warsaw, Poland", city: "Warsaw", country: "Poland" },
  { label: "Prague, Czechia", city: "Prague", country: "Czechia" },
  { label: "Vienna, Austria", city: "Vienna", country: "Austria" },
  { label: "New York, United States", city: "New York", country: "United States" },
  { label: "San Francisco, United States", city: "San Francisco", country: "United States" },
  { label: "Los Angeles, United States", city: "Los Angeles", country: "United States" },
  { label: "Seattle, United States", city: "Seattle", country: "United States" },
  { label: "Austin, United States", city: "Austin", country: "United States" },
  { label: "Chicago, United States", city: "Chicago", country: "United States" },
  { label: "Boston, United States", city: "Boston", country: "United States" },
  { label: "Miami, United States", city: "Miami", country: "United States" },
  { label: "Toronto, Canada", city: "Toronto", country: "Canada" },
  { label: "Vancouver, Canada", city: "Vancouver", country: "Canada" },
  { label: "Montreal, Canada", city: "Montreal", country: "Canada" },
  { label: "Mexico City, Mexico", city: "Mexico City", country: "Mexico" },
  { label: "S\xE3o Paulo, Brazil", city: "S\xE3o Paulo", country: "Brazil" },
  { label: "Buenos Aires, Argentina", city: "Buenos Aires", country: "Argentina" },
  { label: "Bogot\xE1, Colombia", city: "Bogot\xE1", country: "Colombia" },
  { label: "Cape Town, South Africa", city: "Cape Town", country: "South Africa" },
  { label: "Nairobi, Kenya", city: "Nairobi", country: "Kenya" },
  { label: "Lagos, Nigeria", city: "Lagos", country: "Nigeria" },
  { label: "Cairo, Egypt", city: "Cairo", country: "Egypt" },
  // Countries
  { label: "Philippines", country: "Philippines" },
  { label: "United States", country: "United States" },
  { label: "United Kingdom", country: "United Kingdom" },
  { label: "Canada", country: "Canada" },
  { label: "Japan", country: "Japan" },
  { label: "South Korea", country: "South Korea" },
  { label: "Singapore", country: "Singapore" },
  { label: "Australia", country: "Australia" },
  { label: "Germany", country: "Germany" },
  { label: "France", country: "France" },
  { label: "Netherlands", country: "Netherlands" },
  { label: "Spain", country: "Spain" },
  { label: "Italy", country: "Italy" },
  { label: "Brazil", country: "Brazil" },
  { label: "India", country: "India" },
  { label: "Indonesia", country: "Indonesia" },
  { label: "Malaysia", country: "Malaysia" },
  { label: "Thailand", country: "Thailand" },
  { label: "Vietnam", country: "Vietnam" },
  { label: "United Arab Emirates", country: "United Arab Emirates" },
  { label: "New Zealand", country: "New Zealand" },
  { label: "Switzerland", country: "Switzerland" },
  { label: "Sweden", country: "Sweden" },
  { label: "Norway", country: "Norway" },
  { label: "Denmark", country: "Denmark" },
  { label: "Ireland", country: "Ireland" },
  { label: "Portugal", country: "Portugal" },
  { label: "Poland", country: "Poland" },
  { label: "Mexico", country: "Mexico" },
  { label: "South Africa", country: "South Africa" }
];
function searchFallbackLocations(query) {
  const q = query.trim().toLowerCase();
  if (!q) return FALLBACK_DETECTED_LOCATIONS.slice(0, 12);
  return FALLBACK_DETECTED_LOCATIONS.filter(
    (loc) => loc.label.toLowerCase().includes(q) || loc.city && loc.city.toLowerCase().includes(q) || loc.country.toLowerCase().includes(q)
  ).slice(0, 12);
}

// server/auth/routes.ts
import crypto6 from "node:crypto";
import express from "express";
import { z } from "zod";

// server/auth/crypto.ts
import crypto from "node:crypto";
import { promisify } from "node:util";
var scryptAsync = promisify(crypto.scrypt);
var FALLBACK_KEY = crypto.randomBytes(32);
function getEncryptionKey() {
  const raw = process.env.TOTP_ENCRYPTION_KEY?.trim() || process.env.SESSION_SECRET?.trim();
  if (raw && raw.length >= 16) {
    return crypto.createHash("sha256").update(`pendiv-totp-v1:${raw}`).digest();
  }
  const oauthEntropy = [
    process.env.GOOGLE_CLIENT_SECRET?.trim() || "",
    process.env.GITHUB_CLIENT_SECRET?.trim() || ""
  ].filter(Boolean).join(":");
  if (oauthEntropy.length >= 16) {
    return crypto.createHash("sha256").update(`pendiv-oauth-derived-v1:${oauthEntropy}`).digest();
  }
  return FALLBACK_KEY;
}
function generateOpaqueToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("base64url");
}
function sha256Hex(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
function timingSafeEqualHex(a, b) {
  try {
    const bufA = Buffer.from(a, "hex");
    const bufB = Buffer.from(b, "hex");
    if (bufA.length === 0 || bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}
function encryptSecret(plaintext) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}
function decryptSecret(envelope) {
  try {
    const parts = envelope.split(":");
    if (parts.length !== 4 || parts[0] !== "v1") return null;
    const [, ivB64, tagB64, dataB64] = parts;
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64url"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64url")),
      decipher.final()
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}
function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

// server/auth/emailSender.ts
var DEFAULT_SUPPORT_EMAIL = "pendivsupport@gmail.com";
function getSupportEmail() {
  return DEFAULT_SUPPORT_EMAIL;
}
function isGmailConfigured() {
  return false;
}
async function sendSuspiciousLoginAlertEmail(_params) {
  return {
    sent: false,
    configured: false,
    provider: "disabled"
  };
}

// server/auth/oauth.ts
import crypto2 from "node:crypto";

// server/auth/passkeys.ts
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse
} from "@simplewebauthn/server";
var CHALLENGE_TTL_MS = 5 * 60 * 1e3;
function getChallengeStore() {
  if (!globalThis.__pendivWebAuthnChallenges) {
    globalThis.__pendivWebAuthnChallenges = /* @__PURE__ */ new Map();
  }
  const store = globalThis.__pendivWebAuthnChallenges;
  const now = Date.now();
  for (const [key, val] of store.entries()) {
    if (val.expiresAt < now) store.delete(key);
  }
  return store;
}
function sealChallengePayload(payload) {
  return encryptSecret(JSON.stringify(payload));
}
function unsealChallengePayload(token) {
  if (!token) return null;
  const decrypted = decryptSecret(token);
  if (!decrypted) return null;
  try {
    const parsed = JSON.parse(decrypted);
    if (!parsed || typeof parsed.challenge !== "string" || parsed.type !== "register" && parsed.type !== "authenticate" || typeof parsed.rpID !== "string" || typeof parsed.expectedOrigin !== "string" || typeof parsed.expiresAt !== "number" || parsed.expiresAt < Date.now()) {
      return null;
    }
    return {
      challenge: parsed.challenge,
      userId: typeof parsed.userId === "string" ? parsed.userId : null,
      type: parsed.type,
      rpID: parsed.rpID,
      expectedOrigin: parsed.expectedOrigin,
      expiresAt: parsed.expiresAt
    };
  } catch {
    return null;
  }
}
var DEFAULT_ALLOWED_ORIGINS = ["https://tressles.vercel.app"];
function getAllowedOrigins() {
  const set = new Set(DEFAULT_ALLOWED_ORIGINS);
  for (const hostEnv of [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]) {
    const cleanHost = hostEnv?.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    if (cleanHost) {
      set.add(`https://${cleanHost}`);
    }
  }
  const appUrl = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (appUrl && /^https?:\/\//i.test(appUrl)) {
    try {
      set.add(new URL(appUrl).origin);
    } catch {
    }
  }
  const extra = process.env.ALLOWED_ORIGINS?.split(",") ?? [];
  for (const raw of extra) {
    const cleaned = raw.trim().replace(/\/+$/, "");
    if (cleaned && /^https?:\/\//i.test(cleaned)) {
      try {
        set.add(new URL(cleaned).origin);
      } catch {
      }
    }
  }
  return Array.from(set);
}
function getAppBaseUrl(req) {
  if (req) {
    const host = req.headers["x-forwarded-host"]?.split(",")[0]?.trim() || req.headers.host;
    if (host) {
      const normalizedHost = host.toLowerCase();
      for (const allowedOrigin of getAllowedOrigins()) {
        try {
          if (new URL(allowedOrigin).host.toLowerCase() === normalizedHost) {
            return allowedOrigin;
          }
        } catch {
        }
      }
    }
  }
  const configured2 = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (configured2 && /^https?:\/\//i.test(configured2)) {
    return configured2;
  }
  if (req) {
    const proto = req.headers["x-forwarded-proto"]?.split(",")[0]?.trim() || req.protocol || "https";
    const host = req.headers["x-forwarded-host"]?.split(",")[0]?.trim() || req.headers.host || "localhost:3000";
    return `${proto}://${host}`;
  }
  return "http://localhost:3000";
}
function getRpConfig(req) {
  const originHeader = req.headers.origin;
  const baseUrl = getAppBaseUrl(req);
  let targetUrl = baseUrl;
  if (originHeader && /^https?:\/\//i.test(originHeader)) {
    try {
      const originParsed = new URL(originHeader);
      const baseParsed = new URL(baseUrl);
      if (originParsed.hostname === baseParsed.hostname || originParsed.hostname === "localhost") {
        targetUrl = originParsed.origin;
      }
    } catch {
      targetUrl = baseUrl;
    }
  }
  const parsed = new URL(targetUrl);
  return {
    rpID: parsed.hostname,
    expectedOrigin: parsed.origin
  };
}
async function createPasskeyRegistrationOptions(req, user, existingPasskeys) {
  const { rpID, expectedOrigin } = getRpConfig(req);
  const options = await generateRegistrationOptions({
    rpName: "Tressle",
    rpID,
    userName: user.email,
    userDisplayName: user.fullName,
    userID: new TextEncoder().encode(user.id),
    attestationType: "none",
    excludeCredentials: existingPasskeys.map((p) => ({
      id: p.id,
      transports: p.transports
    })),
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: "preferred"
    }
  });
  const pending = {
    challenge: options.challenge,
    userId: user.id,
    type: "register",
    rpID,
    expectedOrigin,
    expiresAt: Date.now() + CHALLENGE_TTL_MS
  };
  const store = getChallengeStore();
  const challengeKey = `reg:${user.id}`;
  store.set(challengeKey, pending);
  return {
    options,
    challengeKey,
    sealedChallenge: sealChallengePayload(pending)
  };
}
async function verifyPasskeyRegistration(params) {
  const store = getChallengeStore();
  const challengeKey = `reg:${params.userId}`;
  const inMemory = store.get(challengeKey);
  store.delete(challengeKey);
  const sealed = unsealChallengePayload(params.sealedChallenge);
  const pending = inMemory && inMemory.type === "register" && inMemory.expiresAt >= Date.now() ? inMemory : sealed && sealed.type === "register" && sealed.userId === params.userId ? sealed : null;
  if (!pending) {
    return { verified: false, error: "Passkey registration challenge expired. Please try again." };
  }
  try {
    const verification = await verifyRegistrationResponse({
      response: params.response,
      expectedChallenge: pending.challenge,
      expectedOrigin: pending.expectedOrigin,
      expectedRPID: pending.rpID,
      requireUserVerification: false
    });
    if (!verification.verified || !verification.registrationInfo) {
      return { verified: false, error: "Passkey verification failed." };
    }
    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
    return {
      verified: true,
      credentialId: credential.id,
      publicKeyBase64: Buffer.from(credential.publicKey).toString("base64"),
      counter: credential.counter,
      deviceType: credentialDeviceType,
      backedUp: credentialBackedUp,
      transports: credential.transports ?? []
    };
  } catch (err) {
    return {
      verified: false,
      error: err instanceof Error ? err.message : "Unable to verify passkey response."
    };
  }
}
async function createPasskeyAuthenticationOptions(req, challengeSessionId, allowCredentials) {
  const { rpID, expectedOrigin } = getRpConfig(req);
  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: "preferred",
    allowCredentials: allowCredentials.length > 0 ? allowCredentials.map((p) => ({
      id: p.id,
      transports: p.transports
    })) : void 0
  });
  const pending = {
    challenge: options.challenge,
    userId: null,
    type: "authenticate",
    rpID,
    expectedOrigin,
    expiresAt: Date.now() + CHALLENGE_TTL_MS
  };
  const store = getChallengeStore();
  store.set(`auth:${challengeSessionId}`, pending);
  return {
    options,
    sealedChallenge: sealChallengePayload(pending)
  };
}
async function verifyPasskeyAuthentication(params) {
  const store = getChallengeStore();
  const key = `auth:${params.challengeSessionId}`;
  const inMemory = store.get(key);
  store.delete(key);
  const sealed = unsealChallengePayload(params.sealedChallenge);
  const pending = inMemory && inMemory.type === "authenticate" && inMemory.expiresAt >= Date.now() ? inMemory : sealed && sealed.type === "authenticate" ? sealed : null;
  if (!pending) {
    return { verified: false, error: "Passkey sign-in challenge expired. Please try again." };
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
        publicKey: new Uint8Array(Buffer.from(params.credential.publicKeyBase64, "base64")),
        counter: params.credential.counter,
        transports: params.credential.transports
      }
    });
    if (!verification.verified) {
      return { verified: false, error: "Passkey authentication failed." };
    }
    return {
      verified: true,
      newCounter: verification.authenticationInfo.newCounter
    };
  } catch (err) {
    return {
      verified: false,
      error: err instanceof Error ? err.message : "Unable to verify passkey assertion."
    };
  }
}

// server/auth/oauth.ts
var OAUTH_STATE_COOKIE = "pendiv_oauth_nonce";
var STATE_TTL_MS = 10 * 60 * 1e3;
var APP_TICKET_TTL_MS = 90 * 1e3;
var APP_STATE_PREFIX = "app1.";
var PKCE_CHALLENGE_RE = /^[A-Za-z0-9_-]{43,64}$/;
function getPendingStates() {
  if (!globalThis.__pendivOAuthStates) {
    globalThis.__pendivOAuthStates = /* @__PURE__ */ new Map();
  }
  const map = globalThis.__pendivOAuthStates;
  const now = Date.now();
  for (const [k, v] of map.entries()) {
    if (v.expiresAt < now) map.delete(k);
  }
  return map;
}
function getConsumedStates() {
  if (!globalThis.__pendivConsumedOAuthStates) {
    globalThis.__pendivConsumedOAuthStates = /* @__PURE__ */ new Map();
  }
  const map = globalThis.__pendivConsumedOAuthStates;
  const now = Date.now();
  for (const [k, exp] of map.entries()) {
    if (exp < now) map.delete(k);
  }
  return map;
}
function isGoogleOAuthConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}
function isGitHubOAuthConfigured() {
  return Boolean(process.env.GITHUB_CLIENT_ID?.trim() && process.env.GITHUB_CLIENT_SECRET?.trim());
}
function getOAuthRedirectUri(req) {
  return `${getAppBaseUrl(req)}/auth/callback`;
}
function hashNonce(nonce) {
  return crypto2.createHash("sha256").update(nonce).digest("hex");
}
function getConsumedAppTickets() {
  if (!globalThis.__pendivConsumedAppTickets) {
    globalThis.__pendivConsumedAppTickets = /* @__PURE__ */ new Map();
  }
  const map = globalThis.__pendivConsumedAppTickets;
  const now = Date.now();
  for (const [k, exp] of map.entries()) {
    if (exp < now) map.delete(k);
  }
  return map;
}
function isValidAppChallenge(challenge) {
  return typeof challenge === "string" && PKCE_CHALLENGE_RE.test(challenge);
}
function beginOAuthAuthorization(params) {
  const { req, res, provider, linkToUserId, requireOtp, flow = "popup", appChallenge } = params;
  if (provider === "google" && !isGoogleOAuthConfigured()) {
    return {
      ok: false,
      error: "Google sign-in is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Settings \u2192 Secrets."
    };
  }
  if (provider === "github" && !isGitHubOAuthConfigured()) {
    return {
      ok: false,
      error: "GitHub sign-in is not configured yet. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in Settings \u2192 Secrets."
    };
  }
  if (flow === "app" && !isValidAppChallenge(appChallenge)) {
    return {
      ok: false,
      error: "Invalid app sign-in challenge."
    };
  }
  const nonce = crypto2.randomBytes(24).toString("base64url");
  const expiresAt = Date.now() + STATE_TTL_MS;
  const nonceHash = hashNonce(nonce);
  const state = flow === "app" && appChallenge ? `${APP_STATE_PREFIX}${encryptSecret(
    JSON.stringify({
      p: provider,
      n: nonceHash,
      l: linkToUserId,
      r: requireOtp,
      c: appChallenge,
      e: expiresAt
    })
  )}` : crypto2.randomBytes(24).toString("base64url");
  const store = getPendingStates();
  store.set(state, {
    provider,
    nonceHash,
    linkToUserId,
    requireOtp,
    flow,
    appChallenge: flow === "app" ? appChallenge : void 0,
    expiresAt
  });
  const sealedPayload = {
    s: sha256Hex(state),
    n: nonceHash,
    p: provider,
    l: linkToUserId,
    r: requireOtp,
    f: flow === "redirect" ? "r" : "p",
    e: expiresAt
  };
  res.cookie(OAUTH_STATE_COOKIE, encryptSecret(JSON.stringify(sealedPayload)), {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    partitioned: true,
    path: "/",
    maxAge: STATE_TTL_MS
  });
  const redirectUri = getOAuthRedirectUri(req);
  if (provider === "google") {
    const authUrl2 = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl2.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID.trim());
    authUrl2.searchParams.set("redirect_uri", redirectUri);
    authUrl2.searchParams.set("response_type", "code");
    authUrl2.searchParams.set("scope", "openid email profile");
    authUrl2.searchParams.set("state", state);
    authUrl2.searchParams.set("access_type", "online");
    authUrl2.searchParams.set("prompt", "select_account");
    return { ok: true, authUrl: authUrl2.toString() };
  }
  const authUrl = new URL("https://github.com/login/oauth/authorize");
  authUrl.searchParams.set("client_id", process.env.GITHUB_CLIENT_ID.trim());
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("scope", "read:user user:email");
  authUrl.searchParams.set("state", state);
  return { ok: true, authUrl: authUrl.toString() };
}
function consumeOAuthState(state, cookieValue) {
  if (!state || !cookieValue) return null;
  const stateHash = sha256Hex(state);
  const consumed = getConsumedStates();
  if (consumed.has(stateHash)) {
    return null;
  }
  const store = getPendingStates();
  const pending = store.get(state);
  store.delete(state);
  const decrypted = decryptSecret(cookieValue);
  if (decrypted) {
    try {
      const sealed = JSON.parse(decrypted);
      if (typeof sealed.s === "string" && typeof sealed.n === "string" && (sealed.p === "google" || sealed.p === "github") && typeof sealed.e === "number" && sealed.e >= Date.now() && timingSafeEqualHex(sealed.s, stateHash)) {
        if (pending && !timingSafeEqualHex(pending.nonceHash, sealed.n)) {
          return null;
        }
        consumed.set(stateHash, sealed.e);
        return {
          provider: sealed.p,
          nonceHash: sealed.n,
          linkToUserId: typeof sealed.l === "string" ? sealed.l : null,
          requireOtp: Boolean(sealed.r),
          flow: sealed.f === "r" ? "redirect" : "popup",
          expiresAt: sealed.e
        };
      }
    } catch {
      return null;
    }
  }
  if (!pending || pending.expiresAt < Date.now()) return null;
  const expected = Buffer.from(pending.nonceHash, "hex");
  const actual = Buffer.from(hashNonce(cookieValue), "hex");
  if (expected.length !== actual.length || !crypto2.timingSafeEqual(expected, actual)) {
    return null;
  }
  consumed.set(stateHash, pending.expiresAt);
  return pending;
}
function isAppOAuthState(state) {
  return typeof state === "string" && state.startsWith(APP_STATE_PREFIX);
}
function consumeAppOAuthState(state) {
  if (!isAppOAuthState(state)) return null;
  const stateHash = sha256Hex(state);
  const consumed = getConsumedStates();
  if (consumed.has(stateHash)) return null;
  const decrypted = decryptSecret(state.slice(APP_STATE_PREFIX.length));
  if (!decrypted) return null;
  try {
    const parsed = JSON.parse(decrypted);
    if (parsed.p !== "google" && parsed.p !== "github" || typeof parsed.n !== "string" || typeof parsed.e !== "number" || parsed.e < Date.now() || !isValidAppChallenge(parsed.c)) {
      return null;
    }
    consumed.set(stateHash, parsed.e);
    getPendingStates().delete(state);
    return {
      provider: parsed.p,
      nonceHash: parsed.n,
      linkToUserId: typeof parsed.l === "string" ? parsed.l : null,
      requireOtp: Boolean(parsed.r),
      flow: "app",
      appChallenge: parsed.c,
      expiresAt: parsed.e
    };
  } catch {
    return null;
  }
}
function createAppAuthTicket(payload) {
  const expiresAt = Date.now() + APP_TICKET_TTL_MS;
  return encryptSecret(
    JSON.stringify({
      ...payload,
      j: crypto2.randomBytes(12).toString("base64url"),
      e: expiresAt
    })
  );
}
function consumeAppAuthTicket(ticket, codeVerifier) {
  if (!ticket || typeof codeVerifier !== "string" || codeVerifier.length < 32 || codeVerifier.length > 160) {
    return null;
  }
  const ticketHash = sha256Hex(ticket);
  const consumed = getConsumedAppTickets();
  if (consumed.has(ticketHash)) return null;
  const decrypted = decryptSecret(ticket);
  if (!decrypted) return null;
  try {
    const parsed = JSON.parse(decrypted);
    if (typeof parsed.e !== "number" || parsed.e < Date.now() || parsed.provider !== "google" && parsed.provider !== "github" || parsed.mode !== "login" && parsed.mode !== "link" || !isValidAppChallenge(parsed.appChallenge)) {
      return null;
    }
    const expectedChallenge = Buffer.from(parsed.appChallenge);
    const actualChallenge = Buffer.from(
      crypto2.createHash("sha256").update(codeVerifier).digest("base64url")
    );
    if (expectedChallenge.length !== actualChallenge.length || !crypto2.timingSafeEqual(expectedChallenge, actualChallenge)) {
      return null;
    }
    consumed.set(ticketHash, parsed.e);
    return {
      provider: parsed.provider,
      mode: parsed.mode,
      rawToken: typeof parsed.rawToken === "string" ? parsed.rawToken : null,
      ttlMs: typeof parsed.ttlMs === "number" ? parsed.ttlMs : 0,
      sessionData: parsed.sessionData,
      userData: parsed.userData,
      providerData: parsed.providerData,
      appChallenge: parsed.appChallenge
    };
  } catch {
    return null;
  }
}
async function exchangeOAuthCodeForProfile(params) {
  const redirectUri = getOAuthRedirectUri(params.req);
  if (params.provider === "google") {
    const tokenRes2 = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: params.code,
        client_id: process.env.GOOGLE_CLIENT_ID.trim(),
        client_secret: process.env.GOOGLE_CLIENT_SECRET.trim(),
        redirect_uri: redirectUri,
        grant_type: "authorization_code"
      })
    });
    const tokenData2 = await tokenRes2.json();
    if (!tokenRes2.ok || !tokenData2.access_token) {
      throw new Error(tokenData2.error_description || "Google token exchange failed.");
    }
    const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenData2.access_token}` }
    });
    const profile = await profileRes.json();
    if (!profileRes.ok || !profile.sub || !profile.email) {
      throw new Error("Could not retrieve Google account profile.");
    }
    return {
      provider: "google",
      providerAccountId: String(profile.sub),
      email: profile.email.toLowerCase(),
      emailVerified: Boolean(profile.email_verified),
      displayName: profile.name || profile.email.split("@")[0],
      avatarUrl: profile.picture || null
    };
  }
  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID.trim(),
      client_secret: process.env.GITHUB_CLIENT_SECRET.trim(),
      code: params.code,
      redirect_uri: redirectUri
    })
  });
  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.error_description || "GitHub token exchange failed.");
  }
  const [userRes, emailsRes] = await Promise.all([
    fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "Tressle-Auth"
      }
    }),
    fetch("https://api.github.com/user/emails", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "Tressle-Auth"
      }
    })
  ]);
  const ghUser = await userRes.json();
  if (!userRes.ok || !ghUser.id) {
    throw new Error("Could not retrieve GitHub account profile.");
  }
  let primaryEmail = ghUser.email || "";
  let emailVerified = false;
  if (emailsRes.ok) {
    const emails = await emailsRes.json();
    const primary = emails.find((e) => e.primary && e.verified) ?? emails.find((e) => e.verified) ?? emails[0];
    if (primary) {
      primaryEmail = primary.email;
      emailVerified = primary.verified;
    }
  }
  if (!primaryEmail) {
    throw new Error("GitHub account has no accessible email address.");
  }
  return {
    provider: "github",
    providerAccountId: String(ghUser.id),
    email: primaryEmail.toLowerCase(),
    emailVerified,
    displayName: ghUser.name || ghUser.login || primaryEmail.split("@")[0],
    avatarUrl: ghUser.avatar_url || null
  };
}
function renderOAuthPopupResultHtml(payload) {
  const safeJson = JSON.stringify(payload).replace(/</g, "\\u003c");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Tressle Authentication</title>
  <style>
    body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#07080b;color:#f4f6fb;font-family:system-ui,-apple-system,sans-serif;}
    .card{padding:24px 28px;border-radius:14px;border:1px solid rgba(255,255,255,.14);background:#0d1220;text-align:center;max-width:340px;}
    h1{margin:0 0 8px;font-size:16px;}
    p{margin:0;font-size:13px;color:#94a3b8;}
  </style>
</head>
<body>
  <div class="card">
    <h1>${payload.type === "OAUTH_AUTH_SUCCESS" ? "Authentication complete" : "Authentication cancelled"}</h1>
    <p>${payload.type === "OAUTH_AUTH_SUCCESS" ? "Returning you to Tressle..." : "You can close this window and try again."}</p>
  </div>
  <script>
    (function(){
      var data = ${safeJson};
      var sentToOpener = false;
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(data, window.location.origin);
          sentToOpener = true;
        }
      } catch (e) {}
      if (sentToOpener) {
        setTimeout(function(){ window.close(); }, 300);
      } else {
        var nextUrl = data.type === 'OAUTH_AUTH_SUCCESS'
          ? '/'
          : '/#auth/error?message=' + encodeURIComponent(data.error || 'Authentication failed.');
        setTimeout(function(){ window.location.replace(nextUrl); }, 250);
      }
    })();
  </script>
</body>
</html>`;
}
function renderAppReturnHtml(params) {
  const qs = params.ok && params.ticket ? `ticket=${encodeURIComponent(params.ticket)}` : `error=${encodeURIComponent(params.error || "Authentication failed.")}`;
  const deepLink = `app.pendiv.android://auth/callback?${qs}`;
  const intentLink = `intent://auth/callback?${qs}#Intent;scheme=app.pendiv.android;package=app.pendiv.android;end`;
  const safeDeepLinkJson = JSON.stringify(deepLink).replace(/</g, "\\u003c");
  const safeIntentAttr = intentLink.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const safeTitle = params.ok ? "Returning to Tressle\u2026" : "Sign-in cancelled";
  const safeSubtitle = params.ok ? "Tap the button below if the Tressle app does not open automatically." : "Tap the button below to return to the Tressle app and try again.";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Tressle</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#000000;color:#ffffff;font-family:system-ui,-apple-system,sans-serif;padding:24px;box-sizing:border-box;}
    .card{width:100%;max-width:360px;border:1px solid #202020;background:#0A0A0A;border-radius:14px;padding:24px;text-align:center;}
    h1{margin:0 0 8px;font-size:18px;font-weight:600;letter-spacing:-0.01em;}
    p{margin:0 0 20px;font-size:13px;line-height:1.5;color:#A1A1AA;}
    a.btn{display:inline-flex;align-items:center;justify-content:center;width:100%;height:42px;border-radius:10px;background:#2563EB;color:#ffffff;text-decoration:none;font-size:13.5px;font-weight:600;}
  </style>
</head>
<body>
  <div class="card">
    <h1>${safeTitle}</h1>
    <p>${safeSubtitle}</p>
    <a class="btn" href="${safeIntentAttr}">Open Tressle App</a>
  </div>
  <script>
    (function(){
      var target = ${safeDeepLinkJson};
      try { window.location.href = target; } catch (e) {}
    })();
  </script>
</body>
</html>`;
}

// server/auth/firebaseVerify.ts
import crypto3 from "node:crypto";
import fs from "node:fs";
import path from "node:path";
var GOOGLE_SECURETOKEN_JWK_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
var cachedJwks = {
  keys: /* @__PURE__ */ new Map(),
  expiresAt: 0
};
function resolveFirebaseProjectId() {
  const fromEnv = process.env.FIREBASE_PROJECT_ID?.trim();
  if (fromEnv) return fromEnv;
  try {
    const cfgPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
      if (parsed?.projectId?.trim()) return parsed.projectId.trim();
    }
  } catch {
  }
  return "predictive-episode-ss7sz";
}
async function getFirebasePublicKey(kid) {
  const now = Date.now();
  if (cachedJwks.expiresAt > now && cachedJwks.keys.has(kid)) {
    return cachedJwks.keys.get(kid) ?? null;
  }
  const res = await fetch(GOOGLE_SECURETOKEN_JWK_URL, {
    headers: { Accept: "application/json" }
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public keys (${res.status}).`);
  }
  const cacheControl = res.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlSec = maxAgeMatch ? Math.max(60, Math.min(86400, Number(maxAgeMatch[1]))) : 3600;
  const body = await res.json();
  const keyMap = /* @__PURE__ */ new Map();
  for (const jwk of body.keys ?? []) {
    if (!jwk.kid || jwk.kty !== "RSA") continue;
    try {
      const keyObj = crypto3.createPublicKey({ key: jwk, format: "jwk" });
      keyMap.set(jwk.kid, keyObj);
    } catch {
    }
  }
  cachedJwks = {
    keys: keyMap,
    expiresAt: Date.now() + ttlSec * 1e3
  };
  return keyMap.get(kid) ?? null;
}
function decodeBase64UrlJson(segment) {
  try {
    const raw = Buffer.from(segment, "base64url").toString("utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
async function verifyFirebaseIdToken(idToken) {
  const parts = idToken.trim().split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed Firebase ID token.");
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson(headerB64);
  const payload = decodeBase64UrlJson(payloadB64);
  if (!header || !payload || header.alg !== "RS256" || !header.kid) {
    throw new Error("Unsupported Firebase token header.");
  }
  const publicKey = await getFirebasePublicKey(header.kid);
  if (!publicKey) {
    throw new Error("Firebase signing key not found.");
  }
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, "utf8");
  const signature = Buffer.from(sigB64, "base64url");
  const signatureValid = crypto3.verify("RSA-SHA256", signingInput, publicKey, signature);
  if (!signatureValid) {
    throw new Error("Invalid Firebase ID token signature.");
  }
  const projectId = resolveFirebaseProjectId();
  const expectedIss = `https://securetoken.google.com/${projectId}`;
  const nowSec = Math.floor(Date.now() / 1e3);
  if (payload.aud !== projectId) {
    throw new Error("Firebase token audience mismatch.");
  }
  if (payload.iss !== expectedIss) {
    throw new Error("Firebase token issuer mismatch.");
  }
  if (typeof payload.sub !== "string" || !payload.sub.trim() || payload.sub.length > 128) {
    throw new Error("Firebase token subject missing.");
  }
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
    throw new Error("Firebase session expired. Please sign in again.");
  }
  if (typeof payload.iat !== "number" || payload.iat > nowSec + 300) {
    throw new Error("Firebase token issued-at time is invalid.");
  }
  if (typeof payload.auth_time === "number" && payload.auth_time > nowSec + 300) {
    throw new Error("Firebase auth_time is invalid.");
  }
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (!email) {
    throw new Error("Google account email is required to sign in to Tressle.");
  }
  const displayName = typeof payload.name === "string" && payload.name.trim() ? payload.name.trim().slice(0, 80) : email.split("@")[0];
  const avatarUrl = typeof payload.picture === "string" && payload.picture.startsWith("https://") ? payload.picture.slice(0, 500) : null;
  return {
    uid: payload.sub.trim(),
    email,
    emailVerified: Boolean(payload.email_verified),
    displayName,
    avatarUrl
  };
}

// server/auth/store.ts
import crypto4 from "node:crypto";
import fs2 from "node:fs";
import os from "node:os";
import path2 from "node:path";
var IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
var DATA_DIR = IS_SERVERLESS ? path2.resolve(os.tmpdir(), "pendiv-data") : path2.resolve(process.cwd(), "data");
var AUTH_DB_FILE = path2.resolve(DATA_DIR, "auth.json");
if (!AUTH_DB_FILE.startsWith(DATA_DIR + path2.sep)) {
  throw new Error("Invalid authentication storage path");
}
function createEmptyDb() {
  return {
    version: 1,
    users: [],
    credentials: [],
    providers: [],
    sessions: [],
    verificationTokens: [],
    passwordResetTokens: [],
    magicLinkTokens: [],
    twoFactor: [],
    recoveryCodes: [],
    passkeys: [],
    trustedDevices: [],
    loginHistory: [],
    securityEvents: [],
    rateLimits: []
  };
}
var customFileOverride = null;
var writeQueue = Promise.resolve();
function resolveDbFile() {
  if (customFileOverride) return customFileOverride;
  return AUTH_DB_FILE;
}
function readAuthDb() {
  const file = resolveDbFile();
  try {
    if (!fs2.existsSync(file)) return createEmptyDb();
    const raw = fs2.readFileSync(file, "utf8");
    const parsed = JSON.parse(raw);
    return {
      version: 1,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      credentials: Array.isArray(parsed.credentials) ? parsed.credentials : [],
      providers: Array.isArray(parsed.providers) ? parsed.providers : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      verificationTokens: Array.isArray(parsed.verificationTokens) ? parsed.verificationTokens : [],
      passwordResetTokens: Array.isArray(parsed.passwordResetTokens) ? parsed.passwordResetTokens : [],
      magicLinkTokens: Array.isArray(parsed.magicLinkTokens) ? parsed.magicLinkTokens : [],
      twoFactor: Array.isArray(parsed.twoFactor) ? parsed.twoFactor : [],
      recoveryCodes: Array.isArray(parsed.recoveryCodes) ? parsed.recoveryCodes : [],
      passkeys: Array.isArray(parsed.passkeys) ? parsed.passkeys : [],
      trustedDevices: Array.isArray(parsed.trustedDevices) ? parsed.trustedDevices : [],
      loginHistory: Array.isArray(parsed.loginHistory) ? parsed.loginHistory : [],
      securityEvents: Array.isArray(parsed.securityEvents) ? parsed.securityEvents : [],
      rateLimits: Array.isArray(parsed.rateLimits) ? parsed.rateLimits : []
    };
  } catch {
    return createEmptyDb();
  }
}
function writeAuthDbSync(db) {
  const file = resolveDbFile();
  const dir = path2.dirname(file);
  if (!fs2.existsSync(dir)) {
    fs2.mkdirSync(dir, { recursive: true });
  }
  if (db.loginHistory.length > 500) {
    db.loginHistory = db.loginHistory.slice(0, 500);
  }
  if (db.securityEvents.length > 800) {
    db.securityEvents = db.securityEvents.slice(0, 800);
  }
  const now = Date.now();
  db.rateLimits = db.rateLimits.filter((b) => b.resetAt > now);
  const tmp = path2.resolve(dir, `${path2.basename(file)}.${crypto4.randomBytes(4).toString("hex")}.tmp`);
  fs2.writeFileSync(tmp, JSON.stringify(db, null, 2), { encoding: "utf8", mode: 384 });
  fs2.renameSync(tmp, file);
}
async function mutateAuthDb(mutator) {
  let result;
  let caught;
  let hasError = false;
  const task = writeQueue.then(async () => {
    try {
      const db = readAuthDb();
      result = await mutator(db);
      writeAuthDbSync(db);
    } catch (err) {
      hasError = true;
      caught = err;
    }
  });
  writeQueue = task.then(() => void 0, () => void 0);
  await task;
  if (hasError) throw caught;
  return result;
}
function toPublicUser(db, user) {
  const hasPassword = db.credentials.some((c) => c.userId === user.id);
  const totp = db.twoFactor.find((t) => t.userId === user.id);
  const passkeysCount = db.passkeys.filter((p) => p.userId === user.id).length;
  const recoveryCodesRemaining = db.recoveryCodes.filter(
    (rc) => rc.userId === user.id && rc.usedAt === null
  ).length;
  const linkedProviders = db.providers.filter((p) => p.userId === user.id).map((p) => ({
    provider: p.provider,
    email: p.email,
    displayName: p.displayName,
    avatarUrl: p.avatarUrl,
    linkedAt: p.linkedAt,
    lastUsedAt: p.lastUsedAt
  }));
  return {
    id: user.id,
    fullName: user.fullName,
    username: user.displayUsername,
    email: user.email,
    avatarUrl: user.avatarUrl,
    role: user.role,
    emailVerified: user.emailVerified,
    hasPassword,
    twoFactorEnabled: Boolean(totp?.enabled),
    passkeysCount,
    recoveryCodesRemaining,
    linkedProviders,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt
  };
}

// server/auth/rateLimit.ts
async function consumeRateLimit(key, limit, windowSeconds) {
  const now = Date.now();
  const windowMs = windowSeconds * 1e3;
  return mutateAuthDb((db) => {
    let bucket = db.rateLimits.find((b) => b.key === key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = {
        key,
        count: 1,
        resetAt: now + windowMs
      };
      db.rateLimits = db.rateLimits.filter((b) => b.key !== key && b.resetAt > now);
      db.rateLimits.push(bucket);
      return {
        allowed: true,
        remaining: Math.max(0, limit - 1),
        retryAfterSeconds: 0
      };
    }
    if (bucket.count >= limit) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1e3))
      };
    }
    bucket.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, limit - bucket.count),
      retryAfterSeconds: 0
    };
  });
}

// server/auth/security.ts
import crypto5 from "node:crypto";
function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim().length > 0) {
    return xff.split(",")[0].trim().slice(0, 64);
  }
  return (req.ip || req.socket?.remoteAddress || "unknown").slice(0, 64);
}
function parseUserAgent(uaRaw) {
  const ua = uaRaw || "";
  let browser = "Unknown browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";
  else if (/curl/i.test(ua)) browser = "cURL";
  let os8 = "Unknown OS";
  if (/iPhone/i.test(ua)) os8 = "iPhone";
  else if (/iPad/i.test(ua)) os8 = "iPad";
  else if (/Android/i.test(ua)) os8 = "Android";
  else if (/Mac OS X|Macintosh/i.test(ua)) os8 = "macOS";
  else if (/Windows NT/i.test(ua)) os8 = "Windows";
  else if (/Linux/i.test(ua)) os8 = "Linux";
  const deviceLabel = browser === "Unknown browser" && os8 === "Unknown OS" ? "Web device" : `${browser} on ${os8}`;
  return { browser, os: os8, deviceLabel };
}
function extractClientMeta(req) {
  const userAgent = String(req.headers["user-agent"] || "").slice(0, 280);
  const parsed = parseUserAgent(userAgent);
  return {
    ipAddress: getClientIp(req),
    userAgent,
    browser: parsed.browser,
    os: parsed.os,
    deviceLabel: parsed.deviceLabel
  };
}
function recordSecurityEvent(db, params) {
  const entry = {
    id: `evt-${crypto5.randomUUID()}`,
    userId: params.userId,
    type: params.type,
    severity: params.severity ?? "info",
    message: params.message,
    ipAddress: params.ipAddress,
    metadata: params.metadata,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  db.securityEvents.unshift(entry);
  return entry;
}
function detectSuspiciousLogin(db, userId, meta) {
  const priorSuccesses = db.loginHistory.filter(
    (h) => h.userId === userId && h.success
  );
  if (priorSuccesses.length === 0) return false;
  const knownDevice = priorSuccesses.some(
    (h) => h.deviceLabel === meta.deviceLabel && h.os === meta.os
  );
  const knownIp = priorSuccesses.some((h) => h.ipAddress === meta.ipAddress);
  return !knownDevice && !knownIp;
}
function recordLoginHistory(db, params) {
  const entry = {
    id: `lh-${crypto5.randomUUID()}`,
    userId: params.userId,
    emailAttempted: params.emailAttempted.slice(0, 160),
    method: params.method,
    success: params.success,
    suspicious: Boolean(params.suspicious),
    reason: params.reason ?? null,
    deviceLabel: params.meta.deviceLabel,
    browser: params.meta.browser,
    os: params.meta.os,
    ipAddress: params.meta.ipAddress,
    userAgent: params.meta.userAgent,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  db.loginHistory.unshift(entry);
  return entry;
}
function notifySuspiciousLoginAsync(user, meta, method) {
  void sendSuspiciousLoginAlertEmail({
    toEmail: user.email,
    toName: user.fullName,
    deviceLabel: meta.deviceLabel,
    ipAddress: meta.ipAddress,
    method,
    timeIso: (/* @__PURE__ */ new Date()).toISOString().replace("T", " ").slice(0, 19)
  }).catch(() => {
  });
}

// server/auth/routes.ts
var AUTH_SESSION_COOKIE = "pendiv_auth_session";
var AUTH_SNAPSHOT_COOKIE = "pendiv_auth_snap";
var TRUSTED_DEVICE_COOKIE = "pendiv_trusted_device";
var PASSKEY_CHALLENGE_COOKIE = "pendiv_pk_sid";
var PASSKEY_VAULT_COOKIE = "pendiv_pk_vault";
var SESSION_TTL_MS = 1e3 * 60 * 60 * 24 * 7;
var PENDING_SESSION_TTL_MS = 1e3 * 60 * 20;
var TRUSTED_DEVICE_TTL_MS = 1e3 * 60 * 60 * 24 * 30;
var PASSKEY_VAULT_TTL_MS = 1e3 * 60 * 60 * 24 * 365;
function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}
function buildSealedSnapshot(snapshot) {
  const payload = {
    tokenHash: snapshot.session.tokenHash,
    session: snapshot.session,
    ...snapshot.provider ? { provider: snapshot.provider } : {},
    user: {
      id: snapshot.user.id,
      fullName: snapshot.user.fullName,
      username: snapshot.user.username,
      displayUsername: snapshot.user.displayUsername,
      email: snapshot.user.email,
      avatarUrl: snapshot.user.avatarUrl,
      role: snapshot.user.role,
      emailVerified: snapshot.user.emailVerified,
      emailVerifiedAt: snapshot.user.emailVerifiedAt,
      acceptedTermsAt: snapshot.user.acceptedTermsAt,
      acceptedPrivacyAt: snapshot.user.acceptedPrivacyAt,
      lastLoginAt: snapshot.user.lastLoginAt,
      createdAt: snapshot.user.createdAt,
      updatedAt: snapshot.user.updatedAt
    }
  };
  return encryptSecret(JSON.stringify(payload));
}
function setAuthCookie(res, rawToken, ttlMs, snapshot) {
  res.cookie(AUTH_SESSION_COOKIE, rawToken, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    partitioned: true,
    path: "/",
    maxAge: ttlMs
  });
  if (snapshot) {
    const sealed = buildSealedSnapshot(snapshot);
    res.cookie(AUTH_SNAPSHOT_COOKIE, sealed, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      partitioned: true,
      path: "/",
      maxAge: ttlMs
    });
    return sealed;
  }
  return null;
}
function clearAuthCookie(res) {
  const opts = {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    partitioned: true,
    path: "/"
  };
  res.clearCookie(AUTH_SESSION_COOKIE, opts);
  res.clearCookie(AUTH_SNAPSHOT_COOKIE, opts);
}
function setPasskeyVaultCookie(res, db, user) {
  const userPasskeys = db.passkeys.filter((p) => p.userId === user.id);
  const opts = {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    partitioned: true,
    path: "/"
  };
  if (userPasskeys.length === 0) {
    res.clearCookie(PASSKEY_VAULT_COOKIE, opts);
    return;
  }
  const providers = db.providers.filter((p) => p.userId === user.id).map((p) => ({
    id: p.id,
    provider: p.provider,
    providerAccountId: p.providerAccountId,
    email: p.email,
    displayName: p.displayName,
    avatarUrl: p.avatarUrl,
    linkedAt: p.linkedAt,
    lastUsedAt: p.lastUsedAt
  }));
  const payload = {
    user: {
      id: user.id,
      fullName: user.fullName,
      username: user.username,
      displayUsername: user.displayUsername,
      email: user.email,
      avatarUrl: user.avatarUrl,
      role: user.role,
      emailVerified: user.emailVerified,
      emailVerifiedAt: user.emailVerifiedAt,
      acceptedTermsAt: user.acceptedTermsAt,
      acceptedPrivacyAt: user.acceptedPrivacyAt,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    },
    providers,
    passkeys: userPasskeys
  };
  res.cookie(PASSKEY_VAULT_COOKIE, encryptSecret(JSON.stringify(payload)), {
    ...opts,
    maxAge: PASSKEY_VAULT_TTL_MS
  });
}
function readPasskeyVaultFromReq(req) {
  const cookies = parseCookies(req.headers.cookie);
  const raw = cookies[PASSKEY_VAULT_COOKIE];
  if (!raw) return null;
  const decrypted = decryptSecret(raw);
  if (!decrypted) return null;
  try {
    const parsed = JSON.parse(decrypted);
    if (!parsed || !parsed.user || !Array.isArray(parsed.passkeys)) return null;
    return {
      user: parsed.user,
      providers: Array.isArray(parsed.providers) ? parsed.providers : [],
      passkeys: parsed.passkeys
    };
  } catch {
    return null;
  }
}
function hydratePasskeyVaultIntoDb(db, vault) {
  if (!vault) return;
  let user = db.users.find((u) => u.id === vault.user.id);
  if (!user) {
    user = {
      ...vault.user,
      failedLoginAttempts: 0,
      lockedUntil: null
    };
    db.users.push(user);
  }
  for (const prv of vault.providers) {
    if (!db.providers.some((p) => p.userId === user.id && p.provider === prv.provider)) {
      db.providers.push({
        ...prv,
        userId: user.id
      });
    }
  }
  for (const pk of vault.passkeys) {
    if (pk.userId === user.id && !db.passkeys.some((existing) => existing.id === pk.id)) {
      db.passkeys.push({ ...pk });
    }
  }
}
function setPasskeyChallengeCookie(res, data) {
  res.cookie(PASSKEY_CHALLENGE_COOKIE, encryptSecret(JSON.stringify(data)), {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    partitioned: true,
    path: "/",
    maxAge: 5 * 60 * 1e3
  });
}
function readPasskeyChallengeCookie(req) {
  const cookies = parseCookies(req.headers.cookie);
  const raw = cookies[PASSKEY_CHALLENGE_COOKIE];
  if (!raw) return null;
  const decrypted = decryptSecret(raw);
  if (decrypted) {
    try {
      const parsed = JSON.parse(decrypted);
      if (parsed && typeof parsed.sid === "string") {
        return {
          sid: parsed.sid,
          sealedChallenge: typeof parsed.sealedChallenge === "string" ? parsed.sealedChallenge : void 0
        };
      }
    } catch {
    }
  }
  return { sid: raw };
}
function clearPasskeyChallengeCookie(res) {
  res.clearCookie(PASSKEY_CHALLENGE_COOKIE, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    partitioned: true,
    path: "/"
  });
}
function validateCsrfOrigin(req) {
  const origin = req.headers.origin;
  const host = req.headers["x-forwarded-host"]?.split(",")[0]?.trim() || req.headers.host;
  if (origin) {
    try {
      const originUrl = new URL(origin);
      const allowedHost = host?.toLowerCase();
      if (allowedHost && originUrl.host.toLowerCase() === allowedHost) {
        return true;
      }
      if (getAllowedOrigins().includes(originUrl.origin)) {
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }
  const xrw = req.headers["x-requested-with"];
  return xrw === "Pendiv" || xrw === "Snackdiv";
}
function findSessionFromReq(db, req) {
  const cookies = parseCookies(req.headers.cookie);
  const authHeader = typeof req.headers.authorization === "string" ? req.headers.authorization : "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const rawToken = cookies[AUTH_SESSION_COOKIE] || bearerToken;
  if (!rawToken) return null;
  const hash = sha256Hex(rawToken);
  const session = db.sessions.find((s) => s.tokenHash === hash);
  if (session) {
    if (session.revokedAt) return { expired: true };
    if (new Date(session.expiresAt).getTime() <= Date.now()) return { expired: true };
    const user = db.users.find((u) => u.id === session.userId);
    if (!user) return { expired: true };
    return { session, user, rawToken };
  }
  const snapHeader = typeof req.headers["x-pendiv-session"] === "string" ? req.headers["x-pendiv-session"] : "";
  const snapCookie = cookies[AUTH_SNAPSHOT_COOKIE] || snapHeader;
  if (snapCookie) {
    const decrypted = decryptSecret(snapCookie);
    if (decrypted) {
      try {
        const snap = JSON.parse(decrypted);
        if (snap && typeof snap.tokenHash === "string" && timingSafeEqualHex(snap.tokenHash, hash) && snap.session && snap.user && new Date(snap.session.expiresAt).getTime() > Date.now() && !snap.session.revokedAt) {
          let user = db.users.find((u) => u.id === snap.user.id);
          if (!user) {
            user = {
              ...snap.user,
              failedLoginAttempts: 0,
              lockedUntil: null
            };
            db.users.push(user);
          }
          if (snap.provider && !db.providers.some(
            (p) => p.userId === user.id && p.provider === snap.provider.provider
          )) {
            db.providers.push({
              ...snap.provider,
              userId: user.id
            });
          }
          const hydratedSession = { ...snap.session };
          db.sessions.unshift(hydratedSession);
          return {
            session: hydratedSession,
            user,
            rawToken,
            hydratedFromSnapshot: true,
            snapshotProvider: snap.provider
          };
        }
      } catch {
      }
    }
  }
  return { expired: true };
}
function isTrustedDeviceValid(db, req, userId) {
  const cookies = parseCookies(req.headers.cookie);
  const raw = cookies[TRUSTED_DEVICE_COOKIE];
  if (!raw) return null;
  const hash = sha256Hex(raw);
  const match = db.trustedDevices.find(
    (d) => d.userId === userId && d.tokenHash === hash && !d.revokedAt && new Date(d.expiresAt).getTime() > Date.now()
  );
  return match ? match.id : null;
}
function createSessionInDb(db, params) {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = sha256Hex(rawToken);
  const meta = extractClientMeta(params.req);
  const now = Date.now();
  const ttlMs = params.stage === "authenticated" ? SESSION_TTL_MS : PENDING_SESSION_TTL_MS;
  const session = {
    id: `sess-${crypto6.randomUUID()}`,
    userId: params.userId,
    tokenHash,
    stage: params.stage,
    authMethod: params.authMethod,
    pendingReason: params.pendingReason,
    deviceLabel: meta.deviceLabel,
    browser: meta.browser,
    os: meta.os,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    createdAt: new Date(now).toISOString(),
    lastActiveAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttlMs).toISOString(),
    revokedAt: null
  };
  db.sessions.unshift(session);
  return { rawToken, session, ttlMs };
}
function sanitizeUniqueUsername(db, base) {
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 22) || "member";
  const baseLower = cleaned.toLowerCase();
  let candidate = baseLower;
  let display = cleaned;
  let suffix = 1;
  while (db.users.some((u) => u.username === candidate)) {
    suffix += 1;
    const tag = String(suffix);
    candidate = `${baseLower.slice(0, 22 - tag.length)}${tag}`;
    display = `${cleaned.slice(0, 22 - tag.length)}${tag}`;
  }
  return { lower: candidate, display };
}
function mountAuthRoutes(app2) {
  const router = express.Router();
  router.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  router.use((req, res, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      if (!validateCsrfOrigin(req)) {
        const ip = getClientIp(req);
        void mutateAuthDb((db) => {
          recordSecurityEvent(db, {
            userId: null,
            type: "auth.csrf_rejected",
            severity: "warning",
            message: `Blocked ${req.method} ${req.path} due to invalid request origin.`,
            ipAddress: ip
          });
        }).catch(() => void 0);
        res.status(403).json({ error: "Invalid request origin." });
        return;
      }
    }
    next();
  });
  router.get("/capabilities", (req, res) => {
    const gmailConfigured = isGmailConfigured();
    res.json({
      senderConfigured: gmailConfigured,
      gmailConfigured,
      passwordAuthEnabled: false,
      twoFactorSupported: false,
      supportEmail: getSupportEmail(),
      googleConfigured: isGoogleOAuthConfigured(),
      githubConfigured: isGitHubOAuthConfigured(),
      firebaseAuthEnabled: true,
      passkeysSupported: true,
      appUrl: getAppBaseUrl(req)
    });
  });
  router.get("/me", (req, res) => {
    const db = readAuthDb();
    hydratePasskeyVaultIntoDb(db, readPasskeyVaultFromReq(req));
    const resolved = findSessionFromReq(db, req);
    if (!resolved) {
      res.json({ authenticated: false, stage: null, user: null, expired: false });
      return;
    }
    if ("expired" in resolved) {
      clearAuthCookie(res);
      res.json({ authenticated: false, stage: null, user: null, expired: true });
      return;
    }
    const { session, user, rawToken } = resolved;
    const isAuthenticated = session.stage === "authenticated";
    let sessionSnapshot = null;
    if (isAuthenticated) {
      const providerRec = db.providers.find(
        (p) => p.userId === user.id && p.provider === session.authMethod
      );
      sessionSnapshot = buildSealedSnapshot({
        session,
        user,
        provider: providerRec ? {
          id: providerRec.id,
          provider: providerRec.provider,
          providerAccountId: providerRec.providerAccountId,
          email: providerRec.email,
          displayName: providerRec.displayName,
          avatarUrl: providerRec.avatarUrl,
          linkedAt: providerRec.linkedAt,
          lastUsedAt: providerRec.lastUsedAt
        } : resolved.snapshotProvider
      });
    }
    res.json({
      authenticated: isAuthenticated,
      stage: session.stage,
      pendingReason: session.pendingReason ?? null,
      sessionId: session.id,
      user: toPublicUser(db, user),
      expired: false,
      ...isAuthenticated ? { sessionToken: rawToken, sessionSnapshot } : {}
    });
  });
  const PASSWORD_AUTH_DISABLED_MSG = "Username, email, and password authentication is disabled. Sign in with Google, GitHub, or a passkey.";
  const TWO_FACTOR_DISABLED_MSG = "Two-factor verification has been removed.";
  router.get("/username-availability", (_req, res) => {
    res.status(410).json({
      available: false,
      valid: false,
      error: PASSWORD_AUTH_DISABLED_MSG,
      message: PASSWORD_AUTH_DISABLED_MSG
    });
  });
  router.post("/register", (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });
  router.post("/verify-email", (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });
  router.post("/resend-code", (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });
  router.post("/login", (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });
  router.post("/mfa/send-email-code", (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });
  router.post("/mfa/verify", (_req, res) => {
    res.status(410).json({ error: TWO_FACTOR_DISABLED_MSG });
  });
  router.post("/magic-link/request", (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG, configured: false });
  });
  router.post("/magic-link/verify", (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });
  router.post("/forgot-password", (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG, configured: false });
  });
  router.post("/reset-password", (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });
  router.post("/recovery/verify", (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });
  router.post("/firebase", async (req, res) => {
    const ip = getClientIp(req);
    const rl = await consumeRateLimit(`fb:${ip}`, 30, 300);
    if (!rl.allowed) {
      res.status(429).json({ error: `Too many sign-in attempts. Wait ${rl.retryAfterSeconds}s.` });
      return;
    }
    const idToken = typeof req.body?.idToken === "string" ? req.body.idToken.trim() : "";
    if (!idToken) {
      res.status(400).json({ error: "Missing Firebase ID token." });
      return;
    }
    try {
      const profile = await verifyFirebaseIdToken(idToken);
      const meta = extractClientMeta(req);
      const outcome = await mutateAuthDb((db) => {
        const nowIso = (/* @__PURE__ */ new Date()).toISOString();
        let providerLink = db.providers.find(
          (p) => p.provider === "google" && (p.providerAccountId === profile.uid || p.email === profile.email)
        );
        let user = providerLink ? db.users.find((u) => u.id === providerLink.userId) : db.users.find((u) => u.email === profile.email);
        if (!user) {
          const { lower, display } = sanitizeUniqueUsername(
            db,
            profile.displayName || profile.email.split("@")[0]
          );
          user = {
            id: `usr-fb-${profile.uid.slice(0, 28)}`,
            fullName: profile.displayName,
            username: lower,
            displayUsername: display,
            email: profile.email,
            avatarUrl: profile.avatarUrl,
            role: "member",
            emailVerified: profile.emailVerified,
            emailVerifiedAt: profile.emailVerified ? nowIso : null,
            acceptedTermsAt: nowIso,
            acceptedPrivacyAt: nowIso,
            failedLoginAttempts: 0,
            lockedUntil: null,
            lastLoginAt: nowIso,
            createdAt: nowIso,
            updatedAt: nowIso
          };
          db.users.push(user);
        } else {
          if (!user.avatarUrl && profile.avatarUrl) user.avatarUrl = profile.avatarUrl;
          if (!user.emailVerified && profile.emailVerified) {
            user.emailVerified = true;
            user.emailVerifiedAt = nowIso;
          }
          user.updatedAt = nowIso;
        }
        if (!providerLink) {
          providerLink = {
            id: `prv-${crypto6.randomUUID()}`,
            userId: user.id,
            provider: "google",
            providerAccountId: profile.uid,
            email: profile.email,
            displayName: profile.displayName,
            avatarUrl: profile.avatarUrl,
            linkedAt: nowIso,
            lastUsedAt: nowIso
          };
          db.providers.push(providerLink);
        } else {
          providerLink.providerAccountId = profile.uid;
          providerLink.lastUsedAt = nowIso;
        }
        const suspicious = detectSuspiciousLogin(db, user.id, meta);
        user.lastLoginAt = nowIso;
        const sess = createSessionInDb(db, {
          userId: user.id,
          stage: "authenticated",
          authMethod: "google",
          req
        });
        recordLoginHistory(db, {
          userId: user.id,
          emailAttempted: user.email,
          method: "google",
          success: true,
          suspicious,
          meta
        });
        recordSecurityEvent(db, {
          userId: user.id,
          type: "auth.oauth_login",
          message: "Signed in via Google.",
          ipAddress: ip
        });
        return {
          publicUser: toPublicUser(db, user),
          rawUser: user,
          providerLink,
          session: sess.session,
          rawToken: sess.rawToken,
          ttlMs: sess.ttlMs
        };
      });
      const sealedSnapshot = setAuthCookie(res, outcome.rawToken, outcome.ttlMs, {
        session: outcome.session,
        user: outcome.rawUser,
        provider: outcome.providerLink
      });
      res.json({
        authenticated: true,
        stage: "authenticated",
        user: outcome.publicUser,
        sessionToken: outcome.rawToken,
        sessionSnapshot: sealedSnapshot
      });
    } catch (err) {
      res.status(401).json({
        error: err instanceof Error ? err.message : "Google sign-in verification failed."
      });
    }
  });
  router.post("/logout", async (req, res) => {
    const ip = getClientIp(req);
    await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (resolved && !("expired" in resolved)) {
        resolved.session.revokedAt = (/* @__PURE__ */ new Date()).toISOString();
        recordSecurityEvent(db, {
          userId: resolved.user.id,
          type: "auth.logout",
          message: "Signed out current session.",
          ipAddress: ip
        });
      }
    });
    clearAuthCookie(res);
    res.json({ ok: true });
  });
  router.post("/logout-all", async (req, res) => {
    const ip = getClientIp(req);
    const ok = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") {
        return false;
      }
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      for (const s of db.sessions) {
        if (s.userId === resolved.user.id && !s.revokedAt) s.revokedAt = nowIso;
      }
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: "auth.logout_all",
        severity: "warning",
        message: "Revoked all active sessions across devices.",
        ipAddress: ip
      });
      return true;
    });
    if (!ok) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    clearAuthCookie(res);
    res.json({ ok: true });
  });
  router.patch("/profile", async (req, res) => {
    const parsed = z.object({ fullName: z.string().trim().min(2).max(100) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Enter a valid full name." });
      return;
    }
    const result = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") {
        return null;
      }
      resolved.user.fullName = parsed.data.fullName;
      resolved.user.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      return toPublicUser(db, resolved.user);
    });
    if (!result) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    res.json({ user: result });
  });
  router.post("/change-password", (_req, res) => {
    res.status(410).json({ error: PASSWORD_AUTH_DISABLED_MSG });
  });
  router.post("/totp/setup", (_req, res) => {
    res.status(410).json({ error: TWO_FACTOR_DISABLED_MSG });
  });
  router.post("/totp/confirm", (_req, res) => {
    res.status(410).json({ error: TWO_FACTOR_DISABLED_MSG });
  });
  router.post("/totp/disable", (_req, res) => {
    res.status(410).json({ error: TWO_FACTOR_DISABLED_MSG });
  });
  router.post("/recovery-codes/regenerate", (_req, res) => {
    res.status(410).json({ error: TWO_FACTOR_DISABLED_MSG });
  });
  router.post("/passkeys/register/options", async (req, res) => {
    const db = readAuthDb();
    hydratePasskeyVaultIntoDb(db, readPasskeyVaultFromReq(req));
    const resolved = findSessionFromReq(db, req);
    if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") {
      res.status(401).json({ error: "Sign in first to register a passkey." });
      return;
    }
    const existing = db.passkeys.filter((p) => p.userId === resolved.user.id);
    const { options, challengeKey, sealedChallenge } = await createPasskeyRegistrationOptions(
      req,
      resolved.user,
      existing
    );
    setPasskeyChallengeCookie(res, { sid: challengeKey, sealedChallenge });
    res.json({ options });
  });
  router.post("/passkeys/register/verify", async (req, res) => {
    const ip = getClientIp(req);
    const dbSnap = readAuthDb();
    const resolvedSnap = findSessionFromReq(dbSnap, req);
    if (!resolvedSnap || "expired" in resolvedSnap || resolvedSnap.session.stage !== "authenticated") {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const challengeCookie = readPasskeyChallengeCookie(req);
    clearPasskeyChallengeCookie(res);
    const name = typeof req.body?.name === "string" && req.body.name.trim() ? req.body.name.trim().slice(0, 60) : "Passkey device";
    const verified = await verifyPasskeyRegistration({
      userId: resolvedSnap.user.id,
      response: req.body?.response,
      sealedChallenge: challengeCookie?.sealedChallenge
    });
    if (!verified.verified || !verified.credentialId || !verified.publicKeyBase64) {
      res.status(400).json({ error: verified.error || "Could not register passkey." });
      return;
    }
    const vault = readPasskeyVaultFromReq(req);
    const updated = await mutateAuthDb((db) => {
      hydratePasskeyVaultIntoDb(db, vault);
      const resolvedInDb = findSessionFromReq(db, req);
      const user = (resolvedInDb && !("expired" in resolvedInDb) ? resolvedInDb.user : null) ?? db.users.find((u) => u.id === resolvedSnap.user.id);
      if (!user) {
        return { error: "Session expired. Please sign in again.", status: 401 };
      }
      if (db.passkeys.some((p) => p.id === verified.credentialId)) {
        return { error: "This passkey is already registered.", status: 409 };
      }
      db.passkeys.unshift({
        id: verified.credentialId,
        userId: user.id,
        name,
        publicKeyBase64: verified.publicKeyBase64,
        counter: verified.counter ?? 0,
        transports: verified.transports ?? [],
        deviceType: verified.deviceType || "singleDevice",
        backedUp: Boolean(verified.backedUp),
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        lastUsedAt: null
      });
      recordSecurityEvent(db, {
        userId: user.id,
        type: "auth.passkey_registered",
        message: `Registered passkey "${name}".`,
        ipAddress: ip
      });
      return {
        status: 200,
        user: toPublicUser(db, user),
        rawUser: user,
        dbSnapshot: db
      };
    });
    if ("error" in updated) {
      res.status(updated.status).json({ error: updated.error });
      return;
    }
    setPasskeyVaultCookie(res, updated.dbSnapshot, updated.rawUser);
    res.json({ ok: true, user: updated.user });
  });
  router.patch("/passkeys/:id", async (req, res) => {
    const ip = getClientIp(req);
    const name = typeof req.body?.name === "string" ? req.body.name.trim().slice(0, 60) : "";
    if (!name) {
      res.status(400).json({ error: "Enter a valid passkey name." });
      return;
    }
    const vault = readPasskeyVaultFromReq(req);
    const result = await mutateAuthDb((db) => {
      hydratePasskeyVaultIntoDb(db, vault);
      const resolved = findSessionFromReq(db, req);
      if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") return null;
      const pk = db.passkeys.find((p) => p.id === req.params.id && p.userId === resolved.user.id);
      if (!pk) return null;
      pk.name = name;
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: "auth.passkey_renamed",
        message: `Renamed passkey to "${name}".`,
        ipAddress: ip
      });
      return { user: resolved.user, db };
    });
    if (!result) {
      res.status(404).json({ error: "Passkey not found." });
      return;
    }
    setPasskeyVaultCookie(res, result.db, result.user);
    res.json({ ok: true });
  });
  router.delete("/passkeys/:id", async (req, res) => {
    const ip = getClientIp(req);
    const vault = readPasskeyVaultFromReq(req);
    const result = await mutateAuthDb((db) => {
      hydratePasskeyVaultIntoDb(db, vault);
      const resolved = findSessionFromReq(db, req);
      if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") return null;
      const idx = db.passkeys.findIndex((p) => p.id === req.params.id && p.userId === resolved.user.id);
      if (idx === -1) return null;
      const removed = db.passkeys[idx];
      db.passkeys.splice(idx, 1);
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: "auth.passkey_removed",
        severity: "warning",
        message: `Removed passkey "${removed.name}".`,
        ipAddress: ip
      });
      return { user: resolved.user, db };
    });
    if (!result) {
      res.status(404).json({ error: "Passkey not found." });
      return;
    }
    setPasskeyVaultCookie(res, result.db, result.user);
    res.json({ ok: true });
  });
  router.post("/passkeys/login/options", async (req, res) => {
    const ip = getClientIp(req);
    const rl = await consumeRateLimit(`pk-opt:${ip}`, 20, 300);
    if (!rl.allowed) {
      res.status(429).json({ error: `Too many requests. Wait ${rl.retryAfterSeconds}s.` });
      return;
    }
    const emailRaw = typeof req.body?.email === "string" ? normalizeEmail(req.body.email) : "";
    const db = readAuthDb();
    hydratePasskeyVaultIntoDb(db, readPasskeyVaultFromReq(req));
    let allowed = db.passkeys;
    if (emailRaw) {
      const user = db.users.find((u) => u.email === emailRaw);
      allowed = user ? db.passkeys.filter((p) => p.userId === user.id) : [];
    }
    const sid = generateOpaqueToken(16);
    const { options, sealedChallenge } = await createPasskeyAuthenticationOptions(
      req,
      sid,
      allowed
    );
    setPasskeyChallengeCookie(res, { sid, sealedChallenge });
    res.json({ options });
  });
  router.post("/passkeys/login/verify", async (req, res) => {
    const ip = getClientIp(req);
    const challengeCookie = readPasskeyChallengeCookie(req);
    if (!challengeCookie) {
      res.status(400).json({ error: "Passkey challenge session missing. Try again." });
      return;
    }
    clearPasskeyChallengeCookie(res);
    const response = req.body?.response;
    const credId = typeof response?.id === "string" ? response.id : "";
    const vault = readPasskeyVaultFromReq(req);
    const dbSnap = readAuthDb();
    hydratePasskeyVaultIntoDb(dbSnap, vault);
    const passkey = dbSnap.passkeys.find((p) => p.id === credId);
    if (!passkey) {
      res.status(401).json({ error: "Passkey not recognized for any Tressle account." });
      return;
    }
    const verified = await verifyPasskeyAuthentication({
      challengeSessionId: challengeCookie.sid,
      response,
      credential: passkey,
      sealedChallenge: challengeCookie.sealedChallenge
    });
    if (!verified.verified) {
      res.status(401).json({ error: verified.error || "Passkey verification failed." });
      return;
    }
    const meta = extractClientMeta(req);
    const outcome = await mutateAuthDb((db) => {
      hydratePasskeyVaultIntoDb(db, vault);
      const pk = db.passkeys.find((p) => p.id === passkey.id);
      if (!pk) return null;
      const user = db.users.find((u) => u.id === pk.userId);
      if (!user) return null;
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      pk.counter = verified.newCounter ?? pk.counter + 1;
      pk.lastUsedAt = nowIso;
      user.lastLoginAt = nowIso;
      user.updatedAt = nowIso;
      const suspicious = detectSuspiciousLogin(db, user.id, meta);
      const sess = createSessionInDb(db, {
        userId: user.id,
        stage: "authenticated",
        authMethod: "passkey",
        req
      });
      recordLoginHistory(db, {
        userId: user.id,
        emailAttempted: user.email,
        method: "passkey",
        success: true,
        suspicious,
        meta
      });
      recordSecurityEvent(db, {
        userId: user.id,
        type: "auth.passkey_login",
        message: `Signed in with passkey "${pk.name}".`,
        ipAddress: ip
      });
      const providerLink = db.providers.find((p) => p.userId === user.id);
      return {
        user: toPublicUser(db, user),
        rawUser: user,
        providerLink,
        suspicious,
        session: sess.session,
        rawToken: sess.rawToken,
        ttlMs: sess.ttlMs,
        dbSnapshot: db
      };
    });
    if (!outcome) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    setAuthCookie(res, outcome.rawToken, outcome.ttlMs, {
      session: outcome.session,
      user: outcome.rawUser,
      provider: outcome.providerLink
    });
    setPasskeyVaultCookie(res, outcome.dbSnapshot, outcome.rawUser);
    if (outcome.suspicious) {
      notifySuspiciousLoginAsync(outcome.rawUser, meta, "Passkey");
    }
    res.json({ authenticated: true, stage: "authenticated", user: outcome.user });
  });
  router.get("/oauth/:provider/start", (req, res) => {
    const provider = req.params.provider;
    if (provider !== "google" && provider !== "github") {
      res.status(400).json({ error: "Unsupported OAuth provider." });
      return;
    }
    const mode = req.query.mode === "link" ? "link" : "login";
    const flow = req.query.flow === "app" ? "app" : req.query.flow === "redirect" ? "redirect" : "popup";
    const appChallenge = typeof req.query.appChallenge === "string" ? req.query.appChallenge.trim() : void 0;
    const requireOtp = false;
    let linkToUserId = null;
    if (flow === "app" && !isValidAppChallenge(appChallenge)) {
      res.status(400).json({ error: "Invalid app sign-in challenge." });
      return;
    }
    if (mode === "link") {
      const db = readAuthDb();
      const resolved = findSessionFromReq(db, req);
      if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") {
        res.status(401).json({ error: "Sign in first to link another provider." });
        return;
      }
      linkToUserId = resolved.user.id;
    }
    const result = beginOAuthAuthorization({
      req,
      res,
      provider,
      linkToUserId,
      requireOtp,
      flow,
      appChallenge
    });
    if (!result.ok) {
      res.status(503).json({ error: result.error, configured: false });
      return;
    }
    res.json({ authUrl: result.authUrl, provider });
  });
  router.post("/oauth/app-exchange", async (req, res) => {
    const schema = z.object({
      ticket: z.string().min(10).max(16384),
      codeVerifier: z.string().min(32).max(160)
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid app sign-in handoff." });
      return;
    }
    const redeemed = consumeAppAuthTicket(parsed.data.ticket, parsed.data.codeVerifier);
    if (!redeemed) {
      res.status(401).json({ error: "Sign-in link expired or could not be verified. Please try again." });
      return;
    }
    if (redeemed.mode === "link") {
      res.json({ ok: true, mode: "link" });
      return;
    }
    const sessionData = redeemed.sessionData;
    const userData = redeemed.userData;
    const providerData = redeemed.providerData;
    if (!redeemed.rawToken || !sessionData || !userData) {
      res.status(401).json({ error: "Incomplete sign-in session. Please try again." });
      return;
    }
    const publicUser = await mutateAuthDb((db) => {
      let existingUser = db.users.find((u) => u.id === userData.id);
      if (!existingUser) {
        existingUser = { ...userData };
        db.users.push(existingUser);
      }
      if (providerData) {
        const hasProvider = db.providers.some(
          (p) => p.provider === providerData.provider && p.providerAccountId === providerData.providerAccountId
        );
        if (!hasProvider) {
          db.providers.push({
            id: providerData.id,
            userId: existingUser.id,
            provider: providerData.provider,
            providerAccountId: providerData.providerAccountId,
            email: providerData.email,
            displayName: providerData.displayName,
            avatarUrl: providerData.avatarUrl,
            linkedAt: providerData.linkedAt,
            lastUsedAt: providerData.lastUsedAt
          });
        }
      }
      if (!db.sessions.some((s) => s.id === sessionData.id)) {
        db.sessions.push({ ...sessionData });
      }
      return toPublicUser(db, existingUser);
    });
    const ttlMs = redeemed.ttlMs > 0 ? redeemed.ttlMs : SESSION_TTL_MS;
    const sealedSnapshot = setAuthCookie(res, redeemed.rawToken, ttlMs, {
      session: sessionData,
      user: userData,
      provider: providerData ? {
        id: providerData.id,
        provider: providerData.provider,
        providerAccountId: providerData.providerAccountId,
        email: providerData.email,
        displayName: providerData.displayName,
        avatarUrl: providerData.avatarUrl,
        linkedAt: providerData.linkedAt,
        lastUsedAt: providerData.lastUsedAt
      } : void 0
    });
    res.json({
      authenticated: true,
      stage: "authenticated",
      user: publicUser,
      sessionToken: redeemed.rawToken,
      sessionSnapshot: sealedSnapshot
    });
  });
  router.delete("/oauth/:provider", async (req, res) => {
    const ip = getClientIp(req);
    const provider = req.params.provider;
    if (provider !== "google" && provider !== "github") {
      res.status(400).json({ error: "Unsupported OAuth provider." });
      return;
    }
    const vault = readPasskeyVaultFromReq(req);
    const outcome = await mutateAuthDb((db) => {
      hydratePasskeyVaultIntoDb(db, vault);
      const resolved = findSessionFromReq(db, req);
      if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") {
        return { error: "Authentication required.", status: 401 };
      }
      const userId = resolved.user.id;
      const otherProviders = db.providers.filter((p) => p.userId === userId && p.provider !== provider);
      const hasPasskeys = db.passkeys.some((p) => p.userId === userId);
      if (otherProviders.length === 0 && !hasPasskeys) {
        return {
          error: "Connect another provider or passkey before unlinking your only sign-in method.",
          status: 400
        };
      }
      const before = db.providers.length;
      db.providers = db.providers.filter((p) => !(p.userId === userId && p.provider === provider));
      if (db.providers.length === before) {
        return { error: "Provider is not linked.", status: 404 };
      }
      recordSecurityEvent(db, {
        userId,
        type: "auth.oauth_unlinked",
        severity: "warning",
        message: `Unlinked ${provider} account.`,
        ipAddress: ip
      });
      return { status: 200, user: toPublicUser(db, resolved.user), rawUser: resolved.user, db };
    });
    if ("error" in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    setPasskeyVaultCookie(res, outcome.db, outcome.rawUser);
    res.json({ ok: true, user: outcome.user });
  });
  router.get("/security", (req, res) => {
    const db = readAuthDb();
    hydratePasskeyVaultIntoDb(db, readPasskeyVaultFromReq(req));
    const resolved = findSessionFromReq(db, req);
    if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const userId = resolved.user.id;
    const currentTdId = isTrustedDeviceValid(db, req, userId);
    const sessions = db.sessions.filter(
      (s) => s.userId === userId && !s.revokedAt && s.stage === "authenticated" && new Date(s.expiresAt).getTime() > Date.now()
    ).map((s) => ({
      id: s.id,
      current: s.id === resolved.session.id,
      authMethod: s.authMethod,
      deviceLabel: s.deviceLabel,
      browser: s.browser,
      os: s.os,
      ipAddress: s.ipAddress,
      createdAt: s.createdAt,
      lastActiveAt: s.lastActiveAt,
      expiresAt: s.expiresAt
    }));
    const trustedDevices = db.trustedDevices.filter(
      (d) => d.userId === userId && !d.revokedAt && new Date(d.expiresAt).getTime() > Date.now()
    ).map((d) => ({
      id: d.id,
      current: d.id === currentTdId,
      label: d.label,
      browser: d.browser,
      os: d.os,
      ipAddress: d.ipAddress,
      createdAt: d.createdAt,
      lastUsedAt: d.lastUsedAt,
      expiresAt: d.expiresAt
    }));
    const passkeys = db.passkeys.filter((p) => p.userId === userId).map((p) => ({
      id: p.id,
      name: p.name,
      deviceType: p.deviceType,
      backedUp: p.backedUp,
      createdAt: p.createdAt,
      lastUsedAt: p.lastUsedAt
    }));
    const loginHistory = db.loginHistory.filter((h) => h.userId === userId).slice(0, 40);
    const securityEvents = db.securityEvents.filter((e) => e.userId === userId).slice(0, 50);
    res.json({
      user: toPublicUser(db, resolved.user),
      sessions,
      trustedDevices,
      passkeys,
      loginHistory,
      securityEvents
    });
  });
  router.delete("/sessions/:id", async (req, res) => {
    const ip = getClientIp(req);
    const ok = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") return false;
      const target = db.sessions.find(
        (s) => s.id === req.params.id && s.userId === resolved.user.id && !s.revokedAt
      );
      if (!target) return false;
      target.revokedAt = (/* @__PURE__ */ new Date()).toISOString();
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: "auth.session_revoked",
        message: `Revoked session on ${target.deviceLabel}.`,
        ipAddress: ip
      });
      return true;
    });
    if (!ok) {
      res.status(404).json({ error: "Session not found." });
      return;
    }
    res.json({ ok: true });
  });
  router.delete("/trusted-devices/:id", async (req, res) => {
    const ip = getClientIp(req);
    const ok = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") return false;
      const td = db.trustedDevices.find(
        (d) => d.id === req.params.id && d.userId === resolved.user.id && !d.revokedAt
      );
      if (!td) return false;
      td.revokedAt = (/* @__PURE__ */ new Date()).toISOString();
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: "auth.trusted_device_revoked",
        message: `Removed trusted device: ${td.label}.`,
        ipAddress: ip
      });
      return true;
    });
    if (!ok) {
      res.status(404).json({ error: "Trusted device not found." });
      return;
    }
    res.json({ ok: true });
  });
  app2.use("/api/auth", router);
  const handleOAuthCallback = async (req, res) => {
    const ip = getClientIp(req);
    const cookies = parseCookies(req.headers.cookie);
    const cookieNonce = cookies[OAUTH_STATE_COOKIE];
    res.clearCookie(OAUTH_STATE_COOKIE, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      partitioned: true,
      path: "/"
    });
    const oauthErr = typeof req.query.error === "string" ? req.query.error : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const isAppFlow = isAppOAuthState(state);
    const sendCallbackError = (errorMsg, provider, flow = "popup") => {
      if (flow === "app" || isAppFlow) {
        res.status(200).send(renderAppReturnHtml({ ok: false, error: errorMsg }));
        return;
      }
      if (flow === "redirect") {
        res.redirect(302, `/#auth/error?message=${encodeURIComponent(errorMsg)}`);
        return;
      }
      res.status(200).send(
        renderOAuthPopupResultHtml({
          type: "OAUTH_AUTH_ERROR",
          provider,
          error: errorMsg
        })
      );
    };
    if (oauthErr) {
      sendCallbackError("Authorization was cancelled or denied.", void 0, isAppFlow ? "app" : "popup");
      return;
    }
    const pending = isAppFlow ? consumeAppOAuthState(state) : consumeOAuthState(state, cookieNonce);
    if (!pending || !code) {
      sendCallbackError(
        "Security check failed (state mismatch or expired). Please try again.",
        void 0,
        isAppFlow ? "app" : "popup"
      );
      return;
    }
    try {
      const profile = await exchangeOAuthCodeForProfile({
        req,
        provider: pending.provider,
        code
      });
      const meta = extractClientMeta(req);
      const outcome = await mutateAuthDb((db) => {
        const nowIso = (/* @__PURE__ */ new Date()).toISOString();
        if (pending.linkToUserId) {
          const user2 = db.users.find((u) => u.id === pending.linkToUserId);
          if (!user2) return { error: "Target account no longer exists." };
          const takenByOther = db.providers.find(
            (p) => p.provider === profile.provider && p.providerAccountId === profile.providerAccountId && p.userId !== user2.id
          );
          if (takenByOther) {
            return { error: `This ${profile.provider} account is already linked to another user.` };
          }
          const existing = db.providers.find(
            (p) => p.userId === user2.id && p.provider === profile.provider
          );
          if (existing) {
            existing.providerAccountId = profile.providerAccountId;
            existing.email = profile.email;
            existing.displayName = profile.displayName;
            existing.avatarUrl = profile.avatarUrl;
            existing.lastUsedAt = nowIso;
          } else {
            db.providers.push({
              id: `prv-${crypto6.randomUUID()}`,
              userId: user2.id,
              provider: profile.provider,
              providerAccountId: profile.providerAccountId,
              email: profile.email,
              displayName: profile.displayName,
              avatarUrl: profile.avatarUrl,
              linkedAt: nowIso,
              lastUsedAt: nowIso
            });
          }
          recordSecurityEvent(db, {
            userId: user2.id,
            type: "auth.oauth_linked",
            message: `Linked ${profile.provider} (${profile.email}).`,
            ipAddress: ip
          });
          return { mode: "link", stage: "authenticated", rawToken: null, ttlMs: 0 };
        }
        let providerLink = db.providers.find(
          (p) => p.provider === profile.provider && p.providerAccountId === profile.providerAccountId
        );
        let user = providerLink ? db.users.find((u) => u.id === providerLink.userId) : db.users.find((u) => u.email === profile.email);
        if (!user) {
          const { lower, display } = sanitizeUniqueUsername(db, profile.displayName || profile.email.split("@")[0]);
          const stableProviderHash = sha256Hex(`${profile.provider}:${profile.providerAccountId}`).slice(0, 24);
          user = {
            id: `usr-${profile.provider}-${stableProviderHash}`,
            fullName: profile.displayName,
            username: lower,
            displayUsername: display,
            email: profile.email,
            avatarUrl: profile.avatarUrl,
            role: "member",
            emailVerified: profile.emailVerified,
            emailVerifiedAt: profile.emailVerified ? nowIso : null,
            acceptedTermsAt: nowIso,
            acceptedPrivacyAt: nowIso,
            failedLoginAttempts: 0,
            lockedUntil: null,
            lastLoginAt: nowIso,
            createdAt: nowIso,
            updatedAt: nowIso
          };
          db.users.push(user);
        } else {
          if (!user.avatarUrl && profile.avatarUrl) user.avatarUrl = profile.avatarUrl;
          if (!user.emailVerified && profile.emailVerified) {
            user.emailVerified = true;
            user.emailVerifiedAt = nowIso;
          }
          user.updatedAt = nowIso;
        }
        if (!providerLink) {
          providerLink = {
            id: `prv-${crypto6.randomUUID()}`,
            userId: user.id,
            provider: profile.provider,
            providerAccountId: profile.providerAccountId,
            email: profile.email,
            displayName: profile.displayName,
            avatarUrl: profile.avatarUrl,
            linkedAt: nowIso,
            lastUsedAt: nowIso
          };
          db.providers.push(providerLink);
        } else {
          providerLink.lastUsedAt = nowIso;
        }
        const suspicious = detectSuspiciousLogin(db, user.id, meta);
        user.lastLoginAt = nowIso;
        const sess = createSessionInDb(db, {
          userId: user.id,
          stage: "authenticated",
          authMethod: profile.provider,
          req
        });
        recordLoginHistory(db, {
          userId: user.id,
          emailAttempted: user.email,
          method: profile.provider,
          success: true,
          suspicious,
          meta
        });
        recordSecurityEvent(db, {
          userId: user.id,
          type: "auth.oauth_login",
          message: `Signed in via ${profile.provider}.`,
          ipAddress: ip
        });
        return {
          mode: "login",
          stage: "authenticated",
          session: sess.session,
          rawToken: sess.rawToken,
          ttlMs: sess.ttlMs,
          providerLink,
          user,
          suspicious
        };
      });
      if ("error" in outcome && outcome.error) {
        sendCallbackError(outcome.error, pending.provider, pending.flow);
        return;
      }
      if (pending.flow === "app" && pending.appChallenge) {
        if ("suspicious" in outcome && outcome.suspicious && outcome.user) {
          notifySuspiciousLoginAsync(outcome.user, meta, pending.provider);
        }
        const ticket = createAppAuthTicket({
          provider: pending.provider,
          mode: outcome.mode ?? "login",
          rawToken: outcome.rawToken ?? null,
          ttlMs: outcome.ttlMs ?? 0,
          sessionData: "session" in outcome ? outcome.session : void 0,
          userData: "user" in outcome ? outcome.user : void 0,
          providerData: "providerLink" in outcome ? outcome.providerLink : void 0,
          appChallenge: pending.appChallenge
        });
        res.status(200).send(renderAppReturnHtml({ ok: true, ticket }));
        return;
      }
      if (outcome.rawToken) {
        setAuthCookie(
          res,
          outcome.rawToken,
          outcome.ttlMs,
          "session" in outcome && outcome.session && "user" in outcome && outcome.user ? {
            session: outcome.session,
            user: outcome.user,
            provider: "providerLink" in outcome ? outcome.providerLink : void 0
          } : void 0
        );
      }
      if ("suspicious" in outcome && outcome.suspicious && outcome.user) {
        notifySuspiciousLoginAsync(outcome.user, meta, pending.provider);
      }
      if (pending.flow === "redirect") {
        res.redirect(302, "/");
        return;
      }
      res.status(200).send(
        renderOAuthPopupResultHtml({
          type: "OAUTH_AUTH_SUCCESS",
          provider: pending.provider,
          stage: outcome.stage,
          mode: outcome.mode
        })
      );
    } catch (err) {
      sendCallbackError(
        err instanceof Error ? err.message : "OAuth sign-in failed.",
        pending.provider,
        pending.flow
      );
    }
  };
  app2.get("/auth/callback", handleOAuthCallback);
  app2.get("/auth/callback/", handleOAuthCallback);
}
function isValidCsrfRequest(req) {
  return validateCsrfOrigin(req);
}
function resolveAuthenticatedSession(req) {
  const db = readAuthDb();
  hydratePasskeyVaultIntoDb(db, readPasskeyVaultFromReq(req));
  const resolved = findSessionFromReq(db, req);
  if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") {
    return null;
  }
  if (resolved.hydratedFromSnapshot) {
    const snapUser = resolved.user;
    const snapSession = resolved.session;
    const snapProvider = resolved.snapshotProvider;
    void mutateAuthDb((persistDb) => {
      if (!persistDb.users.some((u) => u.id === snapUser.id)) {
        persistDb.users.push({ ...snapUser });
      }
      if (!persistDb.sessions.some((s) => s.tokenHash === snapSession.tokenHash)) {
        persistDb.sessions.unshift({ ...snapSession });
      }
      if (snapProvider && !persistDb.providers.some(
        (p) => p.userId === snapUser.id && p.provider === snapProvider.provider
      )) {
        persistDb.providers.push({ ...snapProvider, userId: snapUser.id });
      }
    }).catch(() => void 0);
  }
  return { session: resolved.session, user: resolved.user, db };
}

// server/messaging/routes.ts
import crypto11 from "node:crypto";
import express2 from "express";
import { z as z2 } from "zod";

// server/profiles/metadata.ts
import dns from "node:dns/promises";
import net from "node:net";

// src/utils/profileSanitizer.ts
var DANGEROUS_CSS_PATTERNS = [
  { pattern: /<\/?\s*style\b/gi, label: "HTML style tag injection" },
  { pattern: /<\/?\s*script\b/gi, label: "Script tag injection" },
  { pattern: /@import\b/gi, label: "@import external stylesheet" },
  { pattern: /@charset\b/gi, label: "@charset directive" },
  { pattern: /@namespace\b/gi, label: "@namespace directive" },
  { pattern: /expression\s*\(/gi, label: "CSS expression()" },
  { pattern: /javascript\s*:/gi, label: "javascript: URI" },
  { pattern: /vbscript\s*:/gi, label: "vbscript: URI" },
  { pattern: /-moz-binding\s*:/gi, label: "-moz-binding XBL execution" },
  { pattern: /behavior\s*:/gi, label: "IE behavior property" },
  { pattern: /data\s*:\s*text\/html/gi, label: "data:text/html URI" },
  { pattern: /position\s*:\s*fixed\b/gi, label: "position: fixed canvas escape" }
];
function sanitizeHttpUrl(raw, allowEmpty = true) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return allowEmpty ? "" : "";
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "";
    }
    return parsed.toString();
  } catch {
    return "";
  }
}
var VALID_HOSTNAME_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;
function isValidLegitWebsiteUrl(raw) {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed || /^https?:\/\/?$/i.test(trimmed)) return false;
  if (/\s/.test(trimmed)) return false;
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === "localhost" || /^\d+\.\d+\.\d+\.\d+$/.test(host)) return false;
    if (!VALID_HOSTNAME_RE.test(host)) return false;
    return true;
  } catch {
    return false;
  }
}
function sanitizeLegitWebsiteUrl(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed || /^https?:\/\/?$/i.test(trimmed)) return "";
  if (!isValidLegitWebsiteUrl(trimmed)) return "";
  return sanitizeHttpUrl(trimmed);
}
function sanitizeBirthdayIso(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return "";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const nowYear = (/* @__PURE__ */ new Date()).getUTCFullYear();
  if (year < 1900 || year > nowYear - 13) return "";
  if (month < 1 || month > 12 || day < 1 || day > 31) return "";
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return "";
  }
  return trimmed;
}
function isValidDetectedLocationFormat(raw) {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.length < 2 || trimmed.length > 80) return false;
  if (!/[\p{L}]{2,}/u.test(trimmed)) return false;
  if (/[<>{}\[\]|\\`~^=]/.test(trimmed)) return false;
  return true;
}
var SAFE_UPLOADED_MEDIA_RE = /^\/api\/profiles\/media\/[a-f0-9-]{8,64}\.(png|jpg|jpeg|webp|gif)$/i;
var SAFE_IMAGE_DATA_URL_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]{16,350000}$/i;
function sanitizeMediaOrHttpUrl(raw) {
  if (typeof raw !== "string") return "";
  const trimmedRaw = raw.trim();
  if (!trimmedRaw) return "";
  if (trimmedRaw.length <= 36e4 && SAFE_IMAGE_DATA_URL_RE.test(trimmedRaw)) {
    return trimmedRaw;
  }
  const trimmed = trimmedRaw.slice(0, 500);
  if (SAFE_UPLOADED_MEDIA_RE.test(trimmed)) {
    return trimmed;
  }
  return sanitizeHttpUrl(trimmed);
}
function sanitizeColorValue(raw, fallback) {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim().slice(0, 140);
  if (!trimmed) return fallback;
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/.test(trimmed)) {
    return trimmed;
  }
  if (/^linear-gradient\(\s*\d{1,3}deg(?:\s*,\s*(?:#[0-9a-fA-F]{3,8}|rgba?\([^)]+\))(?:\s+\d{1,3}%)?){2,4}\s*\)$/i.test(
    trimmed
  )) {
    return trimmed;
  }
  return fallback;
}
function scopeSingleSelectorBlock(selectorList, scopePrefix) {
  return selectorList.split(",").map((sel) => sel.trim()).filter(Boolean).map((sel) => {
    const cleaned = sel.replace(/\b(html|body|:root)\b/gi, "").replace(/[<>]/g, "").trim();
    if (!cleaned) return scopePrefix;
    if (cleaned.startsWith(scopePrefix)) return cleaned;
    return `${scopePrefix} ${cleaned}`;
  }).join(", ");
}
function sanitizeDeclarations(declarations, warnings) {
  let blocked = 0;
  const safeParts = [];
  const decls = declarations.split(";");
  for (const rawDecl of decls) {
    const decl = rawDecl.trim();
    if (!decl) continue;
    const colon = decl.indexOf(":");
    if (colon <= 0) continue;
    const prop = decl.slice(0, colon).trim().toLowerCase();
    let val = decl.slice(colon + 1).trim();
    if (!/^[a-z-]{1,48}$/.test(prop)) {
      blocked += 1;
      continue;
    }
    if (/url\s*\(/i.test(val) && !/^url\(\s*['"]?https:\/\/[^'")<>\s]+['"]?\s*\)$/i.test(val)) {
      warnings.push(`Blocked unsafe url() in "${prop}"`);
      blocked += 1;
      continue;
    }
    if (/expression\s*\(|javascript:|vbscript:|-moz-binding/i.test(val)) {
      blocked += 1;
      continue;
    }
    if (prop === "position" && /\bfixed\b/i.test(val)) {
      val = "relative";
      warnings.push("Converted position: fixed to relative to keep layout contained");
    }
    if (prop === "z-index") {
      const num = Number(val);
      if (!Number.isFinite(num) || num > 40) {
        val = "40";
      }
    }
    safeParts.push(`${prop}: ${val}`);
  }
  return { text: safeParts.join("; "), blocked };
}
function sanitizeProfileCss(rawCss, scopeSelector = ".pendiv-profile-canvas") {
  if (typeof rawCss !== "string" || !rawCss.trim()) {
    return { css: "", warnings: [], blockedPatterns: 0 };
  }
  let working = rawCss.slice(0, 16e3);
  const warnings = [];
  let blockedPatterns = 0;
  working = working.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const rule of DANGEROUS_CSS_PATTERNS) {
    if (rule.pattern.test(working)) {
      blockedPatterns += 1;
      warnings.push(`Removed disallowed ${rule.label}`);
      working = working.replace(rule.pattern, "");
    }
  }
  const safeScope = /^[.#][a-zA-Z0-9_-]{2,64}$/.test(scopeSelector) ? scopeSelector : ".pendiv-profile-canvas";
  const outputBlocks = [];
  let i = 0;
  const len = working.length;
  while (i < len) {
    const nextOpen = working.indexOf("{", i);
    if (nextOpen === -1) break;
    const header = working.slice(i, nextOpen).trim();
    if (!header) {
      i = nextOpen + 1;
      continue;
    }
    let depth = 1;
    let cursor = nextOpen + 1;
    while (cursor < len && depth > 0) {
      if (working[cursor] === "{") depth += 1;
      else if (working[cursor] === "}") depth -= 1;
      cursor += 1;
    }
    const body = working.slice(nextOpen + 1, cursor - 1).trim();
    i = cursor;
    if (header.startsWith("@media")) {
      const safeMediaHeader = header.replace(/[<>;]/g, "");
      const inner = sanitizeProfileCss(body, safeScope);
      warnings.push(...inner.warnings);
      blockedPatterns += inner.blockedPatterns;
      if (inner.css) {
        outputBlocks.push(`${safeMediaHeader} {
${inner.css}
}`);
      }
      continue;
    }
    if (header.startsWith("@")) {
      blockedPatterns += 1;
      warnings.push(`Blocked unsupported at-rule "${header.split(/\s+/)[0]}"`);
      continue;
    }
    const scopedSel = scopeSingleSelectorBlock(header, safeScope);
    const declResult = sanitizeDeclarations(body, warnings);
    blockedPatterns += declResult.blocked;
    if (scopedSel && declResult.text) {
      outputBlocks.push(`${scopedSel} { ${declResult.text}; }`);
    }
  }
  return {
    css: outputBlocks.join("\n"),
    warnings: Array.from(new Set(warnings)),
    blockedPatterns
  };
}
function sanitizePlainText(raw, maxLen, fallback = "") {
  if (typeof raw !== "string") return fallback;
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, maxLen);
}

// server/profiles/metadata.ts
var MAX_HTML_BYTES = 512 * 1024;
var REQUEST_TIMEOUT_MS = 5e3;
var MAX_REDIRECTS = 2;
function isPrivateIpv4(ip) {
  const parts = ip.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}
function isPrivateIpv6(ip) {
  const lower = ip.toLowerCase();
  if (lower === "::" || lower === "::1") return true;
  if (lower.startsWith("fc") || lower.startsWith("fd")) return true;
  if (lower.startsWith("fe8") || lower.startsWith("fe9") || lower.startsWith("fea") || lower.startsWith("feb")) {
    return true;
  }
  if (lower.startsWith("ff")) return true;
  if (lower.startsWith("::ffff:")) {
    const mapped = lower.slice(7);
    if (net.isIPv4(mapped)) return isPrivateIpv4(mapped);
    return true;
  }
  return false;
}
function isBlockedIpAddress(ip) {
  const kind = net.isIP(ip);
  if (kind === 4) return isPrivateIpv4(ip);
  if (kind === 6) return isPrivateIpv6(ip);
  return true;
}
async function validateSafePublicUrl(rawUrl) {
  const cleaned = sanitizeHttpUrl(rawUrl);
  if (!cleaned) return null;
  let parsed;
  try {
    parsed = new URL(cleaned);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  const host = parsed.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost")) {
    return null;
  }
  if (net.isIP(host)) {
    return isBlockedIpAddress(host) ? null : parsed;
  }
  try {
    const records = await dns.lookup(host, { all: true });
    if (!records || records.length === 0) return null;
    for (const rec of records) {
      if (isBlockedIpAddress(rec.address)) {
        return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}
async function readResponseTextCapped(res, maxBytes) {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          chunks.push(value.subarray(0, value.byteLength - (total - maxBytes)));
          break;
        }
        chunks.push(value);
      }
    }
  } finally {
    void reader.cancel().catch(() => void 0);
  }
  const combined = new Uint8Array(Math.min(total, maxBytes));
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(combined);
}
function decodeHtmlEntities(input) {
  return input.replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_m, h) => String.fromCharCode(parseInt(h, 16)));
}
function extractAttr(tag, attrName) {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const m = tag.match(re);
  if (!m) return null;
  return decodeHtmlEntities((m[1] ?? m[2] ?? m[3] ?? "").trim());
}
function extractMetaContent(html, keys) {
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const wanted = new Set(keys.map((k) => k.toLowerCase()));
  for (const tag of metaTags) {
    const prop = extractAttr(tag, "property")?.toLowerCase();
    const name = extractAttr(tag, "name")?.toLowerCase();
    if (prop && wanted.has(prop) || name && wanted.has(name)) {
      const content = extractAttr(tag, "content");
      if (content) return content;
    }
  }
  return void 0;
}
function extractFaviconUrl(html, baseUrl) {
  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
  let fallbackHref = null;
  for (const tag of linkTags) {
    const rel = extractAttr(tag, "rel")?.toLowerCase() ?? "";
    const href = extractAttr(tag, "href");
    if (!href) continue;
    if (rel.includes("apple-touch-icon")) {
      try {
        const resolved = new URL(href, baseUrl);
        if (resolved.protocol === "http:" || resolved.protocol === "https:") {
          return resolved.toString();
        }
      } catch {
        continue;
      }
    }
    if (!fallbackHref && (rel === "icon" || rel.includes("shortcut icon") || rel.split(/\s+/).includes("icon"))) {
      fallbackHref = href;
    }
  }
  if (fallbackHref) {
    try {
      const resolved = new URL(fallbackHref, baseUrl);
      if (resolved.protocol === "http:" || resolved.protocol === "https:") {
        return resolved.toString();
      }
    } catch {
      return void 0;
    }
  }
  return void 0;
}
async function fetchWebsiteMetadata(rawUrl) {
  let currentUrl = await validateSafePublicUrl(rawUrl);
  if (!currentUrl) {
    return { ok: false, error: "URL is invalid or not allowed.", status: 400 };
  }
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    let res;
    try {
      res = await fetch(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: {
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
          "User-Agent": "PendivMetadataBot/1.0"
        }
      });
    } catch {
      return { ok: false, error: "Unable to reach website URL.", status: 502 };
    }
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location || hop === MAX_REDIRECTS) {
        return { ok: false, error: "Too many redirects while fetching metadata.", status: 502 };
      }
      let nextCandidate;
      try {
        nextCandidate = new URL(location, currentUrl).toString();
      } catch {
        return { ok: false, error: "Invalid redirect URL.", status: 400 };
      }
      const nextSafe = await validateSafePublicUrl(nextCandidate);
      if (!nextSafe) {
        return { ok: false, error: "Redirect target is not allowed.", status: 400 };
      }
      currentUrl = nextSafe;
      continue;
    }
    if (!res.ok) {
      return { ok: false, error: `Website returned HTTP ${res.status}.`, status: 502 };
    }
    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) {
      return {
        ok: true,
        meta: {
          siteName: sanitizePlainText(currentUrl.hostname.replace(/^www\./, ""), 80),
          fetchedAt: (/* @__PURE__ */ new Date()).toISOString()
        }
      };
    }
    const html = await readResponseTextCapped(res, MAX_HTML_BYTES);
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const rawTitle = extractMetaContent(html, ["og:title", "twitter:title"]) || (titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, " ").trim()) : void 0);
    const rawDesc = extractMetaContent(html, ["og:description", "description", "twitter:description"]);
    const rawSite = extractMetaContent(html, ["og:site_name"]);
    const rawImage = extractMetaContent(html, ["og:image", "twitter:image"]);
    const rawFavicon = extractFaviconUrl(html, currentUrl);
    let safeImage;
    if (rawImage) {
      try {
        const resolved = new URL(rawImage, currentUrl);
        if (resolved.protocol === "http:" || resolved.protocol === "https:") {
          safeImage = sanitizeHttpUrl(resolved.toString()) || void 0;
        }
      } catch {
        safeImage = void 0;
      }
    }
    const safeFavicon = rawFavicon ? sanitizeHttpUrl(rawFavicon) || void 0 : void 0;
    return {
      ok: true,
      meta: {
        title: rawTitle ? sanitizePlainText(rawTitle, 140) || void 0 : void 0,
        description: rawDesc ? sanitizePlainText(rawDesc, 260) || void 0 : void 0,
        siteName: rawSite ? sanitizePlainText(rawSite, 80) || void 0 : void 0,
        faviconUrl: safeFavicon,
        imageUrl: safeImage,
        fetchedAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    };
  }
  return { ok: false, error: "Unable to fetch website metadata.", status: 502 };
}
function parseGitHubRepoUrl(rawUrl) {
  const cleaned = sanitizeHttpUrl(rawUrl);
  if (!cleaned) return null;
  let parsed;
  try {
    parsed = new URL(cleaned);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== "github.com" && host !== "www.github.com") return null;
  const segments = parsed.pathname.split("/").filter(Boolean);
  if (segments.length < 2) return null;
  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, "");
  const validPart = /^[A-Za-z0-9_.-]{1,100}$/;
  if (!validPart.test(owner) || !validPart.test(repo)) return null;
  if (owner === "." || owner === ".." || repo === "." || repo === "..") return null;
  return {
    owner,
    repo,
    canonicalUrl: `https://github.com/${owner}/${repo}`
  };
}
async function fetchGitHubRepoMetadata(rawUrl) {
  const parsed = parseGitHubRepoUrl(rawUrl);
  if (!parsed) {
    return {
      ok: false,
      error: "Enter a valid GitHub repository URL (https://github.com/owner/repo).",
      status: 400
    };
  }
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`;
  let res;
  try {
    res = await fetch(apiUrl, {
      method: "GET",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "PendivMetadataBot/1.0"
      }
    });
  } catch {
    return { ok: false, error: "Unable to reach GitHub right now.", status: 502 };
  }
  if (res.status === 404) {
    return { ok: false, error: "GitHub repository not found or is private.", status: 404 };
  }
  if (!res.ok) {
    return { ok: false, error: `GitHub API returned HTTP ${res.status}.`, status: 502 };
  }
  const json = await res.json().catch(() => null);
  if (!json || typeof json.name !== "string" || typeof json.full_name !== "string") {
    return { ok: false, error: "Unexpected response from GitHub.", status: 502 };
  }
  const safeAvatar = json.owner?.avatar_url ? sanitizeHttpUrl(json.owner.avatar_url) || void 0 : void 0;
  return {
    ok: true,
    canonicalUrl: parsed.canonicalUrl,
    meta: {
      fullName: sanitizePlainText(json.full_name, 140),
      name: sanitizePlainText(json.name, 100),
      description: json.description ? sanitizePlainText(json.description, 260) || void 0 : void 0,
      avatarUrl: safeAvatar,
      stars: typeof json.stargazers_count === "number" && Number.isFinite(json.stargazers_count) ? json.stargazers_count : void 0,
      language: json.language ? sanitizePlainText(json.language, 48) || void 0 : void 0,
      fetchedAt: (/* @__PURE__ */ new Date()).toISOString()
    }
  };
}

// server/profiles/store.ts
import crypto7 from "node:crypto";
import fs3 from "node:fs";
import os2 from "node:os";
import path3 from "node:path";

// server/profiles/achievements.ts
var BADGE_CATALOG = [
  {
    id: "badge-identity-complete",
    slug: "identity-architect",
    name: "Identity Architect",
    description: "Complete your professional title, biography, and at least 3 skills.",
    rarity: "Common",
    category: "identity",
    iconName: "UserCheck",
    targetCount: 1,
    criteriaLabel: "Complete core profile & 3 skills"
  },
  {
    id: "badge-first-project",
    slug: "first-launch",
    name: "First Ship",
    description: "Publish your first public portfolio project on Tressle.",
    rarity: "Common",
    category: "portfolio",
    iconName: "Rocket",
    targetCount: 1,
    criteriaLabel: "Publish 1 public portfolio project"
  },
  {
    id: "badge-studio-publisher",
    slug: "studio-publisher",
    name: "Studio Publisher",
    description: "Customize and publish a bespoke layout using Profile Studio.",
    rarity: "Uncommon",
    category: "creator",
    iconName: "Sparkles",
    targetCount: 1,
    criteriaLabel: "Publish a custom Profile Studio version"
  },
  {
    id: "badge-polyglot-builder",
    slug: "polyglot-builder",
    name: "Polyglot Builder",
    description: "Document 5+ skills across your technical & creative stack.",
    rarity: "Uncommon",
    category: "identity",
    iconName: "Layers",
    targetCount: 5,
    criteriaLabel: "Add 5 skills to Professional Identity"
  },
  {
    id: "badge-portfolio-curator",
    slug: "portfolio-curator",
    name: "Portfolio Curator",
    description: "Showcase at least 3 public projects with repositories or live URLs.",
    rarity: "Rare",
    category: "portfolio",
    iconName: "Briefcase",
    targetCount: 3,
    criteriaLabel: "3 public portfolio projects"
  },
  {
    id: "badge-endorsed-craft",
    slug: "endorsed-craft",
    name: "Peer Endorsed",
    description: "Receive 3 skill endorsements or approved testimonials from peers.",
    rarity: "Rare",
    category: "community",
    iconName: "Award",
    targetCount: 3,
    criteriaLabel: "Earn 3 endorsements or testimonials"
  },
  {
    id: "badge-community-beacon",
    slug: "community-beacon",
    name: "Community Beacon",
    description: "Build an audience of 5 followers and share public collections.",
    rarity: "Epic",
    category: "community",
    iconName: "Users",
    targetCount: 5,
    criteriaLabel: "Reach 5 followers on Tressle"
  },
  {
    id: "badge-verified-luminary",
    slug: "pendiv-luminary",
    name: "Tressle Luminary",
    description: "Verified creator with 100+ real profile views and multi-version studio mastery.",
    rarity: "Legendary",
    category: "milestone",
    iconName: "Crown",
    targetCount: 100,
    criteriaLabel: "100+ recorded profile views & verified identity"
  }
];
function evaluateAchievementProgress(metrics, existingEarned, nowIso) {
  const earnedMap = /* @__PURE__ */ new Map();
  for (const item of existingEarned) {
    earnedMap.set(item.badgeId, item);
  }
  const newlyUnlocked = [];
  const getCountForBadge = (def) => {
    switch (def.id) {
      case "badge-identity-complete":
        return metrics.hasCompleteIdentity ? 1 : 0;
      case "badge-first-project":
        return Math.min(def.targetCount, metrics.publicProjectsCount);
      case "badge-studio-publisher":
        return Math.min(def.targetCount, metrics.publishedStudioVersions);
      case "badge-polyglot-builder":
        return Math.min(def.targetCount, metrics.skillsCount);
      case "badge-portfolio-curator":
        return Math.min(def.targetCount, metrics.publicProjectsCount);
      case "badge-endorsed-craft":
        return Math.min(def.targetCount, metrics.endorsementsAndTestimonials);
      case "badge-community-beacon":
        return Math.min(def.targetCount, metrics.followersCount);
      case "badge-verified-luminary":
        return metrics.verified ? Math.min(def.targetCount, metrics.profileViews) : 0;
      default:
        return 0;
    }
  };
  const progress = BADGE_CATALOG.map((definition) => {
    const currentCount = getCountForBadge(definition);
    const qualified = currentCount >= definition.targetCount;
    let earnedRecord = earnedMap.get(definition.id);
    if (qualified && !earnedRecord) {
      earnedRecord = {
        badgeId: definition.id,
        unlockedAt: nowIso,
        featured: existingEarned.filter((e) => e.featured).length < 3
      };
      earnedMap.set(definition.id, earnedRecord);
      newlyUnlocked.push(definition);
    }
    const percent = Math.min(
      100,
      Math.round(currentCount / Math.max(1, definition.targetCount) * 100)
    );
    return {
      definition,
      unlocked: Boolean(earnedRecord),
      unlockedAt: earnedRecord?.unlockedAt ?? null,
      featured: Boolean(earnedRecord?.featured),
      currentCount,
      percent
    };
  });
  return {
    earned: Array.from(earnedMap.values()),
    progress,
    newlyUnlocked
  };
}

// src/data/profilePresets.ts
var BUILT_IN_THEMES = {
  portfolio: {
    id: "portfolio",
    name: "Obsidian",
    builtIn: true,
    mode: "dark",
    canvasBg: "#000000",
    surfaceBg: "#000000",
    cardBg: "#000000",
    borderColor: "#242424",
    textPrimary: "#FFFFFF",
    textMuted: "#BDBDBD",
    accentColor: "#B5FF00",
    buttonBg: "#B5FF00",
    buttonText: "#000000",
    fontHeading: "Space Grotesk",
    fontBody: "Inter",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 8,
    buttonRadiusPx: 8,
    sectionGapPx: 24,
    cardPaddingPx: 20,
    shadowStyle: "none"
  },
  minimal: {
    id: "minimal",
    name: "Minimal Black",
    builtIn: true,
    mode: "dark",
    canvasBg: "#000000",
    surfaceBg: "#000000",
    cardBg: "#000000",
    borderColor: "#242424",
    textPrimary: "#FFFFFF",
    textMuted: "#BDBDBD",
    accentColor: "#B5FF00",
    buttonBg: "#B5FF00",
    buttonText: "#000000",
    fontHeading: "Space Grotesk",
    fontBody: "Inter",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 6,
    buttonRadiusPx: 6,
    sectionGapPx: 24,
    cardPaddingPx: 20,
    shadowStyle: "none"
  },
  professional: {
    id: "professional",
    name: "Slate Noir",
    builtIn: true,
    mode: "dark",
    canvasBg: "#000000",
    surfaceBg: "#000000",
    cardBg: "#000000",
    borderColor: "#242424",
    textPrimary: "#FFFFFF",
    textMuted: "#BDBDBD",
    accentColor: "#B5FF00",
    buttonBg: "#B5FF00",
    buttonText: "#000000",
    fontHeading: "Space Grotesk",
    fontBody: "Inter",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 8,
    buttonRadiusPx: 6,
    sectionGapPx: 22,
    cardPaddingPx: 20,
    shadowStyle: "none"
  },
  dark: {
    id: "dark",
    name: "Carbon",
    builtIn: true,
    mode: "dark",
    canvasBg: "#000000",
    surfaceBg: "#000000",
    cardBg: "#000000",
    borderColor: "#242424",
    textPrimary: "#FFFFFF",
    textMuted: "#BDBDBD",
    accentColor: "#B5FF00",
    buttonBg: "#B5FF00",
    buttonText: "#000000",
    fontHeading: "Space Grotesk",
    fontBody: "Inter",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 8,
    buttonRadiusPx: 6,
    sectionGapPx: 20,
    cardPaddingPx: 20,
    shadowStyle: "none"
  },
  editorial: {
    id: "editorial",
    name: "Editorial Dark",
    builtIn: true,
    mode: "dark",
    canvasBg: "#000000",
    surfaceBg: "#000000",
    cardBg: "#000000",
    borderColor: "#242424",
    textPrimary: "#FFFFFF",
    textMuted: "#BDBDBD",
    accentColor: "#B5FF00",
    buttonBg: "#B5FF00",
    buttonText: "#000000",
    fontHeading: "Space Grotesk",
    fontBody: "Inter",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 6,
    buttonRadiusPx: 6,
    sectionGapPx: 26,
    cardPaddingPx: 24,
    shadowStyle: "none"
  },
  developer: {
    id: "developer",
    name: "Developer",
    builtIn: true,
    mode: "dark",
    canvasBg: "#000000",
    surfaceBg: "#000000",
    cardBg: "#000000",
    borderColor: "#242424",
    textPrimary: "#FFFFFF",
    textMuted: "#BDBDBD",
    accentColor: "#B5FF00",
    buttonBg: "#B5FF00",
    buttonText: "#000000",
    fontHeading: "Space Grotesk",
    fontBody: "Inter",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 8,
    buttonRadiusPx: 6,
    sectionGapPx: 20,
    cardPaddingPx: 18,
    shadowStyle: "none"
  },
  designer: {
    id: "designer",
    name: "Studio",
    builtIn: true,
    mode: "dark",
    canvasBg: "#000000",
    surfaceBg: "#000000",
    cardBg: "#000000",
    borderColor: "#242424",
    textPrimary: "#FFFFFF",
    textMuted: "#BDBDBD",
    accentColor: "#B5FF00",
    buttonBg: "#B5FF00",
    buttonText: "#000000",
    fontHeading: "Space Grotesk",
    fontBody: "Inter",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 8,
    buttonRadiusPx: 6,
    sectionGapPx: 22,
    cardPaddingPx: 20,
    shadowStyle: "none"
  },
  creative: {
    id: "creative",
    name: "Cobalt",
    builtIn: true,
    mode: "dark",
    canvasBg: "#000000",
    surfaceBg: "#000000",
    cardBg: "#000000",
    borderColor: "#242424",
    textPrimary: "#FFFFFF",
    textMuted: "#BDBDBD",
    accentColor: "#B5FF00",
    buttonBg: "#B5FF00",
    buttonText: "#000000",
    fontHeading: "Space Grotesk",
    fontBody: "Inter",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 8,
    buttonRadiusPx: 6,
    sectionGapPx: 24,
    cardPaddingPx: 20,
    shadowStyle: "none"
  },
  monochrome: {
    id: "monochrome",
    name: "Monochrome",
    builtIn: true,
    mode: "dark",
    canvasBg: "#000000",
    surfaceBg: "#000000",
    cardBg: "#000000",
    borderColor: "#242424",
    textPrimary: "#FFFFFF",
    textMuted: "#BDBDBD",
    accentColor: "#FFFFFF",
    buttonBg: "#FFFFFF",
    buttonText: "#000000",
    fontHeading: "Space Grotesk",
    fontBody: "Inter",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 6,
    buttonRadiusPx: 6,
    sectionGapPx: 20,
    cardPaddingPx: 20,
    shadowStyle: "none"
  },
  light: {
    id: "light",
    name: "Light",
    builtIn: true,
    mode: "light",
    canvasBg: "#FFFFFF",
    surfaceBg: "#FFFFFF",
    cardBg: "#FFFFFF",
    borderColor: "#BDBDBD",
    textPrimary: "#151515",
    textMuted: "#383838",
    accentColor: "#BDBDBD",
    buttonBg: "#FFFFFF",
    buttonText: "#000000",
    fontHeading: "Space Grotesk",
    fontBody: "Inter",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 8,
    buttonRadiusPx: 6,
    sectionGapPx: 20,
    cardPaddingPx: 20,
    shadowStyle: "none"
  }
};
var WIDGET_LIBRARY_CATALOG = [
  {
    type: "about",
    label: "About & Summary",
    description: "Bio, specializations, spoken languages, and collaborator overview.",
    defaultColumnSpan: 2,
    category: "Identity",
    defaultSettings: { showSpecializations: true, showLanguages: true }
  },
  {
    type: "featured-projects",
    label: "Featured Projects",
    description: "Curated showcase of pinned and featured portfolio projects.",
    defaultColumnSpan: 3,
    category: "Work",
    defaultSettings: { maxItems: 4, showStatus: true }
  },
  {
    type: "publications",
    label: "Tressle Publications",
    description: "Components, templates, and resources published on Tressle.",
    defaultColumnSpan: 2,
    category: "Work",
    defaultSettings: { maxItems: 4 }
  },
  {
    type: "skills",
    label: "Skills & Endorsements",
    description: "Categorized skills with proficiency bars and live endorsements.",
    defaultColumnSpan: 2,
    category: "Identity",
    defaultSettings: { showEndorseButton: true, featuredOnly: false }
  },
  {
    type: "tech-stack",
    label: "Technology Stack",
    description: "Programming languages, frameworks, and tools in daily rotation.",
    defaultColumnSpan: 1,
    category: "Identity",
    defaultSettings: { compact: false }
  },
  {
    type: "badges",
    label: "Earned Badges",
    description: "Featured and unlocked Tressle achievement badges.",
    defaultColumnSpan: 1,
    category: "Metrics",
    defaultSettings: { featuredOnly: false, maxItems: 6 }
  },
  {
    type: "statistics",
    label: "Profile Statistics",
    description: "Owner-approved public follower, view, and publication metrics.",
    defaultColumnSpan: 1,
    category: "Metrics",
    defaultSettings: { layout: "grid" }
  },
  {
    type: "social-links",
    label: "Social & External Links",
    description: "Verified links to GitHub, LinkedIn, Dribbble, Figma, and sites.",
    defaultColumnSpan: 1,
    category: "Social",
    defaultSettings: { showHandles: true }
  },
  {
    type: "github",
    label: "GitHub Activity Card",
    description: "Connected GitHub account stats and featured open-source project.",
    defaultColumnSpan: 1,
    category: "Work",
    defaultSettings: { showReposCount: true }
  },
  {
    type: "collections",
    label: "Public Collections",
    description: "Curated UI resource collections visible to visitors.",
    defaultColumnSpan: 2,
    category: "Work",
    defaultSettings: { maxItems: 4 }
  },
  {
    type: "experience",
    label: "Employment History",
    description: "Roles, organizations, timelines, and key highlights.",
    defaultColumnSpan: 2,
    category: "Identity",
    defaultSettings: { maxItems: 4 }
  },
  {
    type: "education",
    label: "Education",
    description: "Degrees, institutions, and fields of study.",
    defaultColumnSpan: 1,
    category: "Identity",
    defaultSettings: { maxItems: 3 }
  },
  {
    type: "testimonials",
    label: "Testimonials & Recommendations",
    description: "Approved peer recommendations with submission button.",
    defaultColumnSpan: 2,
    category: "Social",
    defaultSettings: { allowSubmit: true }
  },
  {
    type: "availability",
    label: "Collaboration Availability",
    description: "Current hiring, consulting, or collaboration status.",
    defaultColumnSpan: 1,
    category: "Identity",
    defaultSettings: { showResponseTime: true }
  },
  {
    type: "activity",
    label: "Recent Activity",
    description: "Public activity stream across releases, badges, and saves.",
    defaultColumnSpan: 2,
    category: "Metrics",
    defaultSettings: { maxItems: 5 }
  },
  {
    type: "timeline",
    label: "Career & Release Timeline",
    description: "Chronological milestones combining career and shipped projects.",
    defaultColumnSpan: 2,
    category: "Identity",
    defaultSettings: { maxItems: 6 }
  },
  {
    type: "contact",
    label: "Direct Contact & Invite",
    description: "Send a direct message or collaboration invitation.",
    defaultColumnSpan: 1,
    category: "Social",
    defaultSettings: { ctaLabel: "Message", headline: "" }
  },
  {
    type: "custom-text",
    label: "Custom Editorial Block",
    description: "Custom heading and rich text statement or manifesto.",
    defaultColumnSpan: 2,
    category: "Media",
    defaultSettings: {
      heading: "",
      body: ""
    }
  },
  {
    type: "image-gallery",
    label: "Image Gallery",
    description: "Showcase portfolio screenshots and design explorations.",
    defaultColumnSpan: 2,
    category: "Media",
    defaultSettings: {
      images: [],
      useProjectCovers: true
    }
  },
  {
    type: "video-showcase",
    label: "Video Walkthrough",
    description: "Embed a demo video link or product reel preview.",
    defaultColumnSpan: 2,
    category: "Media",
    defaultSettings: {
      title: "",
      videoUrl: "",
      caption: ""
    }
  },
  {
    type: "repository-showcase",
    label: "Repository Showcase",
    description: "Highlight pinned repositories from your portfolio projects.",
    defaultColumnSpan: 2,
    category: "Work",
    defaultSettings: { maxItems: 3 }
  }
];
function createDefaultNavigation() {
  return [
    { key: "overview", label: "Overview", visible: true, order: 0 },
    { key: "about", label: "About", visible: true, order: 1 }
  ];
}
function createDefaultHeaderConfig(accentColor = "#B5FF00") {
  return {
    alignment: "left",
    position: "top-banner",
    avatarShape: "circle",
    bannerHeight: "medium",
    bannerBackground: "#000000",
    bannerImageUrl: null,
    accentColor,
    surfaceColor: "#000000",
    textColor: "#FFFFFF",
    visibility: {
      avatar: true,
      banner: true,
      verifiedBadge: false,
      title: true,
      bio: true,
      location: true,
      website: true,
      socialLinks: true,
      organization: true,
      joinDate: true,
      birthday: true,
      status: true,
      followButton: true,
      messageButton: true,
      shareButton: true
    }
  };
}
function makeWidget(id, type, order, overrides) {
  const catalog = WIDGET_LIBRARY_CATALOG.find((w) => w.type === type);
  return {
    id,
    type,
    title: overrides?.title ?? catalog?.label ?? type,
    visible: overrides?.visible ?? true,
    enabled: overrides?.enabled ?? true,
    columnSpan: overrides?.columnSpan ?? catalog?.defaultColumnSpan ?? 1,
    order,
    style: {
      cardVariant: "default",
      alignment: "left",
      ...overrides?.style ?? {}
    },
    settings: {
      ...catalog?.defaultSettings ?? {},
      ...overrides?.settings ?? {}
    }
  };
}
function createDefaultSections() {
  return [
    {
      id: "sec-hero-overview",
      title: "Identity & Highlights",
      visible: true,
      order: 0,
      columns: 3,
      paddingY: "normal",
      background: "transparent",
      widgets: [
        makeWidget("w-about", "about", 0, { columnSpan: 2 }),
        makeWidget("w-availability", "availability", 1, { columnSpan: 1 }),
        makeWidget("w-stats", "statistics", 2, { columnSpan: 1 }),
        makeWidget("w-badges", "badges", 3, { columnSpan: 1 }),
        makeWidget("w-social", "social-links", 4, { columnSpan: 1 })
      ]
    },
    {
      id: "sec-work-showcase",
      title: "Portfolio & Publications",
      visible: true,
      order: 1,
      columns: 3,
      paddingY: "normal",
      background: "transparent",
      widgets: [
        makeWidget("w-featured-projects", "featured-projects", 0, { columnSpan: 3 }),
        makeWidget("w-publications", "publications", 1, { columnSpan: 2 }),
        makeWidget("w-tech-stack", "tech-stack", 2, { columnSpan: 1 })
      ]
    },
    {
      id: "sec-credibility",
      title: "Skills, Experience & Endorsements",
      visible: true,
      order: 2,
      columns: 3,
      paddingY: "normal",
      background: "transparent",
      widgets: [
        makeWidget("w-skills", "skills", 0, { columnSpan: 2 }),
        makeWidget("w-github", "github", 1, { columnSpan: 1 }),
        makeWidget("w-experience", "experience", 2, { columnSpan: 2 }),
        makeWidget("w-education", "education", 3, { columnSpan: 1 }),
        makeWidget("w-testimonials", "testimonials", 4, { columnSpan: 2 }),
        makeWidget("w-contact", "contact", 5, { columnSpan: 1 })
      ]
    }
  ];
}
function createDefaultSnapshot(name = "Sidebar Layout", themeId = "portfolio", _layoutVariant = "sidebar") {
  const themeTokens = { ...BUILT_IN_THEMES[themeId] };
  return {
    id: `layout-${themeId}`,
    name,
    layoutVariant: "sidebar",
    themeId,
    themeTokens,
    header: createDefaultHeaderConfig(themeTokens.accentColor),
    navigation: createDefaultNavigation(),
    sections: createDefaultSections(),
    customCss: "",
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
var PROFILE_TEMPLATES = [
  {
    id: "tpl-sidebar",
    name: "Sidebar Portfolio",
    description: "Profile identity anchored in the left sidebar with main content on the right.",
    layoutVariant: "sidebar",
    themeId: "portfolio",
    buildSnapshot: () => ({
      ...createDefaultSnapshot("Sidebar Portfolio", "portfolio", "sidebar"),
      id: "layout-sidebar"
    })
  },
  {
    id: "tpl-sidebar-compact",
    name: "Compact Sidebar",
    description: "Focused sidebar rail paired with a clean single-column main feed.",
    layoutVariant: "sidebar",
    themeId: "professional",
    buildSnapshot: () => ({
      ...createDefaultSnapshot("Compact Sidebar", "professional", "sidebar"),
      id: "layout-sidebar-compact",
      header: {
        ...createDefaultHeaderConfig("#B5FF00"),
        bannerHeight: "compact"
      },
      sections: createDefaultSections().map((sec) => ({
        ...sec,
        columns: 2
      }))
    })
  }
];

// server/profiles/store.ts
var IS_SERVERLESS2 = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
var DATA_DIR2 = IS_SERVERLESS2 ? path3.resolve(os2.tmpdir(), "pendiv-data") : path3.resolve(process.cwd(), "data");
var PROFILES_DB_FILE = path3.resolve(DATA_DIR2, "profiles.json");
if (!PROFILES_DB_FILE.startsWith(DATA_DIR2 + path3.sep)) {
  throw new Error("Invalid profiles storage path");
}
var GOLD_BADGE_DESIGNATED_EMAILS = /* @__PURE__ */ new Set(["ausachristianpaul@gmail.com"]);
function isEligibleForGoldBadge(user) {
  return Boolean(
    user.emailVerified && typeof user.email === "string" && GOLD_BADGE_DESIGNATED_EMAILS.has(user.email.trim().toLowerCase())
  );
}
var customProfileFileOverride = null;
var writeQueue2 = Promise.resolve();
function resolveDbFile2() {
  return customProfileFileOverride ?? PROFILES_DB_FILE;
}
function createDefaultPrivacySettings() {
  return {
    profileVisibility: "public",
    showActivity: true,
    showFollowersList: true,
    showFollowingList: true,
    showFriendsList: true,
    showCollections: true,
    showStats: true,
    showProjects: true,
    allowDirectMessages: "everyone",
    allowFriendRequests: "everyone",
    autoAcceptMutualFriendRequests: false,
    allowContactWidget: "everyone",
    allowMentions: "everyone",
    allowEndorsements: "everyone",
    allowTestimonials: "everyone",
    requireTestimonialApproval: true,
    seo: {
      customTitle: "",
      metaDescription: "",
      ogImageUrl: "",
      allowSearchIndexing: true
    },
    customDomain: {
      domain: "",
      verified: false,
      dnsTxtRecord: `pendiv-verify=${crypto7.randomBytes(6).toString("hex")}`,
      status: "unconfigured"
    },
    activeActivityCategories: {
      publication: true,
      project: true,
      collection: true,
      badge: true,
      milestone: true,
      community: true,
      social: true
    }
  };
}
function createDefaultPublicStatsConfig() {
  return {
    showProfileViews: true,
    showUniqueVisitors: true,
    showFollowers: true,
    showPublicationsCount: true,
    showProjectCount: true,
    showTotalDownloads: true,
    showTotalLikes: true,
    showCollectionSaves: true
  };
}
function createDefaultIdentity(title = "") {
  return {
    title,
    specializations: [],
    skills: [],
    programmingLanguages: [],
    frameworksAndTech: [],
    experienceLevel: "",
    interests: [],
    education: [],
    employmentHistory: [],
    organizations: [],
    spokenLanguages: [],
    availability: {
      mode: "open",
      headline: "",
      responseTime: "",
      engagementTypes: [],
      hourlyOrProjectNote: ""
    }
  };
}
function createAccountForUser(params) {
  const nowIso = params.joinDate ?? (/* @__PURE__ */ new Date()).toISOString();
  const themeId = params.themeId ?? "portfolio";
  const snapshot = createDefaultSnapshot("Sidebar Layout", themeId, "sidebar");
  const canonical = params.username.toLowerCase().replace(/[^a-z0-9._-]/g, "");
  return {
    core: {
      userId: params.userId,
      username: canonical,
      displayUsername: params.displayUsername || canonical,
      displayName: params.displayName || "",
      avatarUrl: params.avatarUrl,
      verified: Boolean(params.verified),
      verifiedLabel: params.verifiedLabel,
      goldBadge: Boolean(params.goldBadge),
      professionalTitle: params.professionalTitle || "",
      bio: params.bio || "",
      location: params.location || "",
      website: params.website || "",
      organizationAffiliation: params.organizationAffiliation || "",
      joinDate: nowIso,
      birthday: "",
      birthdayLocked: false,
      status: "unset",
      statusMessage: "",
      header: createDefaultHeaderConfig(BUILT_IN_THEMES[themeId].accentColor),
      navigation: createDefaultNavigation(),
      revision: 0,
      updatedAt: nowIso
    },
    identity: createDefaultIdentity(params.professionalTitle || ""),
    studio: {
      draft: structuredClone(snapshot),
      published: structuredClone(snapshot),
      versions: [],
      savedLayouts: [],
      customThemes: [],
      lastPublishedAt: null
    },
    integrations: [],
    collections: [],
    earnedBadges: [],
    privacy: createDefaultPrivacySettings(),
    publicStatsConfig: createDefaultPublicStatsConfig(),
    blockedUsers: [],
    publicationStats: {
      publicationsCount: 0,
      publicationViews: 0,
      publicationDownloads: 0,
      publicationLikes: 0
    }
  };
}
var LEGACY_SEEDED_ACCOUNT_IDS = /* @__PURE__ */ new Set([
  "creator-elena",
  "creator-marcus",
  "creator-sora"
]);
function seedInitialProfilesDb() {
  return {
    version: 1,
    accounts: {},
    projects: [],
    follows: [],
    friends: [],
    friendRequests: [],
    endorsements: [],
    testimonials: [],
    threads: [],
    messages: [],
    collaborationInvites: [],
    activities: [],
    visits: [],
    reports: []
  };
}
function purgeLegacySeededAccounts(db) {
  let mutated = false;
  for (const legacyId of LEGACY_SEEDED_ACCOUNT_IDS) {
    if (db.accounts[legacyId]) {
      delete db.accounts[legacyId];
      mutated = true;
    }
  }
  const filterLegacy = (list) => list.filter((item) => {
    if (item.userId && LEGACY_SEEDED_ACCOUNT_IDS.has(item.userId)) {
      mutated = true;
      return false;
    }
    if (item.ownerId && LEGACY_SEEDED_ACCOUNT_IDS.has(item.ownerId)) {
      mutated = true;
      return false;
    }
    if (item.targetUserId && LEGACY_SEEDED_ACCOUNT_IDS.has(item.targetUserId)) {
      mutated = true;
      return false;
    }
    return true;
  });
  db.projects = filterLegacy(db.projects);
  db.testimonials = filterLegacy(db.testimonials);
  db.activities = filterLegacy(db.activities);
  db.visits = filterLegacy(db.visits);
  db.follows = db.follows.filter((f) => {
    if (LEGACY_SEEDED_ACCOUNT_IDS.has(f.followerId) || LEGACY_SEEDED_ACCOUNT_IDS.has(f.followingId)) {
      mutated = true;
      return false;
    }
    return true;
  });
  return mutated;
}
function readProfilesDb() {
  const file = resolveDbFile2();
  try {
    if (!fs3.existsSync(file)) {
      const seeded = seedInitialProfilesDb();
      writeProfilesDbSync(seeded);
      return seeded;
    }
    const raw = fs3.readFileSync(file, "utf8");
    const parsed = JSON.parse(raw);
    const db = {
      version: 1,
      accounts: parsed.accounts && typeof parsed.accounts === "object" ? parsed.accounts : {},
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      follows: Array.isArray(parsed.follows) ? parsed.follows : [],
      friends: Array.isArray(parsed.friends) ? parsed.friends : [],
      friendRequests: Array.isArray(parsed.friendRequests) ? parsed.friendRequests : [],
      endorsements: Array.isArray(parsed.endorsements) ? parsed.endorsements : [],
      testimonials: Array.isArray(parsed.testimonials) ? parsed.testimonials : [],
      threads: Array.isArray(parsed.threads) ? parsed.threads : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      collaborationInvites: Array.isArray(parsed.collaborationInvites) ? parsed.collaborationInvites : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      visits: Array.isArray(parsed.visits) ? parsed.visits : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : []
    };
    if (purgeLegacySeededAccounts(db)) {
      writeProfilesDbSync(db);
    }
    return db;
  } catch {
    return seedInitialProfilesDb();
  }
}
function writeProfilesDbSync(db) {
  const file = resolveDbFile2();
  const dir = path3.dirname(file);
  if (!fs3.existsSync(dir)) {
    fs3.mkdirSync(dir, { recursive: true });
  }
  if (db.visits.length > 1e4) {
    db.visits = db.visits.slice(-1e4);
  }
  if (db.activities.length > 2500) {
    db.activities = db.activities.slice(0, 2500);
  }
  const tmp = path3.resolve(dir, `${path3.basename(file)}.${crypto7.randomBytes(4).toString("hex")}.tmp`);
  fs3.writeFileSync(tmp, JSON.stringify(db, null, 2), { encoding: "utf8", mode: 384 });
  fs3.renameSync(tmp, file);
}
async function mutateProfilesDb(mutator) {
  let result;
  let caught;
  let hasError = false;
  const task = writeQueue2.then(async () => {
    try {
      const db = readProfilesDb();
      result = await mutator(db);
      writeProfilesDbSync(db);
    } catch (err) {
      hasError = true;
      caught = err;
    }
  });
  writeQueue2 = task.then(() => void 0, () => void 0);
  await task;
  if (hasError) throw caught;
  return result;
}
function ensureUserProfileInDb(db, user) {
  const existing = db.accounts[user.id];
  if (existing) {
    if (typeof existing.core.revision !== "number") {
      existing.core.revision = 0;
    }
    if (existing.core.revision === 0 && !existing.core.avatarUrl && user.avatarUrl) {
      existing.core.avatarUrl = user.avatarUrl;
    }
    if (existing.core.revision === 0 && !existing.core.displayName && user.fullName) {
      existing.core.displayName = user.fullName;
    }
    existing.core.verified = false;
    existing.core.verifiedLabel = void 0;
    if (isEligibleForGoldBadge(user)) {
      existing.core.goldBadge = true;
    } else if (existing.core.goldBadge && !GOLD_BADGE_DESIGNATED_EMAILS.has(user.email.trim().toLowerCase())) {
      existing.core.goldBadge = false;
    }
    existing.studio.draft.layoutVariant = "sidebar";
    existing.studio.published.layoutVariant = "sidebar";
    return existing;
  }
  const baseUsername = user.username.toLowerCase().replace(/[^a-z0-9._-]/g, "") || "user";
  let candidate = baseUsername;
  let counter = 1;
  while (Object.values(db.accounts).some((acc) => acc.core.username === candidate)) {
    counter += 1;
    candidate = `${baseUsername.slice(0, 18)}${counter}`;
  }
  const created = createAccountForUser({
    userId: user.id,
    username: candidate,
    displayUsername: user.displayUsername || candidate,
    displayName: user.fullName || "",
    avatarUrl: user.avatarUrl,
    verified: false,
    verifiedLabel: void 0,
    goldBadge: isEligibleForGoldBadge(user),
    joinDate: user.createdAt
  });
  db.accounts[user.id] = created;
  syncAccountBadges(db, user.id, (/* @__PURE__ */ new Date()).toISOString());
  return created;
}
function findAccountByUsername(db, usernameRaw) {
  const cleaned = usernameRaw.replace(/^@/, "").trim().toLowerCase();
  if (!cleaned) return null;
  return Object.values(db.accounts).find((acc) => acc.core.username.toLowerCase() === cleaned) ?? null;
}
function ensurePeerProfileStubInDb(db, peer) {
  const rawUserId = peer.userId.trim().slice(0, 128);
  const rawHandle = peer.username.replace(/^@/, "").trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
  if (!rawUserId || rawHandle.length < 2) return null;
  const mappedFbId = !rawUserId.startsWith("usr-") && rawUserId.length >= 20 ? `usr-fb-${rawUserId.slice(0, 28)}` : null;
  const existing = db.accounts[rawUserId] || (mappedFbId ? db.accounts[mappedFbId] : void 0) || findAccountByUsername(db, rawHandle);
  if (existing) {
    if ((existing.core.revision ?? 0) === 0) {
      if (!existing.core.avatarUrl && peer.avatarUrl) existing.core.avatarUrl = peer.avatarUrl;
      if (!existing.core.displayName && peer.displayName) existing.core.displayName = peer.displayName;
      if (!existing.core.professionalTitle && peer.professionalTitle) {
        existing.core.professionalTitle = peer.professionalTitle;
      }
      if (!existing.core.bio && peer.bio) existing.core.bio = peer.bio;
    }
    if (peer.allowFriendRequests && !existing.core.revision) {
      existing.privacy.allowFriendRequests = peer.allowFriendRequests;
    }
    if (peer.allowDirectMessages && !existing.core.revision) {
      existing.privacy.allowDirectMessages = peer.allowDirectMessages;
    }
    return existing;
  }
  const targetUserId = mappedFbId ?? rawUserId;
  const created = createAccountForUser({
    userId: targetUserId,
    username: rawHandle,
    displayUsername: peer.displayUsername || peer.username.replace(/^@/, "") || rawHandle,
    displayName: peer.displayName || peer.username.replace(/^@/, "") || rawHandle,
    avatarUrl: peer.avatarUrl ?? null,
    verified: false,
    verifiedLabel: void 0,
    goldBadge: false,
    joinDate: (/* @__PURE__ */ new Date()).toISOString()
  });
  if (peer.professionalTitle) created.core.professionalTitle = peer.professionalTitle.slice(0, 120);
  if (peer.bio) created.core.bio = peer.bio.slice(0, 600);
  if (peer.allowFriendRequests) created.privacy.allowFriendRequests = peer.allowFriendRequests;
  if (peer.allowDirectMessages) created.privacy.allowDirectMessages = peer.allowDirectMessages;
  db.accounts[targetUserId] = created;
  return created;
}
function syncAccountBadges(db, userId, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
  const acc = db.accounts[userId];
  if (!acc) return [];
  const publicProjectsCount = db.projects.filter(
    (p) => p.ownerId === userId && p.visibility === "public" && !p.archived
  ).length;
  const followersCount = db.follows.filter((f) => f.followingId === userId).length;
  const endorsementsCount = db.endorsements.filter((e) => e.targetUserId === userId).length;
  const approvedTestimonials = db.testimonials.filter(
    (t) => t.targetUserId === userId && t.status === "approved"
  ).length;
  const profileViews = db.visits.filter((v) => v.targetUserId === userId).length;
  const evalResult = evaluateAchievementProgress(
    {
      hasCompleteIdentity: acc.core.professionalTitle.trim().length >= 3 && acc.core.bio.trim().length >= 12 && acc.identity.skills.length >= 3,
      skillsCount: acc.identity.skills.length,
      publicProjectsCount,
      publishedStudioVersions: acc.studio.versions.length,
      endorsementsAndTestimonials: endorsementsCount + approvedTestimonials,
      followersCount,
      profileViews,
      verified: acc.core.verified
    },
    acc.earnedBadges,
    nowIso
  );
  acc.earnedBadges = evalResult.earned;
  for (const badge of evalResult.newlyUnlocked) {
    db.activities.unshift({
      id: `act-badge-${crypto7.randomUUID()}`,
      userId,
      category: "badge",
      title: `Unlocked "${badge.name}" badge`,
      description: badge.description,
      isPublic: true,
      createdAt: nowIso
    });
  }
  return evalResult.progress;
}
function computeAnalyticsSummary(db, userId) {
  const acc = db.accounts[userId];
  const visits = db.visits.filter((v) => v.targetUserId === userId);
  const uniqueHashes = new Set(visits.map((v) => v.visitorHash));
  const followersCount = db.follows.filter((f) => f.followingId === userId).length;
  const followingCount = db.follows.filter((f) => f.followerId === userId).length;
  const userProjects = db.projects.filter((p) => p.ownerId === userId);
  const sourceMap = /* @__PURE__ */ new Map();
  const regionMap = /* @__PURE__ */ new Map();
  for (const v of visits) {
    sourceMap.set(v.source, (sourceMap.get(v.source) ?? 0) + 1);
    regionMap.set(v.region, (regionMap.get(v.region) ?? 0) + 1);
  }
  const buildSeries = (bucketCount, mode) => {
    const now = Date.now();
    const stepMs = mode === "daily" ? 864e5 : mode === "weekly" ? 7 * 864e5 : mode === "monthly" ? 30 * 864e5 : 365 * 864e5;
    const points = [];
    for (let i = bucketCount - 1; i >= 0; i -= 1) {
      const start = now - (i + 1) * stepMs;
      const end = now - i * stepMs;
      const bucketVisits = visits.filter((v) => {
        const ts = new Date(v.createdAt).getTime();
        return ts >= start && ts < end;
      });
      const labelDate = new Date(end);
      const label = mode === "daily" ? labelDate.toLocaleDateString("en-US", { month: "short", day: "numeric" }) : mode === "weekly" ? `W${bucketCount - i}` : mode === "monthly" ? labelDate.toLocaleDateString("en-US", { month: "short" }) : String(labelDate.getFullYear());
      points.push({
        label,
        views: bucketVisits.length,
        uniqueVisitors: new Set(bucketVisits.map((v) => v.visitorHash)).size,
        downloads: 0,
        likes: 0
      });
    }
    return points;
  };
  const collectionSaves = acc ? acc.collections.reduce((sum, c) => sum + c.savesCount, 0) : 0;
  return {
    totalProfileViews: visits.length,
    uniqueVisitors: uniqueHashes.size,
    followersCount,
    followingCount,
    publicationViews: acc?.publicationStats.publicationViews ?? 0,
    publicationDownloads: acc?.publicationStats.publicationDownloads ?? 0,
    publicationLikes: acc?.publicationStats.publicationLikes ?? 0,
    collectionSaves,
    trafficSources: Array.from(sourceMap.entries()).map(([source, count]) => ({ source, count })).sort((a, b) => b.count - a.count),
    geographicSummary: Array.from(regionMap.entries()).map(([region, count]) => ({ region, count })).sort((a, b) => b.count - a.count),
    topItems: userProjects.slice(0, 5).map((p) => ({
      id: p.id,
      title: p.title,
      kind: "project",
      views: 0,
      downloads: 0
    })),
    seriesByPeriod: {
      daily: buildSeries(7, "daily"),
      weekly: buildSeries(6, "weekly"),
      monthly: buildSeries(6, "monthly"),
      yearly: buildSeries(3, "yearly")
    },
    publicStatsConfig: acc?.publicStatsConfig ?? createDefaultPublicStatsConfig()
  };
}
function isViewerAllowedByScope(scope, viewerId, ownerId, followsOwner, isRestricted) {
  if (viewerId && viewerId === ownerId) return true;
  if (isRestricted) return false;
  if (scope === "everyone") return true;
  if (scope === "followers") return Boolean(viewerId && followsOwner);
  return false;
}
function toCreatorSummaryCard(db, acc, viewerId) {
  const userId = acc.core.userId;
  const isSelf = viewerId === userId;
  const vis = acc.core.header.visibility;
  const isPrivateNonSelf = acc.privacy.profileVisibility === "private" && !isSelf;
  const followersCount = acc.privacy.showFollowersList || isSelf ? db.follows.filter((f) => f.followingId === userId).length : 0;
  const projectsCount = (acc.privacy.showProjects || isSelf) && !isPrivateNonSelf ? db.projects.filter(
    (p) => p.ownerId === userId && p.visibility === "public" && !p.archived
  ).length : 0;
  const badges = isPrivateNonSelf ? [] : syncAccountBadges(db, userId);
  const isFollowing = viewerId ? db.follows.some((f) => f.followerId === viewerId && f.followingId === userId) : false;
  const followsViewer = viewerId ? db.follows.some((f) => f.followerId === userId && f.followingId === viewerId) : false;
  return {
    userId,
    username: acc.core.username,
    displayUsername: acc.core.displayUsername,
    displayName: acc.core.displayName,
    avatarUrl: isSelf || vis.avatar && !isPrivateNonSelf ? acc.core.avatarUrl : null,
    verified: false,
    professionalTitle: isSelf || vis.title && !isPrivateNonSelf ? acc.core.professionalTitle : "",
    bio: isSelf || vis.bio && !isPrivateNonSelf ? acc.core.bio : "",
    location: isSelf || vis.location && !isPrivateNonSelf ? acc.core.location : "",
    status: isSelf || vis.status && !isPrivateNonSelf ? acc.core.status : "unset",
    availabilityMode: acc.identity.availability.mode,
    topSkills: isPrivateNonSelf ? [] : acc.identity.skills.slice(0, 4).map((s) => s.name),
    followersCount,
    projectsCount,
    featuredBadges: badges.filter((b) => b.unlocked && b.featured).slice(0, 3),
    isFollowing,
    isMutual: isFollowing && followsViewer
  };
}
function buildAuthorizedPublicProfile(db, acc, viewerId) {
  const ownerId = acc.core.userId;
  const viewerIsOwner = Boolean(viewerId && viewerId === ownerId);
  const blockRecord = viewerId ? acc.blockedUsers.find((b) => b.userId === viewerId) : void 0;
  if (blockRecord && !blockRecord.restrictedOnly && !viewerIsOwner) {
    return { allowed: false, reason: "blocked" };
  }
  if (acc.privacy.profileVisibility === "private" && !viewerIsOwner) {
    return { allowed: false, reason: "private" };
  }
  const viewerRestricted = Boolean(blockRecord?.restrictedOnly);
  const isFollowing = viewerId ? db.follows.some((f) => f.followerId === viewerId && f.followingId === ownerId) : false;
  const followsViewer = viewerId ? db.follows.some((f) => f.followerId === ownerId && f.followingId === viewerId) : false;
  const projects = viewerIsOwner ? db.projects.filter((p) => p.ownerId === ownerId).sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.order - b.order) : acc.privacy.showProjects ? db.projects.filter((p) => p.ownerId === ownerId && p.visibility === "public" && !p.archived).sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.order - b.order) : [];
  const collections = viewerIsOwner ? acc.collections : acc.privacy.showCollections ? acc.collections.filter((c) => c.visibility === "public") : [];
  const activity = viewerIsOwner ? db.activities.filter((a) => a.userId === ownerId) : acc.privacy.showActivity ? db.activities.filter(
    (a) => a.userId === ownerId && a.isPublic && acc.privacy.activeActivityCategories[a.category] !== false
  ) : [];
  const testimonials = viewerIsOwner ? db.testimonials.filter((t) => t.targetUserId === ownerId) : db.testimonials.filter((t) => t.targetUserId === ownerId && t.status === "approved");
  const endorsementCounts = {};
  for (const sk of acc.identity.skills) {
    const matches = db.endorsements.filter(
      (e) => e.targetUserId === ownerId && e.skillId === sk.id
    );
    endorsementCounts[sk.id] = {
      count: matches.length,
      endorsedByViewer: viewerId ? matches.some((e) => e.endorserUserId === viewerId) : false
    };
  }
  const badges = syncAccountBadges(db, ownerId);
  const analytics = computeAnalyticsSummary(db, ownerId);
  const publicStats = {};
  if (acc.privacy.showStats || viewerIsOwner) {
    if (acc.publicStatsConfig.showProfileViews) publicStats.profileViews = analytics.totalProfileViews;
    if (acc.publicStatsConfig.showUniqueVisitors) publicStats.uniqueVisitors = analytics.uniqueVisitors;
    if (acc.publicStatsConfig.showFollowers) publicStats.followersCount = analytics.followersCount;
    if (acc.publicStatsConfig.showPublicationsCount)
      publicStats.publicationsCount = acc.publicationStats.publicationsCount;
    if (acc.publicStatsConfig.showProjectCount) publicStats.projectsCount = projects.length;
    if (acc.publicStatsConfig.showTotalDownloads)
      publicStats.totalDownloads = analytics.publicationDownloads;
    if (acc.publicStatsConfig.showTotalLikes) publicStats.totalLikes = analytics.publicationLikes;
    if (acc.publicStatsConfig.showCollectionSaves)
      publicStats.collectionSaves = analytics.collectionSaves;
  }
  const scopeClass = `#pendiv-profile-canvas-${acc.core.username}`;
  const sanitizedCss = sanitizeProfileCss(acc.studio.published.customCss, scopeClass).css;
  const canMessage = !viewerIsOwner && isViewerAllowedByScope(
    acc.privacy.allowDirectMessages,
    viewerId,
    ownerId,
    isFollowing,
    viewerRestricted
  );
  const canEndorse = !viewerIsOwner && isViewerAllowedByScope(
    acc.privacy.allowEndorsements,
    viewerId,
    ownerId,
    isFollowing,
    viewerRestricted
  );
  const canRecommend = !viewerIsOwner && isViewerAllowedByScope(
    acc.privacy.allowTestimonials,
    viewerId,
    ownerId,
    isFollowing,
    viewerRestricted
  );
  const vis = acc.core.header.visibility;
  const authorizedCore = viewerIsOwner ? {
    ...acc.core,
    verified: false,
    verifiedLabel: void 0
  } : {
    ...acc.core,
    avatarUrl: vis.avatar ? acc.core.avatarUrl : null,
    verified: false,
    verifiedLabel: void 0,
    professionalTitle: vis.title ? acc.core.professionalTitle : "",
    bio: vis.bio ? acc.core.bio : "",
    location: vis.location ? acc.core.location : "",
    website: vis.website ? acc.core.website : "",
    organizationAffiliation: vis.organization ? acc.core.organizationAffiliation : "",
    joinDate: vis.joinDate ? acc.core.joinDate : "",
    birthday: vis.birthday === false ? "" : acc.core.birthday || "",
    birthdayLocked: Boolean(acc.core.birthdayLocked || acc.core.birthday),
    status: vis.status ? acc.core.status : "unset",
    statusMessage: vis.status ? acc.core.statusMessage : "",
    lastUsernameChangedAt: void 0,
    header: {
      ...acc.core.header,
      bannerImageUrl: vis.banner ? acc.core.header.bannerImageUrl : null
    }
  };
  const authorizedIdentity = viewerIsOwner ? acc.identity : {
    ...acc.identity,
    title: vis.title ? acc.identity.title : "",
    organizations: vis.organization ? acc.identity.organizations : []
  };
  const authorizedLayout = viewerIsOwner ? { ...acc.studio.published, layoutVariant: "sidebar" } : {
    ...acc.studio.published,
    layoutVariant: "sidebar",
    header: {
      ...acc.studio.published.header,
      bannerImageUrl: acc.studio.published.header.visibility.banner && vis.banner ? acc.studio.published.header.bannerImageUrl : null
    }
  };
  const authorizedIntegrations = viewerIsOwner ? acc.integrations : vis.socialLinks ? acc.integrations.filter((i) => i.visible) : [];
  const authorizedCustomDomain = viewerIsOwner ? acc.privacy.customDomain : {
    ...acc.privacy.customDomain,
    dnsTxtRecord: ""
  };
  const pairA = viewerId && viewerId < ownerId ? viewerId : ownerId;
  const pairB = viewerId && viewerId < ownerId ? ownerId : viewerId;
  const isFriend = Boolean(
    viewerId && !viewerIsOwner && db.friends.some((f) => f.userA === pairA && f.userB === pairB)
  );
  const outgoingPending = Boolean(
    viewerId && !viewerIsOwner && db.friendRequests.some(
      (r) => r.fromUserId === viewerId && r.toUserId === ownerId && r.status === "pending"
    )
  );
  const incomingPending = Boolean(
    viewerId && !viewerIsOwner && db.friendRequests.some(
      (r) => r.fromUserId === ownerId && r.toUserId === viewerId && r.status === "pending"
    )
  );
  const friendStatus = isFriend ? "friends" : outgoingPending ? "outgoing-pending" : incomingPending ? "incoming-pending" : "none";
  const friendScope = acc.privacy.allowFriendRequests || "everyone";
  const hasMutualFriend = Boolean(
    viewerId && !viewerIsOwner && (() => {
      const ownerFriends = new Set(
        db.friends.filter((f) => f.userA === ownerId || f.userB === ownerId).map((f) => f.userA === ownerId ? f.userB : f.userA)
      );
      return db.friends.some((f) => {
        if (f.userA !== viewerId && f.userB !== viewerId) return false;
        const other = f.userA === viewerId ? f.userB : f.userA;
        return ownerFriends.has(other);
      });
    })()
  );
  const canAddFriend = !viewerIsOwner && !viewerRestricted && friendScope !== "none" && (friendScope === "everyone" || friendScope === "followers" && Boolean(isFollowing) || friendScope === "friends-of-friends" && hasMutualFriend);
  const friendsCount = db.friends.filter((f) => f.userA === ownerId || f.userB === ownerId).length;
  return {
    allowed: true,
    data: {
      profile: authorizedCore,
      identity: authorizedIdentity,
      publishedLayout: authorizedLayout,
      sanitizedCustomCss: sanitizedCss,
      projects,
      integrations: authorizedIntegrations,
      collections,
      badges,
      testimonials,
      endorsementCounts,
      activity: activity.slice(0, 40),
      publicStats,
      social: {
        followersCount: acc.privacy.showFollowersList || viewerIsOwner ? analytics.followersCount : null,
        followingCount: acc.privacy.showFollowingList || viewerIsOwner ? analytics.followingCount : null,
        friendsCount: acc.privacy.showFriendsList !== false || viewerIsOwner ? friendsCount : null,
        isFollowing,
        followsViewer,
        isMutual: isFollowing && followsViewer,
        friendStatus,
        canAddFriend,
        canMessage,
        canEndorse,
        canRecommend,
        viewerBlocked: false,
        viewerRestricted
      },
      seo: acc.privacy.seo,
      customDomain: authorizedCustomDomain,
      viewerIsOwner
    }
  };
}
function buildOwnerBundle(db, userId) {
  const acc = db.accounts[userId];
  const badges = syncAccountBadges(db, userId);
  const analytics = computeAnalyticsSummary(db, userId);
  const projects = db.projects.filter((p) => p.ownerId === userId).sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.order - b.order);
  const followerIds = db.follows.filter((f) => f.followingId === userId).map((f) => f.followerId);
  const followingIds = db.follows.filter((f) => f.followerId === userId).map((f) => f.followingId);
  const mutualIds = followerIds.filter((id) => followingIds.includes(id));
  const mapAccounts = (ids) => ids.map((id) => db.accounts[id]).filter((a) => Boolean(a)).map((a) => toCreatorSummaryCard(db, a, userId));
  const endorsementCounts = {};
  for (const sk of acc.identity.skills) {
    const matches = db.endorsements.filter((e) => e.targetUserId === userId && e.skillId === sk.id);
    endorsementCounts[sk.id] = {
      count: matches.length,
      endorsedByViewer: false
    };
  }
  const userThreads = db.threads.filter((t) => t.participantIds.includes(userId)).sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
  const messagesByThread = {};
  for (const th of userThreads) {
    messagesByThread[th.id] = db.messages.filter((m) => m.threadId === th.id);
  }
  const collaborationInvites = db.collaborationInvites.filter(
    (inv) => inv.toUserId === userId || inv.fromUserId === userId
  );
  return {
    core: acc.core,
    identity: acc.identity,
    studio: acc.studio,
    projects,
    integrations: acc.integrations,
    collections: acc.collections,
    badges,
    testimonials: db.testimonials.filter((t) => t.targetUserId === userId),
    endorsementCounts,
    activity: db.activities.filter((a) => a.userId === userId).slice(0, 60),
    analytics,
    privacy: acc.privacy,
    followers: mapAccounts(followerIds),
    following: mapAccounts(followingIds),
    mutuals: mapAccounts(mutualIds),
    threads: userThreads,
    messagesByThread,
    collaborationInvites,
    blockedUsers: acc.blockedUsers
  };
}
function normalizeExternalIntegrations(links) {
  return links.slice(0, 12).map((link) => ({
    ...link,
    id: link.id || `int-${crypto7.randomUUID()}`,
    url: sanitizeHttpUrl(link.url) || "https://tressles.vercel.app",
    label: link.label.trim().slice(0, 48) || link.platform,
    handle: link.handle.trim().slice(0, 80)
  }));
}
function sanitizeLayoutSnapshot(snapshot, username) {
  const scopeClass = `#pendiv-profile-canvas-${username}`;
  const cssRes = sanitizeProfileCss(snapshot.customCss, scopeClass);
  return {
    ...snapshot,
    layoutVariant: "sidebar",
    customCss: cssRes.css,
    header: {
      ...snapshot.header,
      bannerBackground: sanitizeColorValue(snapshot.header.bannerBackground, "#0A0A0A"),
      bannerImageUrl: snapshot.header.bannerImageUrl ? sanitizeMediaOrHttpUrl(snapshot.header.bannerImageUrl) || null : null
    },
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}

// server/messaging/media.ts
import crypto8 from "node:crypto";
import fs4 from "node:fs";
import os3 from "node:os";
import path4 from "node:path";
var IS_SERVERLESS3 = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
var DATA_DIR3 = IS_SERVERLESS3 ? path4.resolve(os3.tmpdir(), "pendiv-data") : path4.resolve(process.cwd(), "data");
var MESSAGING_MEDIA_DIR = path4.resolve(DATA_DIR3, "messaging_media");
var customMediaDirOverride = null;
function resolveMediaDir() {
  return customMediaDirOverride ?? MESSAGING_MEDIA_DIR;
}
var MAX_ATTACHMENT_BYTES_BY_TYPE = {
  image: 5 * 1024 * 1024,
  // 5 MB
  video: 15 * 1024 * 1024,
  // 15 MB
  file: 8 * 1024 * 1024
  // 8 MB
};
var DATA_URL_RE = /^data:([a-z0-9.+\-\/]+);base64,([A-Za-z0-9+/=\s]+)$/i;
var SAFE_STORAGE_KEY_RE = /^[a-z0-9_-]{8,96}\.(png|jpg|webp|gif|mp4|webm|mov|pdf|zip|txt|json|csv|md)$/i;
function parsePngDimensions(buf) {
  if (buf.length < 24) return void 0;
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width > 0 && width <= 2e4 && height > 0 && height <= 2e4) {
    return { width, height };
  }
  return void 0;
}
function parseGifDimensions(buf) {
  if (buf.length < 10) return void 0;
  const width = buf.readUInt16LE(6);
  const height = buf.readUInt16LE(8);
  if (width > 0 && width <= 2e4 && height > 0 && height <= 2e4) {
    return { width, height };
  }
  return void 0;
}
function parseWebpDimensions(buf) {
  if (buf.length < 30) return void 0;
  const chunk = buf.subarray(12, 16).toString("ascii");
  if (chunk === "VP8X" && buf.length >= 30) {
    const wMinus1 = buf[24] | buf[25] << 8 | buf[26] << 16;
    const hMinus1 = buf[27] | buf[28] << 8 | buf[29] << 16;
    return { width: wMinus1 + 1, height: hMinus1 + 1 };
  }
  if (chunk === "VP8 " && buf.length >= 30) {
    const width = buf.readUInt16LE(26) & 16383;
    const height = buf.readUInt16LE(28) & 16383;
    if (width > 0 && height > 0) return { width, height };
  }
  if (chunk === "VP8L" && buf.length >= 25) {
    const bits = buf.readUInt32LE(21);
    const width = (bits & 16383) + 1;
    const height = (bits >> 14 & 16383) + 1;
    if (width > 0 && height > 0) return { width, height };
  }
  return void 0;
}
function parseJpegDimensions(buf) {
  if (buf.length < 4 || buf[0] !== 255 || buf[1] !== 216) return void 0;
  let offset = 2;
  while (offset + 4 < buf.length) {
    if (buf[offset] !== 255) {
      offset += 1;
      continue;
    }
    while (offset < buf.length && buf[offset] === 255) offset += 1;
    if (offset >= buf.length) break;
    const marker = buf[offset];
    offset += 1;
    if (marker === 216 || marker === 217 || marker >= 208 && marker <= 215) continue;
    if (offset + 2 > buf.length) break;
    const len = buf.readUInt16BE(offset);
    if (len < 2 || offset + len > buf.length) break;
    if (marker >= 192 && marker <= 195 || marker >= 197 && marker <= 199) {
      if (len >= 7) {
        const height = buf.readUInt16BE(offset + 3);
        const width = buf.readUInt16BE(offset + 5);
        if (width > 0 && width <= 2e4 && height > 0 && height <= 2e4) {
          return { width, height };
        }
      }
      break;
    }
    offset += len;
  }
  return void 0;
}
function isExecutableOrHtmlPolyglot(buf) {
  if (buf.length >= 2 && buf[0] === 77 && buf[1] === 90) return true;
  if (buf.length >= 4 && buf[0] === 127 && buf[1] === 69 && buf[2] === 76 && buf[3] === 70) return true;
  if (buf.length >= 2 && buf[0] === 35 && buf[1] === 33) return true;
  if (buf.length >= 4 && (buf[0] === 254 && buf[1] === 237 && buf[2] === 250 || buf[0] === 207 && buf[1] === 250 && buf[2] === 237)) {
    return true;
  }
  const headText = buf.subarray(0, Math.min(512, buf.length)).toString("utf8").toLowerCase();
  if (headText.includes("<html") || headText.includes("<!doctype html") || headText.includes("<script") || headText.includes("<svg")) {
    return true;
  }
  return false;
}
function isCleanTextBuffer(buf) {
  for (let i = 0; i < Math.min(buf.length, 65536); i += 1) {
    const b = buf[i];
    if (b === 0) return false;
    if (b < 9 || b > 13 && b < 32) return false;
  }
  return true;
}
function inspectMagicBytes(buf, originalName) {
  if (buf.length === 0) return null;
  if (isExecutableOrHtmlPolyglot(buf)) return null;
  if (buf.length >= 8 && buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71 && buf[4] === 13 && buf[5] === 10 && buf[6] === 26 && buf[7] === 10) {
    const dims = parsePngDimensions(buf);
    return {
      mediaType: "image",
      ext: "png",
      mimeType: "image/png",
      byteSize: buf.length,
      ...dims
    };
  }
  if (buf.length >= 3 && buf[0] === 255 && buf[1] === 216 && buf[2] === 255) {
    const dims = parseJpegDimensions(buf);
    return {
      mediaType: "image",
      ext: "jpg",
      mimeType: "image/jpeg",
      byteSize: buf.length,
      ...dims
    };
  }
  if (buf.length >= 6 && buf[0] === 71 && buf[1] === 73 && buf[2] === 70 && buf[3] === 56 && (buf[4] === 55 || buf[4] === 57) && buf[5] === 97) {
    const dims = parseGifDimensions(buf);
    return {
      mediaType: "image",
      ext: "gif",
      mimeType: "image/gif",
      byteSize: buf.length,
      ...dims
    };
  }
  if (buf.length >= 12 && buf[0] === 82 && buf[1] === 73 && buf[2] === 70 && buf[3] === 70 && buf[8] === 87 && buf[9] === 69 && buf[10] === 66 && buf[11] === 80) {
    const dims = parseWebpDimensions(buf);
    return {
      mediaType: "image",
      ext: "webp",
      mimeType: "image/webp",
      byteSize: buf.length,
      ...dims
    };
  }
  if (buf.length >= 4 && buf[0] === 26 && buf[1] === 69 && buf[2] === 223 && buf[3] === 163) {
    return {
      mediaType: "video",
      ext: "webm",
      mimeType: "video/webm",
      byteSize: buf.length
    };
  }
  if (buf.length >= 12 && buf[4] === 102 && buf[5] === 116 && buf[6] === 121 && buf[7] === 112) {
    const brand = buf.subarray(8, 12).toString("ascii");
    if (brand === "qt  ") {
      return {
        mediaType: "video",
        ext: "mov",
        mimeType: "video/quicktime",
        byteSize: buf.length
      };
    }
    return {
      mediaType: "video",
      ext: "mp4",
      mimeType: "video/mp4",
      byteSize: buf.length
    };
  }
  if (buf.length >= 5 && buf[0] === 37 && buf[1] === 80 && buf[2] === 68 && buf[3] === 70 && buf[4] === 45) {
    return {
      mediaType: "file",
      ext: "pdf",
      mimeType: "application/pdf",
      byteSize: buf.length
    };
  }
  if (buf.length >= 4 && buf[0] === 80 && buf[1] === 75 && (buf[2] === 3 || buf[2] === 5) && (buf[3] === 4 || buf[3] === 6)) {
    return {
      mediaType: "file",
      ext: "zip",
      mimeType: "application/zip",
      byteSize: buf.length
    };
  }
  const lowerExt = path4.extname(originalName).toLowerCase();
  if ([".txt", ".md", ".csv", ".json"].includes(lowerExt) && isCleanTextBuffer(buf)) {
    const ext = lowerExt.slice(1);
    const mimeByTextExt = {
      txt: "text/plain; charset=utf-8",
      md: "text/markdown; charset=utf-8",
      csv: "text/csv; charset=utf-8",
      json: "application/json; charset=utf-8"
    };
    if (ext === "json") {
      try {
        JSON.parse(buf.toString("utf8"));
      } catch {
        return null;
      }
    }
    return {
      mediaType: "file",
      ext,
      mimeType: mimeByTextExt[ext] || "text/plain; charset=utf-8",
      byteSize: buf.length
    };
  }
  return null;
}
function sanitizeOriginalFileName(raw) {
  const str = typeof raw === "string" ? path4.basename(raw.trim()) : "attachment";
  const cleaned = str.replace(/[\u0000-\u001f<>:"/\\|?*]/g, "_").slice(0, 120);
  return cleaned || "attachment";
}
function parseAndVerifyAttachmentPayload(rawDataUrlOrBase64, originalName) {
  if (typeof rawDataUrlOrBase64 !== "string" || !rawDataUrlOrBase64.trim()) {
    return { ok: false, error: "Missing attachment content." };
  }
  const trimmed = rawDataUrlOrBase64.trim();
  const dataMatch = trimmed.match(DATA_URL_RE);
  const b64 = dataMatch ? dataMatch[2].replace(/\s+/g, "") : trimmed;
  if (!/^[A-Za-z0-9+/=]+$/.test(b64)) {
    return { ok: false, error: "Malformed base64 attachment payload." };
  }
  let buffer;
  try {
    buffer = Buffer.from(b64, "base64");
  } catch {
    return { ok: false, error: "Could not decode attachment payload." };
  }
  if (buffer.length === 0) {
    return { ok: false, error: "Attachment file is empty." };
  }
  const maxAbsolute = Math.max(...Object.values(MAX_ATTACHMENT_BYTES_BY_TYPE));
  if (buffer.length > maxAbsolute) {
    return { ok: false, error: "Attachment exceeds maximum allowed 15 MB size." };
  }
  const inspected = inspectMagicBytes(buffer, originalName);
  if (!inspected) {
    return {
      ok: false,
      error: "Unsupported or potentially unsafe file format. Only PNG, JPG, WebP, GIF, MP4, WebM, MOV, PDF, ZIP, TXT, MD, CSV, and JSON are permitted."
    };
  }
  const limit = MAX_ATTACHMENT_BYTES_BY_TYPE[inspected.mediaType];
  if (buffer.length > limit) {
    const limitMb = Math.round(limit / (1024 * 1024));
    return {
      ok: false,
      error: `${inspected.mediaType} attachments must be ${limitMb} MB or smaller.`
    };
  }
  return {
    ok: true,
    verified: {
      ...inspected,
      buffer
    }
  };
}
function writeAttachmentBinary(attachmentId, ext, buffer) {
  const safeId = attachmentId.replace(/[^a-zA-Z0-9_-]/g, "");
  const storageKey = `${safeId}.${ext}`;
  if (!SAFE_STORAGE_KEY_RE.test(storageKey)) {
    throw new Error("Invalid attachment storage key");
  }
  const mediaDir = resolveMediaDir();
  if (!fs4.existsSync(mediaDir)) {
    fs4.mkdirSync(mediaDir, { recursive: true });
  }
  const destPath = path4.resolve(mediaDir, storageKey);
  if (!destPath.startsWith(mediaDir + path4.sep)) {
    throw new Error("Confined attachment storage violation");
  }
  fs4.writeFileSync(destPath, buffer, { mode: 384 });
  return {
    storageKey,
    ...IS_SERVERLESS3 && buffer.length <= 2 * 1024 * 1024 ? { inlineBase64: buffer.toString("base64") } : {}
  };
}
function readAttachmentBinary(storageKey, inlineBase64) {
  if (storageKey && SAFE_STORAGE_KEY_RE.test(storageKey)) {
    const mediaDir = resolveMediaDir();
    const targetPath = path4.resolve(mediaDir, storageKey);
    if (targetPath.startsWith(mediaDir + path4.sep) && fs4.existsSync(targetPath)) {
      return fs4.readFileSync(targetPath);
    }
  }
  if (inlineBase64) {
    try {
      return Buffer.from(inlineBase64, "base64");
    } catch {
      return null;
    }
  }
  return null;
}
function deleteAttachmentBinary(storageKey) {
  if (!storageKey || !SAFE_STORAGE_KEY_RE.test(storageKey)) return;
  try {
    const mediaDir = resolveMediaDir();
    const targetPath = path4.resolve(mediaDir, storageKey);
    if (targetPath.startsWith(mediaDir + path4.sep) && fs4.existsSync(targetPath)) {
      fs4.unlinkSync(targetPath);
    }
  } catch {
  }
}
function computeContentDisposition(mimeType, originalName) {
  const safeName = sanitizeOriginalFileName(originalName).replace(/"/g, "");
  const isInlineSafe = mimeType.startsWith("image/") || mimeType.startsWith("video/") || mimeType === "application/pdf";
  return `${isInlineSafe ? "inline" : "attachment"}; filename="${safeName}"`;
}
function createUploadToken() {
  return crypto8.randomBytes(16).toString("hex");
}

// server/messaging/push.ts
import crypto10 from "node:crypto";
import fs6 from "node:fs";
import path6 from "node:path";
import { generateVAPIDKeys, sendNotification, setVapidDetails } from "web-push";

// server/messaging/store.ts
import crypto9 from "node:crypto";
import fs5 from "node:fs";
import os4 from "node:os";
import path5 from "node:path";

// src/types/messaging.ts
var ALLOWED_REACTION_EMOJIS = [
  "\u{1F44D}",
  "\u2764\uFE0F",
  "\u{1F525}",
  "\u{1F44F}",
  "\u{1F602}",
  "\u{1F62E}",
  "\u{1F389}",
  "\u{1F680}",
  "\u{1F4A1}",
  "\u{1F440}"
];

// server/messaging/store.ts
var IS_SERVERLESS4 = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
var DATA_DIR4 = IS_SERVERLESS4 ? path5.resolve(os4.tmpdir(), "pendiv-data") : path5.resolve(process.cwd(), "data");
var MESSAGING_DB_FILE = path5.resolve(DATA_DIR4, "messaging.json");
if (!MESSAGING_DB_FILE.startsWith(DATA_DIR4 + path5.sep)) {
  throw new Error("Invalid messaging storage path");
}
var MESSAGE_MAX_LENGTH = 4e3;
var EDIT_WINDOW_MS = 15 * 60 * 1e3;
var DELETE_EVERYONE_WINDOW_MS = 30 * 60 * 1e3;
var MAX_ATTACHMENTS_PER_MESSAGE = 10;
var MAX_GROUP_MEMBERS = 50;
var MAX_REALTIME_EVENTS = 500;
var MAX_NOTIFICATIONS_PER_USER = 100;
var ALLOWED_REACTION_SET = new Set(ALLOWED_REACTION_EMOJIS);
var customDbFileOverride = null;
var writeQueue3 = Promise.resolve();
var onlinePresenceLookup = null;
function registerOnlinePresenceLookup(fn) {
  onlinePresenceLookup = fn;
}
function resolveDbFile3() {
  return customDbFileOverride ?? MESSAGING_DB_FILE;
}
function emptyMessagingDb() {
  return {
    version: 1,
    eventSeq: 0,
    conversations: [],
    members: [],
    messages: [],
    attachments: [],
    reactions: [],
    readReceipts: [],
    preferences: {},
    notifications: [],
    reports: [],
    realtimeEvents: [],
    pushSubscriptions: []
  };
}
function readMessagingDb() {
  const file = resolveDbFile3();
  try {
    if (!fs5.existsSync(file)) {
      const fresh = emptyMessagingDb();
      writeMessagingDbSync(fresh);
      return fresh;
    }
    const raw = fs5.readFileSync(file, "utf8");
    const parsed = JSON.parse(raw);
    return {
      version: 1,
      eventSeq: typeof parsed.eventSeq === "number" && Number.isFinite(parsed.eventSeq) ? parsed.eventSeq : 0,
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
      members: Array.isArray(parsed.members) ? parsed.members : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      attachments: Array.isArray(parsed.attachments) ? parsed.attachments : [],
      reactions: Array.isArray(parsed.reactions) ? parsed.reactions : [],
      readReceipts: Array.isArray(parsed.readReceipts) ? parsed.readReceipts : [],
      preferences: parsed.preferences && typeof parsed.preferences === "object" ? parsed.preferences : {},
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      realtimeEvents: Array.isArray(parsed.realtimeEvents) ? parsed.realtimeEvents : [],
      pushSubscriptions: Array.isArray(parsed.pushSubscriptions) ? parsed.pushSubscriptions : []
    };
  } catch {
    return emptyMessagingDb();
  }
}
function writeMessagingDbSync(db) {
  const file = resolveDbFile3();
  const dir = path5.dirname(file);
  if (!fs5.existsSync(dir)) {
    fs5.mkdirSync(dir, { recursive: true });
  }
  if (db.realtimeEvents.length > MAX_REALTIME_EVENTS) {
    db.realtimeEvents = db.realtimeEvents.slice(-MAX_REALTIME_EVENTS);
  }
  if (db.notifications.length > 2500) {
    db.notifications = db.notifications.slice(0, 2500);
  }
  const tmp = path5.resolve(dir, `${path5.basename(file)}.${crypto9.randomBytes(4).toString("hex")}.tmp`);
  fs5.writeFileSync(tmp, JSON.stringify(db, null, 2), { encoding: "utf8", mode: 384 });
  fs5.renameSync(tmp, file);
}
async function mutateMessagingDb(mutator) {
  let result;
  let caught;
  let hasError = false;
  const task = writeQueue3.then(async () => {
    try {
      const db = readMessagingDb();
      result = await mutator(db);
      writeMessagingDbSync(db);
    } catch (err) {
      hasError = true;
      caught = err;
    }
  });
  writeQueue3 = task.then(() => void 0, () => void 0);
  await task;
  if (hasError) throw caught;
  return result;
}
function createDefaultUserPreferences(userId) {
  return {
    userId,
    readReceiptsEnabled: true,
    presenceEnabled: true,
    previewEnabled: true,
    quietHoursEnabled: false,
    quietHoursStart: "22:00",
    quietHoursEnd: "07:00",
    allowDirectMessagesFrom: "everyone",
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function getUserPreferences(db, userId) {
  return db.preferences[userId] ?? createDefaultUserPreferences(userId);
}
function appendRealtimeEvent(db, type, conversationId, payload) {
  db.eventSeq += 1;
  const ev = {
    eventSeq: db.eventSeq,
    eventId: `evt-${db.eventSeq}-${crypto9.randomBytes(4).toString("hex")}`,
    type,
    conversationId,
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    payload
  };
  db.realtimeEvents.push(ev);
  if (db.realtimeEvents.length > MAX_REALTIME_EVENTS) {
    db.realtimeEvents = db.realtimeEvents.slice(-MAX_REALTIME_EVENTS);
  }
  return ev;
}
function getUserLookupMap() {
  const map = /* @__PURE__ */ new Map();
  const authDb = readAuthDb();
  const profilesDb = readProfilesDb();
  for (const u of authDb.users) {
    const acc = profilesDb.accounts[u.id];
    map.set(u.id, {
      userId: u.id,
      username: acc?.core.username || u.username,
      displayUsername: acc?.core.displayUsername || u.displayUsername || u.username,
      displayName: acc?.core.displayName || u.fullName || u.displayUsername || u.username,
      avatarUrl: acc?.core.avatarUrl ?? u.avatarUrl ?? null,
      professionalTitle: acc?.core.professionalTitle || "",
      goldBadge: Boolean(acc?.core.goldBadge)
    });
  }
  for (const acc of Object.values(profilesDb.accounts)) {
    if (!map.has(acc.core.userId)) {
      map.set(acc.core.userId, {
        userId: acc.core.userId,
        username: acc.core.username,
        displayUsername: acc.core.displayUsername || acc.core.username,
        displayName: acc.core.displayName || acc.core.displayUsername || acc.core.username,
        avatarUrl: acc.core.avatarUrl ?? null,
        professionalTitle: acc.core.professionalTitle || "",
        goldBadge: Boolean(acc.core.goldBadge)
      });
    }
  }
  return map;
}
function isBlockedBetween(profilesDb, userA, userB) {
  const accA = profilesDb.accounts[userA];
  const accB = profilesDb.accounts[userB];
  const aBlockedB = Boolean(accA?.blockedUsers.some((b) => b.userId === userB && !b.restrictedOnly));
  const bBlockedA = Boolean(accB?.blockedUsers.some((b) => b.userId === userA && !b.restrictedOnly));
  return { aBlockedB, bBlockedA };
}
function canUserInitiateDirectMessage(msgDb, profilesDb, senderId, targetId) {
  if (senderId === targetId) {
    return { ok: false, reason: "You cannot start a direct conversation with yourself.", status: 400 };
  }
  const { aBlockedB, bBlockedA } = isBlockedBetween(profilesDb, senderId, targetId);
  if (aBlockedB || bBlockedA) {
    return { ok: false, reason: "Messaging is unavailable because this user is blocked.", status: 403 };
  }
  const targetPrefs = getUserPreferences(msgDb, targetId);
  const targetAcc = profilesDb.accounts[targetId];
  const effectivePolicy = targetPrefs.allowDirectMessagesFrom !== "everyone" ? targetPrefs.allowDirectMessagesFrom : targetAcc?.privacy.allowDirectMessages ?? "everyone";
  if (effectivePolicy === "none") {
    return { ok: false, reason: "This user is not accepting direct messages.", status: 403 };
  }
  if (effectivePolicy === "followers") {
    const follows = profilesDb.follows.some(
      (f) => f.followerId === senderId && f.followingId === targetId
    );
    const reverseFollows = profilesDb.follows.some(
      (f) => f.followerId === targetId && f.followingId === senderId
    );
    if (!follows && !reverseFollows) {
      return { ok: false, reason: "Only followers can message this user.", status: 403 };
    }
  }
  return { ok: true };
}
function isActiveMember(db, conversationId, userId) {
  const member = db.members.find(
    (m) => m.conversationId === conversationId && m.userId === userId && !m.leftAt
  );
  return member ?? null;
}
function listActiveConversationIdsForUser(db, userId) {
  return db.members.filter((m) => m.userId === userId && !m.leftAt).map((m) => m.conversationId);
}
function isQuietHoursNow(prefs) {
  if (!prefs.quietHoursEnabled) return false;
  const parseMinutes = (hhmm) => {
    const m = hhmm.match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  };
  const start = parseMinutes(prefs.quietHoursStart);
  const end = parseMinutes(prefs.quietHoursEnd);
  if (start === null || end === null || start === end) return false;
  const now = /* @__PURE__ */ new Date();
  const current = now.getHours() * 60 + now.getMinutes();
  if (start < end) {
    return current >= start && current < end;
  }
  return current >= start || current < end;
}
function toAttachmentRecord(att) {
  return {
    id: att.id,
    conversationId: att.conversationId,
    messageId: att.messageId,
    uploaderId: att.uploaderId,
    mediaType: att.mediaType,
    mimeType: att.mimeType,
    originalName: att.originalName,
    byteSize: att.byteSize,
    width: att.width,
    height: att.height,
    durationSec: att.durationSec,
    url: `/api/messaging/attachments/${encodeURIComponent(att.id)}/content`,
    thumbnailUrl: att.mediaType === "image" ? `/api/messaging/attachments/${encodeURIComponent(att.id)}/content` : void 0,
    processingStatus: att.processingStatus,
    createdAt: att.createdAt
  };
}
function buildReactionsSummary(db, messageId, viewerId) {
  const map = /* @__PURE__ */ new Map();
  for (const r of db.reactions) {
    if (r.messageId !== messageId) continue;
    const arr = map.get(r.emoji) ?? [];
    arr.push(r.userId);
    map.set(r.emoji, arr);
  }
  return Array.from(map.entries()).map(([emoji, userIds]) => ({
    emoji,
    count: userIds.length,
    reactedByMe: userIds.includes(viewerId),
    userIds
  }));
}
function computeDeliveryStatus(db, msg, conversationMembers) {
  const senderPrefs = getUserPreferences(db, msg.senderId);
  const peers = conversationMembers.filter((m) => m.userId !== msg.senderId && !m.leftAt);
  if (peers.length === 0) return "sent";
  if (senderPrefs.readReceiptsEnabled) {
    const anyRead = peers.some((p) => {
      const peerPrefs = getUserPreferences(db, p.userId);
      if (!peerPrefs.readReceiptsEnabled) return false;
      return p.lastReadSeq >= msg.seq;
    });
    if (anyRead) return "read";
  }
  const anyDelivered = db.readReceipts.some(
    (rr) => rr.messageId === msg.id && rr.userId !== msg.senderId && Boolean(rr.deliveredAt)
  );
  if (anyDelivered) return "delivered";
  return "sent";
}
function buildMessageView(db, msg, viewerId, usersMap, memberRecord) {
  const lookup = usersMap ?? getUserLookupMap();
  const sender = lookup.get(msg.senderId);
  const conversationMembers = db.members.filter((m) => m.conversationId === msg.conversationId);
  const myMember = memberRecord ?? conversationMembers.find((m) => m.userId === viewerId && !m.leftAt);
  let replyTo = null;
  if (msg.replyToMessageId) {
    const target = db.messages.find(
      (m) => m.id === msg.replyToMessageId && m.conversationId === msg.conversationId
    );
    if (target && !target.deletedByUserIds.includes(viewerId)) {
      const targetSender = lookup.get(target.senderId);
      replyTo = {
        id: target.id,
        senderId: target.senderId,
        senderName: targetSender?.displayName || "User",
        body: target.deletedForEveryone ? "Message deleted" : target.body.slice(0, 140),
        messageType: target.messageType,
        deletedForEveryone: target.deletedForEveryone,
        hasAttachments: !target.deletedForEveryone && target.attachmentIds.length > 0
      };
    }
  }
  const attachments = msg.deletedForEveryone ? [] : msg.attachmentIds.map((id) => db.attachments.find((a) => a.id === id)).filter((a) => Boolean(a && a.processingStatus === "ready")).map(toAttachmentRecord);
  const createdMs = new Date(msg.createdAt).getTime();
  const now = Date.now();
  const isSender = msg.senderId === viewerId;
  const isPrivileged = Boolean(myMember && (myMember.role === "owner" || myMember.role === "admin"));
  return {
    id: msg.id,
    seq: msg.seq,
    conversationId: msg.conversationId,
    senderId: msg.senderId,
    senderName: sender?.displayName || (msg.messageType === "system" ? "Tressle" : "User"),
    senderUsername: sender?.username || "",
    senderAvatarUrl: sender?.avatarUrl ?? null,
    body: msg.deletedForEveryone ? "" : msg.body,
    messageType: msg.messageType,
    replyToMessageId: msg.replyToMessageId,
    replyTo,
    forwardedFromMessageId: msg.forwardedFromMessageId,
    clientIdempotencyKey: msg.clientIdempotencyKey,
    attachments,
    reactions: msg.deletedForEveryone ? [] : buildReactionsSummary(db, msg.id, viewerId),
    linkPreview: msg.deletedForEveryone ? null : msg.linkPreview,
    createdAt: msg.createdAt,
    editedAt: msg.editedAt,
    deletedAt: msg.deletedAt,
    deletedForEveryone: msg.deletedForEveryone,
    deliveryStatus: isSender ? computeDeliveryStatus(db, msg, conversationMembers) : "sent",
    canEdit: isSender && !msg.deletedForEveryone && msg.messageType === "text" && now - createdMs <= EDIT_WINDOW_MS,
    canDeleteForEveryone: !msg.deletedForEveryone && msg.messageType !== "system" && isSender && now - createdMs <= DELETE_EVERYONE_WINDOW_MS
  };
}
function buildConversationView(db, conv, viewerId, usersMap, profilesDbInput) {
  const myMember = db.members.find((m) => m.conversationId === conv.id && m.userId === viewerId && !m.leftAt);
  if (!myMember) return null;
  const lookup = usersMap ?? getUserLookupMap();
  const profilesDb = profilesDbInput ?? readProfilesDb();
  const allMembers = db.members.filter((m) => m.conversationId === conv.id);
  const activeMembers = allMembers.filter((m) => !m.leftAt);
  const participantSummaries = activeMembers.map((m) => {
    const info = lookup.get(m.userId);
    const prefs = getUserPreferences(db, m.userId);
    const blockState = m.userId !== viewerId ? isBlockedBetween(profilesDb, viewerId, m.userId) : { aBlockedB: false, bBlockedA: false };
    const allowPresence = m.userId === viewerId ? true : prefs.presenceEnabled && !blockState.aBlockedB && !blockState.bBlockedA;
    const isOnline = allowPresence && onlinePresenceLookup ? onlinePresenceLookup(m.userId) : void 0;
    return {
      userId: m.userId,
      username: info?.username || "user",
      displayUsername: info?.displayUsername || info?.username || "user",
      displayName: info?.displayName || info?.displayUsername || "User",
      avatarUrl: info?.avatarUrl ?? null,
      goldBadge: info?.goldBadge,
      role: m.role,
      joinedAt: m.joinedAt,
      leftAt: m.leftAt,
      ...allowPresence && isOnline !== void 0 ? { online: isOnline } : {}
    };
  });
  const directPeer = conv.type === "direct" ? participantSummaries.find((p) => p.userId !== viewerId) ?? participantSummaries[0] ?? null : null;
  const blocks = conv.type === "direct" && directPeer ? isBlockedBetween(profilesDb, viewerId, directPeer.userId) : { aBlockedB: false, bBlockedA: false };
  const visibleMessages = db.messages.filter(
    (m) => m.conversationId === conv.id && m.seq > myMember.hiddenBeforeSeq && !m.deletedByUserIds.includes(viewerId)
  );
  const latestMsg = visibleMessages.length > 0 ? visibleMessages[visibleMessages.length - 1] : null;
  const unreadFromMessages = visibleMessages.filter(
    (m) => m.senderId !== viewerId && m.seq > myMember.lastReadSeq && m.messageType !== "system"
  ).length;
  const unreadCount = myMember.markedUnread ? Math.max(1, unreadFromMessages) : unreadFromMessages;
  const isMuted = Boolean(
    myMember.notificationLevel === "mute" || myMember.mutedUntil && new Date(myMember.mutedUntil).getTime() > Date.now()
  );
  const lastMessageDeliveryStatus = latestMsg && latestMsg.senderId === viewerId ? computeDeliveryStatus(db, latestMsg, allMembers) : null;
  const canSend = !(conv.type === "direct" && (blocks.aBlockedB || blocks.bBlockedA));
  const lastPreview = latestMsg ? latestMsg.deletedForEveryone ? "Message deleted" : latestMsg.body ? latestMsg.body.slice(0, 120) : latestMsg.attachmentIds.length > 0 ? "Sent an attachment" : "" : "";
  return {
    id: conv.id,
    type: conv.type,
    title: conv.type === "direct" ? directPeer?.displayName || "Direct Message" : conv.title || "Group Chat",
    description: conv.description || "",
    avatarUrl: conv.type === "direct" ? directPeer?.avatarUrl ?? null : conv.avatarUrl ?? null,
    ...conv.type === "group" && (myMember.role === "owner" || myMember.role === "admin") && conv.inviteEnabled ? { inviteCode: conv.inviteCode } : {},
    createdBy: conv.createdBy,
    createdAt: conv.createdAt,
    updatedAt: conv.updatedAt,
    lastMessageAt: latestMsg?.createdAt ?? conv.lastMessageAt,
    lastMessageId: latestMsg?.id ?? null,
    lastMessagePreview: lastPreview,
    lastMessageType: latestMsg?.messageType ?? null,
    lastMessageSenderId: latestMsg?.senderId ?? null,
    lastMessageDeliveryStatus,
    unreadCount,
    isPinned: Boolean(myMember.pinnedAt),
    pinnedAt: myMember.pinnedAt,
    isMuted,
    mutedUntil: myMember.mutedUntil,
    isArchived: Boolean(myMember.archivedAt),
    archivedAt: myMember.archivedAt,
    notificationLevel: myMember.notificationLevel,
    myRole: myMember.role,
    members: participantSummaries,
    directPeer,
    blockedByMe: blocks.aBlockedB,
    blockedMe: blocks.bBlockedA,
    canSend
  };
}
function searchDirectoryUsers(viewerId, rawQuery, limit = 20) {
  const msgDb = readMessagingDb();
  const profilesDb = readProfilesDb();
  const lookup = getUserLookupMap();
  const q = rawQuery.replace(/^@/, "").trim().toLowerCase();
  const out = [];
  for (const info of lookup.values()) {
    if (info.userId === viewerId) continue;
    const blocks = isBlockedBetween(profilesDb, viewerId, info.userId);
    if (blocks.aBlockedB || blocks.bBlockedA) continue;
    if (q) {
      const hay = `${info.username} ${info.displayUsername} ${info.displayName} ${info.professionalTitle}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    const targetPrefs = getUserPreferences(msgDb, info.userId);
    const canCheck = canUserInitiateDirectMessage(msgDb, profilesDb, viewerId, info.userId);
    const isOnline = targetPrefs.presenceEnabled && onlinePresenceLookup ? onlinePresenceLookup(info.userId) : void 0;
    out.push({
      userId: info.userId,
      username: info.username,
      displayUsername: info.displayUsername,
      displayName: info.displayName,
      avatarUrl: info.avatarUrl,
      professionalTitle: info.professionalTitle,
      canMessage: canCheck.ok,
      goldBadge: info.goldBadge,
      ...isOnline !== void 0 ? { isOnline } : {}
    });
    if (out.length >= limit) break;
  }
  return out;
}
function listConversationsForUser(viewerId, options) {
  const db = readMessagingDb();
  const profilesDb = readProfilesDb();
  const lookup = getUserLookupMap();
  const q = (options?.q || "").trim().toLowerCase();
  const filter = options?.filter || "all";
  const limit = Math.max(1, Math.min(100, options?.limit ?? 50));
  const offset = Math.max(0, options?.offset ?? 0);
  const views = [];
  let totalUnread = 0;
  for (const member of db.members) {
    if (member.userId !== viewerId || member.leftAt) continue;
    const conv = db.conversations.find((c) => c.id === member.conversationId);
    if (!conv) continue;
    const view = buildConversationView(db, conv, viewerId, lookup, profilesDb);
    if (!view) continue;
    if (member.deletedLocally && !view.lastMessageId) continue;
    if (!view.isArchived && !view.isMuted) {
      totalUnread += view.unreadCount;
    }
    if (filter === "archived" && !view.isArchived) continue;
    if (filter !== "archived" && view.isArchived) continue;
    if (filter === "unread" && view.unreadCount === 0) continue;
    if (filter === "pinned" && !view.isPinned) continue;
    if (q) {
      const hay = `${view.title} ${view.directPeer?.username || ""} ${view.lastMessagePreview}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    views.push(view);
  }
  views.sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();
  });
  const sliced = views.slice(offset, offset + limit);
  return {
    conversations: sliced,
    totalUnread,
    hasMore: offset + sliced.length < views.length
  };
}
function createSystemMessageInDb(db, conv, actorId, body) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  conv.lastSeq += 1;
  const msg = {
    id: `msg-${crypto9.randomUUID()}`,
    seq: conv.lastSeq,
    conversationId: conv.id,
    senderId: actorId,
    body: sanitizePlainText(body, 280),
    messageType: "system",
    replyToMessageId: null,
    forwardedFromMessageId: null,
    clientIdempotencyKey: `sys-${conv.id}-${conv.lastSeq}`,
    attachmentIds: [],
    linkPreview: null,
    createdAt: nowIso,
    editedAt: null,
    deletedAt: null,
    deletedForEveryone: false,
    deletedByUserIds: []
  };
  db.messages.push(msg);
  conv.lastMessageAt = nowIso;
  conv.lastMessageId = msg.id;
  conv.lastMessagePreview = msg.body.slice(0, 120);
  conv.lastMessageType = "system";
  conv.lastMessageSenderId = actorId;
  conv.updatedAt = nowIso;
  return msg;
}
async function createOrGetConversation(params) {
  const profilesDb = readProfilesDb();
  const lookup = getUserLookupMap();
  return mutateMessagingDb((db) => {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    if (params.type === "direct") {
      let targetId = params.participantIds?.find((id) => id && id !== params.actorId) || "";
      if (!targetId && params.participantUsername) {
        const cleanHandle = params.participantUsername.replace(/^@/, "").trim().toLowerCase();
        for (const info of lookup.values()) {
          if (info.username.toLowerCase() === cleanHandle) {
            targetId = info.userId;
            break;
          }
        }
      }
      if (!targetId || !lookup.has(targetId)) {
        return { ok: false, error: "Recipient account not found.", status: 404 };
      }
      const policyCheck = canUserInitiateDirectMessage(db, profilesDb, params.actorId, targetId);
      if (!policyCheck.ok) {
        return { ok: false, error: policyCheck.reason, status: policyCheck.status };
      }
      const [idA, idB] = params.actorId < targetId ? [params.actorId, targetId] : [targetId, params.actorId];
      const pairKey = `${idA}:${idB}`;
      let existing = db.conversations.find((c) => c.type === "direct" && c.directPairKey === pairKey);
      if (existing) {
        const myMem = db.members.find((m) => m.conversationId === existing.id && m.userId === params.actorId);
        if (myMem) {
          myMem.leftAt = null;
          myMem.deletedLocally = false;
        }
        const view3 = buildConversationView(db, existing, params.actorId, lookup, profilesDb);
        return {
          ok: true,
          conversation: view3,
          created: false,
          memberIds: [params.actorId, targetId]
        };
      }
      const convId2 = `conv-${crypto9.randomUUID()}`;
      existing = {
        id: convId2,
        type: "direct",
        directPairKey: pairKey,
        title: "",
        description: "",
        avatarUrl: null,
        inviteEnabled: false,
        inviteCode: null,
        createdBy: params.actorId,
        createdAt: nowIso,
        updatedAt: nowIso,
        lastMessageAt: nowIso,
        lastMessageId: null,
        lastMessagePreview: "",
        lastMessageType: null,
        lastMessageSenderId: null,
        lastSeq: 0
      };
      db.conversations.unshift(existing);
      for (const uid of [params.actorId, targetId]) {
        db.members.push({
          conversationId: convId2,
          userId: uid,
          role: "member",
          joinedAt: nowIso,
          leftAt: null,
          mutedUntil: null,
          pinnedAt: null,
          archivedAt: null,
          markedUnread: false,
          hiddenBeforeSeq: 0,
          deletedLocally: false,
          lastReadMessageId: null,
          lastReadSeq: 0,
          lastReadAt: null,
          notificationLevel: "all"
        });
      }
      const event2 = appendRealtimeEvent(db, "conversation.created", convId2, {
        conversationId: convId2,
        type: "direct"
      });
      const view2 = buildConversationView(db, existing, params.actorId, lookup, profilesDb);
      return {
        ok: true,
        conversation: view2,
        created: true,
        event: event2,
        memberIds: [params.actorId, targetId]
      };
    }
    const cleanTitle = sanitizePlainText(params.title, 80);
    if (cleanTitle.length < 2) {
      return { ok: false, error: "Enter a group name (2+ characters).", status: 400 };
    }
    const uniqueTargets = Array.from(
      new Set((params.participantIds ?? []).filter((id) => id && id !== params.actorId && lookup.has(id)))
    ).slice(0, MAX_GROUP_MEMBERS - 1);
    const allowedTargets = uniqueTargets.filter((tid) => {
      const blocks = isBlockedBetween(profilesDb, params.actorId, tid);
      return !blocks.aBlockedB && !blocks.bBlockedA;
    });
    const convId = `grp-${crypto9.randomUUID()}`;
    const conv = {
      id: convId,
      type: "group",
      directPairKey: null,
      title: cleanTitle,
      description: sanitizePlainText(params.description, 300),
      avatarUrl: params.avatarUrl ? sanitizeMediaOrHttpUrl(params.avatarUrl) || null : null,
      inviteEnabled: false,
      inviteCode: null,
      createdBy: params.actorId,
      createdAt: nowIso,
      updatedAt: nowIso,
      lastMessageAt: nowIso,
      lastMessageId: null,
      lastMessagePreview: "",
      lastMessageType: null,
      lastMessageSenderId: null,
      lastSeq: 0
    };
    db.conversations.unshift(conv);
    const allMemberIds = [params.actorId, ...allowedTargets];
    allMemberIds.forEach((uid) => {
      db.members.push({
        conversationId: convId,
        userId: uid,
        role: uid === params.actorId ? "owner" : "member",
        joinedAt: nowIso,
        leftAt: null,
        mutedUntil: null,
        pinnedAt: null,
        archivedAt: null,
        markedUnread: false,
        hiddenBeforeSeq: 0,
        deletedLocally: false,
        lastReadMessageId: null,
        lastReadSeq: 0,
        lastReadAt: null,
        notificationLevel: "all"
      });
    });
    const creatorName = lookup.get(params.actorId)?.displayName || "A member";
    createSystemMessageInDb(db, conv, params.actorId, `${creatorName} created "${cleanTitle}"`);
    const event = appendRealtimeEvent(db, "conversation.created", convId, {
      conversationId: convId,
      type: "group"
    });
    for (const uid of allowedTargets) {
      const notif = {
        id: `notif-${crypto9.randomUUID()}`,
        userId: uid,
        conversationId: convId,
        messageId: null,
        type: "member_added",
        actorId: params.actorId,
        actorName: creatorName,
        title: cleanTitle,
        preview: `${creatorName} added you to "${cleanTitle}"`,
        readAt: null,
        createdAt: nowIso
      };
      db.notifications.unshift(notif);
    }
    const view = buildConversationView(db, conv, params.actorId, lookup, profilesDb);
    return {
      ok: true,
      conversation: view,
      created: true,
      event,
      memberIds: allMemberIds
    };
  });
}
async function sendMessageInConversation(params) {
  const profilesDb = readProfilesDb();
  const lookup = getUserLookupMap();
  return mutateMessagingDb((db) => {
    const conv = db.conversations.find((c) => c.id === params.conversationId);
    if (!conv) {
      return { ok: false, error: "Conversation not found.", status: 404 };
    }
    const myMember = isActiveMember(db, conv.id, params.actorId);
    if (!myMember) {
      return { ok: false, error: "You are not a member of this conversation.", status: 403 };
    }
    const cleanKey = sanitizePlainText(params.clientIdempotencyKey, 128);
    if (cleanKey) {
      const existing = db.messages.find(
        (m) => m.conversationId === conv.id && m.senderId === params.actorId && m.clientIdempotencyKey === cleanKey
      );
      if (existing) {
        const activeIds = db.members.filter((m) => m.conversationId === conv.id && !m.leftAt).map((m) => m.userId);
        const event2 = appendRealtimeEvent(db, "message.created", conv.id, {
          messageId: existing.id,
          seq: existing.seq
        });
        return {
          ok: true,
          message: buildMessageView(db, existing, params.actorId, lookup, myMember),
          rawMessage: existing,
          duplicate: true,
          event: event2,
          memberIds: activeIds,
          notifications: []
        };
      }
    }
    const activeMembers = db.members.filter((m) => m.conversationId === conv.id && !m.leftAt);
    if (conv.type === "direct") {
      const peer = activeMembers.find((m) => m.userId !== params.actorId);
      if (peer) {
        const blocks = isBlockedBetween(profilesDb, params.actorId, peer.userId);
        if (blocks.aBlockedB || blocks.bBlockedA) {
          return { ok: false, error: "Cannot send messages because a block is active.", status: 403 };
        }
      }
    }
    const attachmentIds = Array.from(new Set(params.attachmentIds ?? [])).slice(
      0,
      MAX_ATTACHMENTS_PER_MESSAGE
    );
    const verifiedAttachments = [];
    for (const attId of attachmentIds) {
      const att = db.attachments.find(
        (a) => a.id === attId && a.conversationId === conv.id && a.uploaderId === params.actorId && a.processingStatus === "ready" && !a.messageId
      );
      if (!att) {
        return { ok: false, error: "One or more attachments are invalid or still processing.", status: 400 };
      }
      verifiedAttachments.push(att);
    }
    let bodyText = typeof params.body === "string" ? params.body.replace(/\r\n/g, "\n").trim() : "";
    if (bodyText.length > MESSAGE_MAX_LENGTH) {
      return { ok: false, error: `Message cannot exceed ${MESSAGE_MAX_LENGTH} characters.`, status: 400 };
    }
    if (!bodyText && verifiedAttachments.length === 0) {
      return { ok: false, error: "Enter a message or attach a file.", status: 400 };
    }
    let replyToMessageId = null;
    let replyAuthorId = null;
    if (params.replyToMessageId) {
      const target = db.messages.find(
        (m) => m.id === params.replyToMessageId && m.conversationId === conv.id
      );
      if (!target) {
        return { ok: false, error: "Reply target not found in this conversation.", status: 400 };
      }
      replyToMessageId = target.id;
      replyAuthorId = target.senderId;
    }
    let forwardedFromMessageId = null;
    if (params.forwardedFromMessageId) {
      const src = db.messages.find((m) => m.id === params.forwardedFromMessageId);
      if (!src || src.deletedForEveryone || !isActiveMember(db, src.conversationId, params.actorId)) {
        return { ok: false, error: "You are not authorized to forward that message.", status: 403 };
      }
      forwardedFromMessageId = src.id;
      if (!bodyText && src.body) bodyText = src.body.slice(0, MESSAGE_MAX_LENGTH);
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    conv.lastSeq += 1;
    const msgId = `msg-${crypto9.randomUUID()}`;
    const resolvedType = params.forwardedFromMessageId ? "forward" : params.messageType === "collab_invite" ? "collab_invite" : verifiedAttachments.length > 0 && !bodyText ? "media" : "text";
    const storedMsg = {
      id: msgId,
      seq: conv.lastSeq,
      conversationId: conv.id,
      senderId: params.actorId,
      body: bodyText,
      messageType: resolvedType,
      replyToMessageId,
      forwardedFromMessageId,
      clientIdempotencyKey: cleanKey || crypto9.randomUUID(),
      attachmentIds: verifiedAttachments.map((a) => a.id),
      linkPreview: null,
      createdAt: nowIso,
      editedAt: null,
      deletedAt: null,
      deletedForEveryone: false,
      deletedByUserIds: []
    };
    db.messages.push(storedMsg);
    for (const att of verifiedAttachments) {
      att.messageId = msgId;
    }
    conv.lastMessageAt = nowIso;
    conv.lastMessageId = msgId;
    conv.lastMessagePreview = bodyText ? bodyText.slice(0, 120) : "Sent an attachment";
    conv.lastMessageType = resolvedType;
    conv.lastMessageSenderId = params.actorId;
    conv.updatedAt = nowIso;
    myMember.lastReadMessageId = msgId;
    myMember.lastReadSeq = storedMsg.seq;
    myMember.lastReadAt = nowIso;
    myMember.markedUnread = false;
    myMember.deletedLocally = false;
    const event = appendRealtimeEvent(db, "message.created", conv.id, {
      messageId: msgId,
      seq: storedMsg.seq,
      senderId: params.actorId
    });
    const senderInfo = lookup.get(params.actorId);
    const senderName = senderInfo?.displayName || "Someone";
    const createdNotifications = [];
    for (const member of activeMembers) {
      if (member.userId === params.actorId) continue;
      member.deletedLocally = false;
      const recipientPrefs = getUserPreferences(db, member.userId);
      const blocks = isBlockedBetween(profilesDb, params.actorId, member.userId);
      if (blocks.aBlockedB || blocks.bBlockedA) continue;
      const isMuted = member.notificationLevel === "mute" || Boolean(member.mutedUntil && new Date(member.mutedUntil).getTime() > Date.now());
      if (isMuted || isQuietHoursNow(recipientPrefs)) continue;
      const recipientInfo = lookup.get(member.userId);
      const isMention = Boolean(
        recipientInfo?.username && new RegExp(`@${recipientInfo.username.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(bodyText)
      );
      if (member.notificationLevel === "mentions" && !isMention && replyAuthorId !== member.userId) {
        continue;
      }
      const notifType = isMention ? "mention" : replyAuthorId === member.userId ? "reply" : "message";
      const preview = recipientPrefs.previewEnabled ? bodyText ? bodyText.slice(0, 120) : "Sent an attachment" : "New message";
      const notif = {
        id: `notif-${crypto9.randomUUID()}`,
        userId: member.userId,
        conversationId: conv.id,
        messageId: msgId,
        type: notifType,
        actorId: params.actorId,
        actorName: senderName,
        title: conv.type === "group" ? conv.title : senderName,
        preview,
        readAt: null,
        createdAt: nowIso
      };
      db.notifications.unshift(notif);
      createdNotifications.push(notif);
      let count = 0;
      db.notifications = db.notifications.filter((n) => {
        if (n.userId !== member.userId) return true;
        count += 1;
        return count <= MAX_NOTIFICATIONS_PER_USER;
      });
    }
    return {
      ok: true,
      message: buildMessageView(db, storedMsg, params.actorId, lookup, myMember),
      rawMessage: storedMsg,
      duplicate: false,
      event,
      memberIds: activeMembers.map((m) => m.userId),
      notifications: createdNotifications
    };
  });
}
function extractFirstHttpUrl(text) {
  const m = text.match(/https?:\/\/[^\s<>"')]+/i);
  if (!m) return null;
  return sanitizeHttpUrl(m[0]);
}
async function attachLinkPreviewIfAvailable(conversationId, messageId, preview) {
  return mutateMessagingDb((db) => {
    const msg = db.messages.find((m) => m.id === messageId && m.conversationId === conversationId);
    if (!msg || msg.deletedForEveryone) return { ok: false, memberIds: [] };
    msg.linkPreview = preview;
    const memberIds = db.members.filter((m) => m.conversationId === conversationId && !m.leftAt).map((m) => m.userId);
    const event = appendRealtimeEvent(db, "message.updated", conversationId, {
      messageId,
      hasLinkPreview: true
    });
    return { ok: true, event, memberIds };
  });
}
function listMessagesForConversation(params) {
  const db = readMessagingDb();
  const conv = db.conversations.find((c) => c.id === params.conversationId);
  if (!conv) return { ok: false, error: "Conversation not found.", status: 404 };
  const myMember = isActiveMember(db, conv.id, params.actorId);
  if (!myMember) return { ok: false, error: "Not authorized to view this conversation.", status: 403 };
  const limit = Math.max(1, Math.min(100, params.limit ?? 35));
  const lookup = getUserLookupMap();
  const visible = db.messages.filter(
    (m) => m.conversationId === conv.id && m.seq > myMember.hiddenBeforeSeq && !m.deletedByUserIds.includes(params.actorId)
  ).sort((a, b) => a.seq - b.seq);
  let slice = [];
  let hasMoreOlder = false;
  if (params.aroundSeq && Number.isFinite(params.aroundSeq)) {
    const idx = visible.findIndex((m) => m.seq >= params.aroundSeq);
    const center = idx >= 0 ? idx : Math.max(0, visible.length - 1);
    const half = Math.floor(limit / 2);
    const start = Math.max(0, center - half);
    const end = Math.min(visible.length, start + limit);
    slice = visible.slice(start, end);
    hasMoreOlder = start > 0;
  } else if (params.afterSeq && Number.isFinite(params.afterSeq)) {
    slice = visible.filter((m) => m.seq > params.afterSeq).slice(0, limit);
    hasMoreOlder = slice.length > 0 && visible[0].seq < slice[0].seq;
  } else if (params.beforeSeq && Number.isFinite(params.beforeSeq)) {
    const older = visible.filter((m) => m.seq < params.beforeSeq);
    const start = Math.max(0, older.length - limit);
    slice = older.slice(start);
    hasMoreOlder = start > 0;
  } else {
    const start = Math.max(0, visible.length - limit);
    slice = visible.slice(start);
    hasMoreOlder = start > 0;
  }
  return {
    ok: true,
    messages: slice.map((m) => buildMessageView(db, m, params.actorId, lookup, myMember)),
    hasMoreOlder,
    oldestSeq: slice[0]?.seq ?? null,
    newestSeq: slice[slice.length - 1]?.seq ?? null
  };
}
async function editMessageBody(params) {
  const lookup = getUserLookupMap();
  return mutateMessagingDb((db) => {
    const msg = db.messages.find((m) => m.id === params.messageId);
    if (!msg) return { ok: false, error: "Message not found.", status: 404 };
    const myMember = isActiveMember(db, msg.conversationId, params.actorId);
    if (!myMember) return { ok: false, error: "Forbidden.", status: 403 };
    if (msg.senderId !== params.actorId) {
      return { ok: false, error: "You can only edit your own messages.", status: 403 };
    }
    if (msg.deletedForEveryone || msg.messageType === "system") {
      return { ok: false, error: "This message cannot be edited.", status: 400 };
    }
    if (Date.now() - new Date(msg.createdAt).getTime() > EDIT_WINDOW_MS) {
      return { ok: false, error: "Edit window (15 minutes) has expired.", status: 403 };
    }
    const clean = params.body.replace(/\r\n/g, "\n").trim();
    if (!clean) return { ok: false, error: "Message cannot be empty.", status: 400 };
    if (clean.length > MESSAGE_MAX_LENGTH) {
      return { ok: false, error: `Message cannot exceed ${MESSAGE_MAX_LENGTH} characters.`, status: 400 };
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    msg.body = clean;
    msg.editedAt = nowIso;
    const conv = db.conversations.find((c) => c.id === msg.conversationId);
    if (conv && conv.lastMessageId === msg.id) {
      conv.lastMessagePreview = clean.slice(0, 120);
      conv.updatedAt = nowIso;
    }
    const memberIds = db.members.filter((m) => m.conversationId === msg.conversationId && !m.leftAt).map((m) => m.userId);
    const event = appendRealtimeEvent(db, "message.updated", msg.conversationId, {
      messageId: msg.id,
      editedAt: nowIso
    });
    return {
      ok: true,
      message: buildMessageView(db, msg, params.actorId, lookup, myMember),
      event,
      memberIds
    };
  });
}
async function deleteMessageScope(params) {
  const lookup = getUserLookupMap();
  return mutateMessagingDb((db) => {
    const msg = db.messages.find((m) => m.id === params.messageId);
    if (!msg) return { ok: false, error: "Message not found.", status: 404 };
    const myMember = isActiveMember(db, msg.conversationId, params.actorId);
    if (!myMember) return { ok: false, error: "Forbidden.", status: 403 };
    const memberIds = db.members.filter((m) => m.conversationId === msg.conversationId && !m.leftAt).map((m) => m.userId);
    if (params.scope === "me") {
      if (!msg.deletedByUserIds.includes(params.actorId)) {
        msg.deletedByUserIds.push(params.actorId);
      }
      return {
        ok: true,
        conversationId: msg.conversationId,
        scope: "me",
        memberIds: [params.actorId]
      };
    }
    const isSender = msg.senderId === params.actorId;
    if (msg.messageType === "system") {
      return { ok: false, error: "System events cannot be deleted.", status: 400 };
    }
    if (!isSender || Date.now() - new Date(msg.createdAt).getTime() > DELETE_EVERYONE_WINDOW_MS) {
      return { ok: false, error: "Unable to delete this message for everyone.", status: 403 };
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    msg.deletedForEveryone = true;
    msg.deletedAt = nowIso;
    msg.body = "";
    msg.linkPreview = null;
    for (const attId of msg.attachmentIds) {
      const att = db.attachments.find((a) => a.id === attId);
      if (att) {
        deleteAttachmentBinary(att.storageKey);
        att.storageKey = null;
        att.inlineBase64 = void 0;
        att.processingStatus = "failed";
      }
    }
    msg.attachmentIds = [];
    db.reactions = db.reactions.filter((r) => r.messageId !== msg.id);
    const conv = db.conversations.find((c) => c.id === msg.conversationId);
    if (conv && conv.lastMessageId === msg.id) {
      conv.lastMessagePreview = "Message deleted";
      conv.updatedAt = nowIso;
    }
    const event = appendRealtimeEvent(db, "message.deleted", msg.conversationId, {
      messageId: msg.id,
      scope: "everyone",
      deletedAt: nowIso
    });
    return {
      ok: true,
      conversationId: msg.conversationId,
      scope: "everyone",
      message: buildMessageView(db, msg, params.actorId, lookup, myMember),
      event,
      memberIds
    };
  });
}
async function toggleReactionOnMessage(params) {
  if (!ALLOWED_REACTION_SET.has(params.emoji)) {
    return { ok: false, error: "Emoji reaction is not allowed.", status: 400 };
  }
  return mutateMessagingDb((db) => {
    const msg = db.messages.find((m) => m.id === params.messageId);
    if (!msg || msg.deletedForEveryone) {
      return { ok: false, error: "Message not found.", status: 404 };
    }
    if (!isActiveMember(db, msg.conversationId, params.actorId)) {
      return { ok: false, error: "Forbidden.", status: 403 };
    }
    const idx = db.reactions.findIndex(
      (r) => r.messageId === msg.id && r.userId === params.actorId && r.emoji === params.emoji
    );
    let action = "added";
    if (params.mode === "remove" || params.mode === "toggle" && idx >= 0) {
      if (idx >= 0) db.reactions.splice(idx, 1);
      action = "removed";
    } else if (idx === -1) {
      db.reactions.push({
        messageId: msg.id,
        conversationId: msg.conversationId,
        userId: params.actorId,
        emoji: params.emoji,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      action = "added";
    }
    const memberIds = db.members.filter((m) => m.conversationId === msg.conversationId && !m.leftAt).map((m) => m.userId);
    const reactions = buildReactionsSummary(db, msg.id, params.actorId);
    const event = appendRealtimeEvent(
      db,
      action === "added" ? "message.reaction_added" : "message.reaction_removed",
      msg.conversationId,
      {
        messageId: msg.id,
        userId: params.actorId,
        emoji: params.emoji
      }
    );
    return {
      ok: true,
      conversationId: msg.conversationId,
      action,
      reactions,
      event,
      memberIds
    };
  });
}
async function markConversationRead(params) {
  return mutateMessagingDb((db) => {
    const myMember = isActiveMember(db, params.conversationId, params.actorId);
    if (!myMember) return { ok: false, error: "Forbidden.", status: 403 };
    const conv = db.conversations.find((c) => c.id === params.conversationId);
    if (!conv) return { ok: false, error: "Conversation not found.", status: 404 };
    let targetMsg;
    if (params.lastReadMessageId) {
      targetMsg = db.messages.find(
        (m) => m.id === params.lastReadMessageId && m.conversationId === conv.id
      );
    }
    const targetSeq = targetMsg ? Math.max(myMember.lastReadSeq, targetMsg.seq) : Math.max(myMember.lastReadSeq, conv.lastSeq);
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    myMember.lastReadSeq = targetSeq;
    myMember.lastReadMessageId = targetMsg?.id ?? conv.lastMessageId;
    myMember.lastReadAt = nowIso;
    myMember.markedUnread = false;
    for (const n of db.notifications) {
      if (n.userId === params.actorId && n.conversationId === conv.id && !n.readAt) {
        n.readAt = nowIso;
      }
    }
    const prefs = getUserPreferences(db, params.actorId);
    const memberIds = db.members.filter((m) => m.conversationId === conv.id && !m.leftAt).map((m) => m.userId);
    if (prefs.readReceiptsEnabled && targetMsg) {
      const rr = db.readReceipts.find(
        (r) => r.messageId === targetMsg.id && r.userId === params.actorId
      );
      if (rr) {
        rr.readAt = nowIso;
        rr.deliveredAt = rr.deliveredAt ?? nowIso;
      } else {
        db.readReceipts.push({
          messageId: targetMsg.id,
          conversationId: conv.id,
          userId: params.actorId,
          deliveredAt: nowIso,
          readAt: nowIso
        });
      }
      const event = appendRealtimeEvent(db, "message.read", conv.id, {
        conversationId: conv.id,
        userId: params.actorId,
        lastReadMessageId: targetMsg.id,
        lastReadSeq: targetSeq,
        readAt: nowIso
      });
      return {
        ok: true,
        lastReadSeq: targetSeq,
        lastReadMessageId: targetMsg.id,
        broadcastReceipt: true,
        event,
        memberIds
      };
    }
    return {
      ok: true,
      lastReadSeq: targetSeq,
      lastReadMessageId: myMember.lastReadMessageId,
      broadcastReceipt: false,
      memberIds: [params.actorId]
    };
  });
}
async function updateConversationOrMember(params) {
  const lookup = getUserLookupMap();
  const profilesDb = readProfilesDb();
  return mutateMessagingDb((db) => {
    const conv = db.conversations.find((c) => c.id === params.conversationId);
    if (!conv) return { ok: false, error: "Conversation not found.", status: 404 };
    const myMember = isActiveMember(db, conv.id, params.actorId);
    if (!myMember) return { ok: false, error: "Forbidden.", status: 403 };
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    let groupMetaChanged = false;
    if (params.title !== void 0 || params.description !== void 0 || params.avatarUrl !== void 0 || params.inviteEnabled !== void 0 || params.rotateInviteCode) {
      if (conv.type !== "group") {
        return { ok: false, error: "Group settings only apply to group conversations.", status: 400 };
      }
      if (myMember.role !== "owner" && myMember.role !== "admin") {
        return { ok: false, error: "Only group owners and admins can edit group details.", status: 403 };
      }
      if (typeof params.title === "string") {
        const cleanTitle = sanitizePlainText(params.title, 80);
        if (cleanTitle.length >= 2) {
          conv.title = cleanTitle;
          groupMetaChanged = true;
        }
      }
      if (typeof params.description === "string") {
        conv.description = sanitizePlainText(params.description, 300);
        groupMetaChanged = true;
      }
      if (params.avatarUrl === null) {
        conv.avatarUrl = null;
        groupMetaChanged = true;
      } else if (typeof params.avatarUrl === "string") {
        conv.avatarUrl = sanitizeMediaOrHttpUrl(params.avatarUrl) || null;
        groupMetaChanged = true;
      }
      if (typeof params.inviteEnabled === "boolean") {
        conv.inviteEnabled = params.inviteEnabled;
        if (params.inviteEnabled && !conv.inviteCode) {
          conv.inviteCode = crypto9.randomBytes(6).toString("base64url");
        }
        groupMetaChanged = true;
      }
      if (params.rotateInviteCode && conv.inviteEnabled) {
        conv.inviteCode = crypto9.randomBytes(6).toString("base64url");
        groupMetaChanged = true;
      }
      conv.updatedAt = nowIso;
    }
    if (typeof params.pinned === "boolean") {
      myMember.pinnedAt = params.pinned ? nowIso : null;
    }
    if (typeof params.archived === "boolean") {
      myMember.archivedAt = params.archived ? nowIso : null;
      if (params.archived) myMember.pinnedAt = null;
    }
    if (typeof params.markedUnread === "boolean") {
      myMember.markedUnread = params.markedUnread;
    }
    if (params.notificationLevel && ["all", "mentions", "mute"].includes(params.notificationLevel)) {
      myMember.notificationLevel = params.notificationLevel;
    }
    if (typeof params.muted === "boolean") {
      myMember.mutedUntil = params.muted ? new Date(Date.now() + 365 * 864e5).toISOString() : null;
      myMember.notificationLevel = params.muted ? "mute" : "all";
    } else if (params.mutedUntil !== void 0) {
      myMember.mutedUntil = params.mutedUntil;
    }
    if (params.deleteLocally) {
      myMember.hiddenBeforeSeq = conv.lastSeq;
      myMember.deletedLocally = true;
      myMember.pinnedAt = null;
      myMember.archivedAt = null;
      myMember.markedUnread = false;
      return {
        ok: true,
        conversation: null,
        memberIds: [params.actorId]
      };
    }
    const memberIds = db.members.filter((m) => m.conversationId === conv.id && !m.leftAt).map((m) => m.userId);
    const event = groupMetaChanged ? appendRealtimeEvent(db, "conversation.updated", conv.id, {
      conversationId: conv.id,
      title: conv.title
    }) : void 0;
    return {
      ok: true,
      conversation: buildConversationView(db, conv, params.actorId, lookup, profilesDb),
      event,
      memberIds
    };
  });
}
async function addGroupMembers(params) {
  const lookup = getUserLookupMap();
  const profilesDb = readProfilesDb();
  return mutateMessagingDb((db) => {
    const conv = db.conversations.find((c) => c.id === params.conversationId);
    if (!conv || conv.type !== "group") {
      return { ok: false, error: "Group conversation not found.", status: 404 };
    }
    const myMember = isActiveMember(db, conv.id, params.actorId);
    if (!myMember || myMember.role !== "owner" && myMember.role !== "admin") {
      return { ok: false, error: "Only group owners and admins can add members.", status: 403 };
    }
    const currentActive = db.members.filter((m) => m.conversationId === conv.id && !m.leftAt);
    const remainingSlots = Math.max(0, MAX_GROUP_MEMBERS - currentActive.length);
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const addedNames = [];
    for (const uid of params.userIds.slice(0, remainingSlots)) {
      if (!lookup.has(uid)) continue;
      const blocks = isBlockedBetween(profilesDb, params.actorId, uid);
      if (blocks.aBlockedB || blocks.bBlockedA) continue;
      const existing = db.members.find((m) => m.conversationId === conv.id && m.userId === uid);
      if (existing && !existing.leftAt) continue;
      if (existing) {
        existing.leftAt = null;
        existing.joinedAt = nowIso;
        existing.role = "member";
        existing.deletedLocally = false;
      } else {
        db.members.push({
          conversationId: conv.id,
          userId: uid,
          role: "member",
          joinedAt: nowIso,
          leftAt: null,
          mutedUntil: null,
          pinnedAt: null,
          archivedAt: null,
          markedUnread: false,
          hiddenBeforeSeq: Math.max(0, conv.lastSeq - 1),
          deletedLocally: false,
          lastReadMessageId: null,
          lastReadSeq: conv.lastSeq,
          lastReadAt: null,
          notificationLevel: "all"
        });
      }
      addedNames.push(lookup.get(uid)?.displayName || "A member");
    }
    if (addedNames.length > 0) {
      createSystemMessageInDb(
        db,
        conv,
        params.actorId,
        `${addedNames.join(", ")} joined the group`
      );
    }
    const memberIds = db.members.filter((m) => m.conversationId === conv.id && !m.leftAt).map((m) => m.userId);
    const event = appendRealtimeEvent(db, "conversation.member_added", conv.id, {
      conversationId: conv.id,
      addedCount: addedNames.length
    });
    return {
      ok: true,
      conversation: buildConversationView(db, conv, params.actorId, lookup, profilesDb),
      event,
      memberIds
    };
  });
}
async function updateGroupMemberRole(params) {
  const lookup = getUserLookupMap();
  const profilesDb = readProfilesDb();
  return mutateMessagingDb((db) => {
    const conv = db.conversations.find((c) => c.id === params.conversationId);
    if (!conv || conv.type !== "group") {
      return { ok: false, error: "Group conversation not found.", status: 404 };
    }
    const myMember = isActiveMember(db, conv.id, params.actorId);
    if (!myMember || myMember.role !== "owner") {
      return { ok: false, error: "Only the group owner can update member roles.", status: 403 };
    }
    if (params.role === "owner") {
      return { ok: false, error: "Ownership transfer is not enabled via role update.", status: 400 };
    }
    const target = isActiveMember(db, conv.id, params.targetUserId);
    if (!target || target.userId === params.actorId) {
      return { ok: false, error: "Target member not found.", status: 404 };
    }
    target.role = params.role;
    conv.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    const memberIds = db.members.filter((m) => m.conversationId === conv.id && !m.leftAt).map((m) => m.userId);
    const event = appendRealtimeEvent(db, "conversation.updated", conv.id, {
      conversationId: conv.id,
      targetUserId: target.userId,
      role: target.role
    });
    return {
      ok: true,
      conversation: buildConversationView(db, conv, params.actorId, lookup, profilesDb),
      event,
      memberIds
    };
  });
}
async function removeOrLeaveGroupMember(params) {
  const lookup = getUserLookupMap();
  return mutateMessagingDb((db) => {
    const conv = db.conversations.find((c) => c.id === params.conversationId);
    if (!conv || conv.type !== "group") {
      return { ok: false, error: "Group conversation not found.", status: 404 };
    }
    const myMember = isActiveMember(db, conv.id, params.actorId);
    if (!myMember) return { ok: false, error: "Forbidden.", status: 403 };
    const target = isActiveMember(db, conv.id, params.targetUserId);
    if (!target) return { ok: false, error: "Member not found.", status: 404 };
    const isSelf = params.targetUserId === params.actorId;
    if (!isSelf) {
      if (myMember.role === "member") {
        return { ok: false, error: "Only owners and admins can remove members.", status: 403 };
      }
      if (target.role === "owner" || myMember.role === "admin" && target.role === "admin") {
        return { ok: false, error: "You cannot remove this member.", status: 403 };
      }
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    target.leftAt = nowIso;
    const remaining = db.members.filter((m) => m.conversationId === conv.id && !m.leftAt);
    if (isSelf && target.role === "owner" && remaining.length > 0) {
      const nextAdmin = remaining.find((m) => m.role === "admin") ?? remaining[0];
      nextAdmin.role = "owner";
    }
    const targetName = lookup.get(target.userId)?.displayName || "A member";
    createSystemMessageInDb(
      db,
      conv,
      params.actorId,
      isSelf ? `${targetName} left the group` : `${targetName} was removed from the group`
    );
    const notifyIds = Array.from(/* @__PURE__ */ new Set([...remaining.map((m) => m.userId), target.userId]));
    const event = appendRealtimeEvent(db, "conversation.member_removed", conv.id, {
      conversationId: conv.id,
      removedUserId: target.userId
    });
    return {
      ok: true,
      leftSelf: isSelf,
      event,
      memberIds: notifyIds
    };
  });
}
async function joinGroupByInviteCode(params) {
  const cleanCode = params.inviteCode.trim();
  const lookup = getUserLookupMap();
  const profilesDb = readProfilesDb();
  return mutateMessagingDb((db) => {
    const conv = db.conversations.find(
      (c) => c.type === "group" && c.inviteEnabled && c.inviteCode && c.inviteCode === cleanCode
    );
    if (!conv) {
      return { ok: false, error: "Invite link is invalid or disabled.", status: 404 };
    }
    const existing = db.members.find((m) => m.conversationId === conv.id && m.userId === params.actorId);
    const activeCount = db.members.filter((m) => m.conversationId === conv.id && !m.leftAt).length;
    if (!existing && activeCount >= MAX_GROUP_MEMBERS) {
      return { ok: false, error: "This group has reached its maximum size.", status: 400 };
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    if (existing) {
      existing.leftAt = null;
      existing.deletedLocally = false;
    } else {
      db.members.push({
        conversationId: conv.id,
        userId: params.actorId,
        role: "member",
        joinedAt: nowIso,
        leftAt: null,
        mutedUntil: null,
        pinnedAt: null,
        archivedAt: null,
        markedUnread: false,
        hiddenBeforeSeq: Math.max(0, conv.lastSeq - 1),
        deletedLocally: false,
        lastReadMessageId: null,
        lastReadSeq: conv.lastSeq,
        lastReadAt: null,
        notificationLevel: "all"
      });
      createSystemMessageInDb(
        db,
        conv,
        params.actorId,
        `${lookup.get(params.actorId)?.displayName || "A member"} joined via invite link`
      );
    }
    const memberIds = db.members.filter((m) => m.conversationId === conv.id && !m.leftAt).map((m) => m.userId);
    const event = appendRealtimeEvent(db, "conversation.member_added", conv.id, {
      conversationId: conv.id,
      userId: params.actorId
    });
    return {
      ok: true,
      conversation: buildConversationView(db, conv, params.actorId, lookup, profilesDb),
      event,
      memberIds
    };
  });
}
function searchMessagesForUser(params) {
  const q = params.query.trim().toLowerCase();
  if (!q) return { results: [], hasMore: false };
  const db = readMessagingDb();
  const lookup = getUserLookupMap();
  const limit = Math.max(1, Math.min(50, params.limit ?? 25));
  const offset = Math.max(0, params.offset ?? 0);
  const authorizedMembers = db.members.filter(
    (m) => m.userId === params.actorId && !m.leftAt && (!params.conversationId || m.conversationId === params.conversationId)
  );
  const memberByConv = /* @__PURE__ */ new Map();
  for (const m of authorizedMembers) memberByConv.set(m.conversationId, m);
  const matches = [];
  for (let i = db.messages.length - 1; i >= 0; i -= 1) {
    const msg = db.messages[i];
    const mem = memberByConv.get(msg.conversationId);
    if (!mem) continue;
    if (msg.deletedForEveryone || msg.seq <= mem.hiddenBeforeSeq) continue;
    if (msg.deletedByUserIds.includes(params.actorId)) continue;
    if (!msg.body || !msg.body.toLowerCase().includes(q)) continue;
    const conv = db.conversations.find((c) => c.id === msg.conversationId);
    if (!conv) continue;
    const sender = lookup.get(msg.senderId);
    let convTitle = conv.title || "Group Chat";
    if (conv.type === "direct") {
      const peer = db.members.find((m) => m.conversationId === conv.id && m.userId !== params.actorId);
      convTitle = peer && lookup.get(peer.userId)?.displayName || "Direct Message";
    }
    matches.push({
      messageId: msg.id,
      conversationId: conv.id,
      conversationTitle: convTitle,
      conversationType: conv.type,
      senderId: msg.senderId,
      senderName: sender?.displayName || "User",
      senderUsername: sender?.username || "",
      body: msg.body,
      createdAt: msg.createdAt,
      seq: msg.seq
    });
  }
  const sliced = matches.slice(offset, offset + limit);
  return {
    results: sliced,
    hasMore: offset + sliced.length < matches.length
  };
}
function getAuthorizedEventsSince(userId, sinceSeq) {
  const db = readMessagingDb();
  const allowedConvIds = new Set(listActiveConversationIdsForUser(db, userId));
  const events = db.realtimeEvents.filter(
    (e) => e.eventSeq > sinceSeq && allowedConvIds.has(e.conversationId)
  );
  return { events, latestSeq: db.eventSeq };
}

// server/messaging/push.ts
var IS_SERVERLESS5 = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
var VAPID_FILE = path6.resolve(process.cwd(), "data", "vapid.json");
var cachedVapid = void 0;
var configured = false;
function resolveVapidConfig() {
  if (cachedVapid !== void 0) return cachedVapid;
  const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim() || "mailto:noreply@tressle.app";
  if (envPub && envPriv) {
    cachedVapid = { publicKey: envPub, privateKey: envPriv, subject, source: "env" };
  } else if (!IS_SERVERLESS5) {
    try {
      if (fs6.existsSync(VAPID_FILE)) {
        const parsed = JSON.parse(fs6.readFileSync(VAPID_FILE, "utf8"));
        if (parsed.publicKey && parsed.privateKey) {
          cachedVapid = {
            publicKey: parsed.publicKey,
            privateKey: parsed.privateKey,
            subject,
            source: "local-file"
          };
        }
      }
      if (!cachedVapid) {
        const keys = generateVAPIDKeys();
        const dir = path6.dirname(VAPID_FILE);
        if (!fs6.existsSync(dir)) fs6.mkdirSync(dir, { recursive: true });
        fs6.writeFileSync(
          VAPID_FILE,
          JSON.stringify({ publicKey: keys.publicKey, privateKey: keys.privateKey }, null, 2),
          { encoding: "utf8", mode: 384 }
        );
        cachedVapid = {
          publicKey: keys.publicKey,
          privateKey: keys.privateKey,
          subject,
          source: "local-file"
        };
      }
    } catch {
      cachedVapid = null;
    }
  } else {
    cachedVapid = null;
  }
  if (cachedVapid && !configured) {
    try {
      setVapidDetails(cachedVapid.subject, cachedVapid.publicKey, cachedVapid.privateKey);
      configured = true;
    } catch {
      cachedVapid = null;
    }
  }
  return cachedVapid;
}
function getWebPushStatus() {
  const cfg = resolveVapidConfig();
  return {
    configured: Boolean(cfg),
    publicKey: cfg?.publicKey ?? null,
    source: cfg?.source ?? "none"
  };
}
async function saveUserPushSubscription(params) {
  try {
    const parsedUrl = new URL(params.endpoint);
    if (parsedUrl.protocol !== "https:") {
      return { ok: false, error: "Push endpoint must use HTTPS." };
    }
  } catch {
    return { ok: false, error: "Invalid push endpoint URL." };
  }
  if (!params.p256dh || !params.auth) {
    return { ok: false, error: "Missing push encryption keys." };
  }
  await mutateMessagingDb((db) => {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const existing = db.pushSubscriptions.find(
      (s) => s.userId === params.userId && s.endpoint === params.endpoint
    );
    if (existing) {
      existing.p256dh = params.p256dh;
      existing.auth = params.auth;
      existing.userAgent = params.userAgent.slice(0, 200);
      existing.updatedAt = nowIso;
    } else {
      db.pushSubscriptions.push({
        id: `psub-${crypto10.randomUUID()}`,
        userId: params.userId,
        endpoint: params.endpoint,
        p256dh: params.p256dh,
        auth: params.auth,
        userAgent: params.userAgent.slice(0, 200),
        createdAt: nowIso,
        updatedAt: nowIso
      });
    }
    const userSubs = db.pushSubscriptions.filter((s) => s.userId === params.userId);
    if (userSubs.length > 10) {
      const oldestIds = new Set(
        userSubs.sort((a, b) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()).slice(0, userSubs.length - 10).map((s) => s.id)
      );
      db.pushSubscriptions = db.pushSubscriptions.filter((s) => !oldestIds.has(s.id));
    }
  });
  return { ok: true };
}
async function removeUserPushSubscription(userId, endpoint) {
  await mutateMessagingDb((db) => {
    db.pushSubscriptions = db.pushSubscriptions.filter((s) => {
      if (s.userId !== userId) return true;
      if (!endpoint) return false;
      return s.endpoint !== endpoint;
    });
  });
}
function countUserPushSubscriptions(userId) {
  const db = readMessagingDb();
  return db.pushSubscriptions.filter((s) => s.userId === userId).length;
}
async function dispatchWebPushToUser(userId, payload) {
  const cfg = resolveVapidConfig();
  if (!cfg) return;
  const db = readMessagingDb();
  const subs = db.pushSubscriptions.filter((s) => s.userId === userId);
  if (subs.length === 0) return;
  const jsonPayload = JSON.stringify({
    title: payload.title.slice(0, 100),
    body: payload.body.slice(0, 180),
    url: payload.url.startsWith("/") ? payload.url : "/messages",
    tag: payload.tag || "tressle-msg",
    icon: "/assets/tressle-app-icon-192.png?v=2",
    badge: "/assets/tressle-favicon.png?v=2"
  });
  const expiredEndpoints = [];
  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth }
          },
          jsonPayload,
          { TTL: 60 * 60 * 12 }
        );
      } catch (err) {
        const statusCode = err?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          expiredEndpoints.push(sub.endpoint);
        }
      }
    })
  );
  if (expiredEndpoints.length > 0) {
    const expiredSet = new Set(expiredEndpoints);
    await mutateMessagingDb((mDb) => {
      mDb.pushSubscriptions = mDb.pushSubscriptions.filter(
        (s) => !(s.userId === userId && expiredSet.has(s.endpoint))
      );
    });
  }
}

// server/messaging/routes.ts
var broadcaster = null;
function registerMessagingBroadcaster(b) {
  broadcaster = b;
}
function requireAuth(req, res) {
  try {
    const resolved = resolveAuthenticatedSession(req);
    if (!resolved) {
      res.status(401).json({ error: "Sign in to access Tressle Messaging." });
      return null;
    }
    return { userId: resolved.user.id, username: resolved.user.username };
  } catch {
    res.status(401).json({ error: "Authentication required." });
    return null;
  }
}
function mountMessagingRoutes(app2) {
  const router = express2.Router();
  router.use((req, res, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      if (!isValidCsrfRequest(req)) {
        res.status(403).json({ error: "Invalid request origin." });
        return;
      }
    }
    next();
  });
  router.get("/users", (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const q = typeof req.query.q === "string" ? req.query.q.slice(0, 80) : "";
    const users = searchDirectoryUsers(auth.userId, q, 25);
    res.json({ users });
  });
  router.get("/conversations", (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const filterRaw = typeof req.query.filter === "string" ? req.query.filter : "all";
    const filter = ["all", "unread", "pinned", "archived"].includes(filterRaw) ? filterRaw : "all";
    const q = typeof req.query.q === "string" ? req.query.q.slice(0, 80) : "";
    const limit = Number(req.query.limit) || 50;
    const offset = Number(req.query.offset) || 0;
    const result = listConversationsForUser(auth.userId, { filter, q, limit, offset });
    res.json(result);
  });
  router.post("/conversations", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const rl = await consumeRateLimit(`msg-conv:${auth.userId}`, 30, 60);
    if (!rl.allowed) {
      res.status(429).json({ error: `Slow down. Retry in ${rl.retryAfterSeconds}s.` });
      return;
    }
    const schema = z2.object({
      type: z2.enum(["direct", "group"]).default("direct"),
      participantIds: z2.array(z2.string().min(1).max(128)).max(50).optional(),
      participantUsername: z2.string().min(1).max(60).optional(),
      title: z2.string().max(80).optional(),
      description: z2.string().max(300).optional(),
      avatarUrl: z2.string().max(2048).nullable().optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid conversation request." });
      return;
    }
    const outcome = await createOrGetConversation({
      actorId: auth.userId,
      ...parsed.data
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (outcome.created && outcome.event && broadcaster) {
      broadcaster.emitMessagingEvent(outcome.memberIds, outcome.event);
    }
    res.status(outcome.created ? 201 : 200).json({
      conversation: outcome.conversation,
      created: outcome.created
    });
  });
  router.post("/conversations/join", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const inviteCode = typeof req.body?.inviteCode === "string" ? req.body.inviteCode.trim() : "";
    if (!inviteCode || inviteCode.length < 4) {
      res.status(400).json({ error: "Invalid invite code." });
      return;
    }
    const outcome = await joinGroupByInviteCode({ actorId: auth.userId, inviteCode });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    res.json({ conversation: outcome.conversation });
  });
  router.get("/conversations/:id", (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const db = readMessagingDb();
    const conv = db.conversations.find((c) => c.id === req.params.id);
    if (!conv) {
      res.status(404).json({ error: "Conversation not found." });
      return;
    }
    const view = buildConversationView(db, conv, auth.userId, void 0, readProfilesDb());
    if (!view) {
      res.status(403).json({ error: "Not authorized to view this conversation." });
      return;
    }
    res.json({ conversation: view });
  });
  router.patch("/conversations/:id", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const body = req.body ?? {};
    const outcome = await updateConversationOrMember({
      actorId: auth.userId,
      conversationId: req.params.id,
      title: typeof body.title === "string" ? body.title : void 0,
      description: typeof body.description === "string" ? body.description : void 0,
      avatarUrl: body.avatarUrl === null || typeof body.avatarUrl === "string" ? body.avatarUrl : void 0,
      inviteEnabled: typeof body.inviteEnabled === "boolean" ? body.inviteEnabled : void 0,
      rotateInviteCode: Boolean(body.rotateInviteCode),
      pinned: typeof body.pinned === "boolean" ? body.pinned : void 0,
      muted: typeof body.muted === "boolean" ? body.muted : void 0,
      mutedUntil: body.mutedUntil === null || typeof body.mutedUntil === "string" ? body.mutedUntil : void 0,
      archived: typeof body.archived === "boolean" ? body.archived : void 0,
      markedUnread: typeof body.markedUnread === "boolean" ? body.markedUnread : void 0,
      notificationLevel: typeof body.notificationLevel === "string" && ["all", "mentions", "mute"].includes(body.notificationLevel) ? body.notificationLevel : void 0,
      deleteLocally: Boolean(body.deleteLocally)
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (outcome.event) {
      broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    }
    res.json({ conversation: outcome.conversation, deletedLocally: Boolean(body.deleteLocally) });
  });
  router.post("/conversations/:id/members", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const userIds = Array.isArray(req.body?.userIds) ? req.body.userIds.filter((x) => typeof x === "string") : [];
    if (userIds.length === 0) {
      res.status(400).json({ error: "Select at least one member to add." });
      return;
    }
    const outcome = await addGroupMembers({
      actorId: auth.userId,
      conversationId: req.params.id,
      userIds
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    res.json({ conversation: outcome.conversation });
  });
  router.patch("/conversations/:id/members/:targetUserId", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const role = req.body?.role;
    if (role !== "admin" && role !== "member") {
      res.status(400).json({ error: "Role must be admin or member." });
      return;
    }
    const outcome = await updateGroupMemberRole({
      actorId: auth.userId,
      conversationId: req.params.id,
      targetUserId: req.params.targetUserId,
      role
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    res.json({ conversation: outcome.conversation });
  });
  router.delete("/conversations/:id/members/:targetUserId", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const targetId = req.params.targetUserId === "me" ? auth.userId : req.params.targetUserId;
    const outcome = await removeOrLeaveGroupMember({
      actorId: auth.userId,
      conversationId: req.params.id,
      targetUserId: targetId
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    res.json({ ok: true, leftSelf: outcome.leftSelf });
  });
  router.get("/conversations/:id/messages", (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const beforeSeq = req.query.before ? Number(req.query.before) : null;
    const afterSeq = req.query.after ? Number(req.query.after) : null;
    const aroundSeq = req.query.around ? Number(req.query.around) : null;
    const limit = req.query.limit ? Number(req.query.limit) : 35;
    const result = listMessagesForConversation({
      actorId: auth.userId,
      conversationId: req.params.id,
      beforeSeq,
      afterSeq,
      aroundSeq,
      limit
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  });
  router.post("/conversations/:id/messages", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const rl = await consumeRateLimit(`msg-send:${auth.userId}`, 60, 60);
    if (!rl.allowed) {
      res.status(429).json({ error: `Rate limit reached. Try again in ${rl.retryAfterSeconds}s.` });
      return;
    }
    const body = req.body ?? {};
    const outcome = await sendMessageInConversation({
      actorId: auth.userId,
      conversationId: req.params.id,
      body: typeof body.body === "string" ? body.body : "",
      messageType: body.messageType === "collab_invite" ? "collab_invite" : "text",
      replyToMessageId: typeof body.replyToMessageId === "string" ? body.replyToMessageId : null,
      forwardedFromMessageId: typeof body.forwardedFromMessageId === "string" ? body.forwardedFromMessageId : null,
      attachmentIds: Array.isArray(body.attachmentIds) ? body.attachmentIds.filter((x) => typeof x === "string") : [],
      clientIdempotencyKey: typeof body.clientIdempotencyKey === "string" && body.clientIdempotencyKey.trim().length >= 4 ? body.clientIdempotencyKey.trim() : crypto11.randomUUID()
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (!outcome.duplicate) {
      broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
      for (const notif of outcome.notifications) {
        broadcaster?.emitNotification(notif.userId, notif);
        void dispatchWebPushToUser(notif.userId, {
          title: notif.title,
          body: notif.preview,
          url: `/messages/${encodeURIComponent(req.params.id)}`,
          tag: `tressle-conv-${req.params.id}`
        }).catch(() => void 0);
      }
      const firstUrl = extractFirstHttpUrl(outcome.rawMessage.body);
      if (firstUrl) {
        void fetchWebsiteMetadata(firstUrl).then(async (metaRes) => {
          if (!metaRes.ok) return;
          if (!metaRes.meta.title && !metaRes.meta.description) return;
          const updated = await attachLinkPreviewIfAvailable(
            req.params.id,
            outcome.rawMessage.id,
            {
              url: firstUrl,
              title: metaRes.meta.title,
              description: metaRes.meta.description,
              siteName: metaRes.meta.siteName,
              imageUrl: metaRes.meta.imageUrl
            }
          );
          if (updated.ok && updated.event) {
            broadcaster?.emitMessagingEvent(updated.memberIds, updated.event);
          }
        }).catch(() => void 0);
      }
    }
    res.status(outcome.duplicate ? 200 : 201).json({
      message: outcome.message,
      duplicate: outcome.duplicate
    });
  });
  router.patch("/messages/:messageId", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const bodyText = typeof req.body?.body === "string" ? req.body.body : "";
    const outcome = await editMessageBody({
      actorId: auth.userId,
      messageId: req.params.messageId,
      body: bodyText
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    res.json({ message: outcome.message });
  });
  router.delete("/messages/:messageId", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const scope = req.query.scope === "everyone" || req.body?.scope === "everyone" ? "everyone" : "me";
    const outcome = await deleteMessageScope({
      actorId: auth.userId,
      messageId: req.params.messageId,
      scope
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (outcome.event) {
      broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    }
    res.json({ ok: true, scope: outcome.scope, message: outcome.message ?? null });
  });
  router.post("/messages/:messageId/reactions", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const emoji = typeof req.body?.emoji === "string" ? req.body.emoji.trim() : "";
    const outcome = await toggleReactionOnMessage({
      actorId: auth.userId,
      messageId: req.params.messageId,
      emoji,
      mode: "toggle"
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    res.json({ action: outcome.action, reactions: outcome.reactions });
  });
  router.delete("/messages/:messageId/reactions/:emoji", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const emoji = decodeURIComponent(req.params.emoji);
    const outcome = await toggleReactionOnMessage({
      actorId: auth.userId,
      messageId: req.params.messageId,
      emoji,
      mode: "remove"
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    res.json({ action: outcome.action, reactions: outcome.reactions });
  });
  router.post("/conversations/:id/read", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const lastReadMessageId = typeof req.body?.lastReadMessageId === "string" ? req.body.lastReadMessageId : void 0;
    const outcome = await markConversationRead({
      actorId: auth.userId,
      conversationId: req.params.id,
      lastReadMessageId
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (outcome.broadcastReceipt && outcome.event) {
      broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    }
    res.json({
      ok: true,
      lastReadSeq: outcome.lastReadSeq,
      lastReadMessageId: outcome.lastReadMessageId
    });
  });
  router.post("/attachments/upload-intent", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const rl = await consumeRateLimit(`msg-att:${auth.userId}`, 30, 60);
    if (!rl.allowed) {
      res.status(429).json({ error: `Too many uploads. Wait ${rl.retryAfterSeconds}s.` });
      return;
    }
    const conversationId = typeof req.body?.conversationId === "string" ? req.body.conversationId : "";
    const originalName = sanitizeOriginalFileName(req.body?.fileName);
    const dbSnap = readMessagingDb();
    if (!isActiveMember(dbSnap, conversationId, auth.userId)) {
      res.status(403).json({ error: "Not authorized to upload to this conversation." });
      return;
    }
    const attId = `att-${crypto11.randomUUID()}`;
    const uploadToken = createUploadToken();
    await mutateMessagingDb((db) => {
      db.attachments.push({
        id: attId,
        conversationId,
        messageId: null,
        uploaderId: auth.userId,
        uploadToken,
        mediaType: "file",
        mimeType: "application/octet-stream",
        originalName,
        byteSize: 0,
        storageKey: null,
        processingStatus: "pending",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    });
    res.status(201).json({
      attachmentId: attId,
      uploadToken,
      uploadUrl: `/api/messaging/attachments/${encodeURIComponent(attId)}/complete`
    });
  });
  router.post("/attachments/:id/complete", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const attId = req.params.id;
    const uploadToken = typeof req.body?.uploadToken === "string" ? req.body.uploadToken : "";
    const dataUrl = req.body?.dataUrl ?? req.body?.contentBase64;
    const snap = readMessagingDb();
    const existing = snap.attachments.find((a) => a.id === attId);
    if (!existing) {
      res.status(404).json({ error: "Attachment intent not found." });
      return;
    }
    if (existing.uploaderId !== auth.userId || !isActiveMember(snap, existing.conversationId, auth.userId)) {
      res.status(403).json({ error: "Forbidden." });
      return;
    }
    if (!uploadToken || uploadToken !== existing.uploadToken) {
      res.status(403).json({ error: "Invalid upload token." });
      return;
    }
    const verifiedRes = parseAndVerifyAttachmentPayload(dataUrl, existing.originalName);
    if (!verifiedRes.ok) {
      await mutateMessagingDb((db) => {
        const rec = db.attachments.find((a) => a.id === attId);
        if (rec) rec.processingStatus = "failed";
      });
      res.status(400).json({ error: verifiedRes.error });
      return;
    }
    const { verified } = verifiedRes;
    const written = writeAttachmentBinary(attId, verified.ext, verified.buffer);
    const outcome = await mutateMessagingDb((db) => {
      const rec = db.attachments.find((a) => a.id === attId);
      if (!rec) return null;
      rec.mediaType = verified.mediaType;
      rec.mimeType = verified.mimeType;
      rec.byteSize = verified.byteSize;
      rec.width = verified.width;
      rec.height = verified.height;
      rec.storageKey = written.storageKey;
      rec.inlineBase64 = written.inlineBase64;
      rec.processingStatus = "ready";
      const memberIds = db.members.filter((m) => m.conversationId === rec.conversationId && !m.leftAt).map((m) => m.userId);
      const event = appendRealtimeEvent(db, "attachment.ready", rec.conversationId, {
        attachmentId: rec.id,
        mediaType: rec.mediaType
      });
      return { attachment: toAttachmentRecord(rec), memberIds, event };
    });
    if (!outcome) {
      res.status(404).json({ error: "Attachment not found." });
      return;
    }
    broadcaster?.emitMessagingEvent(outcome.memberIds, outcome.event);
    res.json({ attachment: outcome.attachment });
  });
  router.get("/attachments/:id/content", (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const db = readMessagingDb();
    const att = db.attachments.find((a) => a.id === req.params.id);
    if (!att || att.processingStatus !== "ready") {
      res.status(404).json({ error: "Attachment not found." });
      return;
    }
    if (!isActiveMember(db, att.conversationId, auth.userId)) {
      res.status(403).json({ error: "Not authorized to access this attachment." });
      return;
    }
    if (att.messageId) {
      const msg = db.messages.find((m) => m.id === att.messageId);
      if (!msg || msg.deletedForEveryone) {
        res.status(404).json({ error: "Attachment has been removed." });
        return;
      }
    }
    const buf = readAttachmentBinary(att.storageKey, att.inlineBase64);
    if (!buf) {
      res.status(404).json({ error: "Attachment binary unavailable." });
      return;
    }
    res.setHeader("Content-Type", att.mimeType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", computeContentDisposition(att.mimeType, att.originalName));
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.send(buf);
  });
  router.get("/search", (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const q = typeof req.query.q === "string" ? req.query.q.slice(0, 100) : "";
    const conversationId = typeof req.query.conversationId === "string" ? req.query.conversationId.trim() : void 0;
    const limit = Number(req.query.limit) || 25;
    const offset = Number(req.query.offset) || 0;
    const out = searchMessagesForUser({
      actorId: auth.userId,
      query: q,
      conversationId: conversationId || void 0,
      limit,
      offset
    });
    res.json(out);
  });
  router.get("/preferences", (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const db = readMessagingDb();
    res.json({ preferences: getUserPreferences(db, auth.userId) });
  });
  router.patch("/preferences", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const body = req.body ?? {};
    const hhmmRe = /^\d{2}:\d{2}$/;
    const preferences = await mutateMessagingDb((db) => {
      const current = getUserPreferences(db, auth.userId);
      const next = {
        ...current,
        userId: auth.userId,
        readReceiptsEnabled: typeof body.readReceiptsEnabled === "boolean" ? body.readReceiptsEnabled : current.readReceiptsEnabled,
        presenceEnabled: typeof body.presenceEnabled === "boolean" ? body.presenceEnabled : current.presenceEnabled,
        previewEnabled: typeof body.previewEnabled === "boolean" ? body.previewEnabled : current.previewEnabled,
        quietHoursEnabled: typeof body.quietHoursEnabled === "boolean" ? body.quietHoursEnabled : current.quietHoursEnabled,
        quietHoursStart: typeof body.quietHoursStart === "string" && hhmmRe.test(body.quietHoursStart) ? body.quietHoursStart : current.quietHoursStart,
        quietHoursEnd: typeof body.quietHoursEnd === "string" && hhmmRe.test(body.quietHoursEnd) ? body.quietHoursEnd : current.quietHoursEnd,
        allowDirectMessagesFrom: typeof body.allowDirectMessagesFrom === "string" && ["everyone", "followers", "none"].includes(body.allowDirectMessagesFrom) ? body.allowDirectMessagesFrom : current.allowDirectMessagesFrom,
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      db.preferences[auth.userId] = next;
      return next;
    });
    res.json({ preferences });
  });
  router.get("/notifications", (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const db = readMessagingDb();
    const notifications = db.notifications.filter((n) => n.userId === auth.userId).slice(0, 60);
    const unreadCount = notifications.filter((n) => !n.readAt).length;
    res.json({ notifications, unreadCount });
  });
  router.post("/notifications/read", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const notificationId = typeof req.body?.notificationId === "string" ? req.body.notificationId : null;
    await mutateMessagingDb((db) => {
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      for (const n of db.notifications) {
        if (n.userId !== auth.userId || n.readAt) continue;
        if (!notificationId || n.id === notificationId) {
          n.readAt = nowIso;
        }
      }
    });
    res.json({ ok: true });
  });
  router.post("/reports", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const schema = z2.object({
      conversationId: z2.string().min(1).max(128),
      messageId: z2.string().max(128).nullable().optional(),
      reportedUserId: z2.string().max(128).nullable().optional(),
      reason: z2.string().trim().min(2).max(100),
      details: z2.string().trim().max(500).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Provide a valid report reason." });
      return;
    }
    const dbSnap = readMessagingDb();
    if (!isActiveMember(dbSnap, parsed.data.conversationId, auth.userId)) {
      res.status(403).json({ error: "Forbidden." });
      return;
    }
    const reportId = `mrep-${crypto11.randomUUID()}`;
    await mutateMessagingDb((db) => {
      db.reports.unshift({
        id: reportId,
        reporterId: auth.userId,
        conversationId: parsed.data.conversationId,
        messageId: parsed.data.messageId ?? null,
        reportedUserId: parsed.data.reportedUserId ?? null,
        reason: parsed.data.reason,
        details: parsed.data.details ?? "",
        status: "submitted",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    });
    res.status(201).json({ ok: true, reportId });
  });
  router.get("/push/status", (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const status = getWebPushStatus();
    res.json({
      ...status,
      subscriptionCount: countUserPushSubscriptions(auth.userId)
    });
  });
  router.post("/push/subscribe", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const endpoint = typeof req.body?.endpoint === "string" ? req.body.endpoint.trim() : "";
    const p256dh = typeof req.body?.keys?.p256dh === "string" ? req.body.keys.p256dh.trim() : "";
    const authKey = typeof req.body?.keys?.auth === "string" ? req.body.keys.auth.trim() : "";
    const result = await saveUserPushSubscription({
      userId: auth.userId,
      endpoint,
      p256dh,
      auth: authKey,
      userAgent: String(req.headers["user-agent"] || "")
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ ok: true });
  });
  router.delete("/push/unsubscribe", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const endpoint = typeof req.body?.endpoint === "string" ? req.body.endpoint.trim() : void 0;
    await removeUserPushSubscription(auth.userId, endpoint);
    res.json({ ok: true });
  });
  router.get("/calls/ice-servers", async (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const iceServers = [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" }
    ];
    let turnConfigured = false;
    const meteredDomain = process.env.METERED_TURN_DOMAIN?.trim();
    const meteredApiKey = process.env.METERED_TURN_API_KEY?.trim();
    if (meteredDomain && meteredApiKey) {
      try {
        const cleanDomain = meteredDomain.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
        const resp = await fetch(
          `https://${cleanDomain}/api/v1/turn/credentials?apiKey=${encodeURIComponent(meteredApiKey)}`,
          { signal: AbortSignal.timeout(4e3) }
        );
        if (resp.ok) {
          const list = await resp.json();
          if (Array.isArray(list) && list.length > 0) {
            for (const entry of list) {
              if (entry.urls) {
                iceServers.push({
                  urls: entry.urls,
                  ...entry.username ? { username: entry.username } : {},
                  ...entry.credential ? { credential: entry.credential } : {}
                });
              }
            }
            turnConfigured = true;
          }
        }
      } catch {
      }
    }
    if (!turnConfigured) {
      const turnUrlsRaw = process.env.TURN_URLS?.trim();
      const turnUsername = process.env.TURN_USERNAME?.trim();
      const turnCredential = process.env.TURN_CREDENTIAL?.trim();
      if (turnUrlsRaw) {
        const urls = turnUrlsRaw.split(",").map((s) => s.trim()).filter((s) => /^turns?:/i.test(s));
        if (urls.length > 0) {
          iceServers.push({
            urls,
            ...turnUsername ? { username: turnUsername } : {},
            ...turnCredential ? { credential: turnCredential } : {}
          });
          turnConfigured = true;
        }
      }
    }
    res.json({ iceServers, turnConfigured });
  });
  router.get("/events", (req, res) => {
    const auth = requireAuth(req, res);
    if (!auth) return;
    const sinceSeq = Math.max(0, Number(req.query.sinceSeq) || 0);
    const out = getAuthorizedEventsSince(auth.userId, sinceSeq);
    res.json(out);
  });
  app2.use("/api/messaging", router);
}

// server/posts/routes.ts
import crypto13 from "node:crypto";
import express3 from "express";
import { z as z3 } from "zod";

// server/posts/store.ts
import crypto12 from "node:crypto";
import fs7 from "node:fs";
import os5 from "node:os";
import path7 from "node:path";

// src/types/posts.ts
var POST_REACTIONS = [
  { key: "love", emoji: "\u2764\uFE0F", label: "Love", color: "#FFFFFF" },
  { key: "funny", emoji: "\u{1F602}", label: "Funny", color: "#BDBDBD" },
  { key: "fire", emoji: "\u{1F525}", label: "Fire", color: "#FFFFFF" },
  { key: "applause", emoji: "\u{1F44F}", label: "Applause", color: "#BDBDBD" },
  { key: "genius", emoji: "\u{1F4A1}", label: "Genius", color: "#FFFFFF" },
  { key: "wow", emoji: "\u{1F62E}", label: "Wow", color: "#BDBDBD" },
  { key: "thinking", emoji: "\u{1F914}", label: "Thinking", color: "#BDBDBD" },
  { key: "dead", emoji: "\u{1F480}", label: "Dead", color: "#FFFFFF" }
];

// server/posts/store.ts
var IS_SERVERLESS6 = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
var DATA_DIR5 = IS_SERVERLESS6 ? path7.resolve(os5.tmpdir(), "pendiv-data") : path7.resolve(process.cwd(), "data");
var POSTS_DB_FILE = path7.resolve(DATA_DIR5, "posts.json");
if (!POSTS_DB_FILE.startsWith(DATA_DIR5 + path7.sep)) {
  throw new Error("Invalid posts storage path");
}
var POST_MAX_LENGTH = 2e3;
var REPLY_MAX_LENGTH = 1e3;
var MAX_MEDIA_PER_POST = 10;
var MAX_POLL_OPTIONS = 6;
var MIN_POLL_OPTIONS = 2;
var MAX_POLL_DURATION_HOURS = 168;
var MAX_NOTIFICATIONS_PER_USER2 = 150;
var VALID_REACTION_KEYS = new Set(POST_REACTIONS.map((r) => r.key));
var REACTION_DEF_MAP = new Map(POST_REACTIONS.map((r) => [r.key, r]));
function emptyDb() {
  return {
    version: 1,
    posts: [],
    likes: [],
    reactions: [],
    pollVotes: [],
    replies: [],
    bookmarks: [],
    hiddenPosts: [],
    reports: [],
    drafts: [],
    notifications: [],
    media: []
  };
}
var customPostsFileOverride = null;
var writeQueue4 = Promise.resolve();
function resolveDbFile4() {
  return customPostsFileOverride ?? POSTS_DB_FILE;
}
function readPostsDb() {
  const file = resolveDbFile4();
  try {
    if (!fs7.existsSync(file)) return emptyDb();
    const raw = fs7.readFileSync(file, "utf8");
    const parsed = JSON.parse(raw);
    return {
      version: 1,
      posts: Array.isArray(parsed.posts) ? parsed.posts : [],
      likes: Array.isArray(parsed.likes) ? parsed.likes : [],
      reactions: Array.isArray(parsed.reactions) ? parsed.reactions : [],
      pollVotes: Array.isArray(parsed.pollVotes) ? parsed.pollVotes : [],
      replies: Array.isArray(parsed.replies) ? parsed.replies : [],
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      hiddenPosts: Array.isArray(parsed.hiddenPosts) ? parsed.hiddenPosts : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      media: Array.isArray(parsed.media) ? parsed.media : []
    };
  } catch {
    return emptyDb();
  }
}
function writePostsDbSync(db) {
  const file = resolveDbFile4();
  const dir = path7.dirname(file);
  if (!fs7.existsSync(dir)) {
    fs7.mkdirSync(dir, { recursive: true });
  }
  const tmp = path7.resolve(dir, `posts.${crypto12.randomBytes(4).toString("hex")}.tmp`);
  fs7.writeFileSync(tmp, JSON.stringify(db), "utf8");
  fs7.renameSync(tmp, file);
}
async function mutatePostsDb(mutator) {
  let result;
  let caught;
  const run = writeQueue4.then(async () => {
    try {
      const db = readPostsDb();
      result = await mutator(db);
      writePostsDbSync(db);
    } catch (err) {
      caught = err;
    }
  });
  writeQueue4 = run.then(
    () => void 0,
    () => void 0
  );
  await run;
  if (caught !== void 0) throw caught;
  return result;
}
function extractHashtags(text) {
  const tags = /* @__PURE__ */ new Set();
  const re = /(?:^|[\s(])#([a-zA-Z0-9_]{2,32})/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    tags.add(m[1].toLowerCase());
    if (tags.size >= 15) break;
  }
  return Array.from(tags);
}
function extractMentions(text) {
  const mentions = /* @__PURE__ */ new Set();
  const re = /(?:^|[\s(])@([a-zA-Z0-9_.-]{2,40})/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    mentions.add(m[1].toLowerCase());
    if (mentions.size >= 15) break;
  }
  return Array.from(mentions);
}
function getAuthorSummary(userId) {
  const profilesDb = readProfilesDb();
  const profileAcc = profilesDb.accounts[userId];
  if (profileAcc) {
    return {
      userId,
      username: profileAcc.core.username,
      displayUsername: profileAcc.core.displayUsername || profileAcc.core.username,
      displayName: profileAcc.core.displayName || profileAcc.core.displayUsername || profileAcc.core.username,
      avatarUrl: profileAcc.core.avatarUrl || null,
      verified: Boolean(profileAcc.core.verified || profileAcc.core.goldBadge),
      goldBadge: Boolean(profileAcc.core.goldBadge)
    };
  }
  const authDb = readAuthDb();
  const authUser = authDb.users.find((u) => u.id === userId);
  if (authUser) {
    return {
      userId,
      username: authUser.username.toLowerCase(),
      displayUsername: authUser.username,
      displayName: authUser.fullName || authUser.username,
      avatarUrl: authUser.avatarUrl || null,
      verified: Boolean(authUser.emailVerified),
      goldBadge: false
    };
  }
  return {
    userId,
    username: "user",
    displayUsername: "user",
    displayName: "Tressle Member",
    avatarUrl: null,
    verified: false,
    goldBadge: false
  };
}
function findUserIdByUsername(username) {
  const clean = username.replace(/^@/, "").trim().toLowerCase();
  if (!clean) return null;
  const profilesDb = readProfilesDb();
  for (const [uid, acc] of Object.entries(profilesDb.accounts)) {
    if (acc.core.username.toLowerCase() === clean) return uid;
  }
  const authDb = readAuthDb();
  const u = authDb.users.find((user) => user.username.toLowerCase() === clean);
  return u ? u.id : null;
}
function getFollowingSet(viewerId) {
  if (!viewerId) return /* @__PURE__ */ new Set();
  const profilesDb = readProfilesDb();
  const set = /* @__PURE__ */ new Set();
  for (const f of profilesDb.follows) {
    if (f.followerId === viewerId) set.add(f.followingId);
  }
  return set;
}
function getFollowerCountMap() {
  const profilesDb = readProfilesDb();
  const map = /* @__PURE__ */ new Map();
  for (const f of profilesDb.follows) {
    map.set(f.followingId, (map.get(f.followingId) ?? 0) + 1);
  }
  return map;
}
function isBlockedBetween2(userA, userB) {
  if (!userA || userA === userB) return false;
  const profilesDb = readProfilesDb();
  const accA = profilesDb.accounts[userA];
  if (accA?.blockedUsers?.some((b) => b.userId === userB && !b.restrictedOnly)) return true;
  const accB = profilesDb.accounts[userB];
  if (accB?.blockedUsers?.some((b) => b.userId === userA && !b.restrictedOnly)) return true;
  return false;
}
function canViewPost(post, viewerId, followingSet) {
  if (post.deletedAt) return false;
  if (viewerId && post.authorId === viewerId) return true;
  if (isBlockedBetween2(viewerId, post.authorId)) return false;
  if (post.visibility === "public") return true;
  if (!viewerId) return false;
  if (post.visibility === "private") return false;
  if (post.visibility === "followers") {
    const fset = followingSet ?? getFollowingSet(viewerId);
    return fset.has(post.authorId);
  }
  return false;
}
function sanitizeMediaList(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw.slice(0, MAX_MEDIA_PER_POST)) {
    if (!item || typeof item !== "object") continue;
    const obj = item;
    const rawUrl = typeof obj.url === "string" ? obj.url.trim() : "";
    const safeUrl = rawUrl.startsWith("/api/posts/media/") ? rawUrl : sanitizeMediaOrHttpUrl(rawUrl);
    if (!safeUrl) continue;
    const mediaType = obj.mediaType === "video" ? "video" : "image";
    out.push({
      id: typeof obj.id === "string" && obj.id.trim() ? obj.id.trim().slice(0, 128) : `pm-${crypto12.randomUUID()}`,
      mediaType,
      mimeType: typeof obj.mimeType === "string" ? obj.mimeType.slice(0, 80) : mediaType === "video" ? "video/mp4" : "image/png",
      url: safeUrl,
      originalName: typeof obj.originalName === "string" ? sanitizePlainText(obj.originalName, 120) : "media",
      byteSize: typeof obj.byteSize === "number" && Number.isFinite(obj.byteSize) ? Math.max(0, obj.byteSize) : 0,
      ...typeof obj.width === "number" && obj.width > 0 ? { width: Math.round(obj.width) } : {},
      ...typeof obj.height === "number" && obj.height > 0 ? { height: Math.round(obj.height) } : {},
      ...typeof obj.alt === "string" && obj.alt.trim() ? { alt: sanitizePlainText(obj.alt, 200) } : {},
      ...obj.isGifOrSticker ? { isGifOrSticker: true } : {}
    });
  }
  return out;
}
function sanitizeLinkAttachment(raw) {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw;
  const url = typeof obj.url === "string" ? sanitizeHttpUrl(obj.url) : "";
  if (!url) return null;
  return {
    url,
    ...typeof obj.title === "string" && obj.title.trim() ? { title: sanitizePlainText(obj.title, 180) } : {},
    ...typeof obj.description === "string" && obj.description.trim() ? { description: sanitizePlainText(obj.description, 320) } : {},
    ...typeof obj.siteName === "string" && obj.siteName.trim() ? { siteName: sanitizePlainText(obj.siteName, 80) } : {},
    ...typeof obj.imageUrl === "string" && sanitizeMediaOrHttpUrl(obj.imageUrl) ? { imageUrl: sanitizeMediaOrHttpUrl(obj.imageUrl) } : {}
  };
}
function buildReactionsSummary2(db, targetType, targetId, viewerId) {
  const counts = /* @__PURE__ */ new Map();
  let myReaction = null;
  let total = 0;
  for (const r of db.reactions) {
    if (r.targetType !== targetType || r.targetId !== targetId) continue;
    if (!VALID_REACTION_KEYS.has(r.reaction)) continue;
    counts.set(r.reaction, (counts.get(r.reaction) ?? 0) + 1);
    total += 1;
    if (viewerId && r.userId === viewerId) {
      myReaction = r.reaction;
    }
  }
  const reactions = [];
  for (const def of POST_REACTIONS) {
    const count = counts.get(def.key) ?? 0;
    if (count > 0) {
      reactions.push({
        key: def.key,
        emoji: def.emoji,
        label: def.label,
        count,
        reactedByMe: myReaction === def.key
      });
    }
  }
  return { reactions, myReaction, total };
}
function buildPollView(db, post, viewerId) {
  if (post.format !== "poll" && post.pollOptions.length === 0) return null;
  const votesByOption = /* @__PURE__ */ new Map();
  let totalVotes = 0;
  let myVoteOptionId = null;
  for (const v of db.pollVotes) {
    if (v.postId !== post.id) continue;
    votesByOption.set(v.optionId, (votesByOption.get(v.optionId) ?? 0) + 1);
    totalVotes += 1;
    if (viewerId && v.userId === viewerId) {
      myVoteOptionId = v.optionId;
    }
  }
  const isClosed = Boolean(post.pollClosesAt && new Date(post.pollClosesAt).getTime() <= Date.now());
  const options = post.pollOptions.map((opt) => {
    const votes = votesByOption.get(opt.id) ?? 0;
    const percentage = totalVotes > 0 ? Math.round(votes / totalVotes * 100) : 0;
    return {
      id: opt.id,
      label: opt.label,
      votes,
      percentage
    };
  });
  return {
    question: post.pollQuestion || post.text.slice(0, 180) || "Poll",
    options,
    totalVotes,
    closesAt: post.pollClosesAt,
    isClosed,
    myVoteOptionId
  };
}
function buildAttribution(db, postId, viewerId, followingSet) {
  if (!postId) return null;
  const target = db.posts.find((p) => p.id === postId);
  if (!target || target.deletedAt) {
    return {
      id: postId,
      format: "post",
      author: {
        userId: "",
        username: "deleted",
        displayUsername: "deleted",
        displayName: "Unavailable post",
        avatarUrl: null,
        verified: false,
        goldBadge: false
      },
      text: "",
      media: [],
      link: null,
      poll: null,
      questionPrompt: null,
      createdAt: "",
      unavailable: true,
      unavailableReason: "This post was deleted by its author."
    };
  }
  if (!canViewPost(target, viewerId, followingSet)) {
    return {
      id: target.id,
      format: target.format,
      author: getAuthorSummary(target.authorId),
      text: "",
      media: [],
      link: null,
      poll: null,
      questionPrompt: null,
      createdAt: target.createdAt,
      unavailable: true,
      unavailableReason: "This post is private or restricted."
    };
  }
  return {
    id: target.id,
    format: target.format,
    author: getAuthorSummary(target.authorId),
    text: target.text,
    media: target.media,
    link: target.link,
    poll: buildPollView(db, target, viewerId),
    questionPrompt: target.questionPrompt,
    createdAt: target.createdAt
  };
}
function buildPostView(db, post, viewerId, followingSet) {
  const fset = followingSet ?? getFollowingSet(viewerId);
  const author = getAuthorSummary(post.authorId);
  let likesCount = 0;
  let likedByMe = false;
  for (const l of db.likes) {
    if (l.targetType === "post" && l.targetId === post.id) {
      likesCount += 1;
      if (viewerId && l.userId === viewerId) likedByMe = true;
    }
  }
  const { reactions, myReaction, total: totalReactions } = buildReactionsSummary2(db, "post", post.id, viewerId);
  let repliesCount = 0;
  for (const r of db.replies) {
    if (r.postId === post.id && !r.deletedAt) repliesCount += 1;
  }
  let repostsCount = 0;
  let repostedByMe = false;
  let quotesCount = 0;
  let remixesCount = 0;
  for (const p of db.posts) {
    if (p.deletedAt) continue;
    if (p.repostOfPostId === post.id) {
      repostsCount += 1;
      if (viewerId && p.authorId === viewerId) repostedByMe = true;
    }
    if (p.quoteOfPostId === post.id) quotesCount += 1;
    if (p.remixOfPostId === post.id) remixesCount += 1;
  }
  const bookmarkedByMe = Boolean(
    viewerId && db.bookmarks.some((b) => b.postId === post.id && b.userId === viewerId)
  );
  const repostOf = buildAttribution(db, post.repostOfPostId, viewerId, fset);
  const quoteOf = buildAttribution(db, post.quoteOfPostId, viewerId, fset);
  const remixOf = buildAttribution(db, post.remixOfPostId, viewerId, fset);
  return {
    id: post.id,
    format: post.format,
    author,
    text: post.text,
    hashtags: post.hashtags,
    mentions: post.mentions,
    media: post.media,
    link: post.link,
    poll: buildPollView(db, post, viewerId),
    questionPrompt: post.questionPrompt,
    isGlobalDiscussion: post.isGlobalDiscussion,
    topic: post.topic,
    visibility: post.visibility,
    allowRemix: post.allowRemix,
    pinned: post.pinned,
    repostOf,
    quoteOf,
    remixOf,
    repostedBy: post.repostOfPostId ? author : null,
    likesCount,
    likedByMe,
    reactions,
    myReaction,
    totalReactions,
    repliesCount,
    repostsCount,
    repostedByMe,
    quotesCount,
    remixesCount,
    bookmarkedByMe,
    followingAuthor: viewerId ? fset.has(post.authorId) : false,
    isAuthor: Boolean(viewerId && post.authorId === viewerId),
    canRemix: post.visibility === "public" && post.allowRemix,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    editedAt: post.editedAt
  };
}
function pushNotification(db, params) {
  if (!params.userId || params.userId === params.actorId) return null;
  if (isBlockedBetween2(params.userId, params.actorId)) return null;
  const existingIdx = db.notifications.findIndex(
    (n) => n.userId === params.userId && n.dedupKey === params.dedupKey
  );
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  if (existingIdx !== -1) {
    if (params.type === "reaction") {
      const updated = {
        ...db.notifications[existingIdx],
        reactionEmoji: params.reactionEmoji,
        title: params.title,
        preview: params.preview,
        readAt: null,
        createdAt: nowIso
      };
      db.notifications.splice(existingIdx, 1);
      db.notifications.unshift(updated);
      return toNotificationView(updated);
    }
    return null;
  }
  const record = {
    id: `pnotif-${crypto12.randomUUID()}`,
    userId: params.userId,
    type: params.type,
    actorId: params.actorId,
    postId: params.postId,
    replyId: params.replyId ?? null,
    reactionEmoji: params.reactionEmoji,
    title: sanitizePlainText(params.title, 120),
    preview: sanitizePlainText(params.preview, 180),
    dedupKey: params.dedupKey,
    readAt: null,
    createdAt: nowIso
  };
  db.notifications.unshift(record);
  let userCount = 0;
  db.notifications = db.notifications.filter((n) => {
    if (n.userId !== params.userId) return true;
    userCount += 1;
    return userCount <= MAX_NOTIFICATIONS_PER_USER2;
  });
  return toNotificationView(record);
}
function toNotificationView(n) {
  return {
    id: n.id,
    userId: n.userId,
    type: n.type,
    actor: getAuthorSummary(n.actorId),
    postId: n.postId,
    replyId: n.replyId,
    reactionEmoji: n.reactionEmoji,
    title: n.title,
    preview: n.preview,
    readAt: n.readAt,
    createdAt: n.createdAt
  };
}
function computeEngagementScore(db, post) {
  let likes = 0;
  for (const l of db.likes) {
    if (l.targetType === "post" && l.targetId === post.id) likes += 1;
  }
  let reactions = 0;
  for (const r of db.reactions) {
    if (r.targetType === "post" && r.targetId === post.id) reactions += 1;
  }
  let replies = 0;
  for (const r of db.replies) {
    if (r.postId === post.id && !r.deletedAt) replies += 1;
  }
  let votes = 0;
  for (const v of db.pollVotes) {
    if (v.postId === post.id) votes += 1;
  }
  let shares = 0;
  for (const p of db.posts) {
    if (p.deletedAt) continue;
    if (p.repostOfPostId === post.id || p.quoteOfPostId === post.id || p.remixOfPostId === post.id) {
      shares += 1;
    }
  }
  return likes * 2 + reactions * 2 + replies * 4 + votes * 1.5 + shares * 5;
}
function queryFeed(viewerId, options) {
  const db = readPostsDb();
  const tab = options.tab ?? "for-you";
  const followingSet = getFollowingSet(viewerId);
  const hiddenSet = new Set(
    viewerId ? db.hiddenPosts.filter((h) => h.userId === viewerId).map((h) => h.postId) : []
  );
  const bookmarkedSet = new Set(
    viewerId ? db.bookmarks.filter((b) => b.userId === viewerId).map((b) => b.postId) : []
  );
  const hashtagFilter = options.hashtag?.replace(/^#/, "").trim().toLowerCase() || "";
  const topicFilter = options.topic?.trim().toLowerCase() || "";
  const searchQuery = options.q?.trim().toLowerCase() || "";
  let filtered = db.posts.filter((p) => {
    if (!canViewPost(p, viewerId, followingSet)) return false;
    if (hiddenSet.has(p.id) && tab !== "saved") return false;
    if (options.authorId && p.authorId !== options.authorId) return false;
    if (hashtagFilter && !p.hashtags.includes(hashtagFilter)) return false;
    if (topicFilter && (p.topic || "").toLowerCase() !== topicFilter) return false;
    if (searchQuery) {
      const author = getAuthorSummary(p.authorId);
      const hay = `${p.text} ${p.questionPrompt || ""} ${p.pollQuestion || ""} ${p.topic || ""} ${p.hashtags.join(" ")} ${author.displayName} ${author.username}`.toLowerCase();
      if (!hay.includes(searchQuery)) return false;
    }
    if (tab === "following") {
      if (!viewerId) return false;
      return followingSet.has(p.authorId) || p.authorId === viewerId;
    }
    if (tab === "global") {
      return p.visibility === "public" && (p.isGlobalDiscussion || p.format === "question" || p.format === "poll" || Boolean(p.topic));
    }
    if (tab === "saved") {
      if (!viewerId) return false;
      return bookmarkedSet.has(p.id);
    }
    if (tab === "trending") {
      return p.visibility === "public";
    }
    return true;
  });
  const seenOriginalIds = /* @__PURE__ */ new Set();
  filtered = filtered.sort((a, b) => {
    if (options.authorId && a.pinned !== b.pinned) {
      return a.pinned ? -1 : 1;
    }
    if (tab === "following") {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    if (tab === "saved") {
      const bAt = db.bookmarks.find((bk) => bk.postId === b.id && bk.userId === viewerId)?.createdAt || b.createdAt;
      const aAt = db.bookmarks.find((bk) => bk.postId === a.id && bk.userId === viewerId)?.createdAt || a.createdAt;
      return new Date(bAt).getTime() - new Date(aAt).getTime();
    }
    if (tab === "trending" || tab === "global" && options.sort === "popular") {
      const diff2 = computeEngagementScore(db, b) - computeEngagementScore(db, a);
      if (diff2 !== 0) return diff2;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    if (tab === "global" && options.sort === "active") {
      const lastReplyTs = (post) => {
        let max = new Date(post.createdAt).getTime();
        for (const r of db.replies) {
          if (r.postId === post.id && !r.deletedAt) {
            const t = new Date(r.createdAt).getTime();
            if (t > max) max = t;
          }
        }
        return max;
      };
      return lastReplyTs(b) - lastReplyTs(a);
    }
    if (tab === "global") {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    const score = (post) => {
      const ageHours = Math.max(0.5, (Date.now() - new Date(post.createdAt).getTime()) / 36e5);
      const eng = computeEngagementScore(db, post);
      const followBoost = followingSet.has(post.authorId) ? 6 : 0;
      return (eng + 4 + followBoost) / Math.pow(ageHours + 2, 0.55);
    };
    const diff = score(b) - score(a);
    if (Math.abs(diff) > 0.01) return diff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
  const deduped = [];
  for (const post of filtered) {
    const key = post.repostOfPostId ?? post.id;
    if (seenOriginalIds.has(key)) continue;
    seenOriginalIds.add(key);
    deduped.push(post);
  }
  const total = deduped.length;
  const limit = Math.max(1, Math.min(50, options.limit ?? 20));
  const offset = Math.max(0, options.offset ?? 0);
  const slice = deduped.slice(offset, offset + limit);
  const posts = slice.map((p) => buildPostView(db, p, viewerId, followingSet));
  const hasMore = offset + slice.length < total;
  return {
    posts,
    total,
    hasMore,
    nextOffset: hasMore ? offset + slice.length : null
  };
}
function getTrendingData(viewerId) {
  const db = readPostsDb();
  const followingSet = getFollowingSet(viewerId);
  const publicPosts = db.posts.filter((p) => p.visibility === "public" && canViewPost(p, viewerId, followingSet));
  const tagMap = /* @__PURE__ */ new Map();
  for (const post of publicPosts) {
    const eng = computeEngagementScore(db, post);
    for (const tag of post.hashtags) {
      const prev = tagMap.get(tag) ?? { postsCount: 0, engagementScore: 0 };
      prev.postsCount += 1;
      prev.engagementScore += eng + 1;
      tagMap.set(tag, prev);
    }
  }
  const hashtags = Array.from(tagMap.entries()).map(([tag, info]) => ({ tag, ...info })).sort((a, b) => b.engagementScore - a.engagementScore || b.postsCount - a.postsCount).slice(0, 12);
  const scored = publicPosts.map((p) => ({
    post: p,
    score: computeEngagementScore(db, p),
    repliesCount: db.replies.filter((r) => r.postId === p.id && !r.deletedAt).length
  }));
  const popularPosts = [...scored].sort((a, b) => b.score - a.score || new Date(b.post.createdAt).getTime() - new Date(a.post.createdAt).getTime()).slice(0, 10).map((x) => buildPostView(db, x.post, viewerId, followingSet));
  const discussions = [...scored].filter((x) => x.post.isGlobalDiscussion || x.post.format === "question" || x.repliesCount > 0).sort((a, b) => b.repliesCount - a.repliesCount || b.score - a.score).slice(0, 8).map((x) => buildPostView(db, x.post, viewerId, followingSet));
  const weekMs = 7 * 24 * 36e5;
  const growingConversations = [...scored].filter((x) => Date.now() - new Date(x.post.createdAt).getTime() <= weekMs).sort((a, b) => b.score - a.score || new Date(b.post.createdAt).getTime() - new Date(a.post.createdAt).getTime()).slice(0, 6).map((x) => buildPostView(db, x.post, viewerId, followingSet));
  const followerCounts = getFollowerCountMap();
  const accountMap = /* @__PURE__ */ new Map();
  for (const x of scored) {
    const prev = accountMap.get(x.post.authorId) ?? { postsCount: 0, engagementScore: 0 };
    prev.postsCount += 1;
    prev.engagementScore += x.score;
    accountMap.set(x.post.authorId, prev);
  }
  const popularAccounts = Array.from(accountMap.entries()).map(([uid, info]) => ({
    author: getAuthorSummary(uid),
    postsCount: info.postsCount,
    followersCount: followerCounts.get(uid) ?? 0,
    engagementScore: info.engagementScore,
    followingByMe: followingSet.has(uid)
  })).sort((a, b) => b.engagementScore - a.engagementScore || b.followersCount - a.followersCount).slice(0, 8);
  return {
    hashtags,
    discussions,
    popularPosts,
    growingConversations,
    popularAccounts
  };
}
function getGlobalTopics(viewerId) {
  const db = readPostsDb();
  const followingSet = getFollowingSet(viewerId);
  const map = /* @__PURE__ */ new Map();
  for (const post of db.posts) {
    if (post.visibility !== "public" || !canViewPost(post, viewerId, followingSet)) continue;
    if (!post.topic) continue;
    const key = post.topic.trim();
    const prev = map.get(key) ?? { postsCount: 0, repliesCount: 0 };
    prev.postsCount += 1;
    prev.repliesCount += db.replies.filter((r) => r.postId === post.id && !r.deletedAt).length;
    map.set(key, prev);
  }
  return Array.from(map.entries()).map(([topic, info]) => ({ topic, ...info })).sort((a, b) => b.postsCount - a.postsCount || b.repliesCount - a.repliesCount).slice(0, 12);
}
async function createPost(params) {
  const text = sanitizePlainText(params.text ?? "", POST_MAX_LENGTH);
  const media = sanitizeMediaList(params.media);
  const link = sanitizeLinkAttachment(params.link);
  const visibility = params.visibility === "followers" || params.visibility === "private" ? params.visibility : "public";
  const allowRemix = params.allowRemix !== false && visibility === "public";
  const topic = params.topic ? sanitizePlainText(params.topic, 40) || null : null;
  const isGlobalDiscussion = Boolean(params.isGlobalDiscussion) && visibility === "public";
  const questionPrompt = params.questionPrompt ? sanitizePlainText(params.questionPrompt, 240) || null : null;
  let format = params.format ?? "post";
  let pollOptions = [];
  let pollQuestion = null;
  let pollClosesAt = null;
  if (params.remixOfPostId) {
    format = "remix";
  } else if (params.quoteOfPostId) {
    format = "quote";
  } else if (format === "poll" || Array.isArray(params.pollOptions) && params.pollOptions.length > 0) {
    format = "poll";
    const cleanOpts = (Array.isArray(params.pollOptions) ? params.pollOptions : []).map((o) => sanitizePlainText(String(o ?? ""), 80)).filter(Boolean).slice(0, MAX_POLL_OPTIONS);
    if (cleanOpts.length < MIN_POLL_OPTIONS) {
      return { ok: false, status: 400, error: "Polls require at least 2 options." };
    }
    pollOptions = cleanOpts.map((label, idx) => ({ id: `opt-${idx + 1}-${crypto12.randomBytes(2).toString("hex")}`, label }));
    pollQuestion = sanitizePlainText(params.pollQuestion || text, 240) || "Poll";
    if (params.pollDurationHours && Number.isFinite(params.pollDurationHours) && params.pollDurationHours > 0) {
      const hours = Math.min(MAX_POLL_DURATION_HOURS, Math.max(1, params.pollDurationHours));
      pollClosesAt = new Date(Date.now() + hours * 36e5).toISOString();
    }
  } else if (format === "question" || questionPrompt) {
    format = "question";
  }
  if (!text && media.length === 0 && !link && pollOptions.length === 0 && !questionPrompt && !params.quoteOfPostId && !params.remixOfPostId) {
    return { ok: false, status: 400, error: "Write something or attach media before publishing." };
  }
  return mutatePostsDb((db) => {
    const notifications = [];
    const actor = getAuthorSummary(params.authorId);
    let quoteOfPostId = null;
    let remixOfPostId = null;
    if (params.remixOfPostId) {
      const orig = db.posts.find((p) => p.id === params.remixOfPostId && !p.deletedAt);
      if (!orig) {
        return { ok: false, status: 404, error: "Original post not found." };
      }
      if (!canViewPost(orig, params.authorId)) {
        return { ok: false, status: 403, error: "You cannot remix a private post." };
      }
      if (!orig.allowRemix) {
        return { ok: false, status: 403, error: "The author has disabled remixes for this post." };
      }
      remixOfPostId = orig.id;
      const n = pushNotification(db, {
        userId: orig.authorId,
        actorId: params.authorId,
        type: "remix",
        postId: orig.id,
        title: `${actor.displayName} remixed your post`,
        preview: text || "Created a Tressle Remix",
        dedupKey: `remix:${orig.id}:${params.authorId}`
      });
      if (n) notifications.push(n);
    } else if (params.quoteOfPostId) {
      const orig = db.posts.find((p) => p.id === params.quoteOfPostId && !p.deletedAt);
      if (!orig) {
        return { ok: false, status: 404, error: "Original post not found." };
      }
      if (!canViewPost(orig, params.authorId)) {
        return { ok: false, status: 403, error: "You cannot quote a private post." };
      }
      quoteOfPostId = orig.id;
      const n = pushNotification(db, {
        userId: orig.authorId,
        actorId: params.authorId,
        type: "quote",
        postId: orig.id,
        title: `${actor.displayName} quoted your post`,
        preview: text || "Quoted your post",
        dedupKey: `quote:${orig.id}:${params.authorId}`
      });
      if (n) notifications.push(n);
    }
    const hashtags = extractHashtags(`${text} ${questionPrompt || ""} ${pollQuestion || ""}`);
    const mentions = extractMentions(`${text} ${questionPrompt || ""}`);
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const post = {
      id: `post-${crypto12.randomUUID()}`,
      format,
      authorId: params.authorId,
      text,
      hashtags,
      mentions,
      media,
      link,
      pollQuestion,
      pollOptions,
      pollClosesAt,
      questionPrompt,
      isGlobalDiscussion,
      topic,
      visibility,
      allowRemix,
      pinned: false,
      repostOfPostId: null,
      quoteOfPostId,
      remixOfPostId,
      createdAt: nowIso,
      updatedAt: nowIso,
      editedAt: null,
      deletedAt: null
    };
    db.posts.unshift(post);
    for (const handle of mentions) {
      const uid = findUserIdByUsername(handle);
      if (uid && uid !== params.authorId) {
        const n = pushNotification(db, {
          userId: uid,
          actorId: params.authorId,
          type: "mention",
          postId: post.id,
          title: `${actor.displayName} mentioned you`,
          preview: text || questionPrompt || "Mentioned you in a post",
          dedupKey: `mention:${post.id}:${params.authorId}:${uid}`
        });
        if (n) notifications.push(n);
      }
    }
    return {
      ok: true,
      post: buildPostView(db, post, params.authorId),
      notifications
    };
  });
}
async function updatePost(postId, actorId, patch) {
  return mutatePostsDb((db) => {
    const post = db.posts.find((p) => p.id === postId && !p.deletedAt);
    if (!post) return { ok: false, status: 404, error: "Post not found." };
    if (post.authorId !== actorId) {
      return { ok: false, status: 403, error: "You can only edit your own posts." };
    }
    if (typeof patch.text === "string") {
      post.text = sanitizePlainText(patch.text, POST_MAX_LENGTH);
      post.hashtags = extractHashtags(`${post.text} ${post.questionPrompt || ""} ${post.pollQuestion || ""}`);
      post.mentions = extractMentions(`${post.text} ${post.questionPrompt || ""}`);
      post.editedAt = (/* @__PURE__ */ new Date()).toISOString();
    }
    if (patch.media !== void 0) {
      post.media = sanitizeMediaList(patch.media);
      post.editedAt = (/* @__PURE__ */ new Date()).toISOString();
    }
    if (patch.link !== void 0) {
      post.link = sanitizeLinkAttachment(patch.link);
      post.editedAt = (/* @__PURE__ */ new Date()).toISOString();
    }
    if (patch.questionPrompt !== void 0) {
      post.questionPrompt = patch.questionPrompt ? sanitizePlainText(patch.questionPrompt, 240) || null : null;
    }
    if (patch.topic !== void 0) {
      post.topic = patch.topic ? sanitizePlainText(patch.topic, 40) || null : null;
    }
    if (patch.visibility === "public" || patch.visibility === "followers" || patch.visibility === "private") {
      post.visibility = patch.visibility;
      if (post.visibility !== "public") {
        post.allowRemix = false;
        post.isGlobalDiscussion = false;
      }
    }
    if (typeof patch.allowRemix === "boolean") {
      post.allowRemix = post.visibility === "public" ? patch.allowRemix : false;
    }
    if (typeof patch.pinned === "boolean") {
      if (patch.pinned) {
        for (const p of db.posts) {
          if (p.authorId === actorId && p.id !== post.id && p.pinned) {
            p.pinned = false;
          }
        }
      }
      post.pinned = patch.pinned;
    }
    post.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    return { ok: true, post: buildPostView(db, post, actorId) };
  });
}
async function deletePost(postId, actorId) {
  return mutatePostsDb((db) => {
    const post = db.posts.find((p) => p.id === postId && !p.deletedAt);
    if (!post) return { ok: false, status: 404, error: "Post not found." };
    if (post.authorId !== actorId) {
      return { ok: false, status: 403, error: "You can only delete your own posts." };
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    post.deletedAt = nowIso;
    post.updatedAt = nowIso;
    for (const p of db.posts) {
      if (p.repostOfPostId === postId && !p.deletedAt) {
        p.deletedAt = nowIso;
      }
    }
    db.bookmarks = db.bookmarks.filter((b) => b.postId !== postId);
    return { ok: true, postId };
  });
}
async function toggleLike(targetType, targetId, userId) {
  return mutatePostsDb((db) => {
    let ownerId = "";
    let postId = targetId;
    let preview = "";
    if (targetType === "post") {
      const post = db.posts.find((p) => p.id === targetId && !p.deletedAt);
      if (!post || !canViewPost(post, userId)) {
        return { ok: false, status: 404, error: "Post not found." };
      }
      ownerId = post.authorId;
      preview = post.text || post.questionPrompt || post.pollQuestion || "Liked your post";
    } else {
      const reply = db.replies.find((r) => r.id === targetId && !r.deletedAt);
      if (!reply) return { ok: false, status: 404, error: "Reply not found." };
      ownerId = reply.authorId;
      postId = reply.postId;
      preview = reply.text || "Liked your reply";
    }
    const idx = db.likes.findIndex(
      (l) => l.targetType === targetType && l.targetId === targetId && l.userId === userId
    );
    let liked = false;
    let notification = null;
    if (idx !== -1) {
      db.likes.splice(idx, 1);
      liked = false;
    } else {
      db.likes.push({ targetType, targetId, userId, createdAt: (/* @__PURE__ */ new Date()).toISOString() });
      liked = true;
      const actor = getAuthorSummary(userId);
      notification = pushNotification(db, {
        userId: ownerId,
        actorId: userId,
        type: "like",
        postId,
        replyId: targetType === "reply" ? targetId : null,
        title: `${actor.displayName} liked your ${targetType}`,
        preview,
        dedupKey: `like:${targetType}:${targetId}:${userId}`
      });
    }
    const likesCount = db.likes.filter((l) => l.targetType === targetType && l.targetId === targetId).length;
    return { ok: true, liked, likesCount, notification };
  });
}
async function setReaction(targetType, targetId, userId, reactionKey) {
  if (reactionKey !== null && !VALID_REACTION_KEYS.has(reactionKey)) {
    return { ok: false, status: 400, error: "Invalid reaction." };
  }
  return mutatePostsDb((db) => {
    let ownerId = "";
    let postId = targetId;
    let preview = "";
    if (targetType === "post") {
      const post = db.posts.find((p) => p.id === targetId && !p.deletedAt);
      if (!post || !canViewPost(post, userId)) {
        return { ok: false, status: 404, error: "Post not found." };
      }
      ownerId = post.authorId;
      preview = post.text || post.questionPrompt || post.pollQuestion || "Reacted to your post";
    } else {
      const reply = db.replies.find((r) => r.id === targetId && !r.deletedAt);
      if (!reply) return { ok: false, status: 404, error: "Reply not found." };
      ownerId = reply.authorId;
      postId = reply.postId;
      preview = reply.text || "Reacted to your reply";
    }
    const existingIdx = db.reactions.findIndex(
      (r) => r.targetType === targetType && r.targetId === targetId && r.userId === userId
    );
    let notification = null;
    if (reactionKey === null) {
      if (existingIdx !== -1) db.reactions.splice(existingIdx, 1);
    } else if (existingIdx !== -1 && db.reactions[existingIdx].reaction === reactionKey) {
      db.reactions.splice(existingIdx, 1);
    } else {
      const key = reactionKey;
      if (existingIdx !== -1) {
        db.reactions[existingIdx].reaction = key;
        db.reactions[existingIdx].createdAt = (/* @__PURE__ */ new Date()).toISOString();
      } else {
        db.reactions.push({
          targetType,
          targetId,
          userId,
          reaction: key,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
      const def = REACTION_DEF_MAP.get(key);
      const actor = getAuthorSummary(userId);
      notification = pushNotification(db, {
        userId: ownerId,
        actorId: userId,
        type: "reaction",
        postId,
        replyId: targetType === "reply" ? targetId : null,
        reactionEmoji: def?.emoji,
        title: `${actor.displayName} reacted ${def?.emoji ?? ""} to your ${targetType}`,
        preview,
        dedupKey: `reaction:${targetType}:${targetId}:${userId}`
      });
    }
    const summary = buildReactionsSummary2(db, targetType, targetId, userId);
    return { ok: true, ...summary, notification };
  });
}
async function voteOnPoll(postId, optionId, userId) {
  return mutatePostsDb((db) => {
    const post = db.posts.find((p) => p.id === postId && !p.deletedAt);
    if (!post || !canViewPost(post, userId)) {
      return { ok: false, status: 404, error: "Poll not found." };
    }
    if (post.pollOptions.length === 0) {
      return { ok: false, status: 400, error: "This post is not a poll." };
    }
    if (post.pollClosesAt && new Date(post.pollClosesAt).getTime() <= Date.now()) {
      return { ok: false, status: 400, error: "This poll has closed." };
    }
    const opt = post.pollOptions.find((o) => o.id === optionId);
    if (!opt) {
      return { ok: false, status: 400, error: "Invalid poll option." };
    }
    const alreadyVoted = db.pollVotes.some((v) => v.postId === postId && v.userId === userId);
    if (alreadyVoted) {
      return { ok: false, status: 409, error: "You have already voted in this poll." };
    }
    db.pollVotes.push({
      postId,
      optionId,
      userId,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    const actor = getAuthorSummary(userId);
    const notification = pushNotification(db, {
      userId: post.authorId,
      actorId: userId,
      type: "poll_vote",
      postId: post.id,
      title: `${actor.displayName} voted in your poll`,
      preview: post.pollQuestion || opt.label,
      dedupKey: `poll_vote:${post.id}:${userId}`
    });
    const poll = buildPollView(db, post, userId);
    return { ok: true, poll, notification };
  });
}
function getPollVoters(postId, requesterId) {
  const db = readPostsDb();
  const post = db.posts.find((p) => p.id === postId && !p.deletedAt);
  if (!post) return { ok: false, status: 404, error: "Poll not found." };
  if (post.authorId !== requesterId) {
    return { ok: false, status: 403, error: "Only the poll author can view voter participation." };
  }
  const optMap = new Map(post.pollOptions.map((o) => [o.id, o.label]));
  const voters = db.pollVotes.filter((v) => v.postId === postId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((v) => ({
    optionId: v.optionId,
    optionLabel: optMap.get(v.optionId) || "Option",
    user: getAuthorSummary(v.userId),
    votedAt: v.createdAt
  }));
  return { ok: true, voters };
}
async function toggleRepost(postId, userId) {
  return mutatePostsDb((db) => {
    const orig = db.posts.find((p) => p.id === postId && !p.deletedAt);
    if (!orig || !canViewPost(orig, userId)) {
      return { ok: false, status: 404, error: "Post not found." };
    }
    if (orig.visibility !== "public") {
      return { ok: false, status: 403, error: "Only public posts can be reposted." };
    }
    const existing = db.posts.find(
      (p) => !p.deletedAt && p.repostOfPostId === postId && p.authorId === userId
    );
    let reposted = false;
    let notification = null;
    if (existing) {
      existing.deletedAt = (/* @__PURE__ */ new Date()).toISOString();
      reposted = false;
    } else {
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      db.posts.unshift({
        id: `post-${crypto12.randomUUID()}`,
        format: "post",
        authorId: userId,
        text: "",
        hashtags: [],
        mentions: [],
        media: [],
        link: null,
        pollQuestion: null,
        pollOptions: [],
        pollClosesAt: null,
        questionPrompt: null,
        isGlobalDiscussion: false,
        topic: null,
        visibility: "public",
        allowRemix: false,
        pinned: false,
        repostOfPostId: postId,
        quoteOfPostId: null,
        remixOfPostId: null,
        createdAt: nowIso,
        updatedAt: nowIso,
        editedAt: null,
        deletedAt: null
      });
      reposted = true;
      const actor = getAuthorSummary(userId);
      notification = pushNotification(db, {
        userId: orig.authorId,
        actorId: userId,
        type: "repost",
        postId: orig.id,
        title: `${actor.displayName} reposted your post`,
        preview: orig.text || orig.questionPrompt || orig.pollQuestion || "Reposted your post",
        dedupKey: `repost:${orig.id}:${userId}`
      });
    }
    const repostsCount = db.posts.filter((p) => !p.deletedAt && p.repostOfPostId === postId).length;
    return { ok: true, reposted, repostsCount, notification };
  });
}
async function toggleBookmark(postId, userId) {
  return mutatePostsDb((db) => {
    const post = db.posts.find((p) => p.id === postId && !p.deletedAt);
    if (!post || !canViewPost(post, userId)) {
      return { ok: false, status: 404, error: "Post not found." };
    }
    const idx = db.bookmarks.findIndex((b) => b.postId === postId && b.userId === userId);
    if (idx !== -1) {
      db.bookmarks.splice(idx, 1);
      return { ok: true, bookmarked: false };
    }
    db.bookmarks.push({ postId, userId, createdAt: (/* @__PURE__ */ new Date()).toISOString() });
    return { ok: true, bookmarked: true };
  });
}
async function hidePostForUser(postId, userId) {
  return mutatePostsDb((db) => {
    if (!db.hiddenPosts.some((h) => h.postId === postId && h.userId === userId)) {
      db.hiddenPosts.push({ postId, userId, createdAt: (/* @__PURE__ */ new Date()).toISOString() });
    }
    return { ok: true };
  });
}
async function reportPost(postId, reporterId, reason, details) {
  return mutatePostsDb((db) => {
    const post = db.posts.find((p) => p.id === postId && !p.deletedAt);
    if (!post) return { ok: false, status: 404, error: "Post not found." };
    const id = `prep-${crypto12.randomUUID()}`;
    db.reports.push({
      id,
      postId,
      reporterId,
      reason: sanitizePlainText(reason, 80) || "Inappropriate content",
      details: sanitizePlainText(details || "", 400),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    return { ok: true, id };
  });
}
async function toggleFollowAuthor(actorId, targetUserId) {
  if (actorId === targetUserId) {
    return { ok: false, status: 400, error: "You cannot follow yourself." };
  }
  return mutateProfilesDb((db) => {
    const idx = db.follows.findIndex(
      (f) => f.followerId === actorId && f.followingId === targetUserId
    );
    if (idx !== -1) {
      db.follows.splice(idx, 1);
      return { ok: true, following: false };
    }
    db.follows.push({
      followerId: actorId,
      followingId: targetUserId,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    return { ok: true, following: true };
  });
}
function buildReplyView(db, r, viewerId) {
  let likesCount = 0;
  let likedByMe = false;
  for (const l of db.likes) {
    if (l.targetType === "reply" && l.targetId === r.id) {
      likesCount += 1;
      if (viewerId && l.userId === viewerId) likedByMe = true;
    }
  }
  const { reactions, myReaction } = buildReactionsSummary2(db, "reply", r.id, viewerId);
  const repliesCount = db.replies.filter((c) => c.parentReplyId === r.id && !c.deletedAt).length;
  return {
    id: r.id,
    postId: r.postId,
    parentReplyId: r.parentReplyId,
    author: getAuthorSummary(r.authorId),
    text: r.text,
    mentions: r.mentions,
    media: r.media,
    likesCount,
    likedByMe,
    reactions,
    myReaction,
    repliesCount,
    isAuthor: Boolean(viewerId && r.authorId === viewerId),
    createdAt: r.createdAt,
    editedAt: r.editedAt
  };
}
function listReplies(postId, viewerId, options) {
  const db = readPostsDb();
  const post = db.posts.find((p) => p.id === postId && !p.deletedAt);
  if (!post || !canViewPost(post, viewerId)) {
    return { ok: false, status: 404, error: "Post not found." };
  }
  const allActive = db.replies.filter((r) => r.postId === postId && !r.deletedAt);
  const roots = allActive.filter((r) => !r.parentReplyId);
  const sort = options.sort ?? "relevant";
  const scoreReply = (r) => {
    const likes = db.likes.filter((l) => l.targetType === "reply" && l.targetId === r.id).length;
    const rx = db.reactions.filter((x) => x.targetType === "reply" && x.targetId === r.id).length;
    const kids = allActive.filter((c) => c.parentReplyId === r.id).length;
    return likes * 2 + rx * 2 + kids * 3;
  };
  roots.sort((a, b) => {
    if (sort === "newest") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (sort === "oldest") return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    const diff = scoreReply(b) - scoreReply(a);
    if (diff !== 0) return diff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
  const limit = Math.max(1, Math.min(50, options.limit ?? 20));
  const offset = Math.max(0, options.offset ?? 0);
  const slice = roots.slice(offset, offset + limit);
  const attachChildren = (parent) => {
    const view = buildReplyView(db, parent, viewerId);
    const kids = allActive.filter((c) => c.parentReplyId === parent.id).sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    view.children = kids.map(attachChildren);
    return view;
  };
  return {
    ok: true,
    replies: slice.map(attachChildren),
    total: allActive.length,
    hasMore: offset + slice.length < roots.length
  };
}
async function createReply(params) {
  const text = sanitizePlainText(params.text ?? "", REPLY_MAX_LENGTH);
  const media = sanitizeMediaList(params.media);
  if (!text && media.length === 0) {
    return { ok: false, status: 400, error: "Write a reply or attach media." };
  }
  return mutatePostsDb((db) => {
    const post = db.posts.find((p) => p.id === params.postId && !p.deletedAt);
    if (!post || !canViewPost(post, params.authorId)) {
      return { ok: false, status: 404, error: "Post not found." };
    }
    let parentReply = null;
    if (params.parentReplyId) {
      parentReply = db.replies.find(
        (r) => r.id === params.parentReplyId && r.postId === params.postId && !r.deletedAt
      ) ?? null;
      if (!parentReply) {
        return { ok: false, status: 404, error: "Parent reply not found." };
      }
    }
    const mentions = extractMentions(text);
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const reply = {
      id: `rep-${crypto12.randomUUID()}`,
      postId: params.postId,
      parentReplyId: parentReply ? parentReply.id : null,
      authorId: params.authorId,
      text,
      mentions,
      media,
      createdAt: nowIso,
      editedAt: null,
      deletedAt: null
    };
    db.replies.push(reply);
    const notifications = [];
    const actor = getAuthorSummary(params.authorId);
    const nPost = pushNotification(db, {
      userId: post.authorId,
      actorId: params.authorId,
      type: post.format === "question" ? "question_reply" : "reply",
      postId: post.id,
      replyId: reply.id,
      title: post.format === "question" ? `${actor.displayName} answered your question` : `${actor.displayName} replied to your post`,
      preview: text || "Sent a media reply",
      dedupKey: `reply:${post.id}:${reply.id}`
    });
    if (nPost) notifications.push(nPost);
    if (parentReply && parentReply.authorId !== post.authorId) {
      const nParent = pushNotification(db, {
        userId: parentReply.authorId,
        actorId: params.authorId,
        type: "reply",
        postId: post.id,
        replyId: reply.id,
        title: `${actor.displayName} replied to your comment`,
        preview: text || "Sent a media reply",
        dedupKey: `reply_parent:${parentReply.id}:${reply.id}`
      });
      if (nParent) notifications.push(nParent);
    }
    for (const handle of mentions) {
      const uid = findUserIdByUsername(handle);
      if (uid && uid !== params.authorId && uid !== post.authorId) {
        const nMention = pushNotification(db, {
          userId: uid,
          actorId: params.authorId,
          type: "mention",
          postId: post.id,
          replyId: reply.id,
          title: `${actor.displayName} mentioned you in a reply`,
          preview: text,
          dedupKey: `mention_reply:${reply.id}:${uid}`
        });
        if (nMention) notifications.push(nMention);
      }
    }
    const repliesCount = db.replies.filter((r) => r.postId === params.postId && !r.deletedAt).length;
    return {
      ok: true,
      reply: { ...buildReplyView(db, reply, params.authorId), children: [] },
      repliesCount,
      notifications
    };
  });
}
async function deleteReply(replyId, actorId) {
  return mutatePostsDb((db) => {
    const reply = db.replies.find((r) => r.id === replyId && !r.deletedAt);
    if (!reply) return { ok: false, status: 404, error: "Reply not found." };
    if (reply.authorId !== actorId) {
      return { ok: false, status: 403, error: "You can only delete your own replies." };
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    reply.deletedAt = nowIso;
    const repliesCount = db.replies.filter((r) => r.postId === reply.postId && !r.deletedAt).length;
    return { ok: true, postId: reply.postId, repliesCount };
  });
}
function listDrafts(userId) {
  const db = readPostsDb();
  return db.drafts.filter((d) => d.userId === userId).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}
async function upsertDraft(userId, payload) {
  return mutatePostsDb((db) => {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const existingIdx = payload.id ? db.drafts.findIndex((d) => d.id === payload.id && d.userId === userId) : -1;
    if (existingIdx !== -1) {
      const prev = db.drafts[existingIdx];
      const updated = {
        ...prev,
        format: payload.format ?? prev.format,
        text: typeof payload.text === "string" ? sanitizePlainText(payload.text, POST_MAX_LENGTH) : prev.text,
        media: payload.media !== void 0 ? sanitizeMediaList(payload.media) : prev.media,
        link: payload.link !== void 0 ? sanitizeLinkAttachment(payload.link) : prev.link,
        pollQuestion: typeof payload.pollQuestion === "string" ? sanitizePlainText(payload.pollQuestion, 240) : prev.pollQuestion,
        pollOptions: Array.isArray(payload.pollOptions) ? payload.pollOptions.map((o) => sanitizePlainText(String(o ?? ""), 80)).slice(0, MAX_POLL_OPTIONS) : prev.pollOptions,
        pollDurationHours: payload.pollDurationHours !== void 0 ? payload.pollDurationHours : prev.pollDurationHours,
        questionPrompt: typeof payload.questionPrompt === "string" ? sanitizePlainText(payload.questionPrompt, 240) : prev.questionPrompt,
        isGlobalDiscussion: typeof payload.isGlobalDiscussion === "boolean" ? payload.isGlobalDiscussion : prev.isGlobalDiscussion,
        topic: typeof payload.topic === "string" ? sanitizePlainText(payload.topic, 40) : prev.topic,
        visibility: payload.visibility ?? prev.visibility,
        allowRemix: typeof payload.allowRemix === "boolean" ? payload.allowRemix : prev.allowRemix,
        remixOfPostId: payload.remixOfPostId !== void 0 ? payload.remixOfPostId : prev.remixOfPostId,
        quoteOfPostId: payload.quoteOfPostId !== void 0 ? payload.quoteOfPostId : prev.quoteOfPostId,
        updatedAt: nowIso
      };
      db.drafts[existingIdx] = updated;
      return updated;
    }
    const created = {
      id: `draft-${crypto12.randomUUID()}`,
      userId,
      format: payload.format ?? "post",
      text: sanitizePlainText(payload.text ?? "", POST_MAX_LENGTH),
      media: sanitizeMediaList(payload.media),
      link: sanitizeLinkAttachment(payload.link),
      pollQuestion: sanitizePlainText(payload.pollQuestion ?? "", 240),
      pollOptions: Array.isArray(payload.pollOptions) ? payload.pollOptions.map((o) => sanitizePlainText(String(o ?? ""), 80)).slice(0, MAX_POLL_OPTIONS) : ["", ""],
      pollDurationHours: payload.pollDurationHours ?? 24,
      questionPrompt: sanitizePlainText(payload.questionPrompt ?? "", 240),
      isGlobalDiscussion: Boolean(payload.isGlobalDiscussion),
      topic: sanitizePlainText(payload.topic ?? "", 40),
      visibility: payload.visibility ?? "public",
      allowRemix: payload.allowRemix !== false,
      remixOfPostId: payload.remixOfPostId ?? null,
      quoteOfPostId: payload.quoteOfPostId ?? null,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    db.drafts.unshift(created);
    return created;
  });
}
async function removeDraft(userId, draftId) {
  return mutatePostsDb((db) => {
    const idx = db.drafts.findIndex((d) => d.id === draftId && d.userId === userId);
    if (idx === -1) return false;
    db.drafts.splice(idx, 1);
    return true;
  });
}
function listNotificationsForUser(userId) {
  const db = readPostsDb();
  const mine = db.notifications.filter((n) => n.userId === userId);
  const unreadCount = mine.filter((n) => !n.readAt).length;
  return {
    notifications: mine.slice(0, 60).map(toNotificationView),
    unreadCount
  };
}
async function markNotificationsRead(userId, notificationId) {
  return mutatePostsDb((db) => {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    let count = 0;
    for (const n of db.notifications) {
      if (n.userId !== userId || n.readAt) continue;
      if (!notificationId || n.id === notificationId) {
        n.readAt = nowIso;
        count += 1;
      }
    }
    return count;
  });
}
function searchMentionUsers(viewerId, q) {
  const clean = q.trim().replace(/^@/, "").toLowerCase();
  const profilesDb = readProfilesDb();
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  for (const [uid, acc] of Object.entries(profilesDb.accounts)) {
    if (isBlockedBetween2(viewerId, uid)) continue;
    const uname = acc.core.username.toLowerCase();
    const dname = (acc.core.displayName || "").toLowerCase();
    if (!clean || uname.includes(clean) || dname.includes(clean)) {
      seen.add(uid);
      out.push({
        userId: uid,
        username: acc.core.username,
        displayUsername: acc.core.displayUsername || acc.core.username,
        displayName: acc.core.displayName || acc.core.username,
        avatarUrl: acc.core.avatarUrl || null,
        verified: Boolean(acc.core.verified || acc.core.goldBadge),
        goldBadge: Boolean(acc.core.goldBadge)
      });
    }
    if (out.length >= 10) break;
  }
  if (out.length < 10) {
    const authDb = readAuthDb();
    for (const u of authDb.users) {
      if (seen.has(u.id) || isBlockedBetween2(viewerId, u.id)) continue;
      const uname = u.username.toLowerCase();
      const dname = (u.fullName || "").toLowerCase();
      if (!clean || uname.includes(clean) || dname.includes(clean)) {
        out.push({
          userId: u.id,
          username: uname,
          displayUsername: u.username,
          displayName: u.fullName || u.username,
          avatarUrl: u.avatarUrl || null,
          verified: Boolean(u.emailVerified),
          goldBadge: false
        });
      }
      if (out.length >= 10) break;
    }
  }
  return out;
}

// server/posts/routes.ts
var broadcaster2 = null;
function registerPostsBroadcaster(b) {
  broadcaster2 = b;
}
function getOptionalViewer(req) {
  try {
    const resolved = resolveAuthenticatedSession(req);
    if (!resolved) return null;
    return { userId: resolved.user.id, username: resolved.user.username };
  } catch {
    return null;
  }
}
function requireAuth2(req, res) {
  const viewer = getOptionalViewer(req);
  if (!viewer) {
    res.status(401).json({ error: "Sign in to interact on Tressle." });
    return null;
  }
  return viewer;
}
function emitNotifications(notifications) {
  if (!broadcaster2) return;
  for (const n of notifications) {
    if (n && n.userId) {
      broadcaster2.emitPostNotification(n.userId, n);
    }
  }
}
function emitPublicPostEvent(post, type) {
  if (!broadcaster2 || post.visibility !== "public") return;
  broadcaster2.emitPostEvent(type, { post });
}
var VALID_TABS = /* @__PURE__ */ new Set(["for-you", "following", "trending", "global", "saved"]);
var VALID_FORMATS = /* @__PURE__ */ new Set(["post", "poll", "question", "quote", "remix"]);
var VALID_VISIBILITIES = /* @__PURE__ */ new Set(["public", "followers", "private"]);
function mountPostsRoutes(app2) {
  const router = express3.Router();
  router.use((req, res, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      if (!isValidCsrfRequest(req)) {
        res.status(403).json({ error: "Invalid request origin." });
        return;
      }
    }
    next();
  });
  router.post("/media/upload", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const rl = await consumeRateLimit(`post-media:${auth.userId}`, 30, 60);
    if (!rl.allowed) {
      res.status(429).json({ error: `Slow down. Retry in ${rl.retryAfterSeconds}s.` });
      return;
    }
    const schema = z3.object({
      dataUrl: z3.string().min(10).max(22 * 1024 * 1024),
      fileName: z3.string().min(1).max(160).default("media"),
      alt: z3.string().max(200).optional()
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid media upload payload." });
      return;
    }
    const cleanName = sanitizeOriginalFileName(parsed.data.fileName);
    const verifiedRes = parseAndVerifyAttachmentPayload(parsed.data.dataUrl, cleanName);
    if (!verifiedRes.ok) {
      res.status(400).json({ error: verifiedRes.error });
      return;
    }
    const { verified } = verifiedRes;
    if (verified.mediaType !== "image" && verified.mediaType !== "video") {
      res.status(400).json({ error: "Only image and video files can be attached to posts." });
      return;
    }
    const mediaId = `pm-${crypto13.randomUUID().replace(/-/g, "").slice(0, 20)}`;
    const stored = writeAttachmentBinary(mediaId, verified.ext, verified.buffer);
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    await mutatePostsDb((db) => {
      db.media.push({
        id: mediaId,
        uploaderId: auth.userId,
        mediaType: verified.mediaType === "video" ? "video" : "image",
        mimeType: verified.mimeType,
        originalName: cleanName,
        byteSize: verified.byteSize,
        width: verified.width,
        height: verified.height,
        storageKey: stored.storageKey,
        inlineBase64: stored.inlineBase64,
        createdAt: nowIso
      });
    });
    res.status(201).json({
      media: {
        id: mediaId,
        mediaType: verified.mediaType === "video" ? "video" : "image",
        mimeType: verified.mimeType,
        url: `/api/posts/media/${mediaId}`,
        originalName: cleanName,
        byteSize: verified.byteSize,
        ...verified.width ? { width: verified.width } : {},
        ...verified.height ? { height: verified.height } : {},
        ...parsed.data.alt ? { alt: parsed.data.alt.trim().slice(0, 200) } : {}
      }
    });
  });
  router.get("/media/:id", (req, res) => {
    const mediaId = String(req.params.id || "").trim();
    const db = readPostsDb();
    const entry = db.media.find((m) => m.id === mediaId);
    if (!entry) {
      res.status(404).json({ error: "Media not found." });
      return;
    }
    const buf = readAttachmentBinary(entry.storageKey, entry.inlineBase64);
    if (!buf) {
      res.status(404).json({ error: "Media file unavailable." });
      return;
    }
    res.setHeader("Content-Type", entry.mimeType);
    res.setHeader("Content-Disposition", computeContentDisposition(entry.mimeType, entry.originalName));
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.send(buf);
  });
  router.get("/feed", (req, res) => {
    const viewer = getOptionalViewer(req);
    const rawTab = typeof req.query.tab === "string" ? req.query.tab : "for-you";
    const tab = VALID_TABS.has(rawTab) ? rawTab : "for-you";
    if (tab === "saved" && !viewer) {
      res.status(401).json({ error: "Sign in to view your saved posts." });
      return;
    }
    const rawSort = typeof req.query.sort === "string" ? req.query.sort : "recent";
    const sort = rawSort === "popular" || rawSort === "active" ? rawSort : "recent";
    const topic = typeof req.query.topic === "string" ? req.query.topic.slice(0, 50) : void 0;
    const hashtag = typeof req.query.hashtag === "string" ? req.query.hashtag.slice(0, 50) : void 0;
    const authorId = typeof req.query.authorId === "string" ? req.query.authorId.slice(0, 128) : void 0;
    const q = typeof req.query.q === "string" ? req.query.q.slice(0, 100) : void 0;
    const limit = Number(req.query.limit) || 20;
    const offset = Number(req.query.offset) || 0;
    const feed = queryFeed(viewer?.userId ?? null, { tab, sort, topic, hashtag, authorId, q, limit, offset });
    res.json(feed);
  });
  router.get("/trending", (req, res) => {
    const viewer = getOptionalViewer(req);
    const trending = getTrendingData(viewer?.userId ?? null);
    res.json(trending);
  });
  router.get("/global", (req, res) => {
    const viewer = getOptionalViewer(req);
    const rawSort = typeof req.query.sort === "string" ? req.query.sort : "recent";
    const sort = rawSort === "popular" || rawSort === "active" ? rawSort : "recent";
    const topic = typeof req.query.topic === "string" ? req.query.topic.slice(0, 50) : void 0;
    const hashtag = typeof req.query.hashtag === "string" ? req.query.hashtag.slice(0, 50) : void 0;
    const q = typeof req.query.q === "string" ? req.query.q.slice(0, 100) : void 0;
    const limit = Number(req.query.limit) || 20;
    const offset = Number(req.query.offset) || 0;
    const feed = queryFeed(viewer?.userId ?? null, {
      tab: "global",
      sort,
      topic,
      hashtag,
      q,
      limit,
      offset
    });
    const topics = getGlobalTopics(viewer?.userId ?? null);
    res.json({ ...feed, topics });
  });
  router.get("/saved", (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const limit = Number(req.query.limit) || 20;
    const offset = Number(req.query.offset) || 0;
    const feed = queryFeed(auth.userId, { tab: "saved", limit, offset });
    res.json(feed);
  });
  router.get("/link-preview", async (req, res) => {
    const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
      res.status(400).json({ error: "Enter a valid http(s) URL." });
      return;
    }
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const rl = await consumeRateLimit(`post-link:${auth.userId}`, 25, 60);
    if (!rl.allowed) {
      res.status(429).json({ error: "Too many link preview requests. Try again shortly." });
      return;
    }
    try {
      const metaResult = await fetchWebsiteMetadata(rawUrl);
      if (!metaResult.ok) {
        res.json({
          link: {
            url: rawUrl,
            title: rawUrl
          }
        });
        return;
      }
      const { meta } = metaResult;
      res.json({
        link: {
          url: rawUrl,
          title: meta.title || rawUrl,
          description: meta.description || void 0,
          siteName: meta.siteName || void 0,
          imageUrl: meta.imageUrl || void 0
        }
      });
    } catch {
      res.json({ link: { url: rawUrl, title: rawUrl } });
    }
  });
  router.get("/users/mention", (req, res) => {
    const viewer = getOptionalViewer(req);
    const q = typeof req.query.q === "string" ? req.query.q.slice(0, 60) : "";
    const users = searchMentionUsers(viewer?.userId ?? "", q);
    res.json({ users });
  });
  router.get("/drafts", (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const drafts = listDrafts(auth.userId);
    res.json({ drafts });
  });
  router.post("/drafts", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const draft = await upsertDraft(auth.userId, {
      id: typeof body.id === "string" ? body.id : void 0,
      format: VALID_FORMATS.has(body.format) ? body.format : "post",
      text: typeof body.text === "string" ? body.text : "",
      media: Array.isArray(body.media) ? body.media : [],
      link: body.link ? body.link : null,
      pollQuestion: typeof body.pollQuestion === "string" ? body.pollQuestion : "",
      pollOptions: Array.isArray(body.pollOptions) ? body.pollOptions.map((o) => String(o ?? "")) : ["", ""],
      pollDurationHours: body.pollDurationHours === null ? null : typeof body.pollDurationHours === "number" ? body.pollDurationHours : 24,
      questionPrompt: typeof body.questionPrompt === "string" ? body.questionPrompt : "",
      isGlobalDiscussion: Boolean(body.isGlobalDiscussion),
      topic: typeof body.topic === "string" ? body.topic : "",
      visibility: VALID_VISIBILITIES.has(body.visibility) ? body.visibility : "public",
      allowRemix: body.allowRemix !== false,
      remixOfPostId: typeof body.remixOfPostId === "string" ? body.remixOfPostId : null,
      quoteOfPostId: typeof body.quoteOfPostId === "string" ? body.quoteOfPostId : null
    });
    res.status(201).json({ draft });
  });
  router.patch("/drafts/:id", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const draft = await upsertDraft(auth.userId, {
      ...body,
      id: String(req.params.id || "")
    });
    res.json({ draft });
  });
  router.delete("/drafts/:id", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const ok = await removeDraft(auth.userId, String(req.params.id || ""));
    if (!ok) {
      res.status(404).json({ error: "Draft not found." });
      return;
    }
    res.json({ ok: true });
  });
  router.get("/notifications", (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const out = listNotificationsForUser(auth.userId);
    res.json(out);
  });
  router.post("/notifications/read", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const notificationId = typeof req.body?.notificationId === "string" ? req.body.notificationId : void 0;
    const marked = await markNotificationsRead(auth.userId, notificationId);
    res.json({ ok: true, marked });
  });
  router.post("/replies/:replyId/like", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const outcome = await toggleLike("reply", String(req.params.replyId || ""), auth.userId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    emitNotifications([outcome.notification]);
    res.json({ liked: outcome.liked, likesCount: outcome.likesCount });
  });
  router.post("/replies/:replyId/react", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const reactionKey = req.body?.reaction === null || typeof req.body?.reaction === "string" ? req.body.reaction : null;
    const outcome = await setReaction("reply", String(req.params.replyId || ""), auth.userId, reactionKey);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    emitNotifications([outcome.notification]);
    res.json({ reactions: outcome.reactions, myReaction: outcome.myReaction, total: outcome.total });
  });
  router.delete("/replies/:replyId", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const outcome = await deleteReply(String(req.params.replyId || ""), auth.userId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (broadcaster2) {
      broadcaster2.emitPostEvent("post.engagement", {
        postId: outcome.postId,
        repliesCount: outcome.repliesCount
      });
    }
    res.json({ ok: true, postId: outcome.postId, repliesCount: outcome.repliesCount });
  });
  router.get("/:id", (req, res) => {
    const viewer = getOptionalViewer(req);
    const db = readPostsDb();
    const post = db.posts.find((p) => p.id === req.params.id && !p.deletedAt);
    if (!post || !canViewPost(post, viewer?.userId ?? null)) {
      res.status(404).json({ error: "Post not found." });
      return;
    }
    res.json({ post: buildPostView(db, post, viewer?.userId ?? null) });
  });
  router.post("/", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const rl = await consumeRateLimit(`post-create:${auth.userId}`, 25, 60);
    if (!rl.allowed) {
      res.status(429).json({ error: `Slow down. Retry in ${rl.retryAfterSeconds}s.` });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const outcome = await createPost({
      authorId: auth.userId,
      format: VALID_FORMATS.has(body.format) ? body.format : "post",
      text: typeof body.text === "string" ? body.text : "",
      media: body.media,
      link: body.link,
      pollQuestion: typeof body.pollQuestion === "string" ? body.pollQuestion : void 0,
      pollOptions: Array.isArray(body.pollOptions) ? body.pollOptions.map((o) => String(o ?? "")) : void 0,
      pollDurationHours: body.pollDurationHours === null ? null : typeof body.pollDurationHours === "number" ? body.pollDurationHours : void 0,
      questionPrompt: typeof body.questionPrompt === "string" ? body.questionPrompt : void 0,
      isGlobalDiscussion: Boolean(body.isGlobalDiscussion),
      topic: typeof body.topic === "string" ? body.topic : void 0,
      visibility: VALID_VISIBILITIES.has(body.visibility) ? body.visibility : "public",
      allowRemix: body.allowRemix !== false,
      quoteOfPostId: typeof body.quoteOfPostId === "string" ? body.quoteOfPostId : null,
      remixOfPostId: typeof body.remixOfPostId === "string" ? body.remixOfPostId : null
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    emitPublicPostEvent(outcome.post, "post.created");
    emitNotifications(outcome.notifications);
    res.status(201).json({ post: outcome.post });
  });
  router.patch("/:id", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const outcome = await updatePost(String(req.params.id || ""), auth.userId, {
      ...typeof body.text === "string" ? { text: body.text } : {},
      ...body.media !== void 0 ? { media: body.media } : {},
      ...body.link !== void 0 ? { link: body.link } : {},
      ...body.questionPrompt !== void 0 ? { questionPrompt: typeof body.questionPrompt === "string" ? body.questionPrompt : null } : {},
      ...body.topic !== void 0 ? { topic: typeof body.topic === "string" ? body.topic : null } : {},
      ...VALID_VISIBILITIES.has(body.visibility) ? { visibility: body.visibility } : {},
      ...typeof body.allowRemix === "boolean" ? { allowRemix: body.allowRemix } : {},
      ...typeof body.pinned === "boolean" ? { pinned: body.pinned } : {}
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    emitPublicPostEvent(outcome.post, "post.updated");
    res.json({ post: outcome.post });
  });
  router.delete("/:id", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const outcome = await deletePost(String(req.params.id || ""), auth.userId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (broadcaster2) {
      broadcaster2.emitPostEvent("post.deleted", { postId: outcome.postId });
    }
    res.json({ ok: true, postId: outcome.postId });
  });
  router.post("/:id/like", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const postId = String(req.params.id || "");
    const outcome = await toggleLike("post", postId, auth.userId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (broadcaster2) {
      broadcaster2.emitPostEvent("post.engagement", { postId, likesCount: outcome.likesCount });
    }
    emitNotifications([outcome.notification]);
    res.json({ liked: outcome.liked, likesCount: outcome.likesCount });
  });
  router.post("/:id/react", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const postId = String(req.params.id || "");
    const reactionKey = req.body?.reaction === null || typeof req.body?.reaction === "string" ? req.body.reaction : null;
    const outcome = await setReaction("post", postId, auth.userId, reactionKey);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (broadcaster2) {
      broadcaster2.emitPostEvent("post.engagement", {
        postId,
        totalReactions: outcome.total
      });
    }
    emitNotifications([outcome.notification]);
    res.json({ reactions: outcome.reactions, myReaction: outcome.myReaction, total: outcome.total });
  });
  router.post("/:id/vote", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const postId = String(req.params.id || "");
    const optionId = typeof req.body?.optionId === "string" ? req.body.optionId : "";
    if (!optionId) {
      res.status(400).json({ error: "Select a poll option." });
      return;
    }
    const outcome = await voteOnPoll(postId, optionId, auth.userId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (broadcaster2) {
      broadcaster2.emitPostEvent("post.engagement", {
        postId,
        pollTotalVotes: outcome.poll.totalVotes
      });
    }
    emitNotifications([outcome.notification]);
    res.json({ poll: outcome.poll });
  });
  router.get("/:id/poll-voters", (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const outcome = getPollVoters(String(req.params.id || ""), auth.userId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ voters: outcome.voters });
  });
  router.post("/:id/repost", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const postId = String(req.params.id || "");
    const outcome = await toggleRepost(postId, auth.userId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (broadcaster2) {
      broadcaster2.emitPostEvent("post.engagement", { postId, repostsCount: outcome.repostsCount });
    }
    emitNotifications([outcome.notification]);
    res.json({ reposted: outcome.reposted, repostsCount: outcome.repostsCount });
  });
  router.post("/:id/bookmark", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const outcome = await toggleBookmark(String(req.params.id || ""), auth.userId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ bookmarked: outcome.bookmarked });
  });
  router.post("/:id/hide", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    await hidePostForUser(String(req.params.id || ""), auth.userId);
    res.json({ ok: true });
  });
  router.post("/:id/report", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const reason = typeof req.body?.reason === "string" ? req.body.reason : "Inappropriate content";
    const details = typeof req.body?.details === "string" ? req.body.details : "";
    const outcome = await reportPost(String(req.params.id || ""), auth.userId, reason, details);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.status(201).json({ ok: true, id: outcome.id });
  });
  router.post("/:id/follow", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const db = readPostsDb();
    const post = db.posts.find((p) => p.id === req.params.id && !p.deletedAt);
    const targetUserId = typeof req.body?.authorId === "string" && req.body.authorId.trim() ? req.body.authorId.trim() : post?.authorId || "";
    if (!targetUserId) {
      res.status(404).json({ error: "Author not found." });
      return;
    }
    const outcome = await toggleFollowAuthor(auth.userId, targetUserId);
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ following: outcome.following, authorId: targetUserId });
  });
  router.get("/:id/replies", (req, res) => {
    const viewer = getOptionalViewer(req);
    const rawSort = typeof req.query.sort === "string" ? req.query.sort : "relevant";
    const sort = rawSort === "newest" || rawSort === "oldest" ? rawSort : "relevant";
    const limit = Number(req.query.limit) || 20;
    const offset = Number(req.query.offset) || 0;
    const outcome = listReplies(String(req.params.id || ""), viewer?.userId ?? null, {
      sort,
      limit,
      offset
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ replies: outcome.replies, total: outcome.total, hasMore: outcome.hasMore });
  });
  router.post("/:id/replies", async (req, res) => {
    const auth = requireAuth2(req, res);
    if (!auth) return;
    const rl = await consumeRateLimit(`post-reply:${auth.userId}`, 40, 60);
    if (!rl.allowed) {
      res.status(429).json({ error: `Slow down. Retry in ${rl.retryAfterSeconds}s.` });
      return;
    }
    const postId = String(req.params.id || "");
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const outcome = await createReply({
      postId,
      authorId: auth.userId,
      parentReplyId: typeof body.parentReplyId === "string" ? body.parentReplyId : null,
      text: typeof body.text === "string" ? body.text : "",
      media: body.media
    });
    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    if (broadcaster2) {
      broadcaster2.emitPostEvent("post.engagement", {
        postId,
        repliesCount: outcome.repliesCount
      });
    }
    emitNotifications(outcome.notifications);
    res.status(201).json({ reply: outcome.reply, repliesCount: outcome.repliesCount });
  });
  app2.use("/api/posts", router);
}

// server/profiles/routes.ts
import crypto16 from "node:crypto";
import express4 from "express";

// server/realtime/wsServer.ts
import crypto14 from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
function getBus() {
  if (!globalThis.__tressleRealtimeBus) {
    globalThis.__tressleRealtimeBus = {
      clients: /* @__PURE__ */ new Set(),
      roomMembers: /* @__PURE__ */ new Map(),
      userConnections: /* @__PURE__ */ new Map(),
      seenMessageIds: /* @__PURE__ */ new Map()
    };
  }
  return globalThis.__tressleRealtimeBus;
}
function isUserOnline(userId) {
  const count = getBus().userConnections.get(userId) ?? 0;
  return count > 0;
}
function sendJson(ws, event) {
  if (ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(event));
  } catch {
  }
}
function broadcastToRoom(room, event, excludeClientId) {
  const bus = getBus();
  const members = bus.roomMembers.get(room);
  if (!members) return;
  for (const member of members) {
    if (excludeClientId && member.clientId === excludeClientId) continue;
    sendJson(member.ws, event);
  }
}
function emitProfileUpdated(bundle) {
  const payload = {
    userId: bundle.core.userId,
    username: bundle.core.username,
    revision: bundle.core.revision ?? 0,
    updatedAt: bundle.core.updatedAt,
    core: bundle.core,
    identity: bundle.identity,
    integrations: bundle.integrations
  };
  const event = { type: "profile:updated", payload };
  broadcastToRoom(`user:${bundle.core.userId}`, event);
  broadcastToRoom(`profile:${bundle.core.username.toLowerCase()}`, event);
}
function emitChatMessage(threadId, recipientId, message) {
  const event = { type: "chat:message", payload: { threadId, message } };
  broadcastToRoom(`chat:${threadId}`, event);
  broadcastToRoom(`user:${recipientId}`, event);
  broadcastToRoom(`user:${message.senderId}`, event);
}
function emitMessagingEventToMembers(memberIds, event) {
  const frame = {
    type: "messaging:event",
    payload: event
  };
  const sentUsers = /* @__PURE__ */ new Set();
  for (const uid of memberIds) {
    if (!uid || sentUsers.has(uid)) continue;
    sentUsers.add(uid);
    broadcastToRoom(`user:${uid}`, frame);
  }
}
function emitMessagingNotification(userId, notification) {
  broadcastToRoom(`user:${userId}`, {
    type: "messaging:event",
    payload: {
      eventSeq: 0,
      eventId: `notif-${String(notification.id ?? crypto14.randomUUID())}`,
      type: "notification.created",
      conversationId: String(notification.conversationId ?? ""),
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      payload: notification
    }
  });
}
function emitPostEvent(type, payload) {
  const bus = getBus();
  const frame = {
    type: "posts:event",
    payload: {
      eventType: type,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      ...payload
    }
  };
  for (const client of bus.clients) {
    sendJson(client.ws, frame);
  }
}
function emitPostNotification(userId, notification) {
  broadcastToRoom(`user:${userId}`, {
    type: "posts:notification",
    payload: notification
  });
}
registerOnlinePresenceLookup(isUserOnline);
registerMessagingBroadcaster({
  emitMessagingEvent: emitMessagingEventToMembers,
  emitNotification: emitMessagingNotification
});
registerPostsBroadcaster({
  emitPostEvent,
  emitPostNotification
});

// server/profiles/media.ts
import crypto15 from "node:crypto";
import fs8 from "node:fs";
import os6 from "node:os";
import path8 from "node:path";
var IS_SERVERLESS7 = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
var DATA_DIR6 = IS_SERVERLESS7 ? path8.resolve(os6.tmpdir(), "pendiv-data") : path8.resolve(process.cwd(), "data");
var UPLOAD_DIR = path8.resolve(DATA_DIR6, "uploads");
var MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
var DATA_URL_RE2 = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i;
var SAFE_MEDIA_FILE_RE = /^[a-f0-9-]{8,64}\.(png|jpg|jpeg|webp|gif)$/i;
var MIME_BY_EXT = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif"
};
function detectImageExtension(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71 && buf[4] === 13 && buf[5] === 10 && buf[6] === 26 && buf[7] === 10) {
    return "png";
  }
  if (buf[0] === 255 && buf[1] === 216 && buf[2] === 255) {
    return "jpg";
  }
  if (buf[0] === 71 && buf[1] === 73 && buf[2] === 70 && buf[3] === 56 && (buf[4] === 55 || buf[4] === 57) && buf[5] === 97) {
    return "gif";
  }
  if (buf[0] === 82 && buf[1] === 73 && buf[2] === 70 && buf[3] === 70 && buf[8] === 87 && buf[9] === 69 && buf[10] === 66 && buf[11] === 80) {
    return "webp";
  }
  return null;
}
function saveUploadedImageDataUrl(rawDataUrl) {
  if (typeof rawDataUrl !== "string" || !rawDataUrl.trim()) {
    return { ok: false, error: "Missing image payload." };
  }
  const match = rawDataUrl.trim().match(DATA_URL_RE2);
  if (!match) {
    return { ok: false, error: "Only PNG, JPG, WebP, and GIF images are supported." };
  }
  let buffer;
  try {
    buffer = Buffer.from(match[2], "base64");
  } catch {
    return { ok: false, error: "Invalid image encoding." };
  }
  if (buffer.length === 0) {
    return { ok: false, error: "Uploaded image is empty." };
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "Image must be 5 MB or smaller." };
  }
  const verifiedExt = detectImageExtension(buffer);
  if (!verifiedExt) {
    return { ok: false, error: "File content does not match a valid image format." };
  }
  const normalizedDataUrl = `data:${MIME_BY_EXT[verifiedExt]};base64,${buffer.toString("base64")}`;
  if (IS_SERVERLESS7) {
    const fileId2 = `${crypto15.randomUUID()}.${verifiedExt}`;
    return {
      ok: true,
      fileId: fileId2,
      url: normalizedDataUrl,
      contentType: MIME_BY_EXT[verifiedExt],
      size: buffer.length
    };
  }
  if (!fs8.existsSync(UPLOAD_DIR)) {
    fs8.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
  const fileId = `${crypto15.randomUUID()}.${verifiedExt}`;
  const targetPath = path8.resolve(UPLOAD_DIR, fileId);
  if (!targetPath.startsWith(UPLOAD_DIR + path8.sep)) {
    return { ok: false, error: "Invalid upload destination." };
  }
  fs8.writeFileSync(targetPath, buffer);
  return {
    ok: true,
    fileId,
    url: `/api/profiles/media/${fileId}`,
    contentType: MIME_BY_EXT[verifiedExt],
    size: buffer.length
  };
}
function resolveUploadedMediaFile(fileId) {
  if (!SAFE_MEDIA_FILE_RE.test(fileId)) return null;
  const targetPath = path8.resolve(UPLOAD_DIR, fileId);
  if (!targetPath.startsWith(UPLOAD_DIR + path8.sep)) return null;
  if (!fs8.existsSync(targetPath)) return null;
  const ext = path8.extname(fileId).slice(1).toLowerCase();
  const contentType = MIME_BY_EXT[ext];
  if (!contentType) return null;
  return { filePath: targetPath, contentType };
}

// server/profiles/routes.ts
function getOptionalViewerId(req) {
  try {
    const resolved = resolveAuthenticatedSession(req);
    return resolved ? resolved.user.id : null;
  } catch {
    return null;
  }
}
function hashVisitorFingerprint(req) {
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket?.remoteAddress || "local";
  const ua = req.headers["user-agent"] || "browser";
  return crypto16.createHash("sha256").update(`${ip}|${ua}`).digest("hex").slice(0, 16);
}
function resolveCoarseRegion(req) {
  const country = req.headers["x-vercel-ip-country"] || req.headers["cf-ipcountry"] || "";
  if (country && /^[A-Z]{2}$/.test(country.trim().toUpperCase())) {
    return country.trim().toUpperCase();
  }
  const tz = typeof req.body?.timezone === "string" ? req.body.timezone : "";
  if (tz.includes("/")) {
    return tz.split("/")[0].slice(0, 24);
  }
  return "Global";
}
function mountProfileRoutes(app2) {
  const router = express4.Router();
  router.use((req, res, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      if (!isValidCsrfRequest(req)) {
        res.status(403).json({ error: "Invalid request origin." });
        return;
      }
    }
    next();
  });
  router.get("/themes", (_req, res) => {
    res.json({
      themes: Object.values(BUILT_IN_THEMES),
      templates: PROFILE_TEMPLATES.map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        themeId: t.themeId,
        snapshot: t.buildSnapshot()
      })),
      widgets: WIDGET_LIBRARY_CATALOG
    });
  });
  router.get("/sitemap.xml", (req, res) => {
    const db = readProfilesDb();
    const host = req.headers["x-forwarded-host"]?.split(",")[0]?.trim() || req.headers.host || "tressles.vercel.app";
    const proto = req.headers["x-forwarded-proto"] === "http" ? "http" : "https";
    const baseUrl = `${proto}://${host}`;
    const urls = Object.values(db.accounts).filter((acc) => acc.privacy.profileVisibility === "public" && acc.privacy.seo.allowSearchIndexing).map(
      (acc) => `  <url><loc>${baseUrl}/@${encodeURIComponent(acc.core.username)}</loc><lastmod>${acc.core.updatedAt.slice(0, 10)}</lastmod></url>`
    ).join("\n");
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`);
  });
  const USERNAME_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1e3;
  const VALID_FONT_IDS = /* @__PURE__ */ new Set([
    "space-grotesk",
    "inter",
    "dm-sans",
    "ibm-plex-sans",
    "manrope",
    "sora",
    "instrument-serif",
    "jetbrains-mono"
  ]);
  const VALID_PROJECT_STATUSES = /* @__PURE__ */ new Set([
    "Concept",
    "In Development",
    "Beta",
    "Released",
    "Completed",
    "Maintained",
    "On Hold",
    "Archived"
  ]);
  function sanitizeTechTags(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const item of raw) {
      if (out.length >= 12) break;
      const cleaned = sanitizePlainText(item, 32).replace(/\s+/g, "-");
      if (!cleaned) continue;
      const lower = cleaned.toLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      out.push(cleaned);
    }
    return out;
  }
  function sanitizeWebsiteMeta(raw) {
    if (!raw || typeof raw !== "object") return null;
    const obj = raw;
    const title = sanitizePlainText(obj.title, 140) || void 0;
    const description = sanitizePlainText(obj.description, 260) || void 0;
    const siteName = sanitizePlainText(obj.siteName, 80) || void 0;
    const faviconUrl = typeof obj.faviconUrl === "string" ? sanitizeHttpUrl(obj.faviconUrl) || void 0 : void 0;
    const imageUrl = typeof obj.imageUrl === "string" ? sanitizeHttpUrl(obj.imageUrl) || void 0 : void 0;
    if (!title && !description && !siteName && !faviconUrl && !imageUrl) return null;
    return {
      title,
      description,
      siteName,
      faviconUrl,
      imageUrl,
      fetchedAt: typeof obj.fetchedAt === "string" ? obj.fetchedAt.slice(0, 40) : (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  function sanitizeRepoMeta(raw) {
    if (!raw || typeof raw !== "object") return null;
    const obj = raw;
    const fullName = sanitizePlainText(obj.fullName, 140);
    const name = sanitizePlainText(obj.name, 100);
    if (!fullName || !name) return null;
    return {
      fullName,
      name,
      description: sanitizePlainText(obj.description, 260) || void 0,
      avatarUrl: typeof obj.avatarUrl === "string" ? sanitizeHttpUrl(obj.avatarUrl) || void 0 : void 0,
      stars: typeof obj.stars === "number" && Number.isFinite(obj.stars) && obj.stars >= 0 ? obj.stars : void 0,
      language: sanitizePlainText(obj.language, 48) || void 0,
      fetchedAt: typeof obj.fetchedAt === "string" ? obj.fetchedAt.slice(0, 40) : (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  router.get("/media/:fileId", (req, res) => {
    const resolved = resolveUploadedMediaFile(req.params.fileId);
    if (!resolved) {
      res.status(404).json({ error: "Media not found." });
      return;
    }
    res.setHeader("Content-Type", resolved.contentType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.sendFile(resolved.filePath);
  });
  router.post("/me/upload-image", (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const saved = saveUploadedImageDataUrl(req.body?.dataUrl);
    if (!saved.ok) {
      res.status(400).json({ error: saved.error });
      return;
    }
    res.status(201).json({ url: saved.url, fileId: saved.fileId, size: saved.size });
  });
  router.post("/me/metadata/website", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const rawUrl = typeof req.body?.url === "string" ? req.body.url.trim() : "";
    if (!rawUrl) {
      res.status(400).json({ error: "Provide a website URL." });
      return;
    }
    const result = await fetchWebsiteMetadata(rawUrl);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ meta: result.meta });
  });
  router.post("/me/metadata/github", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const rawUrl = typeof req.body?.url === "string" ? req.body.url.trim() : "";
    if (!rawUrl) {
      res.status(400).json({ error: "Provide a GitHub repository URL." });
      return;
    }
    const result = await fetchGitHubRepoMetadata(rawUrl);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ meta: result.meta, canonicalUrl: result.canonicalUrl });
  });
  router.get("/me", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Sign in to access your Tressle profile." });
      return;
    }
    const bundle = await mutateProfilesDb((db) => {
      ensureUserProfileInDb(db, authSession.user);
      return buildOwnerBundle(db, authSession.user.id);
    });
    res.setHeader("Cache-Control", "no-store, must-revalidate");
    res.json(bundle);
  });
  router.post("/me/hydrate", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const body = req.body ?? {};
    const incomingCore = body.core && typeof body.core === "object" ? body.core : null;
    const incomingIdentity = body.identity && typeof body.identity === "object" ? body.identity : null;
    const incomingIntegrations = Array.isArray(body.integrations) ? body.integrations : null;
    const incomingRev = typeof incomingCore?.revision === "number" && Number.isFinite(incomingCore.revision) ? Math.max(0, Math.floor(incomingCore.revision)) : 1;
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const currentRev = acc.core.revision ?? 0;
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      if (currentRev > incomingRev) {
        return buildOwnerBundle(db, acc.core.userId);
      }
      if (incomingCore) {
        if (typeof incomingCore.displayName === "string") {
          acc.core.displayName = sanitizePlainText(incomingCore.displayName, 80, acc.core.displayName);
        }
        if (typeof incomingCore.displayNameFont === "string" && VALID_FONT_IDS.has(incomingCore.displayNameFont)) {
          acc.core.displayNameFont = incomingCore.displayNameFont;
        }
        if (typeof incomingCore.mobileAvatarPosition === "string" && ["left", "center", "right"].includes(incomingCore.mobileAvatarPosition)) {
          acc.core.mobileAvatarPosition = incomingCore.mobileAvatarPosition;
        }
        if (incomingCore.avatarUrl === null || typeof incomingCore.avatarUrl === "string") {
          acc.core.avatarUrl = incomingCore.avatarUrl ? sanitizeMediaOrHttpUrl(incomingCore.avatarUrl) || acc.core.avatarUrl : null;
        }
        if (typeof incomingCore.professionalTitle === "string") {
          acc.core.professionalTitle = sanitizePlainText(incomingCore.professionalTitle, 100);
          acc.identity.title = acc.core.professionalTitle;
        }
        if (typeof incomingCore.bio === "string") {
          acc.core.bio = sanitizePlainText(incomingCore.bio, 500);
        }
        if (typeof incomingCore.location === "string") {
          const loc = sanitizePlainText(incomingCore.location, 80);
          if (!loc || isValidDetectedLocationFormat(loc)) {
            acc.core.location = loc;
          }
        }
        if (typeof incomingCore.website === "string") {
          const rawSite = incomingCore.website.trim();
          if (!rawSite) {
            acc.core.website = "";
          } else if (isValidLegitWebsiteUrl(rawSite)) {
            acc.core.website = sanitizeLegitWebsiteUrl(rawSite);
          }
        }
        if (typeof incomingCore.organizationAffiliation === "string") {
          acc.core.organizationAffiliation = sanitizePlainText(incomingCore.organizationAffiliation, 80);
        }
        if (typeof incomingCore.birthday === "string" && !acc.core.birthdayLocked && !acc.core.birthday) {
          const cleanBirthday = sanitizeBirthdayIso(incomingCore.birthday);
          if (cleanBirthday) {
            acc.core.birthday = cleanBirthday;
            acc.core.birthdayLocked = true;
          }
        }
        if (typeof incomingCore.status === "string" && ["unset", "available", "building", "busy", "open-to-collab", "offline"].includes(incomingCore.status)) {
          acc.core.status = incomingCore.status;
        }
        if (typeof incomingCore.statusMessage === "string") {
          acc.core.statusMessage = sanitizePlainText(incomingCore.statusMessage, 120);
        }
        if (incomingCore.header && typeof incomingCore.header === "object") {
          const h = incomingCore.header;
          const nextBannerUrl = h.bannerImageUrl === null ? null : typeof h.bannerImageUrl === "string" ? sanitizeMediaOrHttpUrl(h.bannerImageUrl) || null : acc.core.header.bannerImageUrl;
          acc.core.header = {
            ...acc.core.header,
            accentColor: sanitizeColorValue(h.accentColor, acc.core.header.accentColor),
            surfaceColor: sanitizeColorValue(h.surfaceColor, acc.core.header.surfaceColor),
            textColor: sanitizeColorValue(h.textColor, acc.core.header.textColor),
            bannerBackground: sanitizeColorValue(h.bannerBackground, acc.core.header.bannerBackground),
            bannerImageUrl: nextBannerUrl,
            visibility: {
              ...acc.core.header.visibility,
              ...h.visibility && typeof h.visibility === "object" ? h.visibility : {}
            }
          };
          acc.studio.draft.header = {
            ...acc.studio.draft.header,
            bannerBackground: acc.core.header.bannerBackground,
            bannerImageUrl: nextBannerUrl,
            visibility: { ...acc.core.header.visibility }
          };
          acc.studio.published.header = {
            ...acc.studio.published.header,
            bannerBackground: acc.core.header.bannerBackground,
            bannerImageUrl: nextBannerUrl,
            visibility: { ...acc.core.header.visibility }
          };
        }
      }
      if (incomingIdentity) {
        acc.identity = {
          ...acc.identity,
          ...incomingIdentity,
          title: sanitizePlainText(incomingIdentity.title ?? acc.identity.title, 100)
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
        u.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      }
    }).catch(() => void 0);
    emitProfileUpdated(bundle);
    res.json(bundle);
  });
  router.patch("/me/core", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const body = req.body ?? {};
    const outcome = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      if (typeof body.username === "string") {
        const cleaned = body.username.trim().replace(/^@/, "").replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 24);
        const lower = cleaned.toLowerCase();
        if (lower.length < 3) {
          return { error: "Username must be at least 3 valid characters.", status: 400 };
        }
        if (lower !== acc.core.username) {
          if (acc.core.lastUsernameChangedAt) {
            const lastMs = new Date(acc.core.lastUsernameChangedAt).getTime();
            const elapsedMs = Date.now() - lastMs;
            if (Number.isFinite(lastMs) && elapsedMs < USERNAME_COOLDOWN_MS) {
              const remainingMs = USERNAME_COOLDOWN_MS - elapsedMs;
              const remainingDays = Math.floor(remainingMs / (24 * 60 * 60 * 1e3));
              const remainingHours = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1e3)));
              const nextAllowedAt = new Date(lastMs + USERNAME_COOLDOWN_MS).toISOString();
              return {
                error: remainingDays >= 1 ? `Username can only be changed once every 7 days. Try again in ${remainingDays} day${remainingDays === 1 ? "" : "s"}.` : `Username can only be changed once every 7 days. Try again in ${remainingHours} hour${remainingHours === 1 ? "" : "s"}.`,
                nextAllowedAt,
                status: 429
              };
            }
          }
          const taken = Object.values(db.accounts).some(
            (other) => other.core.userId !== acc.core.userId && other.core.username === lower
          );
          if (taken) {
            return { error: `Username @${lower} is already taken.`, status: 409 };
          }
          acc.core.username = lower;
          acc.core.displayUsername = cleaned;
          acc.core.lastUsernameChangedAt = nowIso;
        } else if (cleaned !== acc.core.displayUsername) {
          acc.core.displayUsername = cleaned;
        }
      }
      if (typeof body.displayName === "string") {
        const trimmedName = body.displayName.trim();
        acc.core.displayName = trimmedName ? sanitizePlainText(trimmedName, 80, acc.core.displayName) : "";
      }
      if (typeof body.displayNameFont === "string" && VALID_FONT_IDS.has(body.displayNameFont)) {
        acc.core.displayNameFont = body.displayNameFont;
      }
      if (typeof body.mobileAvatarPosition === "string" && ["left", "center", "right"].includes(body.mobileAvatarPosition)) {
        acc.core.mobileAvatarPosition = body.mobileAvatarPosition;
      }
      if (typeof body.avatarUrl === "string" || body.avatarUrl === null) {
        acc.core.avatarUrl = body.avatarUrl ? sanitizeMediaOrHttpUrl(body.avatarUrl) || null : null;
      }
      if (typeof body.professionalTitle === "string") {
        acc.core.professionalTitle = sanitizePlainText(body.professionalTitle, 100);
        acc.identity.title = acc.core.professionalTitle;
      }
      if (typeof body.bio === "string") {
        acc.core.bio = sanitizePlainText(body.bio, 500);
      }
      if (typeof body.location === "string") {
        const cleanedLoc = sanitizePlainText(body.location, 80);
        if (cleanedLoc && !isValidDetectedLocationFormat(cleanedLoc)) {
          return { error: "Please select a valid detected location.", status: 400 };
        }
        acc.core.location = cleanedLoc;
      }
      if (typeof body.website === "string") {
        const rawSite = body.website.trim();
        if (!rawSite || /^https?:\/\/?$/i.test(rawSite)) {
          acc.core.website = "";
        } else {
          if (!isValidLegitWebsiteUrl(rawSite)) {
            return {
              error: "Enter a valid website domain (e.g. https://example.com).",
              status: 400
            };
          }
          acc.core.website = sanitizeLegitWebsiteUrl(rawSite);
        }
      }
      if (typeof body.birthday === "string") {
        const cleanBirthday = sanitizeBirthdayIso(body.birthday);
        if (!cleanBirthday) {
          return { error: "Enter a valid birthday date.", status: 400 };
        }
        if (acc.core.birthdayLocked || acc.core.birthday && acc.core.birthday.length > 0) {
          return {
            error: "Birthday can only be added once and cannot be changed.",
            status: 403
          };
        }
        acc.core.birthday = cleanBirthday;
        acc.core.birthdayLocked = true;
      }
      if (typeof body.organizationAffiliation === "string") {
        acc.core.organizationAffiliation = sanitizePlainText(body.organizationAffiliation, 80);
      }
      if (typeof body.status === "string" && ["unset", "available", "building", "busy", "open-to-collab", "offline"].includes(body.status)) {
        acc.core.status = body.status;
      }
      if (typeof body.statusMessage === "string") {
        acc.core.statusMessage = sanitizePlainText(body.statusMessage, 120);
      }
      if (body.header && typeof body.header === "object") {
        const nextBannerUrl = body.header.bannerImageUrl === null ? null : typeof body.header.bannerImageUrl === "string" ? sanitizeMediaOrHttpUrl(body.header.bannerImageUrl) || null : acc.core.header.bannerImageUrl;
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
            ...body.header.visibility ?? {}
          }
        };
        acc.studio.draft.header = {
          ...acc.studio.draft.header,
          bannerBackground: acc.core.header.bannerBackground,
          bannerImageUrl: nextBannerUrl,
          visibility: { ...acc.core.header.visibility }
        };
        acc.studio.published.header = {
          ...acc.studio.published.header,
          bannerBackground: acc.core.header.bannerBackground,
          bannerImageUrl: nextBannerUrl,
          visibility: { ...acc.core.header.visibility }
        };
      }
      if (Array.isArray(body.navigation)) {
        acc.core.navigation = body.navigation.slice(0, 10).map((item, idx) => ({
          key: item.key,
          label: sanitizePlainText(item.label, 28, item.key),
          visible: Boolean(item.visible),
          order: typeof item.order === "number" ? item.order : idx
        }));
      }
      acc.core.revision = (acc.core.revision ?? 0) + 1;
      acc.core.updatedAt = nowIso;
      syncAccountBadges(db, acc.core.userId, nowIso);
      return { status: 200, bundle: buildOwnerBundle(db, acc.core.userId) };
    });
    if ("error" in outcome) {
      res.status(outcome.status).json({
        error: outcome.error,
        ..."nextAllowedAt" in outcome && outcome.nextAllowedAt ? { nextAllowedAt: outcome.nextAllowedAt } : {}
      });
      return;
    }
    await mutateAuthDb((authDb) => {
      const u = authDb.users.find((item) => item.id === authSession.user.id);
      if (u) {
        u.fullName = outcome.bundle.core.displayName;
        u.username = outcome.bundle.core.username;
        u.displayUsername = outcome.bundle.core.displayUsername;
        u.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      }
    }).catch(() => void 0);
    emitProfileUpdated(outcome.bundle);
    res.json(outcome.bundle);
  });
  router.patch("/me/identity", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const body = req.body ?? {};
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      acc.identity = {
        ...acc.identity,
        ...body,
        title: sanitizePlainText(body.title ?? acc.identity.title, 100)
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
  router.post("/me/projects", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const body = req.body ?? {};
    const title = sanitizePlainText(body.title, 120);
    if (title.length < 2) {
      res.status(400).json({ error: "Project title must be at least 2 characters." });
      return;
    }
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const existingCount = db.projects.filter((p) => p.ownerId === acc.core.userId).length;
      const project = {
        id: `proj-${crypto16.randomUUID()}`,
        ownerId: acc.core.userId,
        title,
        slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "project",
        description: sanitizePlainText(body.description, 1500),
        caseStudy: sanitizePlainText(body.caseStudy, 4e3),
        coverImageUrl: sanitizeMediaOrHttpUrl(body.coverImageUrl),
        mediaGallery: Array.isArray(body.mediaGallery) ? body.mediaGallery.slice(0, 12).map((m) => ({
          id: m.id || `med-${crypto16.randomUUID()}`,
          type: m.type === "video" ? "video" : "image",
          url: sanitizeMediaOrHttpUrl(m.url),
          caption: sanitizePlainText(m.caption, 120)
        })).filter((m) => Boolean(m.url)) : [],
        category: sanitizePlainText(body.category, 60, "Web Application"),
        techTags: sanitizeTechTags(body.techTags),
        websiteUrl: sanitizeHttpUrl(body.websiteUrl),
        websiteMeta: sanitizeWebsiteMeta(body.websiteMeta),
        repoUrl: sanitizeHttpUrl(body.repoUrl),
        repoMeta: sanitizeRepoMeta(body.repoMeta),
        status: typeof body.status === "string" && VALID_PROJECT_STATUSES.has(body.status) ? body.status : "Released",
        startDate: sanitizePlainText(body.startDate, 24),
        endDate: sanitizePlainText(body.endDate, 24),
        collaborators: Array.isArray(body.collaborators) ? body.collaborators.slice(0, 10) : [],
        credits: sanitizePlainText(body.credits, 240),
        linkedPublicationIds: Array.isArray(body.linkedPublicationIds) ? body.linkedPublicationIds.slice(0, 20).map(String) : [],
        visibility: ["public", "unlisted", "private"].includes(body.visibility) ? body.visibility : "public",
        featured: Boolean(body.featured),
        pinned: Boolean(body.pinned),
        archived: Boolean(body.archived),
        order: existingCount,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      db.projects.unshift(project);
      if (project.visibility === "public") {
        db.activities.unshift({
          id: `act-proj-${crypto16.randomUUID()}`,
          userId: acc.core.userId,
          category: "project",
          title: `Added project "${project.title}"`,
          description: project.description || `${project.category} \xB7 ${project.status}`,
          isPublic: true,
          createdAt: nowIso
        });
      }
      syncAccountBadges(db, acc.core.userId, nowIso);
      return buildOwnerBundle(db, acc.core.userId);
    });
    res.status(201).json(bundle);
  });
  router.patch("/me/projects/:id", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const body = req.body ?? {};
    const outcome = await mutateProfilesDb((db) => {
      const idx = db.projects.findIndex(
        (p) => p.id === req.params.id && p.ownerId === authSession.user.id
      );
      if (idx === -1) return null;
      const prev = db.projects[idx];
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const nextMediaGallery = Array.isArray(body.mediaGallery) ? body.mediaGallery.slice(0, 12).map((m) => ({
        id: typeof m?.id === "string" ? sanitizePlainText(m.id, 64) || `med-${crypto16.randomUUID()}` : `med-${crypto16.randomUUID()}`,
        type: m?.type === "video" ? "video" : "image",
        url: sanitizeMediaOrHttpUrl(m?.url),
        caption: sanitizePlainText(m?.caption, 120)
      })).filter((m) => Boolean(m.url)) : prev.mediaGallery;
      db.projects[idx] = {
        ...prev,
        id: prev.id,
        ownerId: prev.ownerId,
        title: typeof body.title === "string" ? sanitizePlainText(body.title, 120, prev.title) : prev.title,
        description: typeof body.description === "string" ? sanitizePlainText(body.description, 1500) : prev.description,
        caseStudy: typeof body.caseStudy === "string" ? sanitizePlainText(body.caseStudy, 4e3) : prev.caseStudy,
        coverImageUrl: typeof body.coverImageUrl === "string" ? sanitizeMediaOrHttpUrl(body.coverImageUrl) : body.coverImageUrl === null ? "" : prev.coverImageUrl,
        mediaGallery: nextMediaGallery,
        category: typeof body.category === "string" ? sanitizePlainText(body.category, 60, prev.category) : prev.category,
        techTags: body.techTags !== void 0 ? sanitizeTechTags(body.techTags) : prev.techTags,
        status: typeof body.status === "string" && VALID_PROJECT_STATUSES.has(body.status) ? body.status : prev.status,
        startDate: typeof body.startDate === "string" ? sanitizePlainText(body.startDate, 24) : prev.startDate,
        endDate: typeof body.endDate === "string" ? sanitizePlainText(body.endDate, 24) : prev.endDate,
        credits: typeof body.credits === "string" ? sanitizePlainText(body.credits, 240) : prev.credits,
        collaborators: Array.isArray(body.collaborators) ? body.collaborators.slice(0, 10) : prev.collaborators,
        linkedPublicationIds: Array.isArray(body.linkedPublicationIds) ? body.linkedPublicationIds.slice(0, 20).map(String) : prev.linkedPublicationIds,
        visibility: typeof body.visibility === "string" && ["public", "unlisted", "private"].includes(body.visibility) ? body.visibility : prev.visibility,
        featured: typeof body.featured === "boolean" ? body.featured : prev.featured,
        pinned: typeof body.pinned === "boolean" ? body.pinned : prev.pinned,
        archived: typeof body.archived === "boolean" ? body.archived : prev.archived,
        order: typeof body.order === "number" && Number.isFinite(body.order) ? Math.max(0, Math.floor(body.order)) : prev.order,
        websiteUrl: typeof body.websiteUrl === "string" ? sanitizeHttpUrl(body.websiteUrl) : prev.websiteUrl,
        websiteMeta: body.websiteMeta === null ? null : body.websiteMeta !== void 0 ? sanitizeWebsiteMeta(body.websiteMeta) : prev.websiteMeta,
        repoUrl: typeof body.repoUrl === "string" ? sanitizeHttpUrl(body.repoUrl) : prev.repoUrl,
        repoMeta: body.repoMeta === null ? null : body.repoMeta !== void 0 ? sanitizeRepoMeta(body.repoMeta) : prev.repoMeta,
        updatedAt: nowIso
      };
      syncAccountBadges(db, authSession.user.id, nowIso);
      return buildOwnerBundle(db, authSession.user.id);
    });
    if (!outcome) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    res.json(outcome);
  });
  router.delete("/me/projects/:id", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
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
      res.status(404).json({ error: "Project not found." });
      return;
    }
    res.json(outcome);
  });
  router.post("/me/projects/reorder", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : [];
    const bundle = await mutateProfilesDb((db) => {
      orderedIds.forEach((id, idx) => {
        const proj = db.projects.find((p) => p.id === id && p.ownerId === authSession.user.id);
        if (proj) proj.order = idx;
      });
      return buildOwnerBundle(db, authSession.user.id);
    });
    res.json(bundle);
  });
  router.post("/me/css-preview", (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const db = readProfilesDb();
    const acc = db.accounts[authSession.user.id];
    const username = acc?.core.username ?? authSession.user.username;
    const result = sanitizeProfileCss(req.body?.css, `#pendiv-profile-canvas-${username}`);
    res.json(result);
  });
  router.patch("/me/studio/draft", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const snapshot = req.body?.draft;
    if (!snapshot || typeof snapshot !== "object" || !Array.isArray(snapshot.sections)) {
      res.status(400).json({ error: "Invalid Profile Studio draft payload." });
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
        cssSanitization: cssCheck
      };
    });
    res.json(result);
  });
  router.post("/me/studio/publish", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const label = sanitizePlainText(req.body?.label, 80, "Studio Publish");
    const customDraft = req.body?.draft;
    const result = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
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
        id: `ver-${crypto16.randomUUID()}`,
        label,
        createdAt: nowIso,
        snapshot: structuredClone(sanitized)
      });
      if (acc.studio.versions.length > 25) {
        acc.studio.versions = acc.studio.versions.slice(0, 25);
      }
      db.activities.unshift({
        id: `act-pub-${crypto16.randomUUID()}`,
        userId: acc.core.userId,
        category: "milestone",
        title: `Published profile layout (${sanitized.layoutVariant ?? "sidebar"})`,
        description: `Updated live public profile layout: ${label}.`,
        isPublic: true,
        createdAt: nowIso
      });
      syncAccountBadges(db, acc.core.userId, nowIso);
      return {
        bundle: buildOwnerBundle(db, acc.core.userId),
        cssSanitization: cssCheck
      };
    });
    res.json(result);
  });
  router.post("/me/studio/versions/:versionId/restore", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const publishImmediately = Boolean(req.body?.publishImmediately);
    const outcome = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const version = acc.studio.versions.find((v) => v.id === req.params.versionId);
      if (!version) return null;
      const restored = structuredClone(version.snapshot);
      restored.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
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
      res.status(404).json({ error: "Version snapshot not found." });
      return;
    }
    res.json(outcome);
  });
  router.post("/me/studio/layouts", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const name = sanitizePlainText(req.body?.name, 60, "Saved Layout");
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const snap = sanitizeLayoutSnapshot(
        {
          ...acc.studio.draft,
          id: `layout-${crypto16.randomUUID()}`,
          name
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
  router.post("/me/studio/themes", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const theme = req.body?.theme;
    if (!theme || !theme.name) {
      res.status(400).json({ error: "Invalid custom theme definition." });
      return;
    }
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const customTheme = {
        ...BUILT_IN_THEMES.minimal,
        ...theme,
        id: theme.id && !theme.builtIn ? theme.id : `theme-${crypto16.randomUUID()}`,
        name: sanitizePlainText(theme.name, 40, "Custom Theme"),
        builtIn: false
      };
      const existingIdx = acc.studio.customThemes.findIndex((t) => t.id === customTheme.id);
      if (existingIdx >= 0) acc.studio.customThemes[existingIdx] = customTheme;
      else acc.studio.customThemes.unshift(customTheme);
      return buildOwnerBundle(db, acc.core.userId);
    });
    res.json(bundle);
  });
  router.patch("/me/badges/featured", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const featuredIds = Array.isArray(req.body?.featuredIds) ? req.body.featuredIds.slice(0, 4) : [];
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      acc.earnedBadges = acc.earnedBadges.map((b) => ({
        ...b,
        featured: featuredIds.includes(b.badgeId)
      }));
      return buildOwnerBundle(db, acc.core.userId);
    });
    res.json(bundle);
  });
  router.patch("/me/collections", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const incoming = Array.isArray(req.body?.collections) ? req.body.collections : [];
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      acc.collections = incoming.slice(0, 30).map((col) => ({
        ...col,
        id: col.id || `pcol-${crypto16.randomUUID()}`,
        ownerId: acc.core.userId,
        name: sanitizePlainText(col.name, 80, "Collection"),
        description: sanitizePlainText(col.description, 280),
        coverImageUrl: sanitizeHttpUrl(col.coverImageUrl),
        accentColor: sanitizeColorValue(col.accentColor, "#3462FF"),
        visibility: col.visibility === "private" ? "private" : "public",
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }));
      return buildOwnerBundle(db, acc.core.userId);
    });
    res.json(bundle);
  });
  router.patch("/me/integrations", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const links = Array.isArray(req.body?.integrations) ? req.body.integrations : [];
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      acc.integrations = normalizeExternalIntegrations(links);
      acc.core.revision = (acc.core.revision ?? 0) + 1;
      acc.core.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      return buildOwnerBundle(db, acc.core.userId);
    });
    emitProfileUpdated(bundle);
    res.json(bundle);
  });
  router.patch("/me/privacy", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const body = req.body ?? {};
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      if (body.privacy && typeof body.privacy === "object") {
        acc.privacy = {
          ...acc.privacy,
          ...body.privacy,
          seo: {
            ...acc.privacy.seo,
            ...body.privacy.seo ?? {},
            customTitle: sanitizePlainText(
              body.privacy.seo?.customTitle ?? acc.privacy.seo.customTitle,
              90
            ),
            metaDescription: sanitizePlainText(
              body.privacy.seo?.metaDescription ?? acc.privacy.seo.metaDescription,
              220
            ),
            ogImageUrl: body.privacy.seo?.ogImageUrl !== void 0 ? sanitizeHttpUrl(body.privacy.seo.ogImageUrl) : acc.privacy.seo.ogImageUrl
          },
          customDomain: {
            ...acc.privacy.customDomain,
            ...body.privacy.customDomain ?? {},
            domain: sanitizePlainText(
              body.privacy.customDomain?.domain ?? acc.privacy.customDomain.domain,
              120
            ).toLowerCase()
          },
          activeActivityCategories: {
            ...acc.privacy.activeActivityCategories,
            ...body.privacy.activeActivityCategories ?? {}
          },
          allowFriendRequests: ["everyone", "followers", "friends-of-friends", "none"].includes(
            body.privacy.allowFriendRequests
          ) ? body.privacy.allowFriendRequests : acc.privacy.allowFriendRequests || "everyone",
          showFriendsList: typeof body.privacy.showFriendsList === "boolean" ? body.privacy.showFriendsList : acc.privacy.showFriendsList !== false,
          autoAcceptMutualFriendRequests: typeof body.privacy.autoAcceptMutualFriendRequests === "boolean" ? body.privacy.autoAcceptMutualFriendRequests : Boolean(acc.privacy.autoAcceptMutualFriendRequests)
        };
      }
      if (body.publicStatsConfig && typeof body.publicStatsConfig === "object") {
        acc.publicStatsConfig = {
          ...acc.publicStatsConfig,
          ...body.publicStatsConfig
        };
      }
      if (body.publicationStats && typeof body.publicationStats === "object") {
        acc.publicationStats = {
          publicationsCount: Math.max(0, Number(body.publicationStats.publicationsCount) || 0),
          publicationViews: Math.max(0, Number(body.publicationStats.publicationViews) || 0),
          publicationDownloads: Math.max(0, Number(body.publicationStats.publicationDownloads) || 0),
          publicationLikes: Math.max(0, Number(body.publicationStats.publicationLikes) || 0)
        };
      }
      return buildOwnerBundle(db, acc.core.userId);
    });
    res.json(bundle);
  });
  router.patch("/me/activity/:activityId", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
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
      res.status(404).json({ error: "Activity item not found." });
      return;
    }
    res.json(outcome);
  });
  router.get("/me/export", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const bundle = await mutateProfilesDb((db) => {
      ensureUserProfileInDb(db, authSession.user);
      return buildOwnerBundle(db, authSession.user.id);
    });
    res.setHeader("Content-Disposition", `attachment; filename="${bundle.core.username}-pendiv-data.json"`);
    res.json(bundle);
  });
  router.delete("/me", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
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
  router.patch("/me/testimonials/:id", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const status = req.body?.status;
    if (!["approved", "hidden", "pending"].includes(status)) {
      res.status(400).json({ error: "Invalid moderation status." });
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
      res.status(404).json({ error: "Testimonial not found." });
      return;
    }
    res.json(outcome);
  });
  router.delete("/me/testimonials/:id", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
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
      res.status(404).json({ error: "Testimonial not found." });
      return;
    }
    res.json(outcome);
  });
  router.patch("/me/invites/:id", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const status = req.body?.status;
    if (status !== "accepted" && status !== "declined") {
      res.status(400).json({ error: "Invalid invite action." });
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
      res.status(404).json({ error: "Invitation not found." });
      return;
    }
    res.json(outcome);
  });
  router.delete("/me/blocks/:targetUserId", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const bundle = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      acc.blockedUsers = acc.blockedUsers.filter((b) => b.userId !== req.params.targetUserId);
      return buildOwnerBundle(db, acc.core.userId);
    });
    res.json(bundle);
  });
  router.get("/directory", (req, res) => {
    const viewerId = getOptionalViewerId(req);
    const rawQ = typeof req.query.q === "string" ? req.query.q.slice(0, 80) : "";
    const q = rawQ.replace(/^@/, "").trim().toLowerCase();
    const db = readProfilesDb();
    const authDb = readAuthDb();
    const viewerAcc = viewerId ? db.accounts[viewerId] : null;
    const seen = /* @__PURE__ */ new Set();
    const results = [];
    for (const acc of Object.values(db.accounts)) {
      if (acc.privacy.profileVisibility === "private" && acc.core.userId !== viewerId) continue;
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
        allowFriendRequests: acc.privacy.allowFriendRequests || "everyone",
        allowDirectMessages: acc.privacy.allowDirectMessages || "everyone"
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
          professionalTitle: "",
          goldBadge: false,
          followerCount: 0,
          allowFriendRequests: "everyone",
          allowDirectMessages: "everyone"
        });
        if (results.length >= 25) break;
      }
    }
    res.setHeader("Cache-Control", "no-store");
    res.json({ users: results });
  });
  router.post("/ensure-peer", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const userId = sanitizePlainText(body.userId, 128);
    const username = sanitizePlainText(body.username, 60);
    if (!userId || !username) {
      res.status(400).json({ error: "Valid peer identity is required." });
      return;
    }
    const created = await mutateProfilesDb((db) => {
      ensureUserProfileInDb(db, authSession.user);
      return ensurePeerProfileStubInDb(db, {
        userId,
        username,
        displayUsername: sanitizePlainText(body.displayUsername, 60) || void 0,
        displayName: sanitizePlainText(body.displayName, 100) || void 0,
        avatarUrl: typeof body.avatarUrl === "string" ? sanitizeMediaOrHttpUrl(body.avatarUrl) : null,
        professionalTitle: sanitizePlainText(body.professionalTitle, 120) || void 0,
        bio: sanitizePlainText(body.bio, 600) || void 0,
        allowFriendRequests: body.allowFriendRequests === "everyone" || body.allowFriendRequests === "followers" || body.allowFriendRequests === "friends-of-friends" || body.allowFriendRequests === "none" ? body.allowFriendRequests : void 0,
        allowDirectMessages: body.allowDirectMessages === "everyone" || body.allowDirectMessages === "followers" || body.allowDirectMessages === "none" ? body.allowDirectMessages : void 0
      });
    });
    if (!created) {
      res.status(400).json({ error: "Could not register directory peer." });
      return;
    }
    const dbAfter = readProfilesDb();
    const authProfile = buildAuthorizedPublicProfile(dbAfter, created, authSession.user.id);
    res.json({
      ok: true,
      username: created.core.username,
      userId: created.core.userId,
      profile: authProfile.allowed ? authProfile.data : void 0
    });
  });
  const resolveTargetAccount = async (req, usernameParam) => {
    const authSession = resolveAuthenticatedSession(req);
    const viewerId = authSession ? authSession.user.id : null;
    let db = readProfilesDb();
    let target = findAccountByUsername(db, usernameParam);
    if (!target) {
      const cleaned = usernameParam.replace(/^@/, "").trim().toLowerCase();
      if (cleaned && authSession && (cleaned === authSession.user.username.toLowerCase() || cleaned === authSession.user.displayUsername.toLowerCase())) {
        await mutateProfilesDb((d) => {
          ensureUserProfileInDb(d, authSession.user);
        });
        db = readProfilesDb();
        target = findAccountByUsername(db, usernameParam) ?? db.accounts[authSession.user.id] ?? null;
      } else if (cleaned) {
        const authDb = readAuthDb();
        const matchedAuthUser = authDb.users.find(
          (u) => u.username.toLowerCase() === cleaned || u.displayUsername.toLowerCase() === cleaned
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
  const handleGetPublicProfile = async (req, res) => {
    const usernameParam = req.params.username;
    const { db, target, viewerId } = await resolveTargetAccount(req, usernameParam);
    if (!target) {
      res.status(404).json({ error: `Profile @${usernameParam.replace(/^@/, "")} was not found.` });
      return;
    }
    const authorized = buildAuthorizedPublicProfile(db, target, viewerId);
    if (!authorized.allowed) {
      res.status(403).json({
        error: authorized.reason === "blocked" ? "This profile is unavailable." : "This profile is set to private.",
        reason: authorized.reason
      });
      return;
    }
    res.setHeader("Cache-Control", "no-store, must-revalidate");
    res.json(authorized.data);
  };
  router.get("/by-username/:username", handleGetPublicProfile);
  router.get("/@:username", handleGetPublicProfile);
  router.get("/by-username/:username/export", async (req, res) => {
    const { db, target, viewerId } = await resolveTargetAccount(req, req.params.username);
    if (!target) {
      res.status(404).json({ error: "Profile not found." });
      return;
    }
    const authorized = buildAuthorizedPublicProfile(db, target, viewerId);
    if (!authorized.allowed) {
      res.status(403).json({ error: "Profile export unavailable due to privacy settings." });
      return;
    }
    res.json({
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      platform: "Tressle",
      profileUrl: `https://tressles.vercel.app/@${authorized.data.profile.username}`,
      ...authorized.data
    });
  });
  router.get("/by-username/:username/connections", async (req, res) => {
    const { db, target, viewerId } = await resolveTargetAccount(req, req.params.username);
    if (!target) {
      res.status(404).json({ error: "Profile not found." });
      return;
    }
    const authorized = buildAuthorizedPublicProfile(db, target, viewerId);
    if (!authorized.allowed) {
      res.status(403).json({ error: "Profile is unavailable." });
      return;
    }
    const isOwner = viewerId === target.core.userId;
    const followers = target.privacy.showFollowersList || isOwner ? db.follows.filter((f) => f.followingId === target.core.userId).map((f) => db.accounts[f.followerId]).filter(Boolean).map((a) => toCreatorSummaryCard(db, a, viewerId)) : [];
    const following = target.privacy.showFollowingList || isOwner ? db.follows.filter((f) => f.followerId === target.core.userId).map((f) => db.accounts[f.followingId]).filter(Boolean).map((a) => toCreatorSummaryCard(db, a, viewerId)) : [];
    res.json({
      followersVisible: target.privacy.showFollowersList || isOwner,
      followingVisible: target.privacy.showFollowingList || isOwner,
      followers,
      following
    });
  });
  router.post("/by-username/:username/visit", async (req, res) => {
    const dbSnap = readProfilesDb();
    const target = findAccountByUsername(dbSnap, req.params.username);
    if (!target) {
      res.status(404).json({ error: "Profile not found." });
      return;
    }
    const viewerId = getOptionalViewerId(req);
    if (viewerId === target.core.userId) {
      res.json({ recorded: false, reason: "owner" });
      return;
    }
    const visitorHash = hashVisitorFingerprint(req);
    const source = sanitizePlainText(req.body?.source, 48, "Direct");
    const region = resolveCoarseRegion(req);
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    await mutateProfilesDb((db) => {
      const acc = db.accounts[target.core.userId];
      if (!acc || acc.privacy.profileVisibility === "private") return;
      db.visits.push({
        id: `vis-${crypto16.randomUUID()}`,
        targetUserId: acc.core.userId,
        visitorHash,
        source,
        region,
        createdAt: nowIso
      });
      syncAccountBadges(db, acc.core.userId, nowIso);
    });
    res.json({ recorded: true });
  });
  router.post("/by-username/:username/follow", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Sign in to follow creators." });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      ensureUserProfileInDb(db, authSession.user);
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: "Profile not found.", status: 404 };
      if (target.core.userId === authSession.user.id) {
        return { error: "You cannot follow your own profile.", status: 400 };
      }
      if (target.blockedUsers.some((b) => b.userId === authSession.user.id && !b.restrictedOnly)) {
        return { error: "Action unavailable.", status: 403 };
      }
      const existingIdx = db.follows.findIndex(
        (f) => f.followerId === authSession.user.id && f.followingId === target.core.userId
      );
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      if (existingIdx >= 0) {
        db.follows.splice(existingIdx, 1);
      } else {
        db.follows.push({
          followerId: authSession.user.id,
          followingId: target.core.userId,
          createdAt: nowIso
        });
        db.activities.unshift({
          id: `act-fol-${crypto16.randomUUID()}`,
          userId: authSession.user.id,
          category: "social",
          title: `Followed @${target.core.displayUsername}`,
          description: target.core.professionalTitle,
          isPublic: true,
          createdAt: nowIso
        });
      }
      syncAccountBadges(db, target.core.userId, nowIso);
      const authView = buildAuthorizedPublicProfile(db, target, authSession.user.id);
      return { status: 200, profile: authView.allowed ? authView.data : null };
    });
    if ("error" in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.profile);
  });
  router.get("/me/friends", (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const db = readProfilesDb();
    const myId = authSession.user.id;
    const toCard = (uid) => {
      const acc = db.accounts[uid];
      if (!acc) return null;
      return {
        userId: acc.core.userId,
        username: acc.core.username,
        displayUsername: acc.core.displayUsername,
        displayName: acc.core.displayName,
        avatarUrl: acc.core.avatarUrl,
        professionalTitle: acc.core.professionalTitle
      };
    };
    const friends = db.friends.filter((f) => f.userA === myId || f.userB === myId).map((f) => toCard(f.userA === myId ? f.userB : f.userA)).filter(Boolean);
    const incomingRequests = db.friendRequests.filter((r) => r.toUserId === myId && r.status === "pending").map((r) => ({ id: r.id, createdAt: r.createdAt, user: toCard(r.fromUserId) })).filter((r) => Boolean(r.user));
    const outgoingRequests = db.friendRequests.filter((r) => r.fromUserId === myId && r.status === "pending").map((r) => ({ id: r.id, createdAt: r.createdAt, user: toCard(r.toUserId) })).filter((r) => Boolean(r.user));
    res.json({ friends, incomingRequests, outgoingRequests });
  });
  router.post("/by-username/:username/friend-request", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Sign in to add friends." });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      ensureUserProfileInDb(db, authSession.user);
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: "Profile not found.", status: 404 };
      const myId = authSession.user.id;
      const targetId = target.core.userId;
      if (targetId === myId) return { error: "You cannot add yourself as a friend.", status: 400 };
      if (target.blockedUsers.some((b) => b.userId === myId && !b.restrictedOnly) || db.accounts[myId]?.blockedUsers.some((b) => b.userId === targetId && !b.restrictedOnly)) {
        return { error: "Action unavailable.", status: 403 };
      }
      const [userA, userB] = myId < targetId ? [myId, targetId] : [targetId, myId];
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      if (db.friends.some((f) => f.userA === userA && f.userB === userB)) {
        const authView2 = buildAuthorizedPublicProfile(db, target, myId);
        return { status: 200, profile: authView2.allowed ? authView2.data : null, accepted: true };
      }
      const incoming = db.friendRequests.find(
        (r) => r.fromUserId === targetId && r.toUserId === myId && r.status === "pending"
      );
      if (incoming) {
        incoming.status = "accepted";
        incoming.updatedAt = nowIso;
        db.friends.push({ userA, userB, createdAt: nowIso });
        const authView2 = buildAuthorizedPublicProfile(db, target, myId);
        return { status: 200, profile: authView2.allowed ? authView2.data : null, accepted: true };
      }
      const scope = target.privacy.allowFriendRequests || "everyone";
      const isFollowing = db.follows.some((f) => f.followerId === myId && f.followingId === targetId);
      const targetFollowsMe = db.follows.some((f) => f.followerId === targetId && f.followingId === myId);
      const targetFriends = new Set(
        db.friends.filter((f) => f.userA === targetId || f.userB === targetId).map((f) => f.userA === targetId ? f.userB : f.userA)
      );
      const hasMutualFriend = db.friends.some((f) => {
        if (f.userA !== myId && f.userB !== myId) return false;
        const other = f.userA === myId ? f.userB : f.userA;
        return targetFriends.has(other);
      });
      const allowed = scope === "everyone" || scope === "followers" && isFollowing || scope === "friends-of-friends" && hasMutualFriend;
      if (!allowed) {
        return {
          error: scope === "none" ? "This user is not accepting friend requests." : scope === "followers" ? "Follow this user before sending a friend request." : "Only friends of friends can add this user.",
          status: 403
        };
      }
      if (target.privacy.autoAcceptMutualFriendRequests && isFollowing && targetFollowsMe) {
        db.friends.push({ userA, userB, createdAt: nowIso });
        const authView2 = buildAuthorizedPublicProfile(db, target, myId);
        return { status: 200, profile: authView2.allowed ? authView2.data : null, accepted: true };
      }
      const existingOut = db.friendRequests.find(
        (r) => r.fromUserId === myId && r.toUserId === targetId && r.status === "pending"
      );
      if (!existingOut) {
        db.friendRequests.push({
          id: `fr-${crypto16.randomUUID()}`,
          fromUserId: myId,
          toUserId: targetId,
          status: "pending",
          createdAt: nowIso,
          updatedAt: nowIso
        });
      }
      const authView = buildAuthorizedPublicProfile(db, target, myId);
      return { status: 200, profile: authView.allowed ? authView.data : null, accepted: false };
    });
    if ("error" in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.profile);
  });
  router.post("/by-username/:username/friend-accept", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: "Profile not found.", status: 404 };
      const myId = authSession.user.id;
      const targetId = target.core.userId;
      const reqRec = db.friendRequests.find(
        (r) => r.fromUserId === targetId && r.toUserId === myId && r.status === "pending"
      );
      if (!reqRec) return { error: "No pending friend request found.", status: 404 };
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      reqRec.status = "accepted";
      reqRec.updatedAt = nowIso;
      const [userA, userB] = myId < targetId ? [myId, targetId] : [targetId, myId];
      if (!db.friends.some((f) => f.userA === userA && f.userB === userB)) {
        db.friends.push({ userA, userB, createdAt: nowIso });
      }
      const authView = buildAuthorizedPublicProfile(db, target, myId);
      return { status: 200, profile: authView.allowed ? authView.data : null };
    });
    if ("error" in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.profile);
  });
  router.post("/by-username/:username/friend-decline", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: "Profile not found.", status: 404 };
      const myId = authSession.user.id;
      const targetId = target.core.userId;
      const reqRec = db.friendRequests.find(
        (r) => r.fromUserId === targetId && r.toUserId === myId && r.status === "pending"
      );
      if (reqRec) {
        reqRec.status = "declined";
        reqRec.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      }
      const authView = buildAuthorizedPublicProfile(db, target, myId);
      return { status: 200, profile: authView.allowed ? authView.data : null };
    });
    if ("error" in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.profile);
  });
  router.delete("/by-username/:username/friend", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: "Profile not found.", status: 404 };
      const myId = authSession.user.id;
      const targetId = target.core.userId;
      const [userA, userB] = myId < targetId ? [myId, targetId] : [targetId, myId];
      db.friends = db.friends.filter((f) => !(f.userA === userA && f.userB === userB));
      db.friendRequests = db.friendRequests.filter(
        (r) => !(r.status === "pending" && (r.fromUserId === myId && r.toUserId === targetId || r.fromUserId === targetId && r.toUserId === myId))
      );
      const authView = buildAuthorizedPublicProfile(db, target, myId);
      return { status: 200, profile: authView.allowed ? authView.data : null };
    });
    if ("error" in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.profile);
  });
  router.post("/by-username/:username/endorse", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Sign in to endorse skills." });
      return;
    }
    const skillId = typeof req.body?.skillId === "string" ? req.body.skillId : "";
    if (!skillId) {
      res.status(400).json({ error: "Missing skill ID." });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      ensureUserProfileInDb(db, authSession.user);
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: "Profile not found.", status: 404 };
      const authView = buildAuthorizedPublicProfile(db, target, authSession.user.id);
      if (!authView.allowed || !authView.data.social.canEndorse) {
        return { error: "Skill endorsements are restricted for this profile.", status: 403 };
      }
      const existingIdx = db.endorsements.findIndex(
        (e) => e.targetUserId === target.core.userId && e.skillId === skillId && e.endorserUserId === authSession.user.id
      );
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      if (existingIdx >= 0) {
        db.endorsements.splice(existingIdx, 1);
      } else {
        db.endorsements.push({
          id: `end-${crypto16.randomUUID()}`,
          targetUserId: target.core.userId,
          skillId,
          endorserUserId: authSession.user.id,
          endorserName: authSession.user.fullName,
          endorserUsername: authSession.user.username,
          createdAt: nowIso
        });
      }
      syncAccountBadges(db, target.core.userId, nowIso);
      const refreshed = buildAuthorizedPublicProfile(db, target, authSession.user.id);
      return { status: 200, profile: refreshed.allowed ? refreshed.data : null };
    });
    if ("error" in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.profile);
  });
  router.post("/by-username/:username/testimonials", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Sign in to write a recommendation." });
      return;
    }
    const text = sanitizePlainText(req.body?.text, 600);
    const relationship = sanitizePlainText(req.body?.relationship, 80, "Community peer");
    if (text.length < 10) {
      res.status(400).json({ error: "Recommendation must be at least 10 characters." });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      const authorAcc = ensureUserProfileInDb(db, authSession.user);
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: "Profile not found.", status: 404 };
      const authView = buildAuthorizedPublicProfile(db, target, authSession.user.id);
      if (!authView.allowed || !authView.data.social.canRecommend) {
        return { error: "Recommendations are disabled or restricted by this creator.", status: 403 };
      }
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const status = target.privacy.requireTestimonialApproval ? "pending" : "approved";
      db.testimonials.unshift({
        id: `test-${crypto16.randomUUID()}`,
        targetUserId: target.core.userId,
        authorUserId: authSession.user.id,
        authorName: authorAcc.core.displayName,
        authorUsername: authorAcc.core.username,
        authorTitle: authorAcc.core.professionalTitle,
        authorAvatarUrl: authorAcc.core.avatarUrl,
        relationship,
        text,
        status,
        createdAt: nowIso
      });
      syncAccountBadges(db, target.core.userId, nowIso);
      const refreshed = buildAuthorizedPublicProfile(db, target, authSession.user.id);
      return {
        status: 201,
        moderationPending: status === "pending",
        profile: refreshed.allowed ? refreshed.data : null
      };
    });
    if ("error" in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.status(201).json(outcome);
  });
  router.post("/by-username/:username/messages", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Sign in to message creators." });
      return;
    }
    const bodyText = sanitizePlainText(req.body?.body, 1200);
    const kind = req.body?.kind === "collaboration-invite" ? "collaboration-invite" : "message";
    if (bodyText.length < 2) {
      res.status(400).json({ error: "Enter a message before sending." });
      return;
    }
    const outcome = await mutateProfilesDb((db) => {
      const senderAcc = ensureUserProfileInDb(db, authSession.user);
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: "Profile not found.", status: 404 };
      const authView = buildAuthorizedPublicProfile(db, target, authSession.user.id);
      if (!authView.allowed || !authView.data.social.canMessage) {
        return { error: "Direct messaging is restricted for this profile.", status: 403 };
      }
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const ids = senderAcc.core.userId < target.core.userId ? [senderAcc.core.userId, target.core.userId] : [target.core.userId, senderAcc.core.userId];
      let thread = db.threads.find(
        (t) => t.participantIds[0] === ids[0] && t.participantIds[1] === ids[1]
      );
      if (!thread) {
        thread = {
          id: `thr-${crypto16.randomUUID()}`,
          participantIds: ids,
          participants: [
            {
              userId: senderAcc.core.userId,
              username: senderAcc.core.username,
              displayName: senderAcc.core.displayName,
              avatarUrl: senderAcc.core.avatarUrl
            },
            {
              userId: target.core.userId,
              username: target.core.username,
              displayName: target.core.displayName,
              avatarUrl: target.core.avatarUrl
            }
          ],
          lastMessageAt: nowIso,
          lastMessagePreview: bodyText.slice(0, 90),
          unreadCount: 1
        };
        db.threads.unshift(thread);
      } else {
        thread.lastMessageAt = nowIso;
        thread.lastMessagePreview = bodyText.slice(0, 90);
        thread.unreadCount += 1;
      }
      const chatMsg = {
        id: `msg-${crypto16.randomUUID()}`,
        threadId: thread.id,
        senderId: senderAcc.core.userId,
        senderName: senderAcc.core.displayName,
        senderUsername: senderAcc.core.username,
        recipientId: target.core.userId,
        body: bodyText,
        kind,
        projectRef: sanitizePlainText(req.body?.projectTitle, 90) || void 0,
        createdAt: nowIso,
        readAt: null
      };
      db.messages.push(chatMsg);
      if (kind === "collaboration-invite") {
        db.collaborationInvites.unshift({
          id: `inv-${crypto16.randomUUID()}`,
          fromUserId: senderAcc.core.userId,
          fromName: senderAcc.core.displayName,
          fromUsername: senderAcc.core.username,
          toUserId: target.core.userId,
          projectTitle: sanitizePlainText(req.body?.projectTitle, 90, "New Collaboration"),
          roleProposed: sanitizePlainText(req.body?.roleProposed, 60, "Co-creator"),
          message: bodyText,
          status: "pending",
          createdAt: nowIso
        });
      }
      return { status: 201, threadId: thread.id, recipientId: target.core.userId, message: chatMsg };
    });
    if ("error" in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    emitChatMessage(outcome.threadId, outcome.recipientId, outcome.message);
    res.status(201).json({ ok: true, threadId: outcome.threadId });
  });
  router.post("/by-username/:username/block", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const restrictedOnly = Boolean(req.body?.restrictedOnly);
    const outcome = await mutateProfilesDb((db) => {
      const acc = ensureUserProfileInDb(db, authSession.user);
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return { error: "Target profile not found.", status: 404 };
      if (target.core.userId === acc.core.userId) {
        return { error: "You cannot block yourself.", status: 400 };
      }
      acc.blockedUsers = acc.blockedUsers.filter((b) => b.userId !== target.core.userId);
      acc.blockedUsers.unshift({
        userId: target.core.userId,
        username: target.core.username,
        displayName: target.core.displayName,
        restrictedOnly,
        blockedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      if (!restrictedOnly) {
        db.follows = db.follows.filter(
          (f) => !(f.followerId === acc.core.userId && f.followingId === target.core.userId) && !(f.followerId === target.core.userId && f.followingId === acc.core.userId)
        );
        const [userA, userB] = acc.core.userId < target.core.userId ? [acc.core.userId, target.core.userId] : [target.core.userId, acc.core.userId];
        db.friends = db.friends.filter((f) => !(f.userA === userA && f.userB === userB));
        db.friendRequests = db.friendRequests.filter(
          (r) => !(r.status === "pending" && (r.fromUserId === acc.core.userId && r.toUserId === target.core.userId || r.fromUserId === target.core.userId && r.toUserId === acc.core.userId))
        );
      }
      return { status: 200, bundle: buildOwnerBundle(db, acc.core.userId) };
    });
    if ("error" in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json(outcome.bundle);
  });
  router.post("/by-username/:username/report", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Sign in to submit a report." });
      return;
    }
    const reason = sanitizePlainText(req.body?.reason, 80, "Inappropriate content");
    const details = sanitizePlainText(req.body?.details, 500);
    const outcome = await mutateProfilesDb((db) => {
      const target = findAccountByUsername(db, req.params.username);
      if (!target) return null;
      db.reports.unshift({
        id: `rep-${crypto16.randomUUID()}`,
        reporterUserId: authSession.user.id,
        targetUserId: target.core.userId,
        targetUsername: target.core.username,
        reason,
        details,
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        status: "submitted"
      });
      return true;
    });
    if (!outcome) {
      res.status(404).json({ error: "Profile not found." });
      return;
    }
    res.status(201).json({ ok: true });
  });
  app2.use("/api/profiles", router);
}

// server/app.ts
dotenv.config();
var SESSION_COOKIE = "sdv_session";
var SESSION_SECRET = process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16 ? process.env.SESSION_SECRET : crypto17.randomBytes(32).toString("hex");
var IS_SERVERLESS8 = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
var DATA_DIR7 = IS_SERVERLESS8 ? path9.resolve(os7.tmpdir(), "pendiv-data") : path9.resolve(process.cwd(), "data");
var RECEIPTS_FILE = path9.resolve(DATA_DIR7, "receipts.json");
if (!RECEIPTS_FILE.startsWith(DATA_DIR7 + path9.sep)) {
  throw new Error("Invalid receipts storage path");
}
function readAllReceipts() {
  try {
    if (!fs9.existsSync(RECEIPTS_FILE)) return [];
    const raw = fs9.readFileSync(RECEIPTS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function writeAllReceipts(records) {
  if (!fs9.existsSync(DATA_DIR7)) {
    fs9.mkdirSync(DATA_DIR7, { recursive: true });
  }
  const tmpFile = path9.resolve(DATA_DIR7, `receipts.${crypto17.randomBytes(4).toString("hex")}.tmp`);
  fs9.writeFileSync(tmpFile, JSON.stringify(records, null, 2), "utf8");
  fs9.renameSync(tmpFile, RECEIPTS_FILE);
}
function signSessionId(id) {
  const sig = crypto17.createHmac("sha256", SESSION_SECRET).update(id).digest("base64url");
  return `${id}.${sig}`;
}
function verifySessionToken(token) {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const id = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!/^[a-f0-9]{24,64}$/.test(id)) return null;
  const expected = crypto17.createHmac("sha256", SESSION_SECRET).update(id).digest("base64url");
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto17.timingSafeEqual(a, b)) return null;
    return id;
  } catch {
    return null;
  }
}
function parseCookies2(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}
function ensureSession(req, res) {
  const cookies = parseCookies2(req.headers.cookie);
  const existing = verifySessionToken(cookies[SESSION_COOKIE]);
  if (existing) return existing;
  const newId = crypto17.randomBytes(16).toString("hex");
  const signed = signSessionId(newId);
  res.cookie(SESSION_COOKIE, signed, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    partitioned: true,
    path: "/",
    maxAge: 1e3 * 60 * 60 * 24 * 30
  });
  return newId;
}
function hasValidCsrf(req) {
  const xrw = req.headers["x-requested-with"];
  if (xrw === "Pendiv" || xrw === "Snackdiv") return true;
  const origin = req.headers.origin;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (!origin || !host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host.split(",")[0].trim();
  } catch {
    return false;
  }
}
var VALID_CATEGORIES = /* @__PURE__ */ new Set([
  "components",
  "patterns",
  "blocks",
  "templates",
  "icons",
  "collection"
]);
function createApiApp() {
  const app2 = express5();
  app2.set("trust proxy", 1);
  app2.use((req, _res, next) => {
    if (req.body !== void 0 && typeof req.body === "object") {
      req._body = true;
    }
    next();
  });
  app2.use("/api", (req, res, next) => {
    if (!req.path.startsWith("/profiles/media/")) {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
    }
    next();
  });
  app2.use("/api/profiles/me/upload-image", express5.json({ limit: "8mb" }));
  app2.use("/api/profiles/me/hydrate", express5.json({ limit: "2mb" }));
  app2.use("/api/profiles/me/core", express5.json({ limit: "1mb" }));
  app2.use("/api/messaging/attachments/:id/complete", express5.json({ limit: "22mb" }));
  app2.use("/api/posts/media/upload", express5.json({ limit: "22mb" }));
  app2.use(express5.json({ limit: "250kb" }));
  mountAuthRoutes(app2);
  mountProfileRoutes(app2);
  mountMessagingRoutes(app2);
  mountPostsRoutes(app2);
  app2.get("/api/realtime/info", (_req, res) => {
    const rawWsUrl = process.env.PUBLIC_WS_URL?.trim() || "";
    let customWsUrl = null;
    if (rawWsUrl) {
      const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(rawWsUrl) ? rawWsUrl : rawWsUrl.startsWith("localhost") || rawWsUrl.startsWith("127.") ? `ws://${rawWsUrl}` : `wss://${rawWsUrl}`;
      try {
        const parsed = new URL(withScheme);
        if (parsed.protocol === "http:") parsed.protocol = "ws:";
        else if (parsed.protocol === "https:") parsed.protocol = "wss:";
        if (!parsed.pathname || parsed.pathname === "/") {
          parsed.pathname = "/ws";
        }
        customWsUrl = parsed.toString();
      } catch {
        customWsUrl = null;
      }
    }
    res.json({
      transport: "ws",
      wsSupported: !IS_SERVERLESS8 || Boolean(customWsUrl),
      wsPath: "/ws",
      wsUrl: customWsUrl
    });
  });
  app2.get("/api/session", (req, res) => {
    const ownerId = ensureSession(req, res);
    res.json({
      authenticated: true,
      sessionPrefix: ownerId.slice(0, 8),
      authMethod: "sdv_session_hmac"
    });
  });
  const DEFAULT_ANDROID_APK_URL = "https://github.com/cpra527/Snackdiv/releases/latest/download/Tressle.apk";
  const resolveAndroidApkUrl = (discoveredAssetUrl) => {
    const candidates = [
      process.env.ANDROID_APK_URL?.trim(),
      discoveredAssetUrl?.trim(),
      DEFAULT_ANDROID_APK_URL
    ];
    for (const raw of candidates) {
      if (!raw) continue;
      try {
        const parsed = new URL(raw);
        if (parsed.protocol !== "https:") continue;
        if (!parsed.pathname.toLowerCase().endsWith(".apk")) continue;
        return parsed.toString();
      } catch {
        continue;
      }
    }
    return null;
  };
  let cachedReleaseMeta = null;
  const fetchLatestReleaseMeta = async (forceRefresh = false) => {
    const now = Date.now();
    if (!forceRefresh && cachedReleaseMeta && cachedReleaseMeta.expiresAt > now) {
      return cachedReleaseMeta;
    }
    const envVersionCodeRaw = process.env.ANDROID_APK_VERSION_CODE?.trim();
    const envVersionCode = envVersionCodeRaw ? Number(envVersionCodeRaw) : null;
    const envVersionName = process.env.ANDROID_APK_VERSION_NAME?.trim() || null;
    let latestBuildNumber = null;
    let latestVersionCode = null;
    let latestVersionName = null;
    let assetDownloadUrl = null;
    try {
      const resp = await fetch(
        "https://api.github.com/repos/cpra527/Snackdiv/releases/latest",
        {
          headers: {
            Accept: "application/vnd.github+json",
            "User-Agent": "Tressle-Server"
          },
          signal: AbortSignal.timeout(4e3)
        }
      );
      if (resp.ok) {
        const json = await resp.json().catch(() => null);
        const match = typeof json?.tag_name === "string" ? json.tag_name.match(/android-build-(\d+)/i) : null;
        const buildNum = match ? Number(match[1]) : null;
        const apkAsset = Array.isArray(json?.assets) ? json.assets.find((a) => a?.name?.toLowerCase() === "tressle.apk") ?? json.assets.find(
          (a) => typeof a?.browser_download_url === "string" && a.browser_download_url.toLowerCase().endsWith(".apk")
        ) : void 0;
        if (buildNum && Number.isFinite(buildNum) && buildNum > 0) {
          latestBuildNumber = buildNum;
          latestVersionCode = 100 + buildNum;
          latestVersionName = `1.0.${buildNum}`;
        }
        assetDownloadUrl = apkAsset?.browser_download_url ?? null;
      }
    } catch {
    }
    if (latestVersionCode === null) {
      try {
        const atomResp = await fetch("https://github.com/cpra527/Snackdiv/releases.atom", {
          headers: {
            Accept: "application/atom+xml, application/xml, text/xml",
            "User-Agent": "Tressle-Server"
          },
          signal: AbortSignal.timeout(4500)
        });
        if (atomResp.ok) {
          const xml = await atomResp.text();
          let bestBuild = 0;
          const re = /releases\/tag\/android-build-(\d+)/gi;
          let m;
          while ((m = re.exec(xml)) !== null) {
            const n = Number(m[1]);
            if (Number.isFinite(n) && n > bestBuild) bestBuild = n;
          }
          if (bestBuild > 0) {
            latestBuildNumber = bestBuild;
            latestVersionCode = 100 + bestBuild;
            latestVersionName = `1.0.${bestBuild}`;
            if (!assetDownloadUrl) {
              assetDownloadUrl = `https://github.com/cpra527/Snackdiv/releases/download/android-build-${bestBuild}/Tressle.apk`;
            }
          }
        }
      } catch {
      }
    }
    if (envVersionCode !== null && Number.isFinite(envVersionCode) && envVersionCode > 0 && (latestVersionCode === null || envVersionCode > latestVersionCode)) {
      latestVersionCode = envVersionCode;
      latestVersionName = envVersionName || latestVersionName;
    } else if (envVersionName && !latestVersionName) {
      latestVersionName = envVersionName;
    }
    cachedReleaseMeta = {
      expiresAt: now + (latestVersionCode !== null ? 6e4 : 15e3),
      latestBuildNumber,
      latestVersionCode,
      latestVersionName,
      assetDownloadUrl
    };
    return cachedReleaseMeta;
  };
  app2.get("/api/app/android-status", async (req, res) => {
    const fresh = req.query.fresh === "1" || req.query.fresh === "true";
    const meta = await fetchLatestReleaseMeta(fresh);
    const url = resolveAndroidApkUrl(meta.assetDownloadUrl);
    res.json({
      available: Boolean(url),
      downloadUrl: url ? "/api/app/android-download/Tressle.apk" : null,
      fileName: "Tressle.apk",
      latestBuildNumber: meta.latestBuildNumber,
      latestVersionCode: meta.latestVersionCode,
      latestVersionName: meta.latestVersionName
    });
  });
  const handleAndroidApkDownload = async (_req, res) => {
    const meta = await fetchLatestReleaseMeta();
    const url = resolveAndroidApkUrl(meta.assetDownloadUrl);
    if (!url) {
      res.status(404).json({
        error: "Android APK has not been published yet. Run the GitHub Actions APK build and set ANDROID_APK_URL in Vercel."
      });
      return;
    }
    if (!IS_SERVERLESS8) {
      try {
        const upstream = await fetch(url, {
          headers: { "User-Agent": "Tressle-Server" },
          redirect: "follow",
          signal: AbortSignal.timeout(25e3)
        });
        if (upstream.ok && upstream.body) {
          res.setHeader("Content-Type", "application/vnd.android.package-archive");
          res.setHeader("Content-Disposition", 'attachment; filename="Tressle.apk"');
          const len = upstream.headers.get("content-length");
          if (len) res.setHeader("Content-Length", len);
          const buffer = Buffer.from(await upstream.arrayBuffer());
          res.send(buffer);
          return;
        }
      } catch {
      }
    }
    res.setHeader("Content-Disposition", 'attachment; filename="Tressle.apk"');
    res.redirect(302, url);
  };
  app2.get("/api/app/android-download", handleAndroidApkDownload);
  app2.get("/api/app/android-download/Tressle.apk", handleAndroidApkDownload);
  app2.get("/api/locations/search", async (req, res) => {
    const raw = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
    const fallback = searchFallbackLocations(raw);
    if (raw.length < 2) {
      res.json({ locations: fallback });
      return;
    }
    const dedup = /* @__PURE__ */ new Map();
    try {
      const apiUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        raw
      )}&count=8&language=en&format=json`;
      const resp = await fetch(apiUrl, {
        headers: { "User-Agent": "Tressle-Server" },
        signal: AbortSignal.timeout(2500)
      });
      if (resp.ok) {
        const json = await resp.json().catch(() => null);
        if (Array.isArray(json?.results)) {
          for (const item of json.results) {
            const name = typeof item.name === "string" ? item.name.trim() : "";
            const admin1 = typeof item.admin1 === "string" ? item.admin1.trim() : "";
            const country = typeof item.country === "string" ? item.country.trim() : "";
            if (!name || !country) continue;
            const parts = admin1 && admin1.toLowerCase() !== name.toLowerCase() && admin1.toLowerCase() !== country.toLowerCase() ? [name, admin1, country] : name.toLowerCase() === country.toLowerCase() ? [name] : [name, country];
            const label = parts.join(", ");
            const key = label.toLowerCase();
            if (!dedup.has(key)) {
              dedup.set(key, {
                label,
                city: name,
                region: admin1 || void 0,
                country
              });
            }
          }
        }
      }
    } catch {
    }
    for (const item of fallback) {
      const key = item.label.toLowerCase();
      if (!dedup.has(key)) dedup.set(key, item);
    }
    res.json({ locations: Array.from(dedup.values()).slice(0, 12) });
  });
  app2.get("/api/receipts", (req, res) => {
    const ownerId = ensureSession(req, res);
    const receipts = readAllReceipts().filter((r) => r.ownerId === ownerId);
    res.json({ receipts });
  });
  app2.post("/api/receipts/download", (req, res) => {
    if (!hasValidCsrf(req)) {
      res.status(403).json({ error: "Invalid request origin" });
      return;
    }
    const ownerId = ensureSession(req, res);
    const body = req.body ?? {};
    const resourceId = typeof body.resourceId === "string" ? body.resourceId.trim().slice(0, 120) : "";
    const resourceName = typeof body.resourceName === "string" ? body.resourceName.trim().slice(0, 160) : "";
    const resourceCategory = typeof body.resourceCategory === "string" && VALID_CATEGORIES.has(body.resourceCategory) ? body.resourceCategory : "components";
    const resourceVersion = typeof body.resourceVersion === "string" ? body.resourceVersion.trim().slice(0, 32) : "v1.0.0";
    const resourceLicense = typeof body.resourceLicense === "string" ? body.resourceLicense.trim().slice(0, 48) : "MIT";
    const customerName = typeof body.customerName === "string" ? body.customerName.trim().slice(0, 120) : "Workspace Owner";
    const customerEmail = typeof body.customerEmail === "string" ? body.customerEmail.trim().slice(0, 160) : "";
    const idempotencyKey = typeof body.idempotencyKey === "string" && body.idempotencyKey.trim().length >= 6 ? body.idempotencyKey.trim().slice(0, 120) : `dl-${crypto17.randomUUID()}`;
    if (!resourceId || !resourceName) {
      res.status(400).json({ error: "Missing required resource metadata." });
      return;
    }
    const records = readAllReceipts();
    const existing = records.find(
      (r) => r.ownerId === ownerId && r.idempotencyKey === idempotencyKey
    );
    if (existing) {
      res.json({ receipt: existing, duplicate: true });
      return;
    }
    const suffix = crypto17.randomBytes(3).toString("hex");
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const receipt = {
      id: `rcpt-${crypto17.randomUUID()}`,
      receiptNumber: generateReceiptNumber("download", suffix),
      ownerId,
      kind: "download",
      status: "completed",
      isPaymentReceipt: false,
      idempotencyKey,
      transactionId: `DL-${crypto17.randomBytes(4).toString("hex").toUpperCase()}`,
      issuedAt: nowIso,
      resourceId,
      resourceName,
      resourceCategory,
      resourceVersion,
      resourceLicense,
      customerName: customerName || "Workspace Owner",
      customerEmail,
      quantity: 1,
      currency: "USD",
      originalPrice: 0,
      discountAmount: 0,
      taxAmount: 0,
      feeAmount: 0,
      totalPaid: 0,
      verifiedByServer: true
    };
    records.unshift(receipt);
    writeAllReceipts(records);
    res.status(201).json({ receipt, duplicate: false });
  });
  app2.post("/api/receipts/purchase", (req, res) => {
    if (!hasValidCsrf(req)) {
      res.status(403).json({ error: "Invalid request origin" });
      return;
    }
    const ownerId = ensureSession(req, res);
    const body = req.body ?? {};
    if (!isEligibleForPurchaseReceipt(body.paymentStatus)) {
      res.status(400).json({
        error: "No receipt issued. Receipts are generated only after verified payment success."
      });
      return;
    }
    const resourceId = typeof body.resourceId === "string" ? body.resourceId.trim().slice(0, 120) : "";
    const resourceName = typeof body.resourceName === "string" ? body.resourceName.trim().slice(0, 160) : "";
    const resourceCategory = typeof body.resourceCategory === "string" && VALID_CATEGORIES.has(body.resourceCategory) ? body.resourceCategory : "components";
    const resourceVersion = typeof body.resourceVersion === "string" ? body.resourceVersion.trim().slice(0, 32) : "v1.0.0";
    const resourceLicense = typeof body.resourceLicense === "string" ? body.resourceLicense.trim().slice(0, 48) : "INTEC Pro";
    const customerName = typeof body.customerName === "string" ? body.customerName.trim().slice(0, 120) : "Workspace Owner";
    const customerEmail = typeof body.customerEmail === "string" ? body.customerEmail.trim().slice(0, 160) : "";
    const unitPrice = Number(body.unitPrice);
    const quantity = Math.max(1, Math.min(100, Math.floor(Number(body.quantity) || 1)));
    const currency = typeof body.currency === "string" && /^[A-Z]{3}$/.test(body.currency.toUpperCase()) ? body.currency.toUpperCase() : "USD";
    const discountCode = typeof body.discountCode === "string" ? body.discountCode.trim().slice(0, 32) : "";
    const paymentMethodBrand = typeof body.paymentMethodBrand === "string" ? body.paymentMethodBrand.trim().slice(0, 24) : "Card";
    const rawLast4 = typeof body.paymentLast4 === "string" ? body.paymentLast4.replace(/\D/g, "") : "";
    if (rawLast4.length > 4 || typeof body.cardNumber === "string" || typeof body.cvv === "string") {
      res.status(400).json({ error: "Only masked last 4 digits are accepted." });
      return;
    }
    const idempotencyKey = typeof body.idempotencyKey === "string" && body.idempotencyKey.trim().length >= 6 ? body.idempotencyKey.trim().slice(0, 120) : "";
    if (!resourceId || !resourceName || !Number.isFinite(unitPrice) || unitPrice <= 0) {
      res.status(400).json({ error: "Invalid purchase details." });
      return;
    }
    if (!idempotencyKey) {
      res.status(400).json({ error: "Missing idempotency key." });
      return;
    }
    const records = readAllReceipts();
    const existing = records.find(
      (r) => r.ownerId === ownerId && r.idempotencyKey === idempotencyKey
    );
    if (existing) {
      res.json({ receipt: existing, duplicate: true });
      return;
    }
    const pricing = calculatePurchasePricing(unitPrice, quantity, discountCode, 0.08, 0);
    const suffix = crypto17.randomBytes(3).toString("hex");
    const receipt = {
      id: `rcpt-${crypto17.randomUUID()}`,
      receiptNumber: generateReceiptNumber("purchase", suffix),
      ownerId,
      kind: "purchase",
      status: "completed",
      isPaymentReceipt: true,
      idempotencyKey,
      transactionId: `TX-${crypto17.randomBytes(5).toString("hex").toUpperCase()}`,
      issuedAt: (/* @__PURE__ */ new Date()).toISOString(),
      resourceId,
      resourceName,
      resourceCategory,
      resourceVersion,
      resourceLicense,
      customerName: customerName || "Workspace Owner",
      customerEmail,
      quantity,
      currency,
      originalPrice: pricing.originalPrice,
      discountAmount: pricing.discountAmount,
      discountCode: pricing.discountAmount > 0 ? discountCode.toUpperCase() : void 0,
      taxAmount: pricing.taxAmount,
      feeAmount: pricing.feeAmount,
      totalPaid: pricing.totalPaid,
      paymentMethodBrand: paymentMethodBrand || "Card",
      paymentLast4: extractLastFourDigits(rawLast4),
      paymentStatus: "succeeded",
      verifiedByServer: true
    };
    records.unshift(receipt);
    writeAllReceipts(records);
    res.status(201).json({ receipt, duplicate: false });
  });
  app2.post("/api/receipts/:id/refund", (req, res) => {
    if (!hasValidCsrf(req)) {
      res.status(403).json({ error: "Invalid request origin" });
      return;
    }
    const ownerId = ensureSession(req, res);
    const receiptId = req.params.id;
    const reason = typeof req.body?.reason === "string" && req.body.reason.trim() ? req.body.reason.trim().slice(0, 180) : "Requested by workspace owner";
    const records = readAllReceipts();
    const index = records.findIndex((r) => r.id === receiptId && r.ownerId === ownerId);
    if (index === -1) {
      res.status(404).json({ error: "Receipt not found." });
      return;
    }
    const current = records[index];
    if (!current.isPaymentReceipt) {
      res.status(400).json({ error: "Free download receipts cannot be refunded." });
      return;
    }
    if (current.status === "refunded") {
      res.json({ receipt: current });
      return;
    }
    const updated = {
      ...current,
      status: "refunded",
      refundedAt: (/* @__PURE__ */ new Date()).toISOString(),
      refundAmount: current.totalPaid,
      refundReference: `RF-${crypto17.randomBytes(4).toString("hex").toUpperCase()}`,
      refundReason: reason
    };
    records[index] = updated;
    writeAllReceipts(records);
    res.json({ receipt: updated });
  });
  app2.delete("/api/receipts", (req, res) => {
    if (!hasValidCsrf(req)) {
      res.status(403).json({ error: "Invalid request origin" });
      return;
    }
    const ownerId = ensureSession(req, res);
    const remaining = readAllReceipts().filter((r) => r.ownerId !== ownerId);
    writeAllReceipts(remaining);
    res.json({ ok: true });
  });
  app2.use((err, _req, res, _next) => {
    const message = err instanceof Error ? err.message : "Unexpected server error.";
    if (!res.headersSent) {
      res.status(500).json({ error: message });
    }
  });
  return app2;
}

// server/vercel-entry.ts
var app = createApiApp();
function handler(req, res) {
  return app(req, res);
}
export {
  handler as default
};
