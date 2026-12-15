import { createHmac, timingSafeEqual } from "node:crypto";

const tokenLifetimeSeconds = 8 * 60 * 60;

export function isAdminAuthConfigured() {
  return Boolean((process.env.ADMIN_PASSWORD?.length ?? 0) >= 12 && (process.env.ADMIN_TOKEN_SECRET?.length ?? 0) >= 32);
}

export function verifyAdminPassword(candidate) {
  const configured = process.env.ADMIN_PASSWORD;
  if (!configured || typeof candidate !== "string") return false;
  const expected = Buffer.from(configured, "utf8");
  const supplied = Buffer.from(candidate, "utf8");
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

export function issueAdminToken() {
  const payload = Buffer.from(JSON.stringify({ sub: "admin", exp: Math.floor(Date.now() / 1000) + tokenLifetimeSeconds })).toString("base64url");
  const signature = createHmac("sha256", process.env.ADMIN_TOKEN_SECRET).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyAdminToken(token) {
  if (!isAdminAuthConfigured() || typeof token !== "string") return false;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return false;
  const expected = createHmac("sha256", process.env.ADMIN_TOKEN_SECRET).update(payload).digest();
  let supplied;
  try { supplied = Buffer.from(signature, "base64url"); } catch { return false; }
  if (supplied.length !== expected.length || !timingSafeEqual(expected, supplied)) return false;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return claims.sub === "admin" && Number.isInteger(claims.exp) && claims.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export function isBlogAdminAuthConfigured() {
  const blogPassword = process.env.BLOG_ADMIN_PASSWORD;
  const mainPassword = process.env.ADMIN_PASSWORD;
  return Boolean(
    blogPassword && blogPassword.length >= 12 && blogPassword !== mainPassword &&
    (process.env.BLOG_ADMIN_TOKEN_SECRET?.length ?? 0) >= 32 &&
    process.env.BLOG_ADMIN_TOKEN_SECRET !== process.env.ADMIN_TOKEN_SECRET,
  );
}

export function verifyBlogAdminPassword(candidate) {
  const configured = process.env.BLOG_ADMIN_PASSWORD;
  if (!isBlogAdminAuthConfigured() || typeof candidate !== "string") return false;
  const expected = Buffer.from(configured, "utf8");
  const supplied = Buffer.from(candidate, "utf8");
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

export function issueBlogAdminToken() {
  const payload = Buffer.from(JSON.stringify({ sub: "blog-admin", exp: Math.floor(Date.now() / 1000) + tokenLifetimeSeconds })).toString("base64url");
  const signature = createHmac("sha256", process.env.BLOG_ADMIN_TOKEN_SECRET).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyBlogAdminToken(token) {
  if (!isBlogAdminAuthConfigured() || typeof token !== "string") return false;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return false;
  const expected = createHmac("sha256", process.env.BLOG_ADMIN_TOKEN_SECRET).update(payload).digest();
  let supplied;
  try { supplied = Buffer.from(signature, "base64url"); } catch { return false; }
  if (supplied.length !== expected.length || !timingSafeEqual(expected, supplied)) return false;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return claims.sub === "blog-admin" && Number.isInteger(claims.exp) && claims.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}
