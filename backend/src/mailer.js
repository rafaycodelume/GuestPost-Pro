import nodemailer from "nodemailer";

export function isEmailConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASSWORD &&
    process.env.SMTP_FROM,
  );
}

export function isAdminNotificationConfigured() {
  return isEmailConfigured() && Boolean(process.env.ADMIN_NOTIFICATION_EMAIL?.trim());
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function getOrderSummary(order) {
  const value = order.value;
  const placements = [
    ...value.sites.map((site) => `${site.domain}${site.category ? ` · ${site.category}` : ""} · $${site.price}`),
    ...(value.packages ?? []).map((item) => `Guest Posting · ${item.niche} · ${item.country ?? "Any Country"} · ${item.authorityTier} · ${item.trafficTier} · ${item.quantity} links · $${(item.unitPrice ?? 0) * item.quantity}`),
  ];
  const currency = process.env.PAYMENT_CURRENCY ?? "USD";
  return {
    value,
    customerName: value.fullName?.trim() || "there",
    orderId: value.orderId,
    placements,
    total: `${value.total} ${currency}`,
    paymentProvider: order.payment?.provider ?? value.payment ?? "Payment provider",
  };
}

function linesHtml(lines) {
  return lines.map((line) => `<li style="margin:0 0 8px">${escapeHtml(line)}</li>`).join("");
}

function orderCardHtml(summary) {
  return `<section style="background:#fffdf7;border:1px solid #e7e8d9;border-radius:12px;padding:16px;margin:20px 0"><p><strong>Order:</strong> ${escapeHtml(summary.orderId)}</p><p><strong>Placements:</strong></p><ul style="padding-left:20px">${linesHtml(summary.placements)}</ul><p><strong>Paid total:</strong> ${escapeHtml(summary.total)}</p><p><strong>Payment method:</strong> ${escapeHtml(summary.paymentProvider)}</p></section>`;
}

function renderEmail(title, content) {
  return `<main style="font-family:Arial,sans-serif;max-width:620px;margin:24px auto;padding:24px;color:#26351f;line-height:1.6"><div style="border-bottom:1px solid #e7e8d9;padding-bottom:14px;color:#4f7d32;font-weight:bold">GuestPost Pro</div><h1 style="font-size:24px;line-height:1.25;color:#26351f;margin:24px 0 12px">${escapeHtml(title)}</h1>${content}<p style="margin-top:28px;color:#59624d">GuestPost Pro</p></main>`;
}

function createTransporter() {
  if (!isEmailConfigured()) {
    throw new Error("Email is not configured. Add SMTP settings to the backend environment.");
  }
  const port = Number(process.env.SMTP_PORT) || 587;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  });
}

export async function sendOrderPlacedCustomerEmail(order) {
  const transporter = createTransporter();
  const summary = getOrderSummary(order);
  const message = "Your payment is confirmed and your campaign brief has been submitted. Our team will review the requirements and begin fulfillment. We will email you when your order is completed.";
  const html = renderEmail("We received your order", `<p>Hi ${escapeHtml(summary.customerName)},</p><p>${escapeHtml(message)}</p>${orderCardHtml(summary)}<p>For order help, use the contact channels on the GuestPost Pro website.</p>`);
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: summary.value.email,
    subject: `Order received · ${summary.orderId} | GuestPost Pro`,
    text: `Hi ${summary.customerName},\n\n${message}\n\nOrder: ${summary.orderId}\nPlacements:\n${summary.placements.map((item) => `• ${item}`).join("\n")}\nPaid total: ${summary.total}\nPayment method: ${summary.paymentProvider}\n\nGuestPost Pro`,
    html,
  });
}

export async function sendAdminOrderNotificationEmail(order) {
  if (!isAdminNotificationConfigured()) {
    throw new Error("Set ADMIN_NOTIFICATION_EMAIL and SMTP settings to enable admin order alerts.");
  }
  const transporter = createTransporter();
  const summary = getOrderSummary(order);
  const value = summary.value;
  const details = [
    ["Customer", value.fullName],
    ["Email", value.email],
    ["WhatsApp / Telegram", value.contact],
    ["Website", value.website],
    ["Brand", value.brand],
    ["Target URL", value.targetUrl],
    ["Article service", `${value.articleChoice ?? ""}${value.articleMethod ? ` · ${value.articleMethod}` : ""}`],
    ["Topic", value.topic],
    ["Primary keyword", value.primaryKeyword],
    ["Secondary keywords", value.secondaryKeywords],
    ["Article length / tone", [value.wordCount, value.tone].filter(Boolean).join(" · ")],
    ["Special instructions", value.instructions],
    ["Article link", value.articleLink],
  ].filter(([, detail]) => detail);
  const anchors = Object.entries(value.anchors ?? {}).map(([site, anchor]) => `${site === "single" ? "Order" : site}: ${anchor}`);
  const detailHtml = details.map(([label, detail]) => `<p style="margin:8px 0"><strong>${escapeHtml(label)}:</strong> ${escapeHtml(detail)}</p>`).join("");
  const anchorsHtml = anchors.length ? `<p><strong>Anchor text:</strong></p><ul style="padding-left:20px">${linesHtml(anchors)}</ul>` : "";
  const articleHtml = value.articleText ? `<p><strong>Customer supplied article:</strong> Article text is available in the order dashboard.</p>` : "";
  const html = renderEmail(`New paid order · ${summary.orderId}`, `<p>A customer has paid and submitted the campaign requirements. The order is ready for fulfillment.</p>${orderCardHtml(summary)}<section style="border:1px solid #e7e8d9;border-radius:12px;padding:16px"><h2 style="font-size:17px;margin-top:0">Customer and campaign details</h2>${detailHtml}${anchorsHtml}${articleHtml}</section><p>Open the admin orders dashboard to review the full brief and update fulfillment status.</p>`);
  const textDetails = details.map(([label, detail]) => `${label}: ${detail}`).join("\n");
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: process.env.ADMIN_NOTIFICATION_EMAIL.trim(),
    replyTo: value.email,
    subject: `New paid order ${summary.orderId} · ${value.fullName || value.email}`,
    text: `A customer has paid and submitted campaign requirements.\n\nOrder: ${summary.orderId}\nCustomer: ${value.fullName}\nEmail: ${value.email}\nWhatsApp / Telegram: ${value.contact}\nWebsite: ${value.website}\nTarget URL: ${value.targetUrl}\nPayment: ${summary.paymentProvider}\nPaid total: ${summary.total}\n\nPlacements:\n${summary.placements.map((item) => `• ${item}`).join("\n")}\n\n${textDetails}\n\nAnchor text:\n${anchors.join("\n")}\n\nCustomer supplied article: ${value.articleText ? "Available in the admin dashboard" : "No"}\n\nOpen the admin orders dashboard to review the full brief.`,
    html,
  });
}

export async function sendOrderCompletionEmail(order, adminMessage) {
  const transporter = createTransporter();
  const summary = getOrderSummary(order);
  const message = adminMessage?.trim() || "Your order has been completed. Thank you for choosing GuestPost Pro.";
  const messageHtml = escapeHtml(message).replace(/\r?\n/g, "<br>");
  const html = renderEmail("Your order is complete", `<p>Hi ${escapeHtml(summary.customerName)},</p><p>${messageHtml}</p>${orderCardHtml(summary)}<p>For questions about the delivered placements, use the contact channels on the GuestPost Pro website.</p>`);
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: summary.value.email,
    subject: `Your GuestPost Pro order ${summary.orderId} is complete`,
    text: `Hi ${summary.customerName},\n\n${message}\n\nOrder: ${summary.orderId}\nPlacements:\n${summary.placements.map((item) => `• ${item}`).join("\n")}\nPaid total: ${summary.total}\nPayment method: ${summary.paymentProvider}\n\nGuestPost Pro`,
    html,
  });
}
