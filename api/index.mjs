// server/app.ts
import crypto8 from "node:crypto";
import fs3 from "node:fs";
import os3 from "node:os";
import path3 from "node:path";
import dotenv from "dotenv";
import express3 from "express";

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
import crypto5 from "node:crypto";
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
  const { req, res, provider, linkToUserId, requireOtp, flow = "popup" } = params;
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
    flow,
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
  let os4 = "Unknown OS";
  if (/iPhone/i.test(ua)) os4 = "iPhone";
  else if (/iPad/i.test(ua)) os4 = "iPad";
  else if (/Android/i.test(ua)) os4 = "Android";
  else if (/Mac OS X|Macintosh/i.test(ua)) os4 = "macOS";
  else if (/Windows NT/i.test(ua)) os4 = "Windows";
  else if (/Linux/i.test(ua)) os4 = "Linux";
  const deviceLabel = browser === "Unknown browser" && os4 === "Unknown OS" ? "Web device" : `${browser} on ${os4}`;
  return { browser, os: os4, deviceLabel };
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
    id: `sess-${crypto5.randomUUID()}`,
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
      res.status(401).json({ error: "Passkey not recognized for any PenDiv account." });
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
    const flow = req.query.flow === "redirect" ? "redirect" : "popup";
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
      requireOtp,
      flow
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
      path: "/"
    });
    const oauthErr = typeof req.query.error === "string" ? req.query.error : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const sendCallbackError = (errorMsg, provider, flow = "popup") => {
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
      sendCallbackError("Authorization was cancelled or denied.");
      return;
    }
    const pending = consumeOAuthState(state, cookieNonce);
    if (!pending || !code) {
      sendCallbackError("Security check failed (state mismatch or expired). Please try again.");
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
              id: `prv-${crypto5.randomUUID()}`,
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
            id: `usr-${crypto5.randomUUID()}`,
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
            id: `prv-${crypto5.randomUUID()}`,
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
  return { session: resolved.session, user: resolved.user, db };
}

// server/profiles/routes.ts
import crypto7 from "node:crypto";
import express2 from "express";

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

// server/profiles/store.ts
import crypto6 from "node:crypto";
import fs2 from "node:fs";
import os2 from "node:os";
import path2 from "node:path";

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
    description: "Publish your first public portfolio project on Pendiv.",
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
    criteriaLabel: "Reach 5 followers on Pendiv"
  },
  {
    id: "badge-verified-luminary",
    slug: "pendiv-luminary",
    name: "Pendiv Luminary",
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
  minimal: {
    id: "minimal",
    name: "Minimal",
    builtIn: true,
    mode: "dark",
    canvasBg: "#000000",
    surfaceBg: "#07080B",
    cardBg: "#0C0D12",
    borderColor: "rgba(255,255,255,0.12)",
    textPrimary: "#F4F4F5",
    textMuted: "#9899A6",
    accentColor: "#3462FF",
    buttonBg: "#1F5EFF",
    buttonText: "#FFFFFF",
    fontHeading: "Plus Jakarta Sans",
    fontBody: "Plus Jakarta Sans",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 14,
    buttonRadiusPx: 10,
    sectionGapPx: 20,
    cardPaddingPx: 20,
    shadowStyle: "none"
  },
  professional: {
    id: "professional",
    name: "Professional",
    builtIn: true,
    mode: "dark",
    canvasBg: "#06080F",
    surfaceBg: "#0D111C",
    cardBg: "#111625",
    borderColor: "rgba(130,165,255,0.18)",
    textPrimary: "#F8FAFC",
    textMuted: "#94A3B8",
    accentColor: "#3B82F6",
    buttonBg: "#1C34CA",
    buttonText: "#FFFFFF",
    fontHeading: "Plus Jakarta Sans",
    fontBody: "Plus Jakarta Sans",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 12,
    buttonRadiusPx: 8,
    sectionGapPx: 20,
    cardPaddingPx: 22,
    shadowStyle: "subtle"
  },
  creative: {
    id: "creative",
    name: "Creative",
    builtIn: true,
    mode: "dark",
    canvasBg: "#080510",
    surfaceBg: "#120C21",
    cardBg: "#17112B",
    borderColor: "rgba(167,139,250,0.22)",
    textPrimary: "#FAF5FF",
    textMuted: "#C4B5FD",
    accentColor: "#8B5CF6",
    buttonBg: "#7C3AED",
    buttonText: "#FFFFFF",
    fontHeading: "Plus Jakarta Sans",
    fontBody: "Plus Jakarta Sans",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 20,
    buttonRadiusPx: 12,
    sectionGapPx: 24,
    cardPaddingPx: 24,
    shadowStyle: "elevated"
  },
  editorial: {
    id: "editorial",
    name: "Editorial",
    builtIn: true,
    mode: "dark",
    canvasBg: "#0B0A09",
    surfaceBg: "#141210",
    cardBg: "#191714",
    borderColor: "rgba(245,235,220,0.14)",
    textPrimary: "#F5EFE6",
    textMuted: "#A8A29E",
    accentColor: "#EAB308",
    buttonBg: "#D97706",
    buttonText: "#0B0A09",
    fontHeading: "Georgia",
    fontBody: "Plus Jakarta Sans",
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
    canvasBg: "#02060B",
    surfaceBg: "#081018",
    cardBg: "#0B1622",
    borderColor: "rgba(56,189,248,0.2)",
    textPrimary: "#E2E8F0",
    textMuted: "#7DD3FC",
    accentColor: "#0EA5E9",
    buttonBg: "#0284C7",
    buttonText: "#FFFFFF",
    fontHeading: "JetBrains Mono",
    fontBody: "Plus Jakarta Sans",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 10,
    buttonRadiusPx: 8,
    sectionGapPx: 18,
    cardPaddingPx: 18,
    shadowStyle: "subtle"
  },
  designer: {
    id: "designer",
    name: "Designer",
    builtIn: true,
    mode: "dark",
    canvasBg: "#070709",
    surfaceBg: "#101014",
    cardBg: "#15151B",
    borderColor: "rgba(244,114,182,0.22)",
    textPrimary: "#FFF1F2",
    textMuted: "#CBD5E1",
    accentColor: "#EC4899",
    buttonBg: "#DB2777",
    buttonText: "#FFFFFF",
    fontHeading: "Plus Jakarta Sans",
    fontBody: "Plus Jakarta Sans",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 18,
    buttonRadiusPx: 12,
    sectionGapPx: 22,
    cardPaddingPx: 22,
    shadowStyle: "elevated"
  },
  portfolio: {
    id: "portfolio",
    name: "Portfolio",
    builtIn: true,
    mode: "dark",
    canvasBg: "#040507",
    surfaceBg: "#0C0F14",
    cardBg: "#11161F",
    borderColor: "rgba(52,98,255,0.24)",
    textPrimary: "#FFFFFF",
    textMuted: "#9CA3AF",
    accentColor: "#3462FF",
    buttonBg: "#1F5EFF",
    buttonText: "#FFFFFF",
    fontHeading: "Plus Jakarta Sans",
    fontBody: "Plus Jakarta Sans",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 16,
    buttonRadiusPx: 10,
    sectionGapPx: 24,
    cardPaddingPx: 22,
    shadowStyle: "elevated"
  },
  dark: {
    id: "dark",
    name: "Dark",
    builtIn: true,
    mode: "dark",
    canvasBg: "#000000",
    surfaceBg: "#09090B",
    cardBg: "#101014",
    borderColor: "rgba(255,255,255,0.14)",
    textPrimary: "#FAFAFA",
    textMuted: "#A1A1AA",
    accentColor: "#3462FF",
    buttonBg: "#1F5EFF",
    buttonText: "#FFFFFF",
    fontHeading: "Plus Jakarta Sans",
    fontBody: "Plus Jakarta Sans",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 14,
    buttonRadiusPx: 10,
    sectionGapPx: 20,
    cardPaddingPx: 20,
    shadowStyle: "subtle"
  },
  light: {
    id: "light",
    name: "Light",
    builtIn: true,
    mode: "light",
    canvasBg: "#F8FAFC",
    surfaceBg: "#FFFFFF",
    cardBg: "#FFFFFF",
    borderColor: "rgba(15,23,42,0.12)",
    textPrimary: "#0F172A",
    textMuted: "#475569",
    accentColor: "#1C34CA",
    buttonBg: "#1F5EFF",
    buttonText: "#FFFFFF",
    fontHeading: "Plus Jakarta Sans",
    fontBody: "Plus Jakarta Sans",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 14,
    buttonRadiusPx: 10,
    sectionGapPx: 20,
    cardPaddingPx: 20,
    shadowStyle: "subtle"
  },
  monochrome: {
    id: "monochrome",
    name: "Monochrome",
    builtIn: true,
    mode: "dark",
    canvasBg: "#000000",
    surfaceBg: "#0A0A0A",
    cardBg: "#111111",
    borderColor: "rgba(255,255,255,0.2)",
    textPrimary: "#FFFFFF",
    textMuted: "#A3A3A3",
    accentColor: "#E5E5E5",
    buttonBg: "#FFFFFF",
    buttonText: "#000000",
    fontHeading: "Plus Jakarta Sans",
    fontBody: "Plus Jakarta Sans",
    fontMono: "JetBrains Mono",
    cardRadiusPx: 8,
    buttonRadiusPx: 6,
    sectionGapPx: 18,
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
    label: "Pendiv Publications",
    description: "Components, templates, and resources published on Pendiv.",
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
    description: "Featured and unlocked Pendiv achievement badges.",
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
    defaultSettings: { ctaLabel: "Start a conversation", headline: "Let\u2019s collaborate" }
  },
  {
    type: "custom-text",
    label: "Custom Editorial Block",
    description: "Custom heading and rich text statement or manifesto.",
    defaultColumnSpan: 2,
    category: "Media",
    defaultSettings: {
      heading: "Design Philosophy",
      body: "Shipping resilient interfaces with clean accessibility, sharp hierarchy, and intentional motion."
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
      title: "Interactive UI Walkthrough",
      videoUrl: "",
      caption: "Product demo & micro-interaction showcase"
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
    { key: "portfolio", label: "Portfolio", visible: true, order: 1 },
    { key: "publications", label: "Publications", visible: true, order: 2 },
    { key: "collections", label: "Collections", visible: true, order: 3 },
    { key: "activity", label: "Activity", visible: true, order: 4 },
    { key: "achievements", label: "Achievements", visible: true, order: 5 },
    { key: "about", label: "About", visible: true, order: 6 }
  ];
}
function createDefaultHeaderConfig(accentColor = "#3462FF") {
  return {
    alignment: "left",
    position: "top-banner",
    avatarShape: "rounded",
    bannerHeight: "medium",
    bannerBackground: "linear-gradient(135deg, #060914 0%, #10205A 55%, #1C34CA 100%)",
    bannerImageUrl: null,
    accentColor,
    surfaceColor: "#0B0D14",
    textColor: "#FFFFFF",
    visibility: {
      avatar: true,
      banner: true,
      verifiedBadge: true,
      title: true,
      bio: true,
      location: true,
      website: true,
      socialLinks: true,
      organization: true,
      joinDate: true,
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
function createDefaultSnapshot(name = "Default Studio Layout", themeId = "portfolio") {
  const themeTokens = { ...BUILT_IN_THEMES[themeId] };
  return {
    id: `layout-${themeId}`,
    name,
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
    id: "tpl-minimalist",
    name: "Minimalist Editorial",
    description: "Clean single-focus showcase emphasizing writing, featured work, and direct contact.",
    themeId: "minimal",
    buildSnapshot: () => ({
      id: "layout-minimalist",
      name: "Minimalist Editorial",
      themeId: "minimal",
      themeTokens: { ...BUILT_IN_THEMES.minimal },
      header: {
        ...createDefaultHeaderConfig("#3462FF"),
        alignment: "center",
        bannerHeight: "compact",
        avatarShape: "circle"
      },
      navigation: createDefaultNavigation(),
      sections: [
        {
          id: "sec-min-1",
          title: "Overview",
          visible: true,
          order: 0,
          columns: 3,
          paddingY: "spacious",
          background: "transparent",
          widgets: [
            makeWidget("w-min-about", "about", 0, { columnSpan: 2 }),
            makeWidget("w-min-contact", "contact", 1, { columnSpan: 1 }),
            makeWidget("w-min-projects", "featured-projects", 2, { columnSpan: 3 }),
            makeWidget("w-min-testimonials", "testimonials", 3, { columnSpan: 2 }),
            makeWidget("w-min-social", "social-links", 4, { columnSpan: 1 })
          ]
        }
      ],
      customCss: "",
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    })
  },
  {
    id: "tpl-developer",
    name: "Systems Engineer",
    description: "Code-forward layout with GitHub telemetry, repositories, tech stack, and publications.",
    themeId: "developer",
    buildSnapshot: () => ({
      id: "layout-developer",
      name: "Systems Engineer",
      themeId: "developer",
      themeTokens: { ...BUILT_IN_THEMES.developer },
      header: {
        ...createDefaultHeaderConfig("#0EA5E9"),
        alignment: "left",
        position: "top-banner",
        avatarShape: "square",
        bannerBackground: "linear-gradient(135deg, #020617 0%, #0C4A6E 100%)"
      },
      navigation: createDefaultNavigation(),
      sections: [
        {
          id: "sec-dev-1",
          title: "Engineering Profile",
          visible: true,
          order: 0,
          columns: 3,
          paddingY: "normal",
          background: "transparent",
          widgets: [
            makeWidget("w-dev-github", "github", 0, { columnSpan: 1 }),
            makeWidget("w-dev-stack", "tech-stack", 1, { columnSpan: 1 }),
            makeWidget("w-dev-stats", "statistics", 2, { columnSpan: 1 }),
            makeWidget("w-dev-repos", "repository-showcase", 3, { columnSpan: 2 }),
            makeWidget("w-dev-badges", "badges", 4, { columnSpan: 1 }),
            makeWidget("w-dev-projects", "featured-projects", 5, { columnSpan: 3 }),
            makeWidget("w-dev-pubs", "publications", 6, { columnSpan: 2 }),
            makeWidget("w-dev-exp", "experience", 7, { columnSpan: 1 })
          ]
        }
      ],
      customCss: "",
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    })
  },
  {
    id: "tpl-creative-bento",
    name: "Creative Director Bento",
    description: "Visual-rich portfolio with image gallery, video walkthrough, collections, and testimonials.",
    themeId: "creative",
    buildSnapshot: () => ({
      id: "layout-creative",
      name: "Creative Director Bento",
      themeId: "creative",
      themeTokens: { ...BUILT_IN_THEMES.creative },
      header: {
        ...createDefaultHeaderConfig("#8B5CF6"),
        alignment: "split",
        position: "hero-editorial",
        bannerHeight: "tall",
        avatarShape: "rounded",
        bannerBackground: "linear-gradient(135deg, #1E1B4B 0%, #581C87 60%, #7C3AED 100%)"
      },
      navigation: createDefaultNavigation(),
      sections: [
        {
          id: "sec-cre-1",
          title: "Visual Showcase",
          visible: true,
          order: 0,
          columns: 3,
          paddingY: "spacious",
          background: "transparent",
          widgets: [
            makeWidget("w-cre-custom", "custom-text", 0, { columnSpan: 2 }),
            makeWidget("w-cre-avail", "availability", 1, { columnSpan: 1 }),
            makeWidget("w-cre-gallery", "image-gallery", 2, { columnSpan: 2 }),
            makeWidget("w-cre-video", "video-showcase", 3, { columnSpan: 1 }),
            makeWidget("w-cre-projects", "featured-projects", 4, { columnSpan: 3 }),
            makeWidget("w-cre-collections", "collections", 5, { columnSpan: 2 }),
            makeWidget("w-cre-testimonials", "testimonials", 6, { columnSpan: 1 })
          ]
        }
      ],
      customCss: "",
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    })
  }
];

// server/profiles/store.ts
var IS_SERVERLESS2 = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
var DATA_DIR2 = IS_SERVERLESS2 ? path2.resolve(os2.tmpdir(), "pendiv-data") : path2.resolve(process.cwd(), "data");
var PROFILES_DB_FILE = path2.resolve(DATA_DIR2, "profiles.json");
if (!PROFILES_DB_FILE.startsWith(DATA_DIR2 + path2.sep)) {
  throw new Error("Invalid profiles storage path");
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
    showCollections: true,
    showStats: true,
    showProjects: true,
    allowDirectMessages: "everyone",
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
      dnsTxtRecord: `pendiv-verify=${crypto6.randomBytes(6).toString("hex")}`,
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
function createDefaultIdentity(title = "Product Designer & Frontend Engineer") {
  return {
    title,
    specializations: ["Design Systems", "React Architecture", "Interactive UI"],
    skills: [
      { id: "sk-ts", name: "TypeScript", category: "technical", proficiency: "Expert", featured: true, years: 5 },
      { id: "sk-react", name: "React & Next.js", category: "technical", proficiency: "Expert", featured: true, years: 5 },
      { id: "sk-ds", name: "Design Systems", category: "architecture", proficiency: "Advanced", featured: true, years: 4 },
      { id: "sk-ui", name: "Interface Craft", category: "creative", proficiency: "Advanced", featured: false, years: 4 }
    ],
    programmingLanguages: ["TypeScript", "JavaScript", "HTML/CSS", "SQL"],
    frameworksAndTech: ["React", "Next.js", "Tailwind CSS", "Node.js", "Vite"],
    experienceLevel: "Senior",
    interests: ["UI Micro-interactions", "Accessible Primitives", "Developer Tooling"],
    education: [],
    employmentHistory: [],
    organizations: [],
    spokenLanguages: ["English"],
    availability: {
      mode: "open",
      headline: "Open to select design systems & product builds",
      responseTime: "Typically responds within 24h",
      engagementTypes: ["Advisory", "Full-stack Build", "Design System Audit"],
      hourlyOrProjectNote: "Remote \xB7 Worldwide"
    }
  };
}
function createAccountForUser(params) {
  const nowIso = params.joinDate ?? (/* @__PURE__ */ new Date()).toISOString();
  const themeId = params.themeId ?? "portfolio";
  const snapshot = createDefaultSnapshot("Primary Layout", themeId);
  const canonical = params.username.toLowerCase().replace(/[^a-z0-9._-]/g, "");
  return {
    core: {
      userId: params.userId,
      username: canonical,
      displayUsername: params.displayUsername || canonical,
      displayName: params.displayName || canonical,
      avatarUrl: params.avatarUrl,
      verified: Boolean(params.verified),
      verifiedLabel: params.verifiedLabel,
      professionalTitle: params.professionalTitle || "Creator & Interface Engineer",
      bio: params.bio || "Building modular UI libraries, design tokens, and interactive web applications on Pendiv.",
      location: params.location || "",
      website: params.website || "",
      organizationAffiliation: params.organizationAffiliation || "Independent",
      joinDate: nowIso,
      status: "building",
      statusMessage: "Shipping interface patterns on Pendiv",
      header: createDefaultHeaderConfig(BUILT_IN_THEMES[themeId].accentColor),
      navigation: createDefaultNavigation(),
      updatedAt: nowIso
    },
    identity: createDefaultIdentity(params.professionalTitle || "Creator & Interface Engineer"),
    studio: {
      draft: structuredClone(snapshot),
      published: structuredClone(snapshot),
      versions: [
        {
          id: `ver-${crypto6.randomUUID()}`,
          label: "Initial Published Layout",
          createdAt: nowIso,
          snapshot: structuredClone(snapshot)
        }
      ],
      savedLayouts: [structuredClone(snapshot)],
      customThemes: [],
      lastPublishedAt: nowIso
    },
    integrations: [
      {
        id: "int-github",
        platform: "github",
        label: "GitHub",
        handle: `@${canonical}`,
        url: `https://github.com/${canonical}`,
        connected: false,
        visible: true,
        metadata: { note: "Open-source repositories & UI primitives" }
      },
      {
        id: "int-website",
        platform: "website",
        label: "Personal Website",
        handle: `${canonical}.pendiv.app`,
        url: params.website || "https://pendiv.vercel.app",
        connected: Boolean(params.website),
        visible: Boolean(params.website)
      }
    ],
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
function seedInitialProfilesDb() {
  const now = "2026-12-20T10:00:00.000Z";
  const db = {
    version: 1,
    accounts: {},
    projects: [],
    follows: [],
    endorsements: [],
    testimonials: [],
    threads: [],
    messages: [],
    collaborationInvites: [],
    activities: [],
    visits: [],
    reports: []
  };
  const elena = createAccountForUser({
    userId: "creator-elena",
    username: "elenavance",
    displayUsername: "ElenaVance",
    displayName: "Elena Vance",
    avatarUrl: null,
    verified: true,
    verifiedLabel: "Core Architect",
    professionalTitle: "Principal Design Systems Architect",
    bio: "Architecting dark-first component primitives, accessible command palettes, and royal cobalt token systems at INTEC.",
    location: "San Francisco, CA",
    organizationAffiliation: "INTEC Design Lab",
    website: "https://pendiv.vercel.app",
    joinDate: "2026-06-14T08:00:00.000Z",
    themeId: "portfolio"
  });
  elena.identity.experienceLevel = "Principal";
  elena.identity.specializations = ["Design Tokens", "WCAG AAA Accessibility", "React Primitives"];
  elena.identity.employmentHistory = [
    {
      id: "emp-elena-1",
      organization: "INTEC Design Lab",
      role: "Principal Design Systems Architect",
      location: "San Francisco",
      startDate: "2024-03",
      endDate: "",
      current: true,
      summary: "Leading Pendiv core primitives, obsidian token governance, and cross-framework UI kits.",
      highlights: ["Shipped 48 WCAG-verified components", "Reduced bundle footprint by 34%"]
    }
  ];
  elena.identity.education = [
    {
      id: "edu-elena-1",
      institution: "Carnegie Mellon University",
      degree: "B.S.",
      field: "Human-Computer Interaction",
      startDate: "2016",
      endDate: "2020",
      current: false,
      description: "Focus on interactive systems, typography, and accessible interfaces."
    }
  ];
  elena.collections = [
    {
      id: "col-elena-obsidian",
      ownerId: elena.core.userId,
      name: "Obsidian Command Primitives",
      description: "Keyboard-first dialogs, palettes, and navigation shells crafted for pure-black interfaces.",
      coverImageUrl: "",
      accentColor: "#3462FF",
      visibility: "public",
      collaborative: true,
      collaboratorUsernames: ["marcuschen"],
      resourceIds: [],
      savesCount: 0,
      updatedAt: now
    }
  ];
  elena.integrations[0].connected = true;
  elena.integrations[0].metadata = {
    reposCount: 28,
    followers: 420,
    featuredRepo: "pendiv-obsidian-tokens"
  };
  const marcus = createAccountForUser({
    userId: "creator-marcus",
    username: "marcuschen",
    displayUsername: "MarcusChen",
    displayName: "Marcus Chen",
    avatarUrl: null,
    verified: true,
    verifiedLabel: "Verified Engineer",
    professionalTitle: "Staff UI & Motion Engineer",
    bio: "Building zero-layout-shift data grids, multi-step onboarding engines, and crisp developer dashboards.",
    location: "Seattle, WA",
    organizationAffiliation: "Pendiv Open Collective",
    website: "https://pendiv.vercel.app",
    joinDate: "2026-07-02T12:00:00.000Z",
    themeId: "developer"
  });
  marcus.identity.experienceLevel = "Staff";
  marcus.identity.programmingLanguages = ["TypeScript", "Rust", "Go", "CSS"];
  marcus.identity.frameworksAndTech = ["React 19", "Vite", "Motion", "Express"];
  const sora = createAccountForUser({
    userId: "creator-sora",
    username: "soratakahashi",
    displayUsername: "SoraTakahashi",
    displayName: "Sora Takahashi",
    avatarUrl: null,
    verified: false,
    professionalTitle: "Visual Designer & Iconographer",
    bio: "Crafting translucent folder glyphs, monochrome SVG systems, and editorial SaaS landing templates.",
    location: "Tokyo, Japan",
    organizationAffiliation: "Kuro Studio",
    website: "https://pendiv.vercel.app",
    joinDate: "2026-08-19T09:30:00.000Z",
    themeId: "editorial"
  });
  sora.identity.spokenLanguages = ["Japanese", "English"];
  db.accounts[elena.core.userId] = elena;
  db.accounts[marcus.core.userId] = marcus;
  db.accounts[sora.core.userId] = sora;
  db.projects = [
    {
      id: "proj-elena-1",
      ownerId: elena.core.userId,
      title: "Pendiv Obsidian Token Kit",
      slug: "pendiv-obsidian-token-kit",
      description: "Multi-brand CSS custom property & Tailwind v4 preset built for zero-glare studio tools.",
      caseStudy: "Designed to solve low-contrast hierarchy on OLED displays using hairline alpha borders, tabular JetBrains Mono readouts, and royal cobalt interactive focus states.",
      coverImageUrl: "",
      mediaGallery: [],
      category: "Design Systems",
      techTags: ["TypeScript", "Tailwind v4", "CSS Variables", "WCAG AAA"],
      websiteUrl: "https://pendiv.vercel.app",
      repoUrl: "https://github.com/intec-labs/pendiv-tokens",
      status: "Released",
      startDate: "2026-06",
      endDate: "2026-11",
      collaborators: [{ name: "Marcus Chen", username: "marcuschen", role: "Engineering Partner" }],
      credits: "Token architecture by Elena Vance \xB7 Motion timing by Marcus Chen",
      linkedPublicationIds: ["res-btn-clay", "res-cmd-palette"],
      visibility: "public",
      featured: true,
      pinned: true,
      archived: false,
      order: 0,
      createdAt: now,
      updatedAt: now
    },
    {
      id: "proj-elena-2",
      ownerId: elena.core.userId,
      title: "Thermal Receipt Engine",
      slug: "thermal-receipt-engine",
      description: "Cryptographically idempotent download & checkout ledger paired with an interactive thermal printer modal.",
      caseStudy: "Combines strict server-side HMAC session validation with tactile digital receipt inspection and transparent refund trails.",
      coverImageUrl: "",
      mediaGallery: [],
      category: "Full-Stack UI",
      techTags: ["React 19", "Express", "HMAC-SHA256", "Zod"],
      websiteUrl: "https://pendiv.vercel.app",
      repoUrl: "https://github.com/intec-labs/pendiv-receipts",
      status: "Maintained",
      startDate: "2026-09",
      endDate: "",
      collaborators: [],
      credits: "INTEC Core Engineering",
      linkedPublicationIds: ["res-checkout-flow"],
      visibility: "public",
      featured: true,
      pinned: false,
      archived: false,
      order: 1,
      createdAt: now,
      updatedAt: now
    },
    {
      id: "proj-marcus-1",
      ownerId: marcus.core.userId,
      title: "Kinetic TreeNav Rail",
      slug: "kinetic-treenav-rail",
      description: "Spring-physics sidebar navigation tree with keyboard traversal and badge telemetry.",
      caseStudy: "Engineered for sub-16ms frame budgets across nested documentation and library trees.",
      coverImageUrl: "",
      mediaGallery: [],
      category: "UI Primitives",
      techTags: ["React", "Motion", "ARIA Tree"],
      websiteUrl: "https://pendiv.vercel.app",
      repoUrl: "https://github.com/marcuschen/kinetic-treenav",
      status: "Released",
      startDate: "2026-08",
      endDate: "2026-10",
      collaborators: [],
      credits: "Marcus Chen",
      linkedPublicationIds: [],
      visibility: "public",
      featured: true,
      pinned: true,
      archived: false,
      order: 0,
      createdAt: now,
      updatedAt: now
    },
    {
      id: "proj-sora-1",
      ownerId: sora.core.userId,
      title: "Monolith SVG Asset Pack",
      slug: "monolith-svg-asset-pack",
      description: "120 crisp geometric icons and frosted folder illustrations tuned for 16px and 24px grids.",
      caseStudy: "Hand-aligned pixel-snapped B\xE9zier paths with single-stroke weights.",
      coverImageUrl: "",
      mediaGallery: [],
      category: "Iconography",
      techTags: ["SVG", "Figma", "Vector Grid"],
      websiteUrl: "https://pendiv.vercel.app",
      repoUrl: "",
      status: "Completed",
      startDate: "2026-09",
      endDate: "2026-11",
      collaborators: [],
      credits: "Sora Takahashi",
      linkedPublicationIds: [],
      visibility: "public",
      featured: true,
      pinned: true,
      archived: false,
      order: 0,
      createdAt: now,
      updatedAt: now
    }
  ];
  db.testimonials = [
    {
      id: "test-elena-1",
      targetUserId: elena.core.userId,
      authorUserId: marcus.core.userId,
      authorName: marcus.core.displayName,
      authorUsername: marcus.core.username,
      authorTitle: marcus.core.professionalTitle,
      authorAvatarUrl: null,
      relationship: "Collaborated on Obsidian Token Kit",
      text: "Elena brings unmatched precision to component APIs and accessibility standards. Every primitive she ships is effortless to compose.",
      status: "approved",
      createdAt: now
    }
  ];
  db.activities = [
    {
      id: "act-elena-1",
      userId: elena.core.userId,
      category: "project",
      title: "Shipped Pendiv Obsidian Token Kit",
      description: "Released v1.4 with WCAG AAA focus rings and multi-theme variables.",
      isPublic: true,
      createdAt: now
    },
    {
      id: "act-marcus-1",
      userId: marcus.core.userId,
      category: "project",
      title: "Published Kinetic TreeNav Rail",
      description: "Added accessible tree keyboard shortcuts and spring height transitions.",
      isPublic: true,
      createdAt: now
    }
  ];
  for (const userId of Object.keys(db.accounts)) {
    syncAccountBadges(db, userId, now);
  }
  return db;
}
function readProfilesDb() {
  const file = resolveDbFile2();
  try {
    if (!fs2.existsSync(file)) {
      const seeded = seedInitialProfilesDb();
      writeProfilesDbSync(seeded);
      return seeded;
    }
    const raw = fs2.readFileSync(file, "utf8");
    const parsed = JSON.parse(raw);
    return {
      version: 1,
      accounts: parsed.accounts && typeof parsed.accounts === "object" ? parsed.accounts : {},
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      follows: Array.isArray(parsed.follows) ? parsed.follows : [],
      endorsements: Array.isArray(parsed.endorsements) ? parsed.endorsements : [],
      testimonials: Array.isArray(parsed.testimonials) ? parsed.testimonials : [],
      threads: Array.isArray(parsed.threads) ? parsed.threads : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      collaborationInvites: Array.isArray(parsed.collaborationInvites) ? parsed.collaborationInvites : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      visits: Array.isArray(parsed.visits) ? parsed.visits : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : []
    };
  } catch {
    return seedInitialProfilesDb();
  }
}
function writeProfilesDbSync(db) {
  const file = resolveDbFile2();
  const dir = path2.dirname(file);
  if (!fs2.existsSync(dir)) {
    fs2.mkdirSync(dir, { recursive: true });
  }
  if (db.visits.length > 1e4) {
    db.visits = db.visits.slice(-1e4);
  }
  if (db.activities.length > 2500) {
    db.activities = db.activities.slice(0, 2500);
  }
  const tmp = path2.resolve(dir, `${path2.basename(file)}.${crypto6.randomBytes(4).toString("hex")}.tmp`);
  fs2.writeFileSync(tmp, JSON.stringify(db, null, 2), { encoding: "utf8", mode: 384 });
  fs2.renameSync(tmp, file);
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
    if (!existing.core.avatarUrl && user.avatarUrl) {
      existing.core.avatarUrl = user.avatarUrl;
    }
    if (user.emailVerified && !existing.core.verified) {
      existing.core.verified = true;
      existing.core.verifiedLabel = existing.core.verifiedLabel || "Verified Creator";
    }
    return existing;
  }
  let baseUsername = user.username.toLowerCase().replace(/[^a-z0-9._-]/g, "") || "creator";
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
    displayName: user.fullName || candidate,
    avatarUrl: user.avatarUrl,
    verified: user.emailVerified,
    verifiedLabel: user.emailVerified ? "Verified Member" : void 0,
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
      id: `act-badge-${crypto6.randomUUID()}`,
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
  const followersCount = db.follows.filter((f) => f.followingId === userId).length;
  const projectsCount = db.projects.filter(
    (p) => p.ownerId === userId && p.visibility === "public" && !p.archived
  ).length;
  const badges = syncAccountBadges(db, userId);
  const isFollowing = viewerId ? db.follows.some((f) => f.followerId === viewerId && f.followingId === userId) : false;
  const followsViewer = viewerId ? db.follows.some((f) => f.followerId === userId && f.followingId === viewerId) : false;
  return {
    userId,
    username: acc.core.username,
    displayUsername: acc.core.displayUsername,
    displayName: acc.core.displayName,
    avatarUrl: acc.core.avatarUrl,
    verified: acc.core.verified,
    professionalTitle: acc.core.professionalTitle,
    bio: acc.core.bio,
    location: acc.core.location,
    status: acc.core.status,
    availabilityMode: acc.identity.availability.mode,
    topSkills: acc.identity.skills.slice(0, 4).map((s) => s.name),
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
  return {
    allowed: true,
    data: {
      profile: acc.core,
      identity: acc.identity,
      publishedLayout: acc.studio.published,
      sanitizedCustomCss: sanitizedCss,
      projects,
      integrations: acc.integrations.filter((i) => i.visible || viewerIsOwner),
      collections,
      badges,
      testimonials,
      endorsementCounts,
      activity: activity.slice(0, 40),
      publicStats,
      social: {
        followersCount: acc.privacy.showFollowersList || viewerIsOwner ? analytics.followersCount : null,
        followingCount: acc.privacy.showFollowingList || viewerIsOwner ? analytics.followingCount : null,
        isFollowing,
        followsViewer,
        isMutual: isFollowing && followsViewer,
        canMessage,
        canEndorse,
        canRecommend,
        viewerBlocked: false,
        viewerRestricted
      },
      seo: acc.privacy.seo,
      customDomain: acc.privacy.customDomain,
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
    id: link.id || `int-${crypto6.randomUUID()}`,
    url: sanitizeHttpUrl(link.url) || "https://pendiv.vercel.app",
    label: link.label.trim().slice(0, 48) || link.platform,
    handle: link.handle.trim().slice(0, 80)
  }));
}
function sanitizeLayoutSnapshot(snapshot, username) {
  const scopeClass = `#pendiv-profile-canvas-${username}`;
  const cssRes = sanitizeProfileCss(snapshot.customCss, scopeClass);
  return {
    ...snapshot,
    customCss: cssRes.css,
    header: {
      ...snapshot.header,
      bannerImageUrl: snapshot.header.bannerImageUrl ? sanitizeHttpUrl(snapshot.header.bannerImageUrl) || null : null
    },
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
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
  return crypto7.createHash("sha256").update(`${ip}|${ua}`).digest("hex").slice(0, 16);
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
    const host = req.headers["x-forwarded-host"]?.split(",")[0]?.trim() || req.headers.host || "pendiv.vercel.app";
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
  router.get("/discover", (req, res) => {
    const viewerId = getOptionalViewerId(req);
    const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";
    const availability = typeof req.query.availability === "string" ? req.query.availability : "all";
    const db = readProfilesDb();
    const creators = Object.values(db.accounts).filter((acc) => {
      if (acc.privacy.profileVisibility !== "public" && acc.core.userId !== viewerId) return false;
      if (viewerId && acc.blockedUsers.some((b) => b.userId === viewerId && !b.restrictedOnly)) {
        return false;
      }
      if (availability !== "all" && acc.identity.availability.mode !== availability) {
        return false;
      }
      if (q) {
        const hay = [
          acc.core.displayName,
          acc.core.username,
          acc.core.professionalTitle,
          acc.core.bio,
          ...acc.identity.skills.map((s) => s.name),
          ...acc.identity.specializations
        ].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).map((acc) => toCreatorSummaryCard(db, acc, viewerId)).sort((a, b) => Number(b.verified) - Number(a.verified) || b.followersCount - a.followersCount);
    res.json({ creators });
  });
  router.get("/me", async (req, res) => {
    const authSession = resolveAuthenticatedSession(req);
    if (!authSession) {
      res.status(401).json({ error: "Sign in to access your Pendiv profile." });
      return;
    }
    const bundle = await mutateProfilesDb((db) => {
      ensureUserProfileInDb(db, authSession.user);
      return buildOwnerBundle(db, authSession.user.id);
    });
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
        const taken = Object.values(db.accounts).some(
          (other) => other.core.userId !== acc.core.userId && other.core.username === lower
        );
        if (taken) {
          return { error: `Username @${lower} is already taken.`, status: 409 };
        }
        acc.core.username = lower;
        acc.core.displayUsername = cleaned;
      }
      if (typeof body.displayName === "string" && body.displayName.trim().length >= 2) {
        acc.core.displayName = sanitizePlainText(body.displayName, 80, acc.core.displayName);
      }
      if (typeof body.avatarUrl === "string" || body.avatarUrl === null) {
        acc.core.avatarUrl = body.avatarUrl ? sanitizeHttpUrl(body.avatarUrl) || null : null;
      }
      if (typeof body.professionalTitle === "string") {
        acc.core.professionalTitle = sanitizePlainText(body.professionalTitle, 100);
        acc.identity.title = acc.core.professionalTitle;
      }
      if (typeof body.bio === "string") {
        acc.core.bio = sanitizePlainText(body.bio, 500);
      }
      if (typeof body.location === "string") {
        acc.core.location = sanitizePlainText(body.location, 80);
      }
      if (typeof body.website === "string") {
        acc.core.website = sanitizeHttpUrl(body.website);
      }
      if (typeof body.organizationAffiliation === "string") {
        acc.core.organizationAffiliation = sanitizePlainText(body.organizationAffiliation, 80);
      }
      if (typeof body.status === "string" && ["available", "building", "busy", "open-to-collab", "offline"].includes(body.status)) {
        acc.core.status = body.status;
      }
      if (typeof body.statusMessage === "string") {
        acc.core.statusMessage = sanitizePlainText(body.statusMessage, 120);
      }
      if (body.header && typeof body.header === "object") {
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
          bannerImageUrl: body.header.bannerImageUrl ? sanitizeHttpUrl(body.header.bannerImageUrl) || null : body.header.bannerImageUrl === null ? null : acc.core.header.bannerImageUrl,
          visibility: {
            ...acc.core.header.visibility,
            ...body.header.visibility ?? {}
          }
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
      acc.core.updatedAt = nowIso;
      syncAccountBadges(db, acc.core.userId, nowIso);
      return { status: 200, bundle: buildOwnerBundle(db, acc.core.userId) };
    });
    if ("error" in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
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
      acc.core.updatedAt = nowIso;
      syncAccountBadges(db, acc.core.userId, nowIso);
      return buildOwnerBundle(db, acc.core.userId);
    });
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
        id: `proj-${crypto7.randomUUID()}`,
        ownerId: acc.core.userId,
        title,
        slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "project",
        description: sanitizePlainText(body.description, 320),
        caseStudy: sanitizePlainText(body.caseStudy, 4e3),
        coverImageUrl: sanitizeHttpUrl(body.coverImageUrl),
        mediaGallery: Array.isArray(body.mediaGallery) ? body.mediaGallery.slice(0, 12).map((m) => ({
          id: m.id || `med-${crypto7.randomUUID()}`,
          type: m.type === "video" ? "video" : "image",
          url: sanitizeHttpUrl(m.url),
          caption: sanitizePlainText(m.caption, 120)
        })).filter((m) => Boolean(m.url)) : [],
        category: sanitizePlainText(body.category, 60, "Product"),
        techTags: Array.isArray(body.techTags) ? body.techTags.slice(0, 12).map((t) => sanitizePlainText(t, 32)).filter(Boolean) : [],
        websiteUrl: sanitizeHttpUrl(body.websiteUrl),
        repoUrl: sanitizeHttpUrl(body.repoUrl),
        status: body.status || "Released",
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
          id: `act-proj-${crypto7.randomUUID()}`,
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
      db.projects[idx] = {
        ...prev,
        ...body,
        id: prev.id,
        ownerId: prev.ownerId,
        title: typeof body.title === "string" ? sanitizePlainText(body.title, 120, prev.title) : prev.title,
        description: typeof body.description === "string" ? sanitizePlainText(body.description, 320) : prev.description,
        caseStudy: typeof body.caseStudy === "string" ? sanitizePlainText(body.caseStudy, 4e3) : prev.caseStudy,
        coverImageUrl: typeof body.coverImageUrl === "string" ? sanitizeHttpUrl(body.coverImageUrl) : prev.coverImageUrl,
        websiteUrl: typeof body.websiteUrl === "string" ? sanitizeHttpUrl(body.websiteUrl) : prev.websiteUrl,
        repoUrl: typeof body.repoUrl === "string" ? sanitizeHttpUrl(body.repoUrl) : prev.repoUrl,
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
        id: `ver-${crypto7.randomUUID()}`,
        label,
        createdAt: nowIso,
        snapshot: structuredClone(sanitized)
      });
      if (acc.studio.versions.length > 25) {
        acc.studio.versions = acc.studio.versions.slice(0, 25);
      }
      db.activities.unshift({
        id: `act-pub-${crypto7.randomUUID()}`,
        userId: acc.core.userId,
        category: "milestone",
        title: `Published Profile Studio layout (${sanitized.themeTokens.name})`,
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
          id: `layout-${crypto7.randomUUID()}`,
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
        id: theme.id && !theme.builtIn ? theme.id : `theme-${crypto7.randomUUID()}`,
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
        id: col.id || `pcol-${crypto7.randomUUID()}`,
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
      return buildOwnerBundle(db, acc.core.userId);
    });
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
          }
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
  const handleGetPublicProfile = (req, res) => {
    const usernameParam = req.params.username;
    const viewerId = getOptionalViewerId(req);
    const db = readProfilesDb();
    const target = findAccountByUsername(db, usernameParam);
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
    res.json(authorized.data);
  };
  router.get("/by-username/:username", handleGetPublicProfile);
  router.get("/@:username", handleGetPublicProfile);
  router.get("/by-username/:username/export", (req, res) => {
    const viewerId = getOptionalViewerId(req);
    const db = readProfilesDb();
    const target = findAccountByUsername(db, req.params.username);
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
      platform: "Pendiv",
      profileUrl: `https://pendiv.vercel.app/@${authorized.data.profile.username}`,
      ...authorized.data
    });
  });
  router.get("/by-username/:username/connections", (req, res) => {
    const viewerId = getOptionalViewerId(req);
    const db = readProfilesDb();
    const target = findAccountByUsername(db, req.params.username);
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
        id: `vis-${crypto7.randomUUID()}`,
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
          id: `act-fol-${crypto7.randomUUID()}`,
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
          id: `end-${crypto7.randomUUID()}`,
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
        id: `test-${crypto7.randomUUID()}`,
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
          id: `thr-${crypto7.randomUUID()}`,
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
      db.messages.push({
        id: `msg-${crypto7.randomUUID()}`,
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
      });
      if (kind === "collaboration-invite") {
        db.collaborationInvites.unshift({
          id: `inv-${crypto7.randomUUID()}`,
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
      return { status: 201, threadId: thread.id };
    });
    if ("error" in outcome) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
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
        id: `rep-${crypto7.randomUUID()}`,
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
var SESSION_SECRET = process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16 ? process.env.SESSION_SECRET : crypto8.randomBytes(32).toString("hex");
var IS_SERVERLESS3 = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
var DATA_DIR3 = IS_SERVERLESS3 ? path3.resolve(os3.tmpdir(), "pendiv-data") : path3.resolve(process.cwd(), "data");
var RECEIPTS_FILE = path3.resolve(DATA_DIR3, "receipts.json");
if (!RECEIPTS_FILE.startsWith(DATA_DIR3 + path3.sep)) {
  throw new Error("Invalid receipts storage path");
}
function readAllReceipts() {
  try {
    if (!fs3.existsSync(RECEIPTS_FILE)) return [];
    const raw = fs3.readFileSync(RECEIPTS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function writeAllReceipts(records) {
  if (!fs3.existsSync(DATA_DIR3)) {
    fs3.mkdirSync(DATA_DIR3, { recursive: true });
  }
  const tmpFile = path3.resolve(DATA_DIR3, `receipts.${crypto8.randomBytes(4).toString("hex")}.tmp`);
  fs3.writeFileSync(tmpFile, JSON.stringify(records, null, 2), "utf8");
  fs3.renameSync(tmpFile, RECEIPTS_FILE);
}
function signSessionId(id) {
  const sig = crypto8.createHmac("sha256", SESSION_SECRET).update(id).digest("base64url");
  return `${id}.${sig}`;
}
function verifySessionToken(token) {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const id = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!/^[a-f0-9]{24,64}$/.test(id)) return null;
  const expected = crypto8.createHmac("sha256", SESSION_SECRET).update(id).digest("base64url");
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto8.timingSafeEqual(a, b)) return null;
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
  const newId = crypto8.randomBytes(16).toString("hex");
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
  const app2 = express3();
  app2.set("trust proxy", 1);
  app2.use((req, _res, next) => {
    if (req.body !== void 0 && typeof req.body === "object") {
      req._body = true;
    }
    next();
  });
  app2.use(express3.json({ limit: "250kb" }));
  mountAuthRoutes(app2);
  mountProfileRoutes(app2);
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
    const idempotencyKey = typeof body.idempotencyKey === "string" && body.idempotencyKey.trim().length >= 6 ? body.idempotencyKey.trim().slice(0, 120) : `dl-${crypto8.randomUUID()}`;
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
    const suffix = crypto8.randomBytes(3).toString("hex");
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const receipt = {
      id: `rcpt-${crypto8.randomUUID()}`,
      receiptNumber: generateReceiptNumber("download", suffix),
      ownerId,
      kind: "download",
      status: "completed",
      isPaymentReceipt: false,
      idempotencyKey,
      transactionId: `DL-${crypto8.randomBytes(4).toString("hex").toUpperCase()}`,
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
    const suffix = crypto8.randomBytes(3).toString("hex");
    const receipt = {
      id: `rcpt-${crypto8.randomUUID()}`,
      receiptNumber: generateReceiptNumber("purchase", suffix),
      ownerId,
      kind: "purchase",
      status: "completed",
      isPaymentReceipt: true,
      idempotencyKey,
      transactionId: `TX-${crypto8.randomBytes(5).toString("hex").toUpperCase()}`,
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
      refundReference: `RF-${crypto8.randomBytes(4).toString("hex").toUpperCase()}`,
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
