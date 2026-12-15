import { createHash, createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const passwordKeyLength = 64;
export const customerSessionLifetimeSeconds = 60 * 60 * 24 * 90;

export function isUserAuthConfigured() {
  return typeof process.env.USER_AUTH_SECRET === "string" && process.env.USER_AUTH_SECRET.length >= 32;
}

export async function hashUserPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, passwordKeyLength);
  return `scrypt$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyUserPassword(password, encoded) {
  const [algorithm, saltText, keyText, extra] = String(encoded ?? "").split("$");
  if (algorithm !== "scrypt" || !saltText || !keyText || extra) return false;
  try {
    const expected = Buffer.from(keyText, "base64url");
    const actual = await scrypt(password, Buffer.from(saltText, "base64url"), expected.length);
    return expected.length === passwordKeyLength && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function createEmailVerificationToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashOpaqueToken(token), expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString() };
}

export function createPasswordResetToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashOpaqueToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString() };
}

export function hashOpaqueToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function issueUserToken(userId) {
  if (!isUserAuthConfigured()) throw new Error("USER_AUTH_SECRET must contain at least 32 characters.");
  const payload = Buffer.from(JSON.stringify({ sub: userId, aud: "customer", exp: Math.floor(Date.now() / 1000) + customerSessionLifetimeSeconds })).toString("base64url");
  const signature = createHmac("sha256", process.env.USER_AUTH_SECRET).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyUserToken(token) {
  if (!isUserAuthConfigured() || typeof token !== "string") return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  const expected = createHmac("sha256", process.env.USER_AUTH_SECRET).update(payload).digest();
  let supplied;
  try { supplied = Buffer.from(signature, "base64url"); } catch { return null; }
  if (supplied.length !== expected.length || !timingSafeEqual(expected, supplied)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (claims.aud !== "customer" || typeof claims.sub !== "string" || !Number.isInteger(claims.exp) || claims.exp <= Math.floor(Date.now() / 1000)) return null;
    return claims.sub;
  } catch {
    return null;
  }
}
