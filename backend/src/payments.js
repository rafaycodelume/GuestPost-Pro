import { createHmac, timingSafeEqual } from "node:crypto";

const currency = (process.env.PAYMENT_CURRENCY ?? "USD").toUpperCase();
if (currency !== "USD") throw new Error("This marketplace is priced in USD. Set PAYMENT_CURRENCY=USD.");

export function getPaymentConfig() {
  const stripeKey = process.env.STRIPE_SECRET_KEY ?? "";
  const stripePublishableKey = process.env.STRIPE_PUBLISHABLE_KEY ?? "";
  const stripeTestMode = stripeKey.startsWith("sk_test_") && stripePublishableKey.startsWith("pk_test_");
  const stripeLiveMode = stripeKey.startsWith("sk_live_") && stripePublishableKey.startsWith("pk_live_");
  const paypalSandbox = process.env.PAYPAL_ENVIRONMENT !== "live";
  const livePaymentsEnabled = process.env.PAYMENTS_LIVE_ENABLED === "true";
  return {
    currency,
    stripe: Boolean(stripeTestMode || (stripeLiveMode && process.env.STRIPE_WEBHOOK_SECRET && livePaymentsEnabled)),
    stripePublishableKey,
    paypal: Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET && (paypalSandbox || livePaymentsEnabled)),
    stripeTestMode,
    paypalSandbox,
  };
}

function frontendUrl() {
  return (process.env.FRONTEND_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

function amountMinor(amount) {
  if (!Number.isFinite(amount) || amount < 0.01) throw new Error("The order total is invalid.");
  if (currency === "JPY") return amount;
  return Math.round(amount * 100);
}

export async function createStripePaymentIntent(order) {
  const secret = process.env.STRIPE_SECRET_KEY;
  const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY ?? "";
  const stripeTestMode = secret?.startsWith("sk_test_") && publishableKey.startsWith("pk_test_");
  if (!secret || !publishableKey || (!process.env.STRIPE_WEBHOOK_SECRET && !stripeTestMode)) throw new Error("Stripe needs matching test keys for testing, or matching live keys plus a webhook secret for live payments.");
  if (secret.startsWith("sk_test_") !== publishableKey.startsWith("pk_test_")) throw new Error("Stripe publishable and secret keys must both use the same test or live mode.");
  if (secret.startsWith("sk_live_") && process.env.PAYMENTS_LIVE_ENABLED !== "true") throw new Error("Live payments are disabled. Set PAYMENTS_LIVE_ENABLED=true only after live setup is ready.");
  const body = new URLSearchParams({
    amount: String(amountMinor(order.value.total)),
    currency: currency.toLowerCase(),
    "payment_method_types[0]": "card",
    "metadata[orderId]": order.value.orderId,
  });
  if (order.value.email) body.set("receipt_email", order.value.email);
  const response = await fetch("https://api.stripe.com/v1/payment_intents", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": `guestpost-${order.value.orderId}` },
    body,
  });
  const result = await response.json();
  if (!response.ok || !result.client_secret || !result.id) {
    console.error("Stripe PaymentIntent creation failed:", result.error?.type ?? response.status);
    throw new Error("Stripe could not start card payment. Check Stripe keys and currency.");
  }
  return { id: result.id, clientSecret: result.client_secret };
}

export async function retrieveStripePaymentIntent(intentId) {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) throw new Error("Stripe is not configured.");
  const response = await fetch(`https://api.stripe.com/v1/payment_intents/${encodeURIComponent(intentId)}`, { headers: { Authorization: `Bearer ${secret}` } });
  const result = await response.json();
  if (!response.ok) throw new Error("Stripe could not verify the payment intent.");
  return result;
}

export async function createStripeCheckout(order) {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret || !process.env.STRIPE_WEBHOOK_SECRET) throw new Error("Stripe needs STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in backend/.env.");
  if (secret.startsWith("sk_live_") && process.env.PAYMENTS_LIVE_ENABLED !== "true") throw new Error("Live payments are disabled. Set PAYMENTS_LIVE_ENABLED=true only after live setup is ready.");
  const body = new URLSearchParams({
    mode: "payment",
    customer_email: order.value.email,
    client_reference_id: order.value.orderId,
    success_url: `${frontendUrl()}/?payment=stripe-success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${frontendUrl()}/?payment=cancelled`,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": currency.toLowerCase(),
    "line_items[0][price_data][unit_amount]": String(amountMinor(order.value.total)),
    "line_items[0][price_data][product_data][name]": `Guest Postings order ${order.value.orderId}`,
    "line_items[0][price_data][product_data][description]": order.value.sites.map((site) => site.domain).join(", ").slice(0, 500),
    "metadata[orderId]": order.value.orderId,
  });
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Idempotency-Key": `guestpost-${order.value.orderId}`,
    },
    body,
  });
  const result = await response.json();
  if (!response.ok || !result.url || !result.id) {
    console.error("Stripe checkout creation failed:", result.error?.type ?? response.status);
    throw new Error("Stripe could not start checkout. Check the Stripe key and currency configuration.");
  }
  return { id: result.id, url: result.url };
}

export function verifyStripeWebhook(signatureHeader, rawBody) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !signatureHeader || !Buffer.isBuffer(rawBody)) return null;
  const parts = signatureHeader.split(",").map((part) => part.split("=", 2));
  const timestamp = parts.find(([key]) => key === "t")?.[1];
  const signatures = parts.filter(([key]) => key === "v1").map(([, value]) => value);
  if (!timestamp || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300 || signatures.length === 0) return null;
  const expected = createHmac("sha256", secret).update(`${timestamp}.`).update(rawBody).digest();
  const valid = signatures.some((signature) => {
    try {
      const supplied = Buffer.from(signature, "hex");
      return supplied.length === expected.length && timingSafeEqual(supplied, expected);
    } catch {
      return false;
    }
  });
  if (!valid) return null;
  try { return JSON.parse(rawBody.toString("utf8")); } catch { return null; }
}

function paypalBase() {
  return process.env.PAYPAL_ENVIRONMENT === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}

async function paypalAccessToken() {
  const id = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!id || !secret) throw new Error("PayPal is not configured. Add its credentials to backend/.env.");
  if (process.env.PAYPAL_ENVIRONMENT === "live" && process.env.PAYMENTS_LIVE_ENABLED !== "true") throw new Error("Live payments are disabled. Set PAYMENTS_LIVE_ENABLED=true only after live setup is ready.");
  const response = await fetch(`${paypalBase()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) {
    console.error("PayPal token request failed:", result.error ?? response.status);
    throw new Error("PayPal authentication failed. Check the credentials and environment setting.");
  }
  return result.access_token;
}

export async function createPayPalCheckout(order) {
  const accessToken = await paypalAccessToken();
  const response = await fetch(`${paypalBase()}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "PayPal-Request-Id": `guestpost-${order.value.orderId}`,
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [{
        reference_id: order.value.orderId,
        custom_id: order.value.orderId,
        description: `Guest Postings order ${order.value.orderId}`,
        amount: { currency_code: currency, value: order.value.total.toFixed(2) },
      }],
      application_context: {
        brand_name: "Guest Postings",
        user_action: "PAY_NOW",
        return_url: `${frontendUrl()}/?payment=paypal-return&order=${encodeURIComponent(order.value.orderId)}`,
        cancel_url: `${frontendUrl()}/?payment=cancelled&order=${encodeURIComponent(order.value.orderId)}`,
      },
    }),
  });
  const result = await response.json();
  const approval = result.links?.find((link) => link.rel === "approve")?.href;
  if (!response.ok || !result.id || !approval) {
    console.error("PayPal order creation failed:", result.name ?? response.status);
    throw new Error("PayPal could not start checkout. Check the credentials and currency configuration.");
  }
  return { id: result.id, url: approval };
}

export async function capturePayPalOrder(paypalOrderId) {
  const accessToken = await paypalAccessToken();
  const response = await fetch(`${paypalBase()}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "PayPal-Request-Id": `capture-${paypalOrderId}`,
    },
  });
  const result = await response.json();
  if (!response.ok) {
    console.error("PayPal capture failed:", result.name ?? response.status);
    throw new Error("PayPal could not capture this payment. Please contact support or try again.");
  }
  const capture = result.purchase_units?.[0]?.payments?.captures?.[0];
  return {
    status: result.status,
    orderId: result.purchase_units?.[0]?.custom_id,
    amount: capture?.amount?.value,
    currency: capture?.amount?.currency_code,
    captureId: capture?.id,
  };
}

export async function retrieveStripeCheckout(sessionId) {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) throw new Error("Stripe is not configured.");
  const response = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });
  const result = await response.json();
  if (!response.ok) throw new Error("Stripe could not verify the checkout session.");
  return result;
}

export { currency as paymentCurrency, amountMinor };
