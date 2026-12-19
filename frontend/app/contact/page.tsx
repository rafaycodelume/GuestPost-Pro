import type { Metadata } from "next";
import { ArrowUpRight, Mail, MessageCircle, Send } from "lucide-react";
import { InfoPage, InfoSection } from "../_components/InfoPage";
import { getSiteUrl } from "@/lib/seo";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact Guest Postings about marketplace listings, payments and orders.",
  alternates: siteUrl ? { canonical: new URL("/contact", siteUrl).toString() } : undefined,
};

const rawWhatsAppNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, "");
const whatsAppNumber = /^\d{7,15}$/.test(rawWhatsAppNumber) ? rawWhatsAppNumber : "";
const rawTelegramUsername = (process.env.NEXT_PUBLIC_TELEGRAM_USERNAME ?? "").trim().replace(/^@/, "");
const telegramUsername = /^[A-Za-z0-9_]{5,32}$/.test(rawTelegramUsername) ? rawTelegramUsername : "";
const contactEmail = (process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "").trim();

export default function ContactPage() {
  return (
    <InfoPage active="contact" eyebrow="We're here to help" title="Contact Guest Postings" summary="Reach out about a listing, checkout, payment confirmation or an existing order. Include your order ID if you have one.">
      <InfoSection id="support" title="Choose a support channel">
        <div className="grid gap-3 sm:grid-cols-2">
          {whatsAppNumber ? <a href={`https://wa.me/${whatsAppNumber}`} target="_blank" rel="noreferrer" className="flex min-h-[72px] items-center gap-3 rounded-2xl border border-[#E7E8D9] p-4 transition hover:border-[#25D366] hover:bg-[#F4FFF7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]"><MessageCircle className="shrink-0 text-[#25D366]" size={21} /><span className="flex-1"><span className="block font-semibold text-[#26351F]">WhatsApp</span><span className="text-sm text-[#6D775F]">Message our support team</span></span><ArrowUpRight size={16} className="text-[#6D775F]" /></a> : <div className="flex min-h-[72px] items-center gap-3 rounded-2xl border border-dashed border-[#E7E8D9] p-4 text-[#6D775F]"><MessageCircle className="shrink-0" size={21} /><span><span className="block font-medium text-[#26351F]">WhatsApp</span><span className="text-sm">Support number not configured</span></span></div>}
          {telegramUsername ? <a href={`https://t.me/${telegramUsername}`} target="_blank" rel="noreferrer" className="flex min-h-[72px] items-center gap-3 rounded-2xl border border-[#E7E8D9] p-4 transition hover:border-[#229ED9] hover:bg-[#F3FAFE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#229ED9]"><Send className="shrink-0 text-[#229ED9]" size={21} /><span className="flex-1"><span className="block font-semibold text-[#26351F]">Telegram</span><span className="text-sm text-[#6D775F]">Message our support team</span></span><ArrowUpRight size={16} className="text-[#6D775F]" /></a> : <div className="flex min-h-[72px] items-center gap-3 rounded-2xl border border-dashed border-[#E7E8D9] p-4 text-[#6D775F]"><Send className="shrink-0" size={21} /><span><span className="block font-medium text-[#26351F]">Telegram</span><span className="text-sm">Support username not configured</span></span></div>}
          {contactEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail) && <a href={`mailto:${contactEmail}`} className="flex min-h-[72px] items-center gap-3 rounded-2xl border border-[#E7E8D9] p-4 transition hover:border-[#4F7D32] hover:bg-[#FFFDF7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]"><Mail className="shrink-0 text-[#4F7D32]" size={21} /><span className="flex-1"><span className="block font-semibold text-[#26351F]">Email</span><span className="break-all text-sm text-[#6D775F]">{contactEmail}</span></span><ArrowUpRight size={16} className="text-[#6D775F]" /></a>}
        </div>
        {!whatsAppNumber && !telegramUsername && !contactEmail && <p className="mt-4 rounded-2xl border border-[#F0E4BE] bg-[#FFF8E8] px-4 py-3 text-sm leading-relaxed text-[#59624D]">Support contact details are being configured. Please check back soon.</p>}
      </InfoSection>
      <InfoSection id="order-help" title="For order support">
        <p>Include your order ID, the email used at checkout, and a short description of the issue. Never send card numbers, security codes, passwords or payment secrets in a support message.</p>
        <p>Payment and completion status can take a short time to update. If payment was taken but the order does not appear, contact us with the order reference and payment provider confirmation—do not submit another payment until the first one is checked.</p>
      </InfoSection>
      <InfoSection id="response" title="What to expect"><p>We will use the contact channel you choose to review your question and respond. Response times depend on availability; no live or 24/7 response time is promised.</p></InfoSection>
    </InfoPage>
  );
}
