// server/app.ts
import crypto7 from "node:crypto";
import fs2 from "node:fs";
import os2 from "node:os";
import path2 from "node:path";
import dotenv from "dotenv";
import express2 from "express";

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
function generateRecoveryCodes(count = 10) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const codes = [];
  for (let i = 0; i < count; i += 1) {
    let raw = "";
    for (let j = 0; j < 10; j += 1) {
      raw += alphabet[crypto.randomInt(0, alphabet.length)];
    }
    codes.push(`${raw.slice(0, 5)}-${raw.slice(5)}`);
  }
  return codes;
}
function normalizeRecoveryCode(input) {
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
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
var DEFAULT_ALLOWED_ORIGINS = ["https://pendiv.vercel.app"];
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
  const configured = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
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
    rpName: "PenDiv",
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
  const store = getChallengeStore();
  const challengeKey = `reg:${user.id}`;
  store.set(challengeKey, {
    challenge: options.challenge,
    userId: user.id,
    type: "register",
    rpID,
    expectedOrigin,
    expiresAt: Date.now() + CHALLENGE_TTL_MS
  });
  return { options, challengeKey };
}
async function verifyPasskeyRegistration(params) {
  const store = getChallengeStore();
  const challengeKey = `reg:${params.userId}`;
  const pending = store.get(challengeKey);
  if (!pending || pending.type !== "register" || pending.expiresAt < Date.now()) {
    store.delete(challengeKey);
    return { verified: false, error: "Passkey registration challenge expired. Please try again." };
  }
  store.delete(challengeKey);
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
  const store = getChallengeStore();
  store.set(`auth:${challengeSessionId}`, {
    challenge: options.challenge,
    userId: null,
    type: "authenticate",
    rpID,
    expectedOrigin,
    expiresAt: Date.now() + CHALLENGE_TTL_MS
  });
  return options;
}
async function verifyPasskeyAuthentication(params) {
  const store = getChallengeStore();
  const key = `auth:${params.challengeSessionId}`;
  const pending = store.get(key);
  if (!pending || pending.type !== "authenticate" || pending.expiresAt < Date.now()) {
    store.delete(key);
    return { verified: false, error: "Passkey sign-in challenge expired. Please try again." };
  }
  store.delete(key);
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
function beginOAuthAuthorization(params) {
  const { req, res, provider, linkToUserId, requireOtp } = params;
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
  const state = crypto2.randomBytes(24).toString("base64url");
  const nonce = crypto2.randomBytes(24).toString("base64url");
  const expiresAt = Date.now() + STATE_TTL_MS;
  const nonceHash = hashNonce(nonce);
  const store = getPendingStates();
  store.set(state, {
    provider,
    nonceHash,
    linkToUserId,
    requireOtp,
    expiresAt
  });
  const sealedPayload = {
    s: sha256Hex(state),
    n: nonceHash,
    p: provider,
    l: linkToUserId,
    r: requireOtp,
    e: expiresAt
  };
  res.cookie(OAUTH_STATE_COOKIE, encryptSecret(JSON.stringify(sealedPayload)), {
    httpOnly: true,
    secure: true,
    sameSite: "none",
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
        "User-Agent": "PenDiv-Auth"
      }
    }),
    fetch("https://api.github.com/user/emails", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "PenDiv-Auth"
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
  <title>PenDiv Authentication</title>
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
    <p>${payload.type === "OAUTH_AUTH_SUCCESS" ? "Returning you to PenDiv..." : "You can close this window and try again."}</p>
  </div>
  <script>
    (function(){
      var data = ${safeJson};
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(data, window.location.origin);
        }
      } catch (e) {}
      setTimeout(function(){ window.close(); }, 180);
    })();
  </script>
</body>
</html>`;
}

// server/auth/store.ts
import crypto3 from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
var IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
var DATA_DIR = IS_SERVERLESS ? path.resolve(os.tmpdir(), "pendiv-data") : path.resolve(process.cwd(), "data");
var AUTH_DB_FILE = path.resolve(DATA_DIR, "auth.json");
if (!AUTH_DB_FILE.startsWith(DATA_DIR + path.sep)) {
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
    if (!fs.existsSync(file)) return createEmptyDb();
    const raw = fs.readFileSync(file, "utf8");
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
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (db.loginHistory.length > 500) {
    db.loginHistory = db.loginHistory.slice(0, 500);
  }
  if (db.securityEvents.length > 800) {
    db.securityEvents = db.securityEvents.slice(0, 800);
  }
  const now = Date.now();
  db.rateLimits = db.rateLimits.filter((b) => b.resetAt > now);
  const tmp = path.resolve(dir, `${path.basename(file)}.${crypto3.randomBytes(4).toString("hex")}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), { encoding: "utf8", mode: 384 });
  fs.renameSync(tmp, file);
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
import crypto4 from "node:crypto";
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
  let os3 = "Unknown OS";
  if (/iPhone/i.test(ua)) os3 = "iPhone";
  else if (/iPad/i.test(ua)) os3 = "iPad";
  else if (/Android/i.test(ua)) os3 = "Android";
  else if (/Mac OS X|Macintosh/i.test(ua)) os3 = "macOS";
  else if (/Windows NT/i.test(ua)) os3 = "Windows";
  else if (/Linux/i.test(ua)) os3 = "Linux";
  const deviceLabel = browser === "Unknown browser" && os3 === "Unknown OS" ? "Web device" : `${browser} on ${os3}`;
  return { browser, os: os3, deviceLabel };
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
    id: `evt-${crypto4.randomUUID()}`,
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
    id: `lh-${crypto4.randomUUID()}`,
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

// server/auth/totp.ts
import { generateSecret, generateURI, verifySync } from "otplib";
import QRCode from "qrcode";
import crypto5 from "node:crypto";
var TOTP_ISSUER = "PenDiv";
async function createTotpEnrollment(email) {
  const secret = generateSecret();
  const otpauthUrl = generateURI({
    issuer: TOTP_ISSUER,
    label: email,
    secret
  });
  const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl, {
    width: 240,
    margin: 2,
    color: {
      dark: "#06112d",
      light: "#f5f8ff"
    }
  });
  return {
    secret,
    secretEncrypted: encryptSecret(secret),
    otpauthUrl,
    qrCodeDataUrl
  };
}
function verifyTotpCode(secretEncrypted, code) {
  const clean = code.trim().replace(/\s+/g, "");
  if (!/^\d{6}$/.test(clean)) return false;
  const secret = decryptSecret(secretEncrypted);
  if (!secret) return false;
  try {
    const result = verifySync({
      token: clean,
      secret,
      epochTolerance: 30
    });
    return Boolean(result?.valid);
  } catch {
    return false;
  }
}
function createRecoveryCodeRecords(userId, count = 10) {
  const plaintextCodes = generateRecoveryCodes(count);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const records = plaintextCodes.map((code) => ({
    id: `rc-${crypto5.randomUUID()}`,
    userId,
    codeHash: sha256Hex(normalizeRecoveryCode(code)),
    usedAt: null,
    createdAt: nowIso
  }));
  return { plaintextCodes, records };
}

// server/auth/routes.ts
var AUTH_SESSION_COOKIE = "pendiv_auth_session";
var AUTH_SNAPSHOT_COOKIE = "pendiv_auth_snap";
var TRUSTED_DEVICE_COOKIE = "pendiv_trusted_device";
var PASSKEY_CHALLENGE_COOKIE = "pendiv_pk_sid";
var SESSION_TTL_MS = 1e3 * 60 * 60 * 24 * 7;
var PENDING_SESSION_TTL_MS = 1e3 * 60 * 20;
var TRUSTED_DEVICE_TTL_MS = 1e3 * 60 * 60 * 24 * 30;
var OTP_TTL_MS = 1e3 * 60 * 10;
var RESET_TTL_MS = 1e3 * 60 * 30;
var MAGIC_TTL_MS = 1e3 * 60 * 15;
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
    const payload = {
      tokenHash: snapshot.session.tokenHash,
      session: snapshot.session,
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
    res.cookie(AUTH_SNAPSHOT_COOKIE, encryptSecret(JSON.stringify(payload)), {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      partitioned: true,
      path: "/",
      maxAge: ttlMs
    });
  }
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
function setTrustedDeviceCookie(res, rawToken) {
  res.cookie(TRUSTED_DEVICE_COOKIE, rawToken, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    partitioned: true,
    path: "/",
    maxAge: TRUSTED_DEVICE_TTL_MS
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
  const rawToken = cookies[AUTH_SESSION_COOKIE];
  if (!rawToken) return null;
  const hash = sha256Hex(rawToken);
  const session = db.sessions.find((s) => s.tokenHash === hash);
  if (session) {
    if (session.revokedAt) return { expired: true };
    if (new Date(session.expiresAt).getTime() <= Date.now()) return { expired: true };
    const user = db.users.find((u) => u.id === session.userId);
    if (!user) return { expired: true };
    return { session, user };
  }
  const snapCookie = cookies[AUTH_SNAPSHOT_COOKIE];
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
          const hydratedSession = { ...snap.session };
          db.sessions.unshift(hydratedSession);
          return { session: hydratedSession, user };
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
var registerSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  username: z.string().trim().min(3, "Username must be at least 3 characters").max(30),
  email: z.string().trim().email("Enter a valid email address").max(160),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  confirmPassword: z.string().min(8).max(128),
  acceptTerms: z.literal(true, { message: "Accept the Terms of Service to continue" }),
  acceptPrivacy: z.literal(true, { message: "Accept the Privacy Policy to continue" })
}).refine((d) => d.password === d.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"]
});
var loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(160).optional(),
  username: z.string().trim().min(1, "Enter your username").max(30).optional(),
  identifier: z.string().trim().min(1, "Enter your email or username").max(160).optional(),
  password: z.string().min(1, "Enter your password").max(128)
}).refine((d) => Boolean(d.email && d.username || d.identifier), {
  message: "Enter your email, username, and password.",
  path: ["email"]
});
var otpVerifySchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit verification code")
});
var mfaVerifySchema = z.object({
  mode: z.enum(["totp", "email", "recovery"]),
  code: z.string().trim().min(6).max(32),
  trustDevice: z.boolean().optional()
});
var resetPasswordSchema = z.object({
  token: z.string().trim().optional(),
  email: z.string().trim().email().optional(),
  code: z.string().trim().optional(),
  newPassword: z.string().min(8, "Password must be at least 8 characters").max(128),
  confirmPassword: z.string().min(8).max(128)
}).refine((d) => d.newPassword === d.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"]
});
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
      supportEmail: getSupportEmail(),
      googleConfigured: isGoogleOAuthConfigured(),
      githubConfigured: isGitHubOAuthConfigured(),
      passkeysSupported: true,
      appUrl: getAppBaseUrl(req)
    });
  });
  router.get("/me", (req, res) => {
    const db = readAuthDb();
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
    const { session, user } = resolved;
    res.json({
      authenticated: session.stage === "authenticated",
      stage: session.stage,
      pendingReason: session.pendingReason ?? null,
      sessionId: session.id,
      user: toPublicUser(db, user),
      expired: false
    });
  });
  const PASSWORD_AUTH_DISABLED_MSG = "Username, email, and password authentication is disabled. Sign in with Google or GitHub.";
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
  router.post("/mfa/verify", async (req, res) => {
    const ip = getClientIp(req);
    const rl = await consumeRateLimit(`mfa:${ip}`, 15, 300);
    if (!rl.allowed) {
      res.status(429).json({ error: `Too many attempts. Please wait ${rl.retryAfterSeconds}s.` });
      return;
    }
    const parsed = mfaVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Enter a valid verification or recovery code." });
      return;
    }
    const meta = extractClientMeta(req);
    const { mode, code, trustDevice } = parsed.data;
    const outcome = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || "expired" in resolved) {
        return { error: "Verification session expired. Please sign in again.", status: 401 };
      }
      const { session, user } = resolved;
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      let verified = false;
      let eventType = "auth.mfa_verified";
      if (mode === "totp") {
        const totp = db.twoFactor.find((t) => t.userId === user.id && t.enabled);
        if (!totp) {
          return { error: "Authenticator 2FA is not enabled for this account.", status: 400 };
        }
        verified = verifyTotpCode(totp.secretEncrypted, code);
      } else if (mode === "email") {
        const token = db.verificationTokens.find(
          (t) => t.userId === user.id && (t.purpose === "login_otp" || t.purpose === "mfa_email_fallback" || t.purpose === "email_verify") && !t.consumedAt
        );
        if (!token || new Date(token.expiresAt).getTime() <= Date.now()) {
          return { error: "Code expired or missing. Request a new email code.", status: 400 };
        }
        if (token.attempts >= token.maxAttempts) {
          token.consumedAt = nowIso;
          return { error: "Too many invalid attempts. Request a new code.", status: 429 };
        }
        if (timingSafeEqualHex(token.codeHash, sha256Hex(code.trim()))) {
          token.consumedAt = nowIso;
          verified = true;
          if (!user.emailVerified) {
            user.emailVerified = true;
            user.emailVerifiedAt = nowIso;
          }
        } else {
          token.attempts += 1;
        }
      } else if (mode === "recovery") {
        const normalizedHash = sha256Hex(normalizeRecoveryCode(code));
        const rc = db.recoveryCodes.find(
          (item) => item.userId === user.id && !item.usedAt && timingSafeEqualHex(item.codeHash, normalizedHash)
        );
        if (rc) {
          rc.usedAt = nowIso;
          verified = true;
          eventType = "auth.recovery_code_used";
        }
      }
      if (!verified) {
        recordSecurityEvent(db, {
          userId: user.id,
          type: "auth.mfa_failed",
          severity: "warning",
          message: `Failed ${mode} verification attempt.`,
          ipAddress: ip
        });
        return { error: "Invalid verification code. Please try again.", status: 401 };
      }
      const suspicious = detectSuspiciousLogin(db, user.id, meta);
      user.lastLoginAt = nowIso;
      user.updatedAt = nowIso;
      session.revokedAt = nowIso;
      const upgraded = createSessionInDb(db, {
        userId: user.id,
        stage: "authenticated",
        authMethod: session.authMethod,
        req
      });
      let trustedDeviceToken = null;
      if (trustDevice) {
        trustedDeviceToken = generateOpaqueToken(32);
        db.trustedDevices.unshift({
          id: `td-${crypto6.randomUUID()}`,
          userId: user.id,
          tokenHash: sha256Hex(trustedDeviceToken),
          label: meta.deviceLabel,
          browser: meta.browser,
          os: meta.os,
          ipAddress: meta.ipAddress,
          createdAt: nowIso,
          lastUsedAt: nowIso,
          expiresAt: new Date(Date.now() + TRUSTED_DEVICE_TTL_MS).toISOString(),
          revokedAt: null
        });
        recordSecurityEvent(db, {
          userId: user.id,
          type: "auth.trusted_device_added",
          message: `Trusted device added: ${meta.deviceLabel}.`,
          ipAddress: ip
        });
      }
      recordLoginHistory(db, {
        userId: user.id,
        emailAttempted: user.email,
        method: mode === "recovery" ? "recovery_code" : session.authMethod,
        success: true,
        suspicious,
        meta
      });
      recordSecurityEvent(db, {
        userId: user.id,
        type: eventType,
        severity: mode === "recovery" ? "warning" : "info",
        message: mode === "recovery" ? "Signed in using a single-use recovery code." : `Completed ${mode.toUpperCase()} verification.`,
        ipAddress: ip
      });
      return {
        status: 200,
        user: toPublicUser(db, user),
        rawUser: user,
        session: upgraded.session,
        rawToken: upgraded.rawToken,
        ttlMs: upgraded.ttlMs,
        trustedDeviceToken,
        suspicious,
        method: session.authMethod
      };
    });
    if ("error" in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    setAuthCookie(res, outcome.rawToken, outcome.ttlMs, {
      session: outcome.session,
      user: outcome.rawUser
    });
    if (outcome.trustedDeviceToken) {
      setTrustedDeviceCookie(res, outcome.trustedDeviceToken);
    }
    if (outcome.suspicious) {
      notifySuspiciousLoginAsync(outcome.rawUser, meta, outcome.method);
    }
    res.json({
      authenticated: true,
      stage: "authenticated",
      user: outcome.user
    });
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
  router.post("/totp/setup", async (req, res) => {
    const snap = readAuthDb();
    const resolved = findSessionFromReq(snap, req);
    if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const enrollment = await createTotpEnrollment(resolved.user.email);
    await mutateAuthDb((db) => {
      const existing = db.twoFactor.find((t) => t.userId === resolved.user.id);
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      if (existing) {
        existing.pendingSecretEncrypted = enrollment.secretEncrypted;
        existing.updatedAt = nowIso;
      } else {
        db.twoFactor.push({
          userId: resolved.user.id,
          enabled: false,
          secretEncrypted: "",
          pendingSecretEncrypted: enrollment.secretEncrypted,
          verifiedAt: null,
          updatedAt: nowIso
        });
      }
    });
    res.json({
      qrCodeDataUrl: enrollment.qrCodeDataUrl,
      manualSecret: enrollment.secret,
      otpauthUrl: enrollment.otpauthUrl
    });
  });
  router.post("/totp/confirm", async (req, res) => {
    const ip = getClientIp(req);
    const parsed = otpVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Enter the 6-digit code from your authenticator app." });
      return;
    }
    const result = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") {
        return { error: "Authentication required.", status: 401 };
      }
      const tf = db.twoFactor.find((t) => t.userId === resolved.user.id);
      if (!tf || !tf.pendingSecretEncrypted) {
        return { error: "Start 2FA setup first.", status: 400 };
      }
      if (!verifyTotpCode(tf.pendingSecretEncrypted, parsed.data.code)) {
        return { error: "Invalid authenticator code. Check your clock and try again.", status: 400 };
      }
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      tf.enabled = true;
      tf.secretEncrypted = tf.pendingSecretEncrypted;
      tf.pendingSecretEncrypted = null;
      tf.verifiedAt = nowIso;
      tf.updatedAt = nowIso;
      db.recoveryCodes = db.recoveryCodes.filter((rc) => rc.userId !== resolved.user.id);
      const { plaintextCodes, records } = createRecoveryCodeRecords(resolved.user.id, 10);
      db.recoveryCodes.push(...records);
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: "auth.mfa_enabled",
        message: "Enabled TOTP two-factor authentication and generated 10 recovery codes.",
        ipAddress: ip
      });
      return {
        status: 200,
        recoveryCodes: plaintextCodes,
        user: toPublicUser(db, resolved.user)
      };
    });
    if ("error" in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, recoveryCodes: result.recoveryCodes, user: result.user });
  });
  router.post("/totp/disable", async (req, res) => {
    const ip = getClientIp(req);
    const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
    const result = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") {
        return { error: "Authentication required.", status: 401 };
      }
      const tf = db.twoFactor.find((t) => t.userId === resolved.user.id && t.enabled);
      if (!tf) return { error: "2FA is not currently enabled.", status: 400 };
      if (!verifyTotpCode(tf.secretEncrypted, code)) {
        return { error: "Enter a valid current 6-digit authenticator code to disable 2FA.", status: 400 };
      }
      tf.enabled = false;
      tf.secretEncrypted = "";
      tf.pendingSecretEncrypted = null;
      tf.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      db.recoveryCodes = db.recoveryCodes.filter((rc) => rc.userId !== resolved.user.id);
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: "auth.mfa_disabled",
        severity: "warning",
        message: "Disabled TOTP two-factor authentication.",
        ipAddress: ip
      });
      return { status: 200, user: toPublicUser(db, resolved.user) };
    });
    if ("error" in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, user: result.user });
  });
  router.post("/recovery-codes/regenerate", async (req, res) => {
    const ip = getClientIp(req);
    const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
    const result = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") {
        return { error: "Authentication required.", status: 401 };
      }
      const tf = db.twoFactor.find((t) => t.userId === resolved.user.id && t.enabled);
      if (tf && !verifyTotpCode(tf.secretEncrypted, code)) {
        return { error: "Enter your current 6-digit authenticator code to regenerate codes.", status: 400 };
      }
      db.recoveryCodes = db.recoveryCodes.filter((rc) => rc.userId !== resolved.user.id);
      const { plaintextCodes, records } = createRecoveryCodeRecords(resolved.user.id, 10);
      db.recoveryCodes.push(...records);
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: "auth.recovery_codes_regenerated",
        severity: "warning",
        message: "Regenerated 10 single-use recovery codes.",
        ipAddress: ip
      });
      return {
        status: 200,
        recoveryCodes: plaintextCodes,
        user: toPublicUser(db, resolved.user)
      };
    });
    if ("error" in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, recoveryCodes: result.recoveryCodes, user: result.user });
  });
  router.post("/passkeys/register/options", async (req, res) => {
    const db = readAuthDb();
    const resolved = findSessionFromReq(db, req);
    if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") {
      res.status(401).json({ error: "Sign in first to register a passkey." });
      return;
    }
    const existing = db.passkeys.filter((p) => p.userId === resolved.user.id);
    const { options } = await createPasskeyRegistrationOptions(req, resolved.user, existing);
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
    const name = typeof req.body?.name === "string" && req.body.name.trim() ? req.body.name.trim().slice(0, 60) : "Passkey device";
    const verified = await verifyPasskeyRegistration({
      userId: resolvedSnap.user.id,
      response: req.body?.response
    });
    if (!verified.verified || !verified.credentialId || !verified.publicKeyBase64) {
      res.status(400).json({ error: verified.error || "Could not register passkey." });
      return;
    }
    const updated = await mutateAuthDb((db) => {
      const user = db.users.find((u) => u.id === resolvedSnap.user.id);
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
      return { status: 200, user: toPublicUser(db, user) };
    });
    if ("error" in updated) {
      res.status(updated.status).json({ error: updated.error });
      return;
    }
    res.json({ ok: true, user: updated.user });
  });
  router.patch("/passkeys/:id", async (req, res) => {
    const ip = getClientIp(req);
    const name = typeof req.body?.name === "string" ? req.body.name.trim().slice(0, 60) : "";
    if (!name) {
      res.status(400).json({ error: "Enter a valid passkey name." });
      return;
    }
    const ok = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") return false;
      const pk = db.passkeys.find((p) => p.id === req.params.id && p.userId === resolved.user.id);
      if (!pk) return false;
      pk.name = name;
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: "auth.passkey_renamed",
        message: `Renamed passkey to "${name}".`,
        ipAddress: ip
      });
      return true;
    });
    if (!ok) {
      res.status(404).json({ error: "Passkey not found." });
      return;
    }
    res.json({ ok: true });
  });
  router.delete("/passkeys/:id", async (req, res) => {
    const ip = getClientIp(req);
    const ok = await mutateAuthDb((db) => {
      const resolved = findSessionFromReq(db, req);
      if (!resolved || "expired" in resolved || resolved.session.stage !== "authenticated") return false;
      const idx = db.passkeys.findIndex((p) => p.id === req.params.id && p.userId === resolved.user.id);
      if (idx === -1) return false;
      const removed = db.passkeys[idx];
      db.passkeys.splice(idx, 1);
      recordSecurityEvent(db, {
        userId: resolved.user.id,
        type: "auth.passkey_removed",
        severity: "warning",
        message: `Removed passkey "${removed.name}".`,
        ipAddress: ip
      });
      return true;
    });
    if (!ok) {
      res.status(404).json({ error: "Passkey not found." });
      return;
    }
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
    let allowed = db.passkeys;
    if (emailRaw) {
      const user = db.users.find((u) => u.email === emailRaw);
      allowed = user ? db.passkeys.filter((p) => p.userId === user.id) : [];
    }
    const sid = generateOpaqueToken(16);
    res.cookie(PASSKEY_CHALLENGE_COOKIE, sid, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      partitioned: true,
      path: "/",
      maxAge: 5 * 60 * 1e3
    });
    const options = await createPasskeyAuthenticationOptions(req, sid, allowed);
    res.json({ options });
  });
  router.post("/passkeys/login/verify", async (req, res) => {
    const ip = getClientIp(req);
    const cookies = parseCookies(req.headers.cookie);
    const sid = cookies[PASSKEY_CHALLENGE_COOKIE];
    if (!sid) {
      res.status(400).json({ error: "Passkey challenge session missing. Try again." });
      return;
    }
    const response = req.body?.response;
    const credId = typeof response?.id === "string" ? response.id : "";
    const dbSnap = readAuthDb();
    const passkey = dbSnap.passkeys.find((p) => p.id === credId);
    if (!passkey) {
      res.status(401).json({ error: "Passkey not recognized for any PenDiv account." });
      return;
    }
    const verified = await verifyPasskeyAuthentication({
      challengeSessionId: sid,
      response,
      credential: passkey
    });
    if (!verified.verified) {
      res.status(401).json({ error: verified.error || "Passkey verification failed." });
      return;
    }
    const meta = extractClientMeta(req);
    const outcome = await mutateAuthDb((db) => {
      const pk = db.passkeys.find((p) => p.id === passkey.id);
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
      return {
        user: toPublicUser(db, user),
        rawUser: user,
        suspicious,
        session: sess.session,
        rawToken: sess.rawToken,
        ttlMs: sess.ttlMs
      };
    });
    if (!outcome) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    setAuthCookie(res, outcome.rawToken, outcome.ttlMs, {
      session: outcome.session,
      user: outcome.rawUser
    });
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
    const requireOtp = false;
    let linkToUserId = null;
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
      requireOtp
    });
    if (!result.ok) {
      res.status(503).json({ error: result.error, configured: false });
      return;
    }
    res.json({ authUrl: result.authUrl, provider });
  });
  router.delete("/oauth/:provider", async (req, res) => {
    const ip = getClientIp(req);
    const provider = req.params.provider;
    if (provider !== "google" && provider !== "github") {
      res.status(400).json({ error: "Unsupported OAuth provider." });
      return;
    }
    const outcome = await mutateAuthDb((db) => {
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
      return { status: 200, user: toPublicUser(db, resolved.user) };
    });
    if ("error" in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    res.json({ ok: true, user: outcome.user });
  });
  router.get("/security", (req, res) => {
    const db = readAuthDb();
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
      path: "/"
    });
    const oauthErr = typeof req.query.error === "string" ? req.query.error : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const code = typeof req.query.code === "string" ? req.query.code : "";
    if (oauthErr) {
      res.status(200).send(
        renderOAuthPopupResultHtml({
          type: "OAUTH_AUTH_ERROR",
          error: "Authorization was cancelled or denied."
        })
      );
      return;
    }
    const pending = consumeOAuthState(state, cookieNonce);
    if (!pending || !code) {
      res.status(200).send(
        renderOAuthPopupResultHtml({
          type: "OAUTH_AUTH_ERROR",
          error: "Security check failed (state mismatch or expired). Please try again."
        })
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
          user = {
            id: `usr-${crypto6.randomUUID()}`,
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
          user,
          suspicious
        };
      });
      if ("error" in outcome) {
        res.status(200).send(
          renderOAuthPopupResultHtml({
            type: "OAUTH_AUTH_ERROR",
            provider: pending.provider,
            error: outcome.error
          })
        );
        return;
      }
      if (outcome.rawToken) {
        setAuthCookie(
          res,
          outcome.rawToken,
          outcome.ttlMs,
          "session" in outcome && outcome.session && "user" in outcome && outcome.user ? { session: outcome.session, user: outcome.user } : void 0
        );
      }
      if ("suspicious" in outcome && outcome.suspicious && outcome.user) {
        notifySuspiciousLoginAsync(outcome.user, meta, pending.provider);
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
      res.status(200).send(
        renderOAuthPopupResultHtml({
          type: "OAUTH_AUTH_ERROR",
          provider: pending.provider,
          error: err instanceof Error ? err.message : "OAuth sign-in failed."
        })
      );
    }
  };
  app2.get("/auth/callback", handleOAuthCallback);
  app2.get("/auth/callback/", handleOAuthCallback);
}

// server/app.ts
dotenv.config();
var SESSION_COOKIE = "sdv_session";
var SESSION_SECRET = process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16 ? process.env.SESSION_SECRET : crypto7.randomBytes(32).toString("hex");
var IS_SERVERLESS2 = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
var DATA_DIR2 = IS_SERVERLESS2 ? path2.resolve(os2.tmpdir(), "pendiv-data") : path2.resolve(process.cwd(), "data");
var RECEIPTS_FILE = path2.resolve(DATA_DIR2, "receipts.json");
if (!RECEIPTS_FILE.startsWith(DATA_DIR2 + path2.sep)) {
  throw new Error("Invalid receipts storage path");
}
function readAllReceipts() {
  try {
    if (!fs2.existsSync(RECEIPTS_FILE)) return [];
    const raw = fs2.readFileSync(RECEIPTS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function writeAllReceipts(records) {
  if (!fs2.existsSync(DATA_DIR2)) {
    fs2.mkdirSync(DATA_DIR2, { recursive: true });
  }
  const tmpFile = path2.resolve(DATA_DIR2, `receipts.${crypto7.randomBytes(4).toString("hex")}.tmp`);
  fs2.writeFileSync(tmpFile, JSON.stringify(records, null, 2), "utf8");
  fs2.renameSync(tmpFile, RECEIPTS_FILE);
}
function signSessionId(id) {
  const sig = crypto7.createHmac("sha256", SESSION_SECRET).update(id).digest("base64url");
  return `${id}.${sig}`;
}
function verifySessionToken(token) {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const id = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!/^[a-f0-9]{24,64}$/.test(id)) return null;
  const expected = crypto7.createHmac("sha256", SESSION_SECRET).update(id).digest("base64url");
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto7.timingSafeEqual(a, b)) return null;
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
  const newId = crypto7.randomBytes(16).toString("hex");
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
  const app2 = express2();
  app2.set("trust proxy", 1);
  app2.use((req, _res, next) => {
    if (req.body !== void 0 && typeof req.body === "object") {
      req._body = true;
    }
    next();
  });
  app2.use(express2.json({ limit: "100kb" }));
  mountAuthRoutes(app2);
  app2.get("/api/session", (req, res) => {
    const ownerId = ensureSession(req, res);
    res.json({
      authenticated: true,
      sessionPrefix: ownerId.slice(0, 8),
      authMethod: "sdv_session_hmac"
    });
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
    const idempotencyKey = typeof body.idempotencyKey === "string" && body.idempotencyKey.trim().length >= 6 ? body.idempotencyKey.trim().slice(0, 120) : `dl-${crypto7.randomUUID()}`;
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
    const suffix = crypto7.randomBytes(3).toString("hex");
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const receipt = {
      id: `rcpt-${crypto7.randomUUID()}`,
      receiptNumber: generateReceiptNumber("download", suffix),
      ownerId,
      kind: "download",
      status: "completed",
      isPaymentReceipt: false,
      idempotencyKey,
      transactionId: `DL-${crypto7.randomBytes(4).toString("hex").toUpperCase()}`,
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
    const suffix = crypto7.randomBytes(3).toString("hex");
    const receipt = {
      id: `rcpt-${crypto7.randomUUID()}`,
      receiptNumber: generateReceiptNumber("purchase", suffix),
      ownerId,
      kind: "purchase",
      status: "completed",
      isPaymentReceipt: true,
      idempotencyKey,
      transactionId: `TX-${crypto7.randomBytes(5).toString("hex").toUpperCase()}`,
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
      refundReference: `RF-${crypto7.randomBytes(4).toString("hex").toUpperCase()}`,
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
