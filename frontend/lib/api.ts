import { SHOW_PUBLISHER_SITES } from "./catalog-visibility";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api").replace(/\/$/, "");
const CUSTOMER_TOKEN_KEY = "guestpost-pro.user-token";

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

export function getStoredCustomerToken() {
  if (typeof window === "undefined") return null;
  const stored = window.localStorage.getItem(CUSTOMER_TOKEN_KEY);
  if (stored) return stored;
  const legacy = window.sessionStorage.getItem(CUSTOMER_TOKEN_KEY);
  if (legacy) {
    window.localStorage.setItem(CUSTOMER_TOKEN_KEY, legacy);
    window.sessionStorage.removeItem(CUSTOMER_TOKEN_KEY);
  }
  return legacy;
}

export function setStoredCustomerToken(token: string) {
  window.localStorage.setItem(CUSTOMER_TOKEN_KEY, token);
  window.sessionStorage.removeItem(CUSTOMER_TOKEN_KEY);
}

export function clearStoredCustomerToken() {
  window.localStorage.removeItem(CUSTOMER_TOKEN_KEY);
  window.sessionStorage.removeItem(CUSTOMER_TOKEN_KEY);
}

function getSessionId() {
  const existing = localStorage.getItem("guestpost-pro.session");
  if (existing) return existing;
  const sessionId = crypto.randomUUID();
  localStorage.setItem("guestpost-pro.session", sessionId);
  return sessionId;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const userToken = getStoredCustomerToken();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...init,
      signal: init?.signal ?? controller.signal,
      headers: { "content-type": "application/json", "x-session-id": getSessionId(), ...(userToken ? { authorization: `Bearer ${userToken}` } : {}), ...init?.headers },
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new ApiError(result.error ?? `Request failed (${response.status})`, response.status);
    }
    return result.data as T;
  } catch (reason) {
    if (controller.signal.aborted) throw new Error("The server took too long to respond. Please try again.");
    throw reason;
  } finally {
    clearTimeout(timeout);
  }
}

export type Site = {
  domain: string;
  category: string;
  categories?: string[];
  country?: string;
  countryCode?: string;
  da: number;
  dr: number;
  drEstimated?: boolean;
  drVerified?: boolean;
  drCheckedAt?: string;
  traffic: number;
  trafficSource?: string;
  trafficPeriod?: string;
  trafficProvider?: string;
  audienceCountry?: string;
  audiencePeriod?: string;
  audienceSource?: string;
  audienceProvider?: string;
  audienceScope?: string;
  turnaround: string;
  linkType?: 'DoFollow' | 'No-Follow';
  price: number;
  featured: number;
};

export function listSites() {
  if (!SHOW_PUBLISHER_SITES) return Promise.resolve([] as Site[]);
  return request<Site[]>("/sites");
}

export type CustomerAccount = { id: string; email: string; fullName: string; emailVerified: boolean };

export type ContactInquiry = { id: string; name: string; subject: string; email: string; message: string; notificationEmailSentAt?: string | null; notificationEmailError?: string; createdAt: string };

export type BlogPost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  tags: string[];
  focusKeyword: string;
  author: string;
  coverImage: string;
  coverAlt: string;
  coverTitle: string;
  coverCaption: string;
  metaTitle: string;
  metaDescription: string;
  status: "draft" | "published";
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};

export type BlogPostInput = Omit<BlogPost, "id" | "createdAt" | "updatedAt" | "publishedAt">;

export function listPublishedBlogs() {
  return request<{ posts: BlogPost[] }>("/blogs");
}

export function getPublishedBlog(slug: string) {
  return request<{ post: BlogPost }>(`/blogs/${encodeURIComponent(slug)}`);
}

export function submitContactInquiry(value: { name: string; subject: string; email: string; message: string; company?: string }) {
  return request<{ submitted: boolean; inquiryId?: string; adminEmailConfigured?: boolean; adminEmailSent?: boolean; adminEmailError?: string }>("/contact/inquiries", { method: "POST", body: JSON.stringify(value) });
}

export function registerCustomer(fullName: string, email: string, password: string, returnTo?: "checkout") {
  return request<{ message: string }>("/auth/register", { method: "POST", body: JSON.stringify({ fullName, email, password, returnTo }) });
}

export function loginCustomer(email: string, password: string) {
  return request<{ token: string; expiresIn: number; user: CustomerAccount }>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
}

export function resendCustomerVerification(email: string) {
  return request<{ message: string }>("/auth/resend-verification", { method: "POST", body: JSON.stringify({ email }) });
}

export function requestCustomerPasswordReset(email: string) {
  return request<{ message: string }>("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
}

export function resetCustomerPassword(token: string, password: string) {
  return request<{ message: string }>("/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) });
}

export function verifyCustomerEmail(token: string) {
  return request<{ token: string; expiresIn: number; user: CustomerAccount; message: string }>("/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) });
}

export function getCustomerAccount() {
  return request<{ user: CustomerAccount }>("/auth/me");
}

export function listCustomerOrders() {
  return request<{ orders: AdminOrder[] }>("/account/orders");
}

export function listSelections() {
  return request<{ records: Array<{ id: string; value: Record<string, unknown> }> }>("/selections");
}

export function createSelection(site: Omit<Site, "featured">) {
  return request<{ id: string }>("/selections", {
    method: "POST",
    headers: { "idempotency-key": `selected-${site.domain}` },
    body: JSON.stringify({ site }),
  });
}

export function deleteSelection(id: string) {
  return request<{ id: string }>(`/selections/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export type PaymentConfig = { currency: string; stripe: boolean; stripePublishableKey?: string; paypal: boolean; stripeTestMode: boolean; paypalSandbox: boolean };
export type PaymentReceipt = {
  orderId: string;
  email: string;
  total: number;
  currency: string;
  paymentProvider: "Stripe" | "PayPal";
  paymentStatus: "pending" | "paid" | "failed";
  sites: Array<Pick<Site, "domain" | "price" | "category"> & { recordId: null }>;
  packages?: Array<{ id: string; niche: string; country?: string; authorityTier: string; trafficTier: string; quantity: number; unitPrice: number }>;
  requirementsComplete?: boolean;
  emailNotifications?: { customerSent: boolean; adminSent: boolean; customerPending?: boolean; adminPending?: boolean; customerConfigured: boolean; adminConfigured: boolean };
};

export function getPaymentConfig() {
  return request<PaymentConfig>("/payments/config");
}

export function beginCheckout(value: Record<string, unknown>, idempotencyKey: string) {
  return request<{ url?: string; clientSecret?: string; orderId: string }>("/payments/checkout", {
    method: "POST",
    headers: { "idempotency-key": idempotencyKey },
    body: JSON.stringify(value),
  });
}

export function getOrder(orderId: string) {
  return request<PaymentReceipt & { order: Record<string, unknown>; requirementsComplete: boolean; paymentReference?: string | null }>(`/orders/${encodeURIComponent(orderId)}`);
}

export function submitRequirements(orderId: string, value: Record<string, unknown>) {
  return request<PaymentReceipt & { order: Record<string, unknown>; requirementsComplete: boolean }>(`/orders/${encodeURIComponent(orderId)}/requirements`, { method: "POST", body: JSON.stringify(value) });
}

export function confirmStripeIntent(intentId: string) {
  return request<PaymentReceipt & { order: Record<string, unknown>; requirementsComplete: boolean }>(`/payments/stripe-intent/${encodeURIComponent(intentId)}`);
}

export function confirmStripePayment(sessionId: string) {
  return request<PaymentReceipt>(`/payments/stripe/${encodeURIComponent(sessionId)}`);
}

export function capturePayPalPayment(orderId: string) {
  return request<PaymentReceipt>("/payments/paypal/capture", {
    method: "POST",
    body: JSON.stringify({ orderId }),
  });
}

export type AdminStatus = "pending" | "in_progress" | "completed" | "cancelled";
export type AdminDashboardPeriod = "day" | "month" | "year";
export type AdminDashboardData = {
  period: AdminDashboardPeriod;
  summary: {
    usersTotal: number;
    verifiedUsers: number;
    pendingVerifications: number;
    ordersTotal: number;
    paidOrders: number;
    totalRevenue: number;
    pendingOrders: number;
    inProgressOrders: number;
    completedOrders: number;
    cancelledOrders: number;
  };
  periods: Array<{
    bucket: string;
    signups: number;
    verifiedSignups: number;
    orders: number;
    paidOrders: number;
    revenue: number;
    pendingOrders: number;
    inProgressOrders: number;
    completedOrders: number;
    cancelledOrders: number;
  }>;
};
export type AdminOrderDetails = {
  orderId: string;
  fullName: string;
  email: string;
  contact?: string;
  whatsapp?: string;
  telegram?: string;
  phone?: string;
  website: string;
  brand?: string;
  sites: Array<{ domain: string; price: number; category: string }>;
  packages?: Array<{ id: string; niche: string; country?: string; authorityTier: string; trafficTier: string; quantity: number; unitPrice: number }>;
  subtotal: number;
  articleWriting: number;
  wordExtra: number;
  total: number;
  articleChoice: string;
  articleMethod?: string | null;
  topic?: string;
  primaryKeyword?: string;
  secondaryKeywords?: string;
  targetUrl?: string;
  anchors?: Record<string, string>;
  wordCount?: string | null;
  tone?: string | null;
  instructions?: string;
  articleText?: string;
  articleLink?: string;
  customerOrderEmailSentAt?: string;
  adminOrderNotificationSentAt?: string;
  requirementsComplete?: boolean;
};
export type AdminOrder = {
  id: string;
  order: AdminOrderDetails;
  payment: { provider: string; status: string; reference?: string | null; paidAt?: string };
  status: AdminStatus;
  message: string;
  createdAt: string;
  completedAt: string | null;
  completionEmailSentAt: string | null;
  completionLinks: string[];
};

function adminRequest<T>(path: string, token: string, init?: RequestInit) {
  return request<T>(path, {
    ...init,
    headers: { ...init?.headers, authorization: `Bearer ${token}` },
  });
}

export function adminLogin(password: string) {
  return request<{ token: string; expiresIn: number }>("/admin/login", {
    method: "POST",
    body: JSON.stringify({ password }),
  });
}

export function adminBlogLogin(password: string) {
  return request<{ token: string; expiresIn: number }>("/admin/blog-login", {
    method: "POST",
    body: JSON.stringify({ password }),
  });
}

export function adminListOrders(token: string, status: AdminStatus | "all" = "all") {
  return adminRequest<{ orders: AdminOrder[]; emailConfigured: boolean; orderNotificationConfigured: boolean }>(`/admin/orders?status=${status}`, token);
}

export function adminDashboard(token: string, period: AdminDashboardPeriod) {
  return adminRequest<AdminDashboardData>(`/admin/dashboard?period=${period}`, token);
}

export function adminListContactInquiries(token: string) {
  return adminRequest<{ inquiries: ContactInquiry[] }>("/admin/contact-inquiries", token);
}

export function adminListBlogs(token: string) {
  return adminRequest<{ posts: BlogPost[] }>("/admin/blogs", token);
}

export function adminSaveBlog(token: string, input: BlogPostInput, id?: string) {
  return adminRequest<{ post: BlogPost }>(id ? `/admin/blogs/${encodeURIComponent(id)}` : "/admin/blogs", token, {
    method: id ? "PATCH" : "POST",
    body: JSON.stringify(input),
  });
}

export function adminDeleteBlog(token: string, id: string) {
  return adminRequest<{ deleted: boolean }>(`/admin/blogs/${encodeURIComponent(id)}`, token, { method: "DELETE" });
}

export async function adminUploadBlogImage(token: string, file: File) {
  const result = await adminRequest<{ image: { url: string; fileName: string; size: number } }>("/admin/blog-media", token, {
    method: "POST",
    headers: { "content-type": file.type },
    body: file,
  });
  return { ...result, image: { ...result.image, url: new URL(result.image.url, API_URL).toString() } };
}

export function adminUpdateOrder(token: string, id: string, status: AdminStatus, message: string, links: string[]) {
  return adminRequest<{ order: AdminOrder; emailConfigured: boolean }>(`/admin/orders/${encodeURIComponent(id)}`, token, {
    method: "PATCH",
    body: JSON.stringify({ status, message, links }),
  });
}

export function adminSendCompletionEmail(token: string, id: string, message: string, links: string[]) {
  return adminRequest<{ order: AdminOrder; emailConfigured: boolean }>(`/admin/orders/${encodeURIComponent(id)}/email`, token, {
    method: "POST",
    body: JSON.stringify({ message, links }),
  });
}

export function adminSendOrderNotificationEmail(token: string, id: string) {
  return adminRequest<{ order: AdminOrder; orderNotificationConfigured: boolean }>(`/admin/orders/${encodeURIComponent(id)}/notification-email`, token, {
    method: "POST",
  });
}
