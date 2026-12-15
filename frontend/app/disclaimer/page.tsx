import type { Metadata } from "next";
import Link from "next/link";
import { InfoList, InfoPage, InfoSection } from "../_components/InfoPage";
import { getSiteUrl } from "@/lib/seo";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: "Disclaimer",
  description: "Important information about publisher listings, metrics and guest-post outcomes.",
  alternates: siteUrl ? { canonical: new URL("/disclaimer", siteUrl).toString() } : undefined,
};

export default function DisclaimerPage() {
  return (
    <InfoPage active="disclaimer" eyebrow="Important information" title="Disclaimer" summary="Please review these limits before relying on publisher listings or placing a campaign order.">
      <InfoSection id="publisher-listings" title="Publisher listings and metrics">
        <p>Publisher listings show the website, country, category, authority metrics, estimated traffic, price and expected turnaround available for comparison. Traffic and authority figures are estimates and may change over time. Availability and placement terms are confirmed as your order is processed.</p>
      </InfoSection>
      <InfoSection id="metrics" title="Metrics and estimates">
        <p>Authority and traffic figures are estimates shown for comparison only. Third-party metrics can differ by provider and change over time. They are not independently certified by this marketplace and do not guarantee traffic, audience quality or placement results.</p>
      </InfoSection>
      <InfoSection id="results" title="No guaranteed SEO results">
        <InfoList items={["A guest-post placement does not guarantee search-engine ranking, indexing, backlinks, referral traffic, leads or sales.", "Publishers retain editorial control and may reject, edit or remove content under their own terms.", "Search engines and third-party websites may change their systems, policies or availability at any time."]} />
      </InfoSection>
      <InfoSection id="third-parties" title="Third-party services"><p>Payments are processed by Stripe or PayPal when configured. Publisher websites are operated by independent third parties. Their terms, privacy practices, availability and decisions are outside the control of this website. Review relevant provider and publisher terms before proceeding.</p></InfoSection>
      <InfoSection id="professional-advice" title="No professional advice"><p>Content on this website is general marketplace information. It is not legal, financial, tax or search-engine advice. Seek a qualified professional for advice about your circumstances.</p></InfoSection>
      <InfoSection id="questions" title="Questions"><p>For listing or order questions, visit the <Link href="/contact" className="font-medium text-[#4F7D32] underline underline-offset-4">Contact page</Link>. For service details, see <Link href="/about" className="font-medium text-[#4F7D32] underline underline-offset-4">About</Link>.</p></InfoSection>
    </InfoPage>
  );
}
