import { redirect } from "next/navigation";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Orders",
  robots: { index: false, follow: false, noarchive: true },
};

export default function OrdersRedirectPage() {
  redirect("/dashboard");
}
