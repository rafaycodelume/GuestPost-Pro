import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { headers } from "next/headers";
import CookieConsent from "./_components/CookieConsent";
import RouteProgress from "./_components/RouteProgress";
import { getSiteUrl } from "@/lib/seo";
import "./globals.css";

const siteUrl = getSiteUrl();
const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter", weight: ["400", "500", "600", "700"] });
const plusJakartaSans = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap", variable: "--font-plus-jakarta", weight: ["500", "600", "700"] });

export const metadata: Metadata = {
  ...(siteUrl ? { metadataBase: siteUrl } : {}),
  title: {
    default: "GuestPost Pro | Guest Posting Marketplace",
    template: "%s | GuestPost Pro",
  },
  description: "Compare guest posting websites by niche, country, authority, traffic and price. Choose placements and manage your order in one marketplace.",
  applicationName: "GuestPost Pro",
  category: "business",
  icons: { icon: "/icon.svg", shortcut: "/icon.svg" },
  alternates: siteUrl ? { canonical: "/" } : undefined,
  openGraph: {
    type: "website",
    siteName: "GuestPost Pro",
    title: "GuestPost Pro | Guest Posting Marketplace",
    description: "Compare guest posting websites by niche, country, authority, traffic and price.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "GuestPost Pro guest posting marketplace" }],
    ...(siteUrl ? { url: siteUrl } : {}),
  },
  twitter: {
    card: "summary_large_image",
    title: "GuestPost Pro | Guest Posting Marketplace",
    description: "Compare guest posting websites by niche, country, authority, traffic and price.",
    images: ["/opengraph-image"],
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true } },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Request headers carry a fresh CSP nonce from proxy.ts; reading them keeps
  // the document dynamic so the nonce matches each response's inline scripts.
  const requestHeaders = await headers();
  const nonce = requestHeaders.get("x-nonce") ?? "";
  const structuredData = siteUrl ? {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${siteUrl}/#organization`, name: "GuestPost Pro", url: siteUrl, logo: `${siteUrl}/icon.svg` },
      { "@type": "WebSite", "@id": `${siteUrl}/#website`, name: "GuestPost Pro", url: siteUrl, publisher: { "@id": `${siteUrl}/#organization` }, inLanguage: "en" },
    ],
  } : null;
  return (
    <html lang="en">
      <body className={`${inter.variable} ${plusJakartaSans.variable}`}>
        {structuredData && <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />}
        {children}
        <RouteProgress />
        <CookieConsent adsId={process.env.NEXT_PUBLIC_GOOGLE_ADS_ID ?? ""} nonce={nonce} />
      </body>
    </html>
  );
}
