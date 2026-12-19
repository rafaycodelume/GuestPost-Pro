import type { Metadata } from "next";
import Link from "next/link";
import { InfoList, InfoPage, InfoSection } from "../_components/InfoPage";
import { getSiteUrl } from "@/lib/seo";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "Terms for using Guest Postings and placing guest-post marketplace orders.",
  alternates: siteUrl ? { canonical: new URL("/terms", siteUrl).toString() } : undefined,
};

export default function TermsPage() {
  return (
    <InfoPage active="terms" eyebrow="Using the marketplace" title="Terms & Conditions" summary="These terms describe the marketplace, checkout and order requirements. Review the order total and selected service before paying.">
      <InfoSection id="acceptance" title="1. Agreeing to these terms"><p>By using Guest Postings or placing an order, you agree to these terms and the <Link href="/privacy" className="font-medium text-[#4F7D32] underline underline-offset-4">Privacy Policy</Link>. If you do not agree, do not use the checkout. The legal operator details and governing jurisdiction have not been supplied, so these terms need review and completion for the applicable countries before live commercial use.</p></InfoSection>
      <InfoSection id="service" title="2. Marketplace listings">
        <p>Guest Postings provides publisher options and a way to submit campaign requirements. Each listing displays its available website, country, category, authority, traffic estimate, price and expected turnaround details. Listings and availability can change, and placement terms are confirmed as an order is processed.</p>
        <p>Confirm the listing and terms with the service before relying on them. A listing is not a promise that a publisher will accept or publish a particular article.</p>
      </InfoSection>
      <InfoSection id="orders" title="3. Orders and requirements">
        <p>The amount and services shown in checkout are the basis for the payment request. A payment alone does not finish the campaign submission: after payment, you must provide the required contact and campaign details and submit the requirements step. Your order can then be reviewed and processed.</p>
        <p>You are responsible for the accuracy of your contact information, target URL, brand details and brief. You must have permission to provide any text, links, trademarks or other material you submit.</p>
      </InfoSection>
      <InfoSection id="payments" title="4. Payment, cancellations and refunds">
        <p>Prices are displayed in USD unless checkout says otherwise. Card payments are handled through Stripe and PayPal payments through PayPal when those methods are enabled. Those providers may apply their own terms and privacy practices.</p>
        <p>If you need to change or cancel an order, contact us as soon as possible and include your order reference. Any cancellation or refund request will be reviewed against the order’s fulfilment status, payment-provider rules and consumer rights that apply to you. No particular refund outcome is promised on this page; ask support for the applicable order-specific policy before purchase.</p>
      </InfoSection>
      <InfoSection id="publishing" title="5. Publishing and results">
        <InfoList items={["Publishers and websites may apply their own editorial standards and can reject or request changes to material.", "Publishing dates and placement details depend on the selected service and publisher confirmation.", "Guest-post placement does not guarantee search ranking, traffic, leads, sales, indexing or any other SEO result.", "You are responsible for ensuring your campaign and content comply with applicable laws, platform rules and third-party rights."]} />
      </InfoSection>
      <InfoSection id="acceptable-use" title="6. Acceptable use"><p>Do not use the service to submit unlawful, deceptive, infringing or harmful material, interfere with the site, attempt unauthorized access, or misuse another person’s contact or payment information. We may pause or refuse an order where necessary to protect the service, publishers or others.</p></InfoSection>
      <InfoSection id="availability" title="7. Availability and changes"><p>We may update, suspend or discontinue parts of the marketplace to maintain or improve the service. Where an accepted order is affected, contact support so the available next steps can be discussed.</p></InfoSection>
      <InfoSection id="contact" title="8. Contact"><p>Questions about these terms or an order? Use the <Link href="/contact" className="font-medium text-[#4F7D32] underline underline-offset-4">Contact page</Link>.</p></InfoSection>
    </InfoPage>
  );
}
