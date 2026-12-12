import nodemailer from "nodemailer";

export function isEmailConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASSWORD &&
    process.env.SMTP_FROM,
  );
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

export async function sendOrderCompletionEmail(order, adminMessage) {
  if (!isEmailConfigured()) {
    throw new Error("Email is not configured. Add SMTP settings to the backend environment.");
  }
  const port = Number(process.env.SMTP_PORT) || 587;
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  });
  const value = order.value;
  const customerName = value.fullName || "there";
  const placements = [
    ...value.sites.map((site) => site.domain),
    ...(value.packages ?? []).map((item) => `Guest Posting (${item.niche}, ${item.country ?? "Any Country"}, ${item.authorityTier}, ${item.trafficTier}) × ${item.quantity}`),
  ].join(", ");
  const messageText = adminMessage?.trim() || "Your order has been completed. Thank you for choosing GuestPost Pro.";
  const messageHtml = escapeHtml(messageText).replace(/\r?\n/g, "<br>");
  const amount = `${value.total} ${process.env.PAYMENT_CURRENCY ?? "USD"}`;

  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: value.email,
    subject: `GuestPost Pro order ${value.orderId} is complete`,
    text: `Hi ${customerName},\n\n${messageText}\n\nOrder: ${value.orderId}\nPlacements: ${placements}\nPaid total: ${amount}\n\nGuestPost Pro`,
    html: `<main style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#26351f"><h1 style="color:#4f7d32">Your order is complete</h1><p>Hi ${escapeHtml(customerName)},</p><p>${messageHtml}</p><section style="background:#fffdf7;border:1px solid #e7e8d9;border-radius:12px;padding:16px"><p><strong>Order:</strong> ${escapeHtml(value.orderId)}</p><p><strong>Placements:</strong> ${escapeHtml(placements)}</p><p><strong>Paid total:</strong> ${escapeHtml(amount)}</p></section><p style="color:#59624d">GuestPost Pro</p></main>`,
  });
}
