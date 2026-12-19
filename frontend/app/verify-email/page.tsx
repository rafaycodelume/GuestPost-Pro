"use client";

import Link from "next/link";
import BrandMark from "../_components/BrandMark";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, CircleAlert, Loader2 } from "lucide-react";
import { setStoredCustomerToken, verifyCustomerEmail } from "@/lib/api";

export default function VerifyEmailPage() {
  const verificationStarted = useRef(false);
  const [state, setState] = useState<"loading" | "verified" | "error">("loading");
  const [message, setMessage] = useState("Verifying your email address…");
  const [returnToCheckout, setReturnToCheckout] = useState(false);

  useEffect(() => {
    if (verificationStarted.current) return;
    verificationStarted.current = true;
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    setReturnToCheckout(params.get("returnTo") === "checkout");
    if (!token) { setState("error"); setMessage("This verification link is incomplete. Request a new link from your account page."); return; }
    verifyCustomerEmail(token).then((result) => {
      setStoredCustomerToken(result.token);
      setState("verified"); setMessage(result.message);
      window.history.replaceState(null, "", "/verify-email");
      window.location.replace(params.get("returnTo") === "checkout" ? "/?checkout=1" : "/account?verified=1");
    }).catch((reason: unknown) => {
      setState("error"); setMessage(reason instanceof Error ? reason.message : "This verification link is invalid or expired.");
    });
  }, []);

  return <main className="flex min-h-screen items-center justify-center bg-[#F7F8F3] px-4 py-10 text-[#26351F]"><section className="w-full max-w-lg rounded-3xl border border-[#E7E8D9] bg-white p-7 text-center shadow-[0_18px_55px_rgba(38,53,31,0.07)] sm:p-10"><span className={"mx-auto flex h-14 w-14 items-center justify-center rounded-2xl " + (state === "verified" ? "bg-[#EDF6E7] text-[#4F7D32]" : state === "error" ? "bg-[#FCEBE7] text-[#D9361E]" : "bg-[#FFF8E8] text-[#4F7D32]")}>{state === "loading" ? <Loader2 size={23} className="animate-spin" /> : state === "error" ? <CircleAlert size={23} /> : <CheckCircle2 size={23} />}</span><p className="mt-5 flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#4F7D32]"><BrandMark className="h-4 w-4" /> Guest Postings</p><h1 className="mt-2 text-2xl font-semibold">{state === "loading" ? "Verifying email" : state === "verified" ? "Email verified" : "Verification link issue"}</h1><p role="status" className="mt-3 text-sm leading-relaxed text-[#59624D]">{message}</p><Link href={returnToCheckout ? "/account?returnTo=checkout" : "/account"} className="mt-7 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#4F7D32] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#3D6428]">{state === "verified" ? "Sign in to your account" : "Go to account"}</Link><div><Link href="/" className="mt-4 inline-flex items-center gap-2 text-sm text-[#6D775F] hover:text-[#26351F]"><ArrowLeft size={15} /> Back to marketplace</Link></div></section></main>;
}
