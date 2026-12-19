import nodemailer from "nodemailer";

const BRAND_GREEN = "#4f7d32";
const INK = "#26351f";
const MUTED = "#59624d";
const BORDER = "#e7e8d9";
const WARM = "#fff8e8";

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

function siteUrl(path) {
  try {
    const url = new URL(process.env.FRONTEND_URL);
    if (!['http:', 'https:'].includes(url.protocol)) return "";
    const [pathname, search = ""] = path.split("?", 2);
    url.pathname = `${url.pathname.replace(/\/$/, "")}${pathname}`;
    url.search = search ? `?${search}` : "";
    url.hash = "";
    return url.toString();
  } catch {
    return "";
  }
}

export function isAccountVerificationEmailConfigured() {
  return isEmailConfigured() && Boolean(siteUrl("/verify-email"));
}

export async function sendAccountVerificationEmail(user, token, returnTo) {
  const next = returnTo === "checkout" ? "&returnTo=checkout" : "";
  const verificationUrl = siteUrl(`/verify-email?token=${encodeURIComponent(token)}${next}`);
  if (!verificationUrl) throw new Error("FRONTEND_URL must be a valid URL to send account verification.");
  const transporter = createTransporter();
  const displayName = user.fullName?.trim() || "there";
  const html = renderEmail({
    title: "Verify your email address",
    preheader: "Confirm your email to access your Guest Postings account",
    label: "ACCOUNT VERIFICATION",
    footerTitle: "Guest Postings · Account security",
    footerText: "You received this message because someone requested a Guest Postings account using this email address.",
    content: `<p style="margin:0 0 12px;color:${INK};font-size:15px;line-height:23px">Hi ${escapeHtml(displayName)},</p><p style="margin:0;color:${MUTED};font-size:14px;line-height:22px">Verify your email address to finish creating your Guest Postings account. This link expires in 30 minutes.</p>${buttonHtml("Verify email address", verificationUrl)}<p style="margin:18px 0 0;color:${MUTED};font-size:12px;line-height:19px">If you did not request an account, you can ignore this email.</p>`,
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: user.email,
    subject: "Verify your Guest Postings account",
    text: `Hi ${displayName},\n\nVerify your email address to finish creating your Guest Postings account. This link expires in 30 minutes.\n\n${verificationUrl}\n\nIf you did not request an account, you can ignore this email.`,
    html,
  });
}

export async function sendPasswordResetEmail(user, token) {
  const resetUrl = siteUrl(`/reset-password?token=${encodeURIComponent(token)}`);
  if (!resetUrl) throw new Error("FRONTEND_URL must be a valid URL to send a password reset email.");
  const transporter = createTransporter();
  const displayName = user.fullName?.trim() || "there";
  const html = renderEmail({
    title: "Reset your password",
    preheader: "Use this secure link to choose a new Guest Postings password",
    label: "ACCOUNT SECURITY",
    footerTitle: "Guest Postings · Account security",
    footerText: "You received this message because a password reset was requested for your account.",
    content: `<p style="margin:0 0 12px;color:${INK};font-size:15px;line-height:23px">Hi ${escapeHtml(displayName)},</p><p style="margin:0;color:${MUTED};font-size:14px;line-height:22px">Use the button below to choose a new password. This link expires in 1 hour and can only be used once.</p>${buttonHtml("Reset password", resetUrl)}<p style="margin:18px 0 0;color:${MUTED};font-size:12px;line-height:19px">If you did not request this, you can ignore this email. Your password will not change.</p>`,
  });
  await transporter.sendMail({ from: process.env.SMTP_FROM, to: user.email, subject: "Reset your Guest Postings password", text: `Hi ${displayName},\n\nUse this link to choose a new Guest Postings password. It expires in 1 hour and can only be used once.\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`, html });
}

function getOrderSummary(order) {
  const value = order.value;
  const placements = [
    ...value.sites.map((site) => `${site.domain}${site.category ? ` · ${site.category}` : ""} · $${site.price}`),
    ...(value.packages ?? []).map((item) => `Guest Posting · ${item.niche} · ${item.country ?? "Any Country"} · ${item.authorityTier} · ${item.trafficTier} · ${item.quantity} links · $${(item.unitPrice ?? 0) * item.quantity}`),
  ];
  return {
    value,
    customerName: value.fullName?.trim() || "there",
    orderId: value.orderId,
    placements,
    total: `${value.total} ${process.env.PAYMENT_CURRENCY ?? "USD"}`,
    paymentProvider: order.payment?.provider ?? value.payment ?? "Payment provider",
  };
}

function buttonHtml(label, href) {
  if (!href) return "";
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0 8px"><tr><td bgcolor="${BRAND_GREEN}" style="border-radius:8px"><a href="${escapeHtml(href)}" style="display:inline-block;padding:13px 20px;color:#ffffff;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:bold;border-radius:8px">${escapeHtml(label)}</a></td></tr></table>`;
}

function summaryRowsHtml(summary) {
  return [
    ["Order number", summary.orderId],
    ["Payment method", summary.paymentProvider],
  ].map(([label, value]) => `<tr><td style="padding:9px 0;color:${MUTED};font-size:13px;border-bottom:1px solid ${BORDER}">${escapeHtml(label)}</td><td align="right" style="padding:9px 0;color:${INK};font-size:13px;font-weight:bold;border-bottom:1px solid ${BORDER}">${escapeHtml(value)}</td></tr>`).join("");
}

function orderSummaryHtml(summary) {
  const placementRows = summary.placements.map((placement) => `<tr><td style="padding:10px 0;color:${INK};font-size:13px;line-height:19px;border-bottom:1px solid ${BORDER}">${escapeHtml(placement)}</td></tr>`).join("");
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:22px 0;border:1px solid ${BORDER};border-radius:12px;background:#ffffff"><tr><td style="padding:16px 18px 8px"><p style="margin:0 0 8px;color:${MUTED};font-size:11px;font-weight:bold;letter-spacing:1px;text-transform:uppercase">Order summary</p><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${summaryRowsHtml(summary)}${placementRows}<tr><td style="padding:13px 0 4px;color:${INK};font-size:14px;font-weight:bold">Paid total</td><td align="right" style="padding:13px 0 4px;color:${BRAND_GREEN};font-size:17px;font-weight:bold">${escapeHtml(summary.total)}</td></tr></table></td></tr></table>`;
}

function detailsTableHtml(rows) {
  const renderedRows = rows.filter(([, value]) => value).map(([label, value]) => `<tr><td valign="top" width="34%" style="padding:9px 10px 9px 0;color:${MUTED};font-size:12px;line-height:18px;border-bottom:1px solid ${BORDER}">${escapeHtml(label)}</td><td valign="top" style="padding:9px 0;color:${INK};font-size:13px;line-height:19px;border-bottom:1px solid ${BORDER};word-break:break-word">${escapeHtml(value)}</td></tr>`).join("");
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${renderedRows}</table>`;
}

function sectionHtml(title, content) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 0;border:1px solid ${BORDER};border-radius:12px;background:#ffffff"><tr><td style="padding:16px 18px"><h2 style="margin:0 0 8px;color:${INK};font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:21px">${escapeHtml(title)}</h2>${content}</td></tr></table>`;
}

function completionFilesHtml(links = []) {
  const items = links.filter((link) => {
    try { return ["http:", "https:"].includes(new URL(link).protocol); } catch { return false; }
  });
  if (!items.length) return "";
  const rows = items.map((link, index) => {
    const parsed = new URL(link);
    const isSheet = parsed.hostname === "docs.google.com" && parsed.pathname.startsWith("/spreadsheets/");
    const isDrive = parsed.hostname === "drive.google.com";
    const label = isSheet ? `Google Sheet ${index + 1}` : isDrive ? `Google Drive file ${index + 1}` : `Shared file ${index + 1}`;
    const action = isSheet ? "Open Google Sheet" : isDrive ? "Open Google Drive file" : "Open shared file";
    return `<tr><td style="padding:12px 14px;border:1px solid #d9e8ce;border-radius:10px;background:#ffffff"><p style="margin:0 0 5px;color:${INK};font-size:13px;font-weight:bold">${escapeHtml(label)}</p><a href="${escapeHtml(link)}" style="color:${BRAND_GREEN};font-size:13px;font-weight:bold;line-height:20px;text-decoration:underline">${escapeHtml(action)} →</a><p style="margin:6px 0 0;color:${MUTED};font-size:10px;line-height:15px;word-break:break-all">${escapeHtml(link)}</p></td></tr><tr><td height="8" style="height:8px;font-size:0;line-height:0">&nbsp;</td></tr>`;
  }).join("");
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 0;border:1px solid #cde4be;border-radius:12px;background:#f2f8ed"><tr><td style="padding:16px"><p style="margin:0 0 4px;color:#315b20;font-size:11px;font-weight:bold;letter-spacing:.8px;text-transform:uppercase">Your files &amp; links</p><p style="margin:0 0 12px;color:${MUTED};font-size:12px;line-height:18px">Open the files shared for your order below.</p><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${rows}</table></td></tr></table>`;
}

function completionFilesText(links = []) {
  return links.filter((link) => {
    try { return ["http:", "https:"].includes(new URL(link).protocol); } catch { return false; }
  }).map((link, index) => {
    const parsed = new URL(link);
    const isSheet = parsed.hostname === "docs.google.com" && parsed.pathname.startsWith("/spreadsheets/");
    const label = isSheet ? `Google Sheet ${index + 1}` : parsed.hostname === "drive.google.com" ? `Google Drive file ${index + 1}` : `Shared file ${index + 1}`;
    return `${label}: ${link}`;
  });
}

function renderEmail({ title, preheader, content, label = "ORDER UPDATE", footerTitle = "Guest Postings · Marketplace order notification", footerText = "You're receiving this email because it relates to a Guest Postings order." }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(title)}</title></head><body style="margin:0;padding:0;background:#f4f6f2;color:${INK};font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%"><div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all">${escapeHtml(preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f4f6f2"><tr><td align="center" style="padding:28px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px"><tr><td style="padding:0 4px 14px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="color:${INK};font-family:Arial,Helvetica,sans-serif;font-size:17px;font-weight:bold;letter-spacing:-.3px">Guest <span style="color:${BRAND_GREEN}">Postings</span><span style="color:#f5b52e"> ●</span></td><td align="right" style="color:#78816f;font-size:11px;letter-spacing:.5px;text-transform:uppercase">${escapeHtml(label)}</td></tr></table></td></tr><tr><td style="padding:30px 28px 28px;border:1px solid ${BORDER};border-radius:16px;background:#ffffff"><h1 style="margin:0 0 12px;color:${INK};font-family:Arial,Helvetica,sans-serif;font-size:25px;line-height:32px;letter-spacing:-.5px">${escapeHtml(title)}</h1>${content}</td></tr><tr><td style="padding:18px 8px 0;color:#78816f;font-size:11px;line-height:17px;text-align:center">${escapeHtml(footerTitle)}<br>${escapeHtml(footerText)}</td></tr></table></td></tr></table></body></html>`;
}

export async function sendOrderPlacedCustomerEmail(order) {
  const transporter = createTransporter();
  const summary = getOrderSummary(order);
  const message = "Your payment is confirmed and your campaign brief has been submitted. Our team will review the requirements and begin fulfillment. We will email you when your order is completed.";
  const contactUrl = siteUrl("/contact");
  const html = renderEmail({
    title: "We've received your order",
    preheader: `Payment confirmed · Order ${summary.orderId}`,
    content: `<p style="margin:0 0 12px;color:${INK};font-size:15px;line-height:23px">Hi ${escapeHtml(summary.customerName)},</p><p style="margin:0;color:${MUTED};font-size:14px;line-height:22px">${escapeHtml(message)}</p><table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0 0"><tr><td style="padding:7px 10px;border-radius:999px;background:#edf6e7;color:#315b20;font-size:11px;font-weight:bold;letter-spacing:.5px">PAYMENT CONFIRMED</td></tr></table>${orderSummaryHtml(summary)}<p style="margin:0;color:${MUTED};font-size:13px;line-height:20px">Need help with this order? ${contactUrl ? `<a href="${escapeHtml(contactUrl)}" style="color:${BRAND_GREEN};font-weight:bold">Contact support</a>.` : "Visit the Guest Postings website and open Contact."}</p>`,
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: summary.value.email,
    subject: `Order received · ${summary.orderId} | Guest Postings`,
    text: `Hi ${summary.customerName},\n\n${message}\n\nPayment confirmed\nOrder: ${summary.orderId}\nPlacements:\n${summary.placements.map((item) => `- ${item}`).join("\n")}\nPaid total: ${summary.total}\nPayment method: ${summary.paymentProvider}\n\nGuest Postings`,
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
  const customerRows = [
    ["Name", value.fullName],
    ["Email", value.email],
    ["WhatsApp / Telegram", value.contact],
    ["Website", value.website],
    ["Brand", value.brand],
  ];
  const briefRows = [
    ["Target URL", value.targetUrl],
    ["Article service", `${value.articleChoice ?? ""}${value.articleMethod ? ` · ${value.articleMethod}` : ""}`],
    ["Topic", value.topic],
    ["Primary keyword", value.primaryKeyword],
    ["Secondary keywords", value.secondaryKeywords],
    ["Article length / tone", [value.wordCount, value.tone].filter(Boolean).join(" · ")],
    ["Special instructions", value.instructions],
    ["Article link", value.articleLink],
    ["Customer supplied article", value.articleText ? "Article text is available in the order dashboard." : "No"],
  ];
  const anchors = Object.entries(value.anchors ?? {}).map(([site, anchor]) => `${site === "single" ? "Order" : site}: ${anchor}`);
  const anchorHtml = anchors.length ? `<p style="margin:12px 0 4px;color:${MUTED};font-size:12px;font-weight:bold">Anchor text</p>${detailsTableHtml(anchors.map((anchor, index) => [`Link ${index + 1}`, anchor]))}` : "";
  const dashboardUrl = siteUrl("/dashboard");
  const html = renderEmail({
    title: "A new order is ready",
    preheader: `Paid order ${summary.orderId} · ${value.fullName || value.email}`,
    content: `<p style="margin:0;color:${MUTED};font-size:14px;line-height:22px">Payment is confirmed and the customer has submitted the campaign brief. Review the details and update fulfillment in the admin dashboard.</p><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0 0;background:${WARM};border-radius:12px"><tr><td style="padding:15px 17px"><p style="margin:0;color:${MUTED};font-size:11px;font-weight:bold;letter-spacing:.8px;text-transform:uppercase">Order ${escapeHtml(summary.orderId)}</p><p style="margin:5px 0 0;color:${INK};font-size:20px;font-weight:bold">${escapeHtml(summary.total)} <span style="color:${MUTED};font-size:12px;font-weight:normal">· ${escapeHtml(summary.paymentProvider)}</span></p></td></tr></table>${sectionHtml("Customer", detailsTableHtml(customerRows))}${sectionHtml("Placements", detailsTableHtml(summary.placements.map((item, index) => [`Placement ${index + 1}`, item])))}${sectionHtml("Campaign brief", `${detailsTableHtml(briefRows)}${anchorHtml}`)}${buttonHtml("Open order dashboard", dashboardUrl)}`,
  });
  const textDetails = [...customerRows, ...briefRows].filter(([, detail]) => detail).map(([label, detail]) => `${label}: ${detail}`).join("\n");
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: process.env.ADMIN_NOTIFICATION_EMAIL.trim(),
    replyTo: value.email,
    subject: `New paid order ${summary.orderId} · ${value.fullName || value.email}`,
    text: `Payment is confirmed and the customer submitted the campaign brief.\n\nOrder: ${summary.orderId}\nPaid total: ${summary.total}\nPayment: ${summary.paymentProvider}\n\nPlacements:\n${summary.placements.map((item) => `- ${item}`).join("\n")}\n\n${textDetails}\n\nAnchor text:\n${anchors.join("\n")}\n\nOpen the admin orders dashboard${dashboardUrl ? `: ${dashboardUrl}` : " to review the full brief."}`,
    html,
  });
}

export async function sendAdminContactInquiryEmail(inquiry) {
  if (!isAdminNotificationConfigured()) {
    throw new Error("Set ADMIN_NOTIFICATION_EMAIL and SMTP settings to enable contact inquiry alerts.");
  }
  const transporter = createTransporter();
  const dashboardUrl = siteUrl("/dashboard");
  const htmlMessage = escapeHtml(inquiry.message).replace(/\r?\n/g, "<br>");
  const html = renderEmail({
    title: "New website contact message",
    preheader: `${inquiry.subject} · from ${inquiry.name}`,
    label: "CONTACT INQUIRY",
    footerTitle: "Guest Postings · Contact inbox",
    footerText: "A visitor sent this message through the Guest Postings website contact widget.",
    content: `<p style="margin:0 0 14px;color:${MUTED};font-size:14px;line-height:22px">A new message is waiting in your contact inbox.</p>${sectionHtml("Contact details", detailsTableHtml([["Name", inquiry.name], ["Email", inquiry.email], ["Subject", inquiry.subject], ["Received", inquiry.createdAt]]))}<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 0;border:1px solid ${BORDER};border-radius:12px;background:#ffffff"><tr><td style="padding:16px 18px"><h2 style="margin:0 0 8px;color:${INK};font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:21px">Message</h2><p style="margin:0;color:${MUTED};font-size:14px;line-height:22px;white-space:pre-wrap">${htmlMessage}</p></td></tr></table>${buttonHtml("Open contact inbox", dashboardUrl)}`,
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: process.env.ADMIN_NOTIFICATION_EMAIL.trim(),
    replyTo: inquiry.email,
    subject: `Website contact · ${inquiry.subject}`,
    text: `A new website contact message was submitted.\n\nName: ${inquiry.name}\nEmail: ${inquiry.email}\nSubject: ${inquiry.subject}\nReceived: ${inquiry.createdAt}\n\nMessage:\n${inquiry.message}\n\nOpen the contact inbox${dashboardUrl ? `: ${dashboardUrl}` : " in your admin dashboard."}`,
    html,
  });
}

export async function sendOrderCompletionEmail(order, adminMessage) {
  const transporter = createTransporter();
  const summary = getOrderSummary(order);
  const message = adminMessage?.trim() || "Your order has been completed. Thank you for choosing Guest Postings.";
  const contactUrl = siteUrl("/contact");
  const messageHtml = escapeHtml(message).replace(/\r?\n/g, "<br>");
  const filesHtml = completionFilesHtml(order.completionLinks);
  const filesText = completionFilesText(order.completionLinks);
  const html = renderEmail({
    title: "Your order is complete",
    preheader: `Order ${summary.orderId} has been completed`,
    content: `<p style="margin:0 0 12px;color:${INK};font-size:15px;line-height:23px">Hi ${escapeHtml(summary.customerName)},</p><p style="margin:0;color:${MUTED};font-size:14px;line-height:22px">${messageHtml}</p>${filesHtml}<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0 0"><tr><td style="padding:7px 10px;border-radius:999px;background:#edf6e7;color:#315b20;font-size:11px;font-weight:bold;letter-spacing:.5px">ORDER COMPLETED</td></tr></table>${orderSummaryHtml(summary)}<p style="margin:0;color:${MUTED};font-size:13px;line-height:20px">For questions about the delivered placements, ${contactUrl ? `<a href="${escapeHtml(contactUrl)}" style="color:${BRAND_GREEN};font-weight:bold">contact support</a>.` : "visit the Guest Postings website and open Contact."}</p>`,
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: summary.value.email,
    subject: `Your Guest Postings order ${summary.orderId} is complete`,
    text: `Hi ${summary.customerName},\n\n${message}${filesText.length ? `\n\nYOUR FILES & LINKS\n${filesText.map((item) => `- ${item}`).join("\n")}` : ""}\n\nOrder completed\nOrder: ${summary.orderId}\nPlacements:\n${summary.placements.map((item) => `- ${item}`).join("\n")}\nPaid total: ${summary.total}\nPayment method: ${summary.paymentProvider}\n\nGuest Postings`,
    html,
  });
}
