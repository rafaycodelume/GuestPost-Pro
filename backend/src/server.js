import "dotenv/config";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { z } from "zod";
import {
  closeStore,
  createContactInquiry,
  createCustomerAccount,
  createOwnerSelection,
  createPendingOrder,
  deleteOwnerSelection,
  getOwnerOrderByPayment,
  getOwnerOrderByOrderId,
  getAdminOrderById,
  getAdminDashboardAnalytics,
  getStore,
  getCustomerAccountByEmail,
  getCustomerAccountById,
  initializeStore,
  listAdminOrders,
  listContactInquiries,
  listCustomerOrders,
  listOwnerSelections,
  linkVerifiedGuestOrders,
  markOwnerOrderEmailSent,
  markOrderPaid,
  markOrderPaymentFailed,
  recordOrderCompletionEmail,
  replaceCustomerVerification,
  resetCustomerPassword,
  setCustomerPasswordReset,
  moveGuestSelectionsToAccount,
  updateAdminOrderStatus,
  updateContactInquiryNotification,
  updateOrderPaymentReference,
  updateOwnerOrderRequirements,
  updateStore,
  verifyCustomerAccountEmail,
} from "./store.js";
import { isAccountVerificationEmailConfigured, isAdminNotificationConfigured, isEmailConfigured, sendAccountVerificationEmail, sendPasswordResetEmail, sendAdminContactInquiryEmail, sendAdminOrderNotificationEmail, sendOrderCompletionEmail, sendOrderPlacedCustomerEmail } from "./mailer.js";
import { isAdminAuthConfigured, issueAdminToken, verifyAdminPassword, verifyAdminToken, isBlogAdminAuthConfigured, issueBlogAdminToken, verifyBlogAdminPassword, verifyBlogAdminToken } from "./admin-auth.js";
import { createEmailVerificationToken, createPasswordResetToken, customerSessionLifetimeSeconds, hashOpaqueToken, hashUserPassword, isUserAuthConfigured, issueUserToken, verifyUserPassword, verifyUserToken } from "./user-auth.js";
import { SITES } from "./sites.js";
import {
  amountMinor,
  capturePayPalOrder,
  createPayPalCheckout,
  createStripePaymentIntent,
  getPaymentConfig,
  paymentCurrency,
  retrieveStripeCheckout,
  retrieveStripePaymentIntent,
  verifyStripeWebhook,
} from "./payments.js";

const app = express();
app.set("trust proxy", process.env.TRUST_PROXY_HOPS ? Number(process.env.TRUST_PROXY_HOPS) : process.env.NODE_ENV === "production" ? 1 : false);
const port = Number(process.env.PORT) || 4000;
const blogMediaDirectory = resolve(process.env.BLOG_MEDIA_DIR || fileURLToPath(new URL("../data/blog-media", import.meta.url)));
const allowedOrigins = new Set(
  (process.env.FRONTEND_ORIGIN ?? (process.env.NODE_ENV === "production" ? "" : "http://localhost:3000,http://localhost:3001"))
    .split(",")
    .map((origin) => {
      try {
        const parsed = new URL(origin.trim());
        if (!(["http:", "https:"].includes(parsed.protocol))) return "";
        if (process.env.NODE_ENV === "production" && parsed.protocol !== "https:") return "";
        return parsed.origin;
      } catch { return ""; }
    })
    .filter(Boolean),
);

function isLocalFrontendOrigin(origin) {
  if (process.env.NODE_ENV === "production") return false;
  try {
    const url = new URL(origin);
    if (url.protocol !== "http:" || !["3000", "3001"].includes(url.port)) return false;
    const host = url.hostname.replace(/^\[|\]$/g, "");
    return host === "localhost" || host === "::1" || host === "127.0.0.1" ||
      /^10(?:\.\d{1,3}){3}$/.test(host) ||
      /^192\.168(?:\.\d{1,3}){2}$/.test(host) ||
      /^172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}$/.test(host);
  } catch {
    return false;
  }
}

app.disable("x-powered-by");
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin) || isLocalFrontendOrigin(origin)) return callback(null, true);
      callback(new Error("This origin is not allowed to access the API."));
    },
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Idempotency-Key", "X-Session-Id", "Authorization"],
  }),
);
app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
const rateLimitBuckets = new Map();
function rateLimitAllowed(action, ip, limit, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const key = `${action}:${ip || "unknown"}`;
  const bucket = rateLimitBuckets.get(key);
  if (!bucket || bucket.expiresAt <= now) {
    rateLimitBuckets.set(key, { count: 1, expiresAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}
function clearRateLimit(action, ip) {
  rateLimitBuckets.delete(`${action}:${ip || "unknown"}`);
}
function rateLimit(action, limit, windowMs) {
  return (req, res, next) => {
    if (rateLimitAllowed(action, req.ip ?? req.socket.remoteAddress, limit, windowMs)) return next();
    res.set("Retry-After", String(Math.ceil(windowMs / 1000)));
    return res.status(429).json({ error: "Too many requests. Please try again later." });
  };
}
const rateLimitCleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of rateLimitBuckets) if (bucket.expiresAt <= now) rateLimitBuckets.delete(key);
}, 5 * 60 * 1000);
rateLimitCleanup.unref();
app.use("/api", rateLimit("api", 600, 15 * 60 * 1000));
app.post("/api/webhooks/stripe", express.raw({ type: "application/json", limit: "1mb" }), async (req, res) => {
  const event = verifyStripeWebhook(req.get("stripe-signature"), req.body);
  if (!event) return res.status(400).json({ error: "Invalid Stripe webhook signature." });
  if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type)) {
    const session = event.data?.object;
    if (session?.payment_status === "paid") {
      const result = await markOrderPaid("Stripe", session.id, session.metadata?.orderId, session.amount_total, session.currency, amountMinor, paymentCurrency);
      if (!result) return res.status(400).json({ error: "The Stripe session does not match a pending order." });
    }
  }
  if (event.type === "payment_intent.succeeded") {
    const intent = event.data?.object;
    const result = await markOrderPaid("Stripe", intent?.id, intent?.metadata?.orderId, intent?.amount_received, intent?.currency, amountMinor, paymentCurrency);
    if (!result) return res.status(400).json({ error: "The Stripe payment does not match a pending order." });
  }
  return res.json({ received: true });
});

app.use(express.json({ limit: "1mb" }));
app.use("/media/blog", express.static(blogMediaDirectory, {
  maxAge: "1y",
  immutable: true,
  setHeaders(res) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  }
}));

const sessionSchema = z.string().uuid();
const emailSchema = z.string().trim().email().max(254);
const optionalEmail = z.union([emailSchema, z.literal("")]).optional().default("");
const optionalText = z.string().max(100_000).optional().default("");
const packageNiches = new Set(["General", "Technology", "Business", "Finance", "Health", "Lifestyle", "Marketing", "SEO", "News", "Travel", "Education", "Sports", "CBD", "Casino", "iGaming"]);
const packageCountries = new Set(["Any Country", ...SITES.map((site) => site.country).filter(Boolean)]);
const authorityTiers = Array.from({ length: 9 }, (_, index) => `DA/DR ${(index + 1) * 10}+`);
const trafficTiers = ["100 to 1K", "1K to 5K", "5K to 10K", "10K to 50K", "50K to 100K", "100K to 500K", "500K to 1M"];
const legacyTrafficTierMap = { "1K+": "1K to 5K", "5K+": "5K to 10K", "10K+": "10K to 50K", "50K+": "50K to 100K" };
const trafficMultipliers = [1, 0.9, 1.2, 1.44, 1.728, 2.0736, 2.48832];
const categoryMultipliers = { Technology: 1.1, Business: 1.15, Finance: 1.25, Lifestyle: 1.05, Education: 1.05, Sports: 1.15, Travel: 1.15, CBD: 1.25, Casino: 1.25, iGaming: 1.35 };
const countryMultipliers = { "United Kingdom": 1.15, Canada: 1.25, Germany: 1.15, Australia: 1.05, Pakistan: 0.85, India: 0.9 };
function packageUnitPrice(niche, country, authorityTier, trafficTier) {
  const normalizedTrafficTier = legacyTrafficTierMap[trafficTier] ?? trafficTier;
  const authoritySteps = Math.max(0, authorityTiers.indexOf(authorityTier));
  const trafficIndex = Math.max(0, trafficTiers.indexOf(normalizedTrafficTier));
  const trafficMultiplier = trafficMultipliers[trafficIndex] ?? 1;
  const categoryMultiplier = categoryMultipliers[niche] ?? 1;
  const countryMultiplier = countryMultipliers[country] ?? 1;
  return Math.round(70 * (1.2 ** authoritySteps) * trafficMultiplier * categoryMultiplier * countryMultiplier * 100) / 100;
}

function getSession(req, res) {
  const authorization = req.get("authorization") ?? "";
  if (authorization.startsWith("Bearer ")) {
    const ownerId = verifyUserToken(authorization.slice(7));
    if (!ownerId) {
      res.status(401).json({ error: "Your account session has expired. Please sign in again." });
      return null;
    }
    return ownerId;
  }
  const parsed = sessionSchema.safeParse(req.get("x-session-id"));
  if (!parsed.success) {
    res.status(400).json({ error: "A valid browser session is required." });
    return null;
  }
  return parsed.data;
}

function getAuthenticatedUserId(req, res) {
  const authorization = req.get("authorization") ?? "";
  const userId = authorization.startsWith("Bearer ") ? verifyUserToken(authorization.slice(7)) : null;
  if (!userId) {
    res.status(401).json({ error: "Sign in to view your account." });
    return null;
  }
  return userId;
}

function sendError(res, error) {
  if (error?.name === "ZodError") {
    return res.status(400).json({ error: "Please check the submitted details.", details: error.issues });
  }
  if (error?.message === "This origin is not allowed to access the API.") {
    return res.status(403).json({ error: error.message });
  }
  console.error(error);
  return res.status(500).json({ error: "The request could not be completed." });
}

const selectionInput = z.object({ site: z.object({ domain: z.string().trim().min(3).max(253) }) });

const orderInput = z.object({
  orderId: z.string().regex(/^GP-\d{5}$/),
  email: optionalEmail,
  fullName: z.string().trim().max(160).optional().default(""),
  contact: z.string().trim().max(80).optional().default(""),
  website: z.string().trim().max(2048).optional().default(""),
  brand: z.string().max(160).optional().default(""),
  sites: z.array(z.object({ domain: z.string().trim().min(3).max(253) })).max(100).default([]),
  packages: z.array(z.object({
    id: z.literal("guest-post-standard"),
    niche: z.string().trim().min(1).max(80),
    country: z.string().trim().min(1).max(80).optional().default("Any Country"),
    authorityTier: z.enum(authorityTiers),
    trafficTier: z.enum([...trafficTiers, ...Object.keys(legacyTrafficTierMap)]),
    quantity: z.number().int().min(1).max(100),
  })).max(1).default([]),
  subtotal: z.number().multipleOf(0.01).nonnegative(),
  articleWriting: z.number().multipleOf(0.01).nonnegative(),
  wordExtra: z.number().multipleOf(0.01).nonnegative(),
  total: z.number().multipleOf(0.01).nonnegative(),
  articleChoice: z.enum(["Need writing", "Have article"]),
  payment: z.enum(["Stripe", "PayPal"]),
  articleMethod: z.enum(["text", "link"]).nullable().optional(),
  topic: optionalText,
  primaryKeyword: optionalText,
  secondaryKeywords: optionalText,
  targetUrl: optionalText,
  anchors: z.record(z.string(), z.string()).optional().default({}),
  wordCount: z.string().max(80).nullable().optional(),
  tone: z.string().max(80).nullable().optional(),
  instructions: optionalText,
  articleText: optionalText,
  articleLink: z.string().max(2048).optional().default("").refine((value) => !value || isHttpUrl(value), "Article links must use http or https."),
});
const orderRequirementsInput = z.object({
  fullName: z.string().trim().min(1).max(160),
  email: emailSchema,
  contact: z.string().trim().min(3).max(80),
  website: z.string().trim().min(1).max(2048),
  brand: z.string().max(160).optional().default(""),
  articleMethod: z.enum(["text", "link"]).nullable().optional(),
  topic: optionalText,
  primaryKeyword: optionalText,
  secondaryKeywords: optionalText,
  targetUrl: z.string().trim().min(1).max(2048),
  anchors: z.record(z.string(), z.string()).optional().default({}),
  tone: z.string().max(80).nullable().optional(),
  instructions: optionalText,
  articleText: optionalText,
  articleLink: z.string().max(2048).optional().default("").refine((value) => !value || isHttpUrl(value), "Article links must use http or https."),
});

const sitesByDomain = new Map(SITES.map((site) => [site.domain.toLowerCase(), site]));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "guestpost-pro-api" });
});

const blogPostSchema = z.object({
  title: z.string().trim().min(3).max(180),
  slug: z.string().trim().min(3).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use a lowercase, hyphen-separated slug."),
  excerpt: z.string().trim().max(320).default(""),
  content: z.string().trim().max(100_000),
  category: z.string().trim().max(80).default("Guides"),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  focusKeyword: z.string().trim().max(100).default(""),
  author: z.string().trim().min(2).max(80).default("Guest Postings"),
  coverImage: z.string().trim().max(2048).default("").refine((value) => !value || isHttpUrl(value), "Cover image must use an http or https URL."),
  coverAlt: z.string().trim().max(300).default(""),
  coverTitle: z.string().trim().max(180).default(""),
  coverCaption: z.string().trim().max(300).default(""),
  metaTitle: z.string().trim().max(70).default(""),
  metaDescription: z.string().trim().max(200).default(""),
  status: z.enum(["draft", "published"]).default("draft"),
}).superRefine((value, context) => {
  if (value.status === "published" && value.content.length < 30) {
    context.addIssue({ code: "custom", path: ["content"], message: "Add at least 30 characters before publishing." });
  }
});
const publicBlogPost = (post) => ({ ...post });

function blogImageExtension(mimeType, buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return "";
  if (mimeType === "image/jpeg" && buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return ".jpg";
  if (mimeType === "image/png" && buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return ".png";
  if (mimeType === "image/gif" && buffer.length >= 6 && ["GIF87a", "GIF89a"].includes(buffer.toString("ascii", 0, 6))) return ".gif";
  if (mimeType === "image/webp" && buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return ".webp";
  if (mimeType === "image/avif" && buffer.length >= 12 && buffer.toString("ascii", 4, 8) === "ftyp" && ["avif", "avis"].includes(buffer.toString("ascii", 8, 12))) return ".avif";
  return "";
}

app.post("/api/admin/blog-media", (req, res, next) => {
  if (requireBlogAdmin(req, res)) next();
}, express.raw({ type: ["image/jpeg", "image/png", "image/gif", "image/webp", "image/avif"], limit: "5mb" }), async (req, res) => {
  if (process.env.NODE_ENV === "production" && !process.env.BLOG_MEDIA_DIR) {
    return res.status(503).json({ error: "Persistent blog image storage is not configured. Attach a Render disk and set BLOG_MEDIA_DIR." });
  }
  const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
  if (!rateLimitAllowed("blog-media-upload", ip, 60, 60 * 60 * 1000)) return res.status(429).json({ error: "Upload limit reached. Try again later." });
  const extension = blogImageExtension(req.get("content-type")?.split(";")[0].trim().toLowerCase(), req.body);
  if (!extension) return res.status(415).json({ error: "Upload a valid JPG, PNG, GIF, WebP or AVIF image. SVG files are not supported." });
  try {
    await mkdir(blogMediaDirectory, { recursive: true });
    const fileName = `${randomUUID()}${extension}`;
    await writeFile(resolve(blogMediaDirectory, fileName), req.body, { flag: "wx" });
    return res.status(201).json({ data: { image: { url: `/media/blog/${fileName}`, fileName, size: req.body.length } } });
  } catch (error) { return sendError(res, error); }
});

app.get("/api/blogs", async (_req, res) => {
  try {
    const store = await getStore();
    const posts = (store.blogPosts ?? []).filter((post) => post.status === "published")
      .sort((a, b) => new Date(b.publishedAt ?? b.updatedAt).getTime() - new Date(a.publishedAt ?? a.updatedAt).getTime());
    return res.json({ data: { posts: posts.map(publicBlogPost) } });
  } catch (error) { return sendError(res, error); }
});

app.get("/api/blogs/:slug", async (req, res) => {
  try {
    const store = await getStore();
    const post = (store.blogPosts ?? []).find((item) => item.slug === req.params.slug && item.status === "published");
    if (!post) return res.status(404).json({ error: "Blog post not found." });
    return res.json({ data: { post: publicBlogPost(post) } });
  } catch (error) { return sendError(res, error); }
});

app.get("/api/payments/config", (_req, res) => res.json({ data: getPaymentConfig() }));

const contactInquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  subject: z.string().trim().min(3).max(160),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  message: z.string().trim().min(10).max(5000),
  company: z.string().max(200).optional().default(""),
});
app.post("/api/contact/inquiries", async (req, res) => {
  const parsed = contactInquirySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter your name, a valid email, a subject, and a message of at least 10 characters." });
  const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
  if (!rateLimitAllowed("contact-inquiry", ip, 5)) {
    res.set("Retry-After", "900");
    return res.status(429).json({ error: "Too many messages. Please wait a little before sending another." });
  }
  if (parsed.data.company) return res.status(202).json({ data: { submitted: true } });
  try {
    const inquiry = await createContactInquiry(parsed.data);
    const adminEmailConfigured = isAdminNotificationConfigured();
    let notificationEmailSentAt = null;
    let notificationEmailError = "";
    if (!adminEmailConfigured) {
      notificationEmailError = "Set ADMIN_NOTIFICATION_EMAIL and SMTP settings to enable contact alerts.";
    } else {
      try {
        await sendAdminContactInquiryEmail(inquiry);
        notificationEmailSentAt = new Date().toISOString();
      } catch (emailError) {
        const diagnostic = [emailError?.code, Number.isInteger(emailError?.responseCode) ? `SMTP ${emailError.responseCode}` : "", emailError?.command].filter(Boolean).join(" · ");
        notificationEmailError = diagnostic || "Email delivery failed. Check Render API logs.";
        console.error("Contact inquiry notification email failed:", JSON.stringify({ diagnostic, message: emailError?.message ?? "unknown error" }));
      }
    }
    try {
      await updateContactInquiryNotification(inquiry.id, { sentAt: notificationEmailSentAt, error: notificationEmailError });
    } catch (statusError) {
      console.error("Contact inquiry email status could not be saved:", statusError?.message ?? "unknown error");
    }
    return res.status(201).json({ data: {
      submitted: true,
      inquiryId: inquiry.id,
      adminEmailConfigured,
      adminEmailSent: Boolean(notificationEmailSentAt),
      adminEmailError: notificationEmailError,
    } });
  } catch (error) { return sendError(res, error); }
});

const adminLoginSchema = z.object({ password: z.string().min(1).max(256) });
function isHttpUrl(value) {
  try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; }
}
const completionLinksInput = z.array(z.string().trim().max(2048)).max(20).optional().default([])
  .refine((links) => links.every((link) => !link || isHttpUrl(link)), "File links must use a valid http or https URL.");
const adminStatusSchema = z.object({
  status: z.enum(["pending", "in_progress", "completed", "cancelled"]),
  message: z.string().max(10_000).optional().default(""),
  links: completionLinksInput,
});
const adminEmailSchema = z.object({ message: z.string().max(10_000).optional().default(""), links: completionLinksInput });
function adminLoginAllowed(ip) {
  return rateLimitAllowed("admin-login", ip, 8);
}

function requireAdmin(req, res) {
  const authorization = req.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: "Admin sign-in is required." });
    return false;
  }
  return true;
}

function requireBlogAdmin(req, res) {
  const authorization = req.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!verifyBlogAdminToken(token)) {
    res.status(401).json({ error: "Blog studio sign-in is required." });
    return false;
  }
  return true;
}

function adminOrderResponse(record) {
  return {
    id: record.id,
    order: record.value,
    payment: record.payment,
    status: record.fulfillmentStatus ?? "pending",
    message: record.completionMessage ?? "",
    createdAt: record.createdAt,
    completedAt: record.completedAt ?? null,
    completionEmailSentAt: record.completionEmailSentAt ?? null,
    completionLinks: record.completionLinks ?? [],
    requirementsComplete: Boolean(record.value.requirementsComplete),
  };
}

const pendingOrderEmailJobs = new Set();

function queueOrderEmails(order, ownerId) {
  const orderId = order.value.orderId;
  if (pendingOrderEmailJobs.has(orderId)) return;
  pendingOrderEmailJobs.add(orderId);
  setImmediate(async () => {
    try {
      const tasks = [];
      if (isEmailConfigured() && !order.value.customerOrderEmailSentAt) {
        tasks.push((async () => {
          try {
            await sendOrderPlacedCustomerEmail(order);
            await markOwnerOrderEmailSent(ownerId, orderId, "customer");
          } catch (error) {
            console.error("Customer order confirmation email failed:", error?.message ?? "unknown error");
          }
        })());
      }
      if (isAdminNotificationConfigured() && !order.value.adminOrderNotificationSentAt) {
        tasks.push((async () => {
          try {
            await sendAdminOrderNotificationEmail(order);
            await markOwnerOrderEmailSent(ownerId, orderId, "admin");
          } catch (error) {
            console.error("Admin order notification email failed:", error?.message ?? "unknown error");
          }
        })());
      }
      await Promise.all(tasks);
    } finally {
      pendingOrderEmailJobs.delete(orderId);
    }
  });
}

const customerRegisterSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(128),
  returnTo: z.enum(["checkout"]).optional(),
});
const customerLoginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(128) });
const accountEmailSchema = z.object({ email: z.string().trim().email().max(254) });
const verificationSchema = z.object({ token: z.string().min(32).max(256) });
const passwordResetSchema = z.object({ token: z.string().min(32).max(256), password: z.string().min(10).max(128) });
function customerAuthAllowed(ip, action, limit = 12) {
  return rateLimitAllowed(`auth-${action}`, ip, limit);
}

function publicCustomer(user) {
  return { id: user.id, email: user.email, fullName: user.fullName, emailVerified: Boolean(user.emailVerifiedAt) };
}

app.post("/api/auth/register", async (req, res) => {
  const parsed = customerRegisterSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter your name, a valid email, and a password with at least 10 characters." });
  if (!isUserAuthConfigured()) return res.status(503).json({ error: "Customer accounts are not configured. Add USER_AUTH_SECRET on the backend." });
  if (!isAccountVerificationEmailConfigured()) return res.status(503).json({ error: "Email verification is not configured. Add SMTP settings and FRONTEND_URL on the backend." });
  const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
  if (!customerAuthAllowed(ip, "register", 6)) return res.status(429).json({ error: "Too many account requests. Try again in 15 minutes." });
  const email = parsed.data.email.toLowerCase();
  const verification = createEmailVerificationToken();
  try {
    const user = await createCustomerAccount({
      id: randomUUID(), email, fullName: parsed.data.fullName,
      passwordHash: await hashUserPassword(parsed.data.password),
      verificationTokenHash: verification.tokenHash, verificationExpiresAt: verification.expiresAt,
    });
    try {
      await sendAccountVerificationEmail(user, verification.token, parsed.data.returnTo);
    } catch (error) {
      console.error("Customer verification email failed:", error?.message ?? "unknown error");
      return res.status(502).json({ error: "Account was created but the verification email could not be sent. Check SMTP and request a new verification email." });
    }
    return res.status(202).json({ data: { message: "Check your inbox for the email verification link. It expires in 30 minutes." } });
  } catch (error) {
    if (error?.code === "23505") return res.status(202).json({ data: { message: "If this email can register, a verification email has been sent. Check your inbox or request another link." } });
    return sendError(res, error);
  }
});

app.post("/api/auth/resend-verification", async (req, res) => {
  const parsed = accountEmailSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter a valid email address." });
  if (!isAccountVerificationEmailConfigured()) return res.status(503).json({ error: "Email verification is not configured on the backend." });
  const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
  if (!customerAuthAllowed(ip, "verify-email", 5)) return res.status(429).json({ error: "Too many requests. Try again in 15 minutes." });
  try {
    const user = await getCustomerAccountByEmail(parsed.data.email.toLowerCase());
    if (user && !user.emailVerifiedAt) {
      const verification = createEmailVerificationToken();
      const updated = await replaceCustomerVerification(user.email, verification.tokenHash, verification.expiresAt);
      if (updated) await sendAccountVerificationEmail(updated, verification.token);
    }
    return res.json({ data: { message: "If an unverified account exists for that email, a fresh verification link has been sent." } });
  } catch (error) {
    console.error("Verification email resend failed:", error?.message ?? "unknown error");
    return res.json({ data: { message: "If an unverified account exists for that email, a fresh verification link has been sent." } });
  }
});

app.post("/api/auth/forgot-password", async (req, res) => {
  const parsed = accountEmailSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter a valid email address." });
  if (!isUserAuthConfigured()) return res.status(503).json({ error: "Customer accounts are not configured on the backend." });
  if (!isAccountVerificationEmailConfigured()) return res.status(503).json({ error: "Password reset email is not configured. Add SMTP settings and FRONTEND_URL on the backend." });
  const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
  if (!customerAuthAllowed(ip, "password-reset", 5)) return res.status(429).json({ error: "Too many password reset requests. Try again in 15 minutes." });
  const genericMessage = "If a verified account exists for that email, a password reset link has been sent.";
  try {
    const user = await getCustomerAccountByEmail(parsed.data.email.toLowerCase());
    if (user?.emailVerifiedAt) {
      const reset = createPasswordResetToken();
      const updated = await setCustomerPasswordReset(user.email, reset.tokenHash, reset.expiresAt);
      if (updated) await sendPasswordResetEmail(updated, reset.token);
    }
    return res.json({ data: { message: genericMessage } });
  } catch (error) {
    console.error("Customer password reset email failed:", error?.message ?? "unknown error");
    return res.json({ data: { message: genericMessage } });
  }
});

app.post("/api/auth/reset-password", async (req, res) => {
  const parsed = passwordResetSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Use a valid reset link and a password with at least 10 characters." });
  if (!isUserAuthConfigured()) return res.status(503).json({ error: "Customer accounts are not configured on the backend." });
  const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
  if (!customerAuthAllowed(ip, "password-reset-complete", 10)) return res.status(429).json({ error: "Too many password reset attempts. Request a new link later." });
  try {
    const updated = await resetCustomerPassword(hashOpaqueToken(parsed.data.token), await hashUserPassword(parsed.data.password));
    if (!updated) return res.status(400).json({ error: "That password reset link is invalid, expired, or already used. Request a new one." });
    return res.json({ data: { message: "Your password has been reset. You can now sign in with your new password." } });
  } catch (error) { return sendError(res, error); }
});

app.post("/api/auth/verify-email", async (req, res) => {
  const parsed = verificationSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "That verification link is invalid or expired. Request a new one." });
  try {
    const user = await verifyCustomerAccountEmail(hashOpaqueToken(parsed.data.token));
    if (!user) return res.status(400).json({ error: "That verification link is invalid or expired. Request a new one." });
    await linkVerifiedGuestOrders(user.id, user.email);
    const guestSession = sessionSchema.safeParse(req.get("x-session-id"));
    if (guestSession.success) await moveGuestSelectionsToAccount(guestSession.data, user.id);
    return res.json({ data: { token: issueUserToken(user.id), expiresIn: customerSessionLifetimeSeconds, user: publicCustomer(user), message: "Email verified. You are now signed in." } });
  } catch (error) { return sendError(res, error); }
});

app.post("/api/auth/login", async (req, res) => {
  const parsed = customerLoginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter a valid email and password." });
  if (!isUserAuthConfigured()) return res.status(503).json({ error: "Customer accounts are not configured on the backend." });
  const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
  if (!customerAuthAllowed(ip, "login", 10)) return res.status(429).json({ error: "Too many sign-in attempts. Try again in 15 minutes." });
  try {
    const user = await getCustomerAccountByEmail(parsed.data.email.toLowerCase());
    if (!user || !await verifyUserPassword(parsed.data.password, user.passwordHash)) return res.status(401).json({ error: "Email or password is incorrect." });
    if (!user.emailVerifiedAt) return res.status(403).json({ error: "Verify your email before signing in. You can request a new verification link here." });
    const guestSession = sessionSchema.safeParse(req.get("x-session-id"));
    if (guestSession.success) await moveGuestSelectionsToAccount(guestSession.data, user.id);
    await linkVerifiedGuestOrders(user.id, user.email);
    return res.json({ data: { token: issueUserToken(user.id), expiresIn: customerSessionLifetimeSeconds, user: publicCustomer(user) } });
  } catch (error) { return sendError(res, error); }
});

app.get("/api/auth/me", async (req, res) => {
  const userId = getAuthenticatedUserId(req, res);
  if (!userId) return;
  try {
    const user = await getCustomerAccountById(userId);
    if (!user?.emailVerifiedAt) return res.status(401).json({ error: "Your account session is no longer valid. Please sign in again." });
    return res.json({ data: { user: publicCustomer(user) } });
  } catch (error) { return sendError(res, error); }
});

app.get("/api/account/orders", async (req, res) => {
  const userId = getAuthenticatedUserId(req, res);
  if (!userId) return;
  try {
    const records = await listCustomerOrders(userId);
    return res.json({ data: { orders: records.map((record) => ({
      id: record.id, order: record.value, payment: record.payment,
      status: record.fulfillmentStatus ?? "pending", message: record.completionMessage ?? "",
      createdAt: record.createdAt, completedAt: record.completedAt ?? null,
      completionLinks: record.completionLinks ?? [],
    })) } });
  } catch (error) { return sendError(res, error); }
});

app.post("/api/admin/login", (req, res) => {
  const parsed = adminLoginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter your admin password." });
  if (!isAdminAuthConfigured()) return res.status(503).json({ error: "Admin login is not configured on the backend." });
  const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
  if (!adminLoginAllowed(ip)) return res.status(429).json({ error: "Too many sign-in attempts. Try again in 15 minutes." });
  if (!verifyAdminPassword(parsed.data.password)) return res.status(401).json({ error: "The admin password is incorrect." });
  clearRateLimit("admin-login", ip);
  return res.json({ data: { token: issueAdminToken(), expiresIn: 8 * 60 * 60 } });
});

app.post("/api/admin/blog-login", (req, res) => {
  const parsed = adminLoginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter your blog studio password." });
  if (!isBlogAdminAuthConfigured()) return res.status(503).json({ error: "Blog studio access is not configured. Set BLOG_ADMIN_PASSWORD and a separate BLOG_ADMIN_TOKEN_SECRET in the backend environment." });
  const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
  if (!rateLimitAllowed("blog-admin-login", ip, 8)) return res.status(429).json({ error: "Too many blog sign-in attempts. Try again in 15 minutes." });
  if (!verifyBlogAdminPassword(parsed.data.password)) return res.status(401).json({ error: "The blog studio password is incorrect." });
  clearRateLimit("blog-admin-login", ip);
  return res.json({ data: { token: issueBlogAdminToken(), expiresIn: 8 * 60 * 60 } });
});

app.get("/api/admin/blogs", async (req, res) => {
  if (!requireBlogAdmin(req, res)) return;
  try {
    const store = await getStore();
    const posts = (store.blogPosts ?? []).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return res.json({ data: { posts } });
  } catch (error) { return sendError(res, error); }
});

app.post("/api/admin/blogs", async (req, res) => {
  if (!requireBlogAdmin(req, res)) return;
  const parsed = blogPostSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Check the blog post fields." });
  try {
    const now = new Date().toISOString();
    const post = { id: randomUUID(), ...parsed.data, createdAt: now, updatedAt: now, publishedAt: parsed.data.status === "published" ? now : null };
    const result = await updateStore((store) => {
      store.blogPosts ??= [];
      if (store.blogPosts.some((item) => item.slug === post.slug)) return { conflict: true };
      store.blogPosts.push(post);
      return { post };
    });
    if (result.conflict) return res.status(409).json({ error: "That blog URL is already in use. Choose another slug." });
    return res.status(201).json({ data: result });
  } catch (error) { return sendError(res, error); }
});

app.patch("/api/admin/blogs/:id", async (req, res) => {
  if (!requireBlogAdmin(req, res)) return;
  const id = z.string().uuid().safeParse(req.params.id);
  const parsed = blogPostSchema.safeParse(req.body);
  if (!id.success || !parsed.success) return res.status(400).json({ error: parsed.success ? "Invalid blog post." : parsed.error.issues[0]?.message ?? "Check the blog post fields." });
  try {
    const now = new Date().toISOString();
    const result = await updateStore((store) => {
      store.blogPosts ??= [];
      const index = store.blogPosts.findIndex((item) => item.id === id.data);
      if (index < 0) return { missing: true };
      if (store.blogPosts.some((item) => item.id !== id.data && item.slug === parsed.data.slug)) return { conflict: true };
      const old = store.blogPosts[index];
      const post = { ...old, ...parsed.data, updatedAt: now, publishedAt: parsed.data.status === "published" ? (old.publishedAt ?? now) : old.publishedAt ?? null };
      store.blogPosts[index] = post;
      return { post };
    });
    if (result.missing) return res.status(404).json({ error: "Blog post not found." });
    if (result.conflict) return res.status(409).json({ error: "That blog URL is already in use. Choose another slug." });
    return res.json({ data: result });
  } catch (error) { return sendError(res, error); }
});

app.delete("/api/admin/blogs/:id", async (req, res) => {
  if (!requireBlogAdmin(req, res)) return;
  const id = z.string().uuid().safeParse(req.params.id);
  if (!id.success) return res.status(400).json({ error: "Invalid blog post." });
  try {
    const result = await updateStore((store) => {
      store.blogPosts ??= [];
      const index = store.blogPosts.findIndex((item) => item.id === id.data);
      if (index < 0) return false;
      store.blogPosts.splice(index, 1);
      return true;
    });
    if (!result) return res.status(404).json({ error: "Blog post not found." });
    return res.json({ data: { deleted: true } });
  } catch (error) { return sendError(res, error); }
});

app.get("/api/admin/orders", async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const requestedStatus = req.query.status === "all" || !req.query.status ? null : req.query.status;
  if (requestedStatus && !["pending", "in_progress", "completed", "cancelled"].includes(requestedStatus)) {
    return res.status(400).json({ error: "Choose a valid order status filter." });
  }
  try {
    const records = await listAdminOrders(requestedStatus);
    return res.json({ data: { orders: records.map(adminOrderResponse), emailConfigured: isEmailConfigured(), orderNotificationConfigured: isAdminNotificationConfigured() } });
  } catch (error) { return sendError(res, error); }
});

app.get("/api/admin/dashboard", async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const period = typeof req.query.period === "string" ? req.query.period : "month";
  if (!["day", "month", "year"].includes(period)) return res.status(400).json({ error: "Choose day, month or year for the analytics period." });
  try {
    const analytics = await getAdminDashboardAnalytics(period);
    return res.json({ data: { ...analytics, period } });
  } catch (error) { return sendError(res, error); }
});

app.get("/api/admin/contact-inquiries", async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    const inquiries = await listContactInquiries(200);
    return res.json({ data: { inquiries } });
  } catch (error) { return sendError(res, error); }
});

app.patch("/api/admin/orders/:id", async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const id = z.string().uuid().safeParse(req.params.id);
  const parsed = adminStatusSchema.safeParse(req.body);
  if (!id.success || !parsed.success) return res.status(400).json({ error: "Check the order status, message and file URLs." });
  try {
    const record = await updateAdminOrderStatus(id.data, parsed.data.status, parsed.data.message.trim(), parsed.data.links.filter(Boolean));
    if (!record) return res.status(404).json({ error: "Paid order not found." });
    return res.json({ data: { order: adminOrderResponse(record), emailConfigured: isEmailConfigured() } });
  } catch (error) { return sendError(res, error); }
});

app.post("/api/admin/orders/:id/email", rateLimit("admin-completion-email", 20, 60 * 60 * 1000), async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const id = z.string().uuid().safeParse(req.params.id);
  const parsed = adminEmailSchema.safeParse(req.body);
  if (!id.success || !parsed.success) return res.status(400).json({ error: "Check the completion message and file URLs." });
  if (!isEmailConfigured()) return res.status(503).json({ error: "Customer email is not configured. Add SMTP settings to Render first." });
  try {
    const order = await getAdminOrderById(id.data);
    if (!order) return res.status(404).json({ error: "Paid order not found." });
    if (order.fulfillmentStatus !== "completed") return res.status(409).json({ error: "Mark the order completed before emailing the customer." });
    const message = parsed.data.message.trim();
    const links = parsed.data.links.filter(Boolean);
    try {
      await sendOrderCompletionEmail({ ...order, completionLinks: links }, message);
    } catch (error) {
      const providerCode = typeof error?.code === "string" ? error.code : "";
      const responseCode = Number.isInteger(error?.responseCode) ? error.responseCode : null;
      const command = typeof error?.command === "string" ? error.command : "";
      console.error("Order completion email delivery failed:", JSON.stringify({ providerCode, responseCode, command, message: error?.message ?? "unknown error" }));
      const diagnostic = [providerCode, responseCode ? `SMTP ${responseCode}` : "", command].filter(Boolean).join(" · ");
      return res.status(502).json({ error: `Email delivery failed${diagnostic ? ` (${diagnostic})` : ""}. Check the customer's order email and your sender authorization.` });
    }
    let updated;
    try {
      updated = await recordOrderCompletionEmail(id.data, message, links);
    } catch (error) {
      console.error("Completion email sent, but sent status could not be saved:", error?.message ?? "unknown error");
      return res.status(500).json({ error: "The email was sent, but its sent status could not be saved. Check the customer's inbox before trying again." });
    }
    if (!updated) return res.status(409).json({ error: "Email was sent, but the order changed before the sent status was saved. Refresh this page." });
    return res.json({ data: { order: adminOrderResponse(updated), emailConfigured: true } });
  } catch (error) { return sendError(res, error); }
});

app.post("/api/admin/orders/:id/notification-email", rateLimit("admin-notification-email", 20, 60 * 60 * 1000), async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const id = z.string().uuid().safeParse(req.params.id);
  if (!id.success) return res.status(400).json({ error: "That order ID is invalid." });
  if (!isAdminNotificationConfigured()) return res.status(503).json({ error: "Admin order alerts are not configured. Set SMTP settings and ADMIN_NOTIFICATION_EMAIL on the backend." });
  try {
    const order = await getAdminOrderById(id.data);
    if (!order) return res.status(404).json({ error: "Paid order not found." });
    if (!order.value.requirementsComplete) return res.status(409).json({ error: "The customer has not submitted the order requirements yet." });
    if (pendingOrderEmailJobs.has(order.value.orderId)) return res.status(409).json({ error: "Order notifications are still processing. Refresh and try again shortly." });
    try {
      await sendAdminOrderNotificationEmail(order);
    } catch (error) {
      const code = typeof error?.code === "string" ? error.code : "";
      const responseCode = Number.isInteger(error?.responseCode) ? error.responseCode : null;
      console.error("Admin order notification email failed:", error?.message ?? "unknown error");
      const diagnostic = [code, responseCode ? `SMTP ${responseCode}` : ""].filter(Boolean).join(" · ");
      return res.status(502).json({ error: `The admin order alert could not be sent${diagnostic ? ` (${diagnostic})` : ""}. Check Render logs and SMTP settings.` });
    }
    const sentAt = await markOwnerOrderEmailSent(order.ownerId, order.value.orderId, "admin");
    if (!sentAt) return res.status(500).json({ error: "The alert was sent, but its sent status could not be saved. Check the inbox before retrying." });
    order.value.adminOrderNotificationSentAt = sentAt;
    return res.json({ data: { order: adminOrderResponse(order), orderNotificationConfigured: true } });
  } catch (error) { return sendError(res, error); }
});

app.get("/api/sites", (_req, res) => {
  res.set("Cache-Control", "public, max-age=300");
  res.json({ data: SITES });
});

app.get("/api/selections", async (req, res) => {
  try {
    const ownerId = getSession(req, res);
    if (!ownerId) return;
    const records = (await listOwnerSelections(ownerId)).map(({ id, value }) => ({ id, value }));
    return res.json({ data: { records } });
  } catch (error) {
    return sendError(res, error);
  }
});

app.post("/api/selections", async (req, res) => {
  try {
    const ownerId = getSession(req, res);
    if (!ownerId) return;
    const { site } = selectionInput.parse(req.body);
    const catalogSite = sitesByDomain.get(site.domain.toLowerCase());
    if (!catalogSite) return res.status(404).json({ error: "That site is not in the marketplace." });

    const record = await createOwnerSelection(ownerId, {
      domain: catalogSite.domain,
      category: catalogSite.category,
      price: catalogSite.price,
      da: catalogSite.da,
      dr: catalogSite.dr,
      traffic: catalogSite.traffic,
      turnaround: catalogSite.turnaround,
    });
    return res.status(201).json({ data: { id: record.id } });
  } catch (error) {
    return sendError(res, error);
  }
});

app.delete("/api/selections/:id", async (req, res) => {
  try {
    const ownerId = getSession(req, res);
    if (!ownerId) return;
    const removed = await deleteOwnerSelection(ownerId, req.params.id);
    if (!removed) return res.status(404).json({ error: "That selection was not found." });
    return res.json({ data: { id: req.params.id } });
  } catch (error) {
    return sendError(res, error);
  }
});

app.post("/api/payments/checkout", async (req, res) => {
  try {
    const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
    if (!rateLimitAllowed("checkout", ip, 20)) {
      res.set("Retry-After", "900");
      return res.status(429).json({ error: "Too many checkout attempts. Please wait and try again." });
    }
    const ownerId = getAuthenticatedUserId(req, res);
    if (!ownerId) return;
    const customer = await getCustomerAccountById(ownerId);
    if (!customer?.emailVerifiedAt) return res.status(401).json({ error: "Verify your email and sign in before checkout." });
    const order = orderInput.parse(req.body);
    const idempotencyKey = req.get("idempotency-key");
    if (!idempotencyKey || idempotencyKey.length > 120) {
      return res.status(400).json({ error: "An idempotency key is required to place an order." });
    }

    const validation = validateOrder(order, false);
    if (validation.error) return res.status(400).json({ error: validation.error });
    const config = getPaymentConfig();
    if ((order.payment === "Stripe" && !config.stripe) || (order.payment === "PayPal" && !config.paypal)) {
      return res.status(503).json({ error: `${order.payment} is not configured on the backend yet.` });
    }
    const record = await createPendingOrder({
      ownerId,
      idempotencyKey,
      domains: validation.domains,
      value: { ...order, email: customer.email, fullName: customer.fullName, sites: validation.canonicalSites.map(({ domain, price, category }) => ({ domain, price, category })), packages: validation.packages },
    });
    if (!record) return res.status(409).json({ error: "Please refresh your saved sites before checkout." });
    if (record.payment?.status === "paid") return res.status(409).json({ error: "This order has already been paid." });
    if (record.payment?.provider !== order.payment) return res.status(409).json({ error: "This order is already being checked out with another provider." });

    try {
      const checkout = order.payment === "Stripe"
        ? await createStripePaymentIntent(record)
        : await createPayPalCheckout(record);
      await updateOrderPaymentReference(record.id, checkout.id);
      return res.status(201).json({ data: checkout.url ? { url: checkout.url, orderId: record.value.orderId } : { clientSecret: checkout.clientSecret, orderId: record.value.orderId } });
    } catch (error) {
      await markOrderPaymentFailed(record.id);
      if (order.payment === "PayPal") {
        console.error("PayPal checkout failed:", error?.message ?? "unknown error");
        if (error?.message?.includes("authentication failed")) {
          return res.status(502).json({ error: "PayPal login failed. Check that PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET match the selected sandbox/live environment." });
        }
        return res.status(502).json({ error: "PayPal could not start this payment. Check the PayPal API diagnostic in Render logs and confirm the USD currency and sandbox/live settings." });
      }
      throw error;
    }
  } catch (error) {
    return sendError(res, error);
  }
});

app.get("/api/orders/:orderId", async (req, res) => {
  try {
    const ownerId = getAuthenticatedUserId(req, res);
    if (!ownerId) return;
    const orderId = z.string().regex(/^GP-\d{5}$/).safeParse(req.params.orderId);
    if (!orderId.success) return res.status(400).json({ error: "That order ID is invalid." });
    const record = await getOwnerOrderByOrderId(ownerId, orderId.data);
    if (!record) return res.status(404).json({ error: "Order not found for this browser session." });
    return res.json({ data: { ...receiptFor(record), order: record.value, requirementsComplete: Boolean(record.value.requirementsComplete), paymentReference: record.payment?.reference ?? null } });
  } catch (error) { return sendError(res, error); }
});

app.post("/api/orders/:orderId/requirements", rateLimit("order-requirements", 20, 15 * 60 * 1000), async (req, res) => {
  try {
    const ownerId = getAuthenticatedUserId(req, res);
    if (!ownerId) return;
    const orderId = z.string().regex(/^GP-\d{5}$/).safeParse(req.params.orderId);
    if (!orderId.success) return res.status(400).json({ error: "That order ID is invalid." });
    const record = await getOwnerOrderByOrderId(ownerId, orderId.data);
    if (!record || record.payment?.status !== "paid") return res.status(402).json({ error: "Payment must be confirmed before submitting requirements." });
    const parsed = orderRequirementsInput.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Please check the submitted requirements." });
    const customer = await getCustomerAccountById(ownerId);
    if (!customer?.emailVerifiedAt) return res.status(401).json({ error: "Verify your email and sign in before submitting order details." });
    const next = { ...record.value, ...parsed.data, email: customer.email, orderId: orderId.data, payment: record.payment.provider, requirementsComplete: true };
    const validation = validateOrder(next, true);
    if (validation.error) return res.status(400).json({ error: validation.error });
    next.sites = validation.canonicalSites.map(({ domain, price, category }) => ({ domain, price, category }));
    next.packages = validation.packages;
    const updated = await updateOwnerOrderRequirements(ownerId, orderId.data, next);
    if (!updated) return res.status(409).json({ error: "Order could not be updated. Refresh and try again." });
    const customerSent = Boolean(updated.value.customerOrderEmailSentAt);
    const adminSent = Boolean(updated.value.adminOrderNotificationSentAt);
    const customerConfigured = isEmailConfigured();
    const adminConfigured = isAdminNotificationConfigured();
    const customerPending = customerConfigured && !customerSent;
    const adminPending = adminConfigured && !adminSent;
    if (customerPending || adminPending) queueOrderEmails(updated, ownerId);
    const emailNotifications = { customerSent, adminSent, customerPending, adminPending, customerConfigured, adminConfigured };
    return res.json({ data: { ...receiptFor(updated), order: updated.value, requirementsComplete: true, emailNotifications } });
  } catch (error) { return sendError(res, error); }
});

app.get("/api/payments/stripe/:sessionId", rateLimit("stripe-verification", 60, 15 * 60 * 1000), async (req, res) => {
  try {
    const ownerId = getAuthenticatedUserId(req, res);
    if (!ownerId) return;
    const record = await getOwnerOrderByPayment(ownerId, "Stripe", req.params.sessionId);
    if (!record) return res.status(404).json({ error: "That Stripe checkout session was not found." });
    const session = await retrieveStripeCheckout(req.params.sessionId);
    if (session.metadata?.orderId !== record.value.orderId || session.amount_total !== amountMinor(record.value.total) || session.currency !== paymentCurrency.toLowerCase()) {
      return res.status(409).json({ error: "The Stripe payment details do not match this order." });
    }
    if (session.payment_status !== "paid") return res.status(402).json({ error: "Stripe has not confirmed this payment yet." });
    const refreshed = await markOrderPaid("Stripe", session.id, record.value.orderId, session.amount_total, session.currency, amountMinor, paymentCurrency);
    if (!refreshed) return res.status(409).json({ error: "Stripe could not confirm the expected order payment." });
    return res.json({ data: { ...receiptFor(refreshed), order: refreshed.value } });
  } catch (error) { return sendError(res, error); }
});

app.get("/api/payments/stripe-intent/:intentId", rateLimit("stripe-verification", 60, 15 * 60 * 1000), async (req, res) => {
  try {
    const ownerId = getAuthenticatedUserId(req, res);
    if (!ownerId) return;
    const record = await getOwnerOrderByPayment(ownerId, "Stripe", req.params.intentId);
    if (!record) return res.status(404).json({ error: "That Stripe payment was not found." });
    const intent = await retrieveStripePaymentIntent(req.params.intentId);
    if (intent.metadata?.orderId !== record.value.orderId || intent.amount_received !== amountMinor(record.value.total) || intent.currency !== paymentCurrency.toLowerCase()) return res.status(409).json({ error: "Stripe payment details do not match this order." });
    if (intent.status !== "succeeded") return res.status(402).json({ error: "Stripe has not confirmed this payment yet." });
    const refreshed = await markOrderPaid("Stripe", intent.id, record.value.orderId, intent.amount_received, intent.currency, amountMinor, paymentCurrency);
    if (!refreshed) return res.status(409).json({ error: "Stripe could not confirm the expected order payment." });
    return res.json({ data: { ...receiptFor(refreshed), order: refreshed.value, requirementsComplete: Boolean(refreshed.value.requirementsComplete) } });
  } catch (error) { return sendError(res, error); }
});

app.post("/api/payments/paypal/capture", rateLimit("paypal-capture", 30, 15 * 60 * 1000), async (req, res) => {
  try {
    const ownerId = getAuthenticatedUserId(req, res);
    if (!ownerId) return;
    const paypalOrderId = z.string().min(1).max(128).parse(req.body?.orderId);
    const record = await getOwnerOrderByPayment(ownerId, "PayPal", paypalOrderId);
    if (!record) return res.status(404).json({ error: "That PayPal checkout was not found." });
    if (record.payment.status === "paid") return res.json({ data: { ...receiptFor(record), order: record.value } });
    const capture = await capturePayPalOrder(paypalOrderId);
    if (capture.status !== "COMPLETED" || capture.orderId !== record.value.orderId || Number(capture.amount) !== record.value.total || capture.currency !== paymentCurrency) {
      return res.status(409).json({ error: "PayPal has not confirmed the expected amount for this order." });
    }
    const refreshed = await markOrderPaid("PayPal", paypalOrderId, record.value.orderId, amountMinor(record.value.total), paymentCurrency.toLowerCase(), amountMinor, paymentCurrency);
    if (!refreshed) return res.status(409).json({ error: "PayPal could not confirm the expected order payment." });
    return res.json({ data: { ...receiptFor(refreshed), order: refreshed.value } });
  } catch (error) { return sendError(res, error); }
});

function validateOrder(order, requireRequirements = true) {
  const domains = order.sites.map((site) => site.domain.toLowerCase());
  if (new Set(domains).size !== domains.length) return { error: "An order cannot contain the same site more than once." };
  const canonicalSites = domains.map((domain) => sitesByDomain.get(domain));
  if (canonicalSites.some((site) => !site)) return { error: "One or more selected sites are no longer available." };
  if (canonicalSites.length === 0 && order.packages.length === 0) return { error: "Choose at least one site or package." };
  if (order.packages.some((item) => !packageNiches.has(item.niche))) return { error: "Choose a supported package niche." };
  if (order.packages.some((item) => !packageCountries.has(item.country))) return { error: "Choose a supported package country." };
  if (requireRequirements && !order.targetUrl.trim()) return { error: "A target URL is required for this order." };
  if (requireRequirements && countAnchorKeys(canonicalSites.length, domains).some((key) => !order.anchors[key]?.trim())) return { error: "Anchor text is required for every selected site." };
  if (requireRequirements && order.packages.length > 0 && !order.anchors.package?.trim()) return { error: "Anchor text is required for the guest posting package." };
  if (requireRequirements && order.articleChoice === "Need writing") {
    if (!order.topic.trim() || !order.primaryKeyword.trim()) return { error: "Article topic and primary keyword are required." };
    if (!["800 words", "1000 words (+$0)", "1500 words (+$15/site)"].includes(order.wordCount ?? "")) return { error: "Choose a supported article length." };
  } else if (requireRequirements) {
    if (order.articleMethod === "text" && !order.articleText.trim()) return { error: "Article text is required." };
    if (order.articleMethod === "link" && !order.articleLink.trim()) return { error: "An article link is required." };
    if (!order.articleMethod) return { error: "Choose how to provide your article." };
  }
  const subtotal = canonicalSites.reduce((sum, site) => sum + site.price, 0) + order.packages.reduce((sum, item) => sum + packageUnitPrice(item.niche, item.country, item.authorityTier, item.trafficTier) * item.quantity, 0);
  const count = canonicalSites.length + order.packages.reduce((sum, item) => sum + item.quantity, 0);
  const articleWriting = order.articleChoice === "Need writing" ? 29 * count : 0;
  const wordExtra = order.articleChoice === "Need writing" && order.wordCount === "1500 words (+$15/site)" ? 15 * count : 0;
  if (Math.round(subtotal * 100) !== Math.round(order.subtotal * 100) || Math.round(articleWriting * 100) !== Math.round(order.articleWriting * 100) || Math.round(wordExtra * 100) !== Math.round(order.wordExtra * 100) || Math.round((subtotal + articleWriting + wordExtra) * 100) !== Math.round(order.total * 100)) {
    return { error: "The order totals do not match the selected services." };
  }
  return { domains, canonicalSites, packages: order.packages.map((item) => ({ ...item, unitPrice: packageUnitPrice(item.niche, item.country, item.authorityTier, item.trafficTier) })) };
}

function receiptFor(record) {
  if (!record) return null;
  return {
    orderId: record.value.orderId,
    email: record.value.email,
    total: record.value.total,
    currency: paymentCurrency,
    paymentProvider: record.payment?.provider,
    paymentStatus: record.payment?.status,
    sites: record.value.sites.map((site) => ({ ...site, recordId: null })),
    packages: record.value.packages ?? [],
    requirementsComplete: Boolean(record.value.requirementsComplete),
  };
}

function countAnchorKeys(siteCount, domains) {
  if (siteCount === 0) return [];
  return siteCount > 1 ? domains : ["single"];
}

app.use((error, _req, res, _next) => {
  if (error?.type === "entity.too.large") {
    return res.status(413).json({ error: "The request is too large." });
  }
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "The request body must contain valid JSON." });
  }
  return sendError(res, error);
});

await initializeStore();
const httpServer = app.listen(port, "0.0.0.0", () => {
  console.log(`Guest Postings API listening on http://localhost:${port}`);
});
httpServer.headersTimeout = 15_000;
httpServer.requestTimeout = 60_000;
httpServer.keepAliveTimeout = 5_000;

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    httpServer.close(() => {
      closeStore().then(() => process.exit(0)).catch((error) => {
        console.error("Failed to close PostgreSQL pool:", error.message);
        process.exit(1);
      });
    });
  });
}
