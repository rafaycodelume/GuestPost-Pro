import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { InfoPage, InfoSection } from "../_components/InfoPage";
import { getSiteUrl } from "@/lib/seo";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: "About",
  description: "Learn what Guest Postings offers and how the guest-post marketplace works.",
  alternates: siteUrl ? { canonical: new URL("/about", siteUrl).toString() } : undefined,
};

export default function AboutPage() {
  return (
    <InfoPage active="about" eyebrow="About Guest Postings" title="A clearer way to plan guest-post placements" summary="Guest Postings brings publisher options, campaign requirements and order progress together in one marketplace experience.">
      <InfoSection id="what-we-do" title="What we do">
        <p>Guest Postings helps customers compare guest-post placement options and submit a campaign brief. Customers can review listed categories, country, authority and estimated traffic, choose a service, pay through an available checkout method, and provide the requirements needed to process the order.</p>
        <p>Our aim is to make the order process easier to understand, with the selected service and total shown before payment and a saved order reference after checkout.</p>
      </InfoSection>
      <InfoSection id="how-it-works" title="How it works">
        <ol className="list-decimal space-y-2 pl-5 marker:font-semibold marker:text-[#4F7D32]"><li>Compare the available placement options and select the package or sites you need.</li><li>Choose an article option and pay using the method shown at checkout.</li><li>After payment, submit your contact, target URL and campaign requirements so the order can be reviewed and processed.</li><li>Follow your order status and receive completion details by email when the order is marked complete.</li></ol>
      </InfoSection>
      <InfoSection id="catalog" title="About the current catalog">
        <p>The marketplace brings together publisher websites and their listed categories, countries, authority metrics, estimated traffic, prices and delivery times. Review the details and order summary for your selected placements before checkout.</p>
      </InfoSection>
      <InfoSection id="reach-us" title="Questions?"><p>For questions about the service or an order, visit our <Link href="/contact" className="font-medium text-[#4F7D32] underline underline-offset-4">Contact page</Link>.</p><Link href="/" className="inline-flex items-center gap-2 rounded-full bg-[#4F7D32] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#3E6428]">Browse marketplace <ArrowRight size={15} /></Link></InfoSection>
    </InfoPage>
  );
}
