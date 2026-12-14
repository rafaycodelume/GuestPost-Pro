import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "./globals.css";

export const metadata: Metadata = {
  title: "GuestPost Pro | Guest Posting Marketplace",
  description:
    "Find trusted guest posting sites, compare authority and traffic, and place your order in one simple marketplace.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Request headers carry a fresh CSP nonce from proxy.ts; reading them keeps
  // the document dynamic so the nonce matches each response's inline scripts.
  await headers();
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
