import type { Metadata } from "next";
import Link from "next/link";
import { InfoList, InfoPage, InfoSection } from "../_components/InfoPage";
import { getSiteUrl } from "@/lib/seo";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How GuestPost Pro handles marketplace, checkout and order information.",
  alternates: siteUrl ? { canonical: new URL("/privacy", siteUrl).toString() } : undefined,
};

export default function PrivacyPage() {
  return (
    <InfoPage active="privacy" eyebrow="Your information" title="Privacy Policy" summary="This page explains what information the marketplace uses to save selections, process payments and fulfil your order.">
      <InfoSection id="operator" title="Who operates this service">
        <p>This site is operated under the GuestPost Pro service name. The legal entity and registered business address have not been provided for this website. Before accepting live customer orders, the operator should add its legal name, address and the privacy contact details required for the countries it serves.</p>
        <p>For privacy questions, use the <Link href="/contact" className="font-medium text-[#4F7D32] underline underline-offset-4">Contact page</Link>.</p>
      </InfoSection>
      <InfoSection id="information" title="Information we use">
        <p>When you browse, check out or submit requirements, the service may process:</p>
        <InfoList items={["A browser-generated session identifier used to associate saved selections and orders with your browser.", "Order and checkout details, including selected sites or packages, prices, payment provider, payment status and order reference.", "The name, email address, WhatsApp number or Telegram username, website, brand and campaign details you submit.", "Article and placement requirements such as topic, keywords, target URL, anchor text, writing instructions, article text or an article link.", "Payment confirmation and transaction references returned by Stripe or PayPal. Full card details are entered with the payment provider and are not stored in the marketplace order record."]} />
        <p>The browser also stores a session identifier and checkout recovery information in local storage so the cart and order progress can be restored after a refresh.</p>
      </InfoSection>
      <InfoSection id="cookies" title="Cookies and advertising choices">
        <p>Essential browser storage is used to keep the site secure and make account, cart and checkout features work. Optional Google Ads storage and ad personalization are off unless you allow them through the cookie banner. You can change or withdraw your choice at any time using the cookie settings button shown on the site.</p>
      </InfoSection>
      <InfoSection id="purposes" title="How we use it">
        <InfoList items={["To save your selection, create and recover an order, confirm payment and provide order support.", "To pass the campaign brief to the publisher or service provider needed to fulfil the placement.", "To send order and completion messages to the email address you provide.", "To protect the checkout, confirm payment status, troubleshoot failures and maintain service records."]} />
      </InfoSection>
      <InfoSection id="sharing" title="Who may receive information">
        <p>Information is shared only as needed to run the service: Stripe or PayPal handles payment details and confirmation; the hosting, database and email providers configured for the service store or deliver website, order and email data; and a selected publisher may receive the campaign information needed to carry out a placement. Providers may process information in the countries where their systems operate.</p>
        <p>The site loads fonts from Google Fonts. Your browser may make a request to Google to retrieve those font files. If advertising measurement is enabled after your consent, Google may process advertising event and device information under its own terms.</p>
      </InfoSection>
      <InfoSection id="retention" title="How long we keep information">
        <p>Order information is kept while needed to process and support the order, maintain payment and fulfilment records, resolve disputes, and meet applicable legal or accounting requirements. There is currently no automated fixed deletion schedule for order records. Browser-local checkout data remains until it is removed by the customer or browser storage is cleared.</p>
      </InfoSection>
      <InfoSection id="choices" title="Your choices and requests">
        <p>Depending on the law that applies to you, you may be able to request access to, correction of, or deletion of personal information, or object to or restrict some uses. Contact us through the <Link href="/contact" className="font-medium text-[#4F7D32] underline underline-offset-4">Contact page</Link> and include your order reference if applicable. We may need to verify your request before acting on it.</p>
      </InfoSection>
      <InfoSection id="updates" title="Changes to this policy"><p>We may update this page when our data practices or service change. The date at the top shows when this text was last updated.</p></InfoSection>
    </InfoPage>
  );
}
