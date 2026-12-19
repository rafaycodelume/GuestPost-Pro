"use client";

import Link from "next/link";
import BrandMark from "../_components/BrandMark";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, CheckCircle2, CircleAlert, Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { resetCustomerPassword } from "@/lib/api";

const inputClass = "w-full rounded-xl border border-[#E7E8D9] bg-white px-4 py-3 pr-12 text-sm text-[#26351F] outline-none focus:border-[#4F7D32] focus:ring-2 focus:ring-[#EDF6E7]";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { setToken(new URLSearchParams(window.location.search).get("token") ?? ""); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (password !== confirmPassword) { setError("Passwords do not match."); return; }
    if (!token) { setError("This reset link is incomplete. Request another reset link."); return; }
    setBusy(true);
    try {
      await resetCustomerPassword(token, password);
      setDone(true); setPassword(""); setConfirmPassword("");
      window.history.replaceState(null, "", "/reset-password");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Password reset failed. Request a new link and try again."); }
    finally { setBusy(false); }
  }

  return <main className="flex min-h-screen items-center justify-center bg-[#F7F8F3] px-4 py-10 text-[#26351F]"><section className="w-full max-w-md rounded-3xl border border-[#E7E8D9] bg-white p-7 shadow-[0_18px_55px_rgba(38,53,31,0.07)] sm:p-9"><span className={"mx-auto flex h-14 w-14 items-center justify-center rounded-2xl " + (done ? "bg-[#EDF6E7] text-[#4F7D32]" : error ? "bg-[#FCEBE7] text-[#D9361E]" : "bg-[#FFF8E8] text-[#4F7D32]")}>{done ? <CheckCircle2 size={24} /> : error ? <CircleAlert size={24} /> : <ShieldCheck size={24} />}</span><p className="mt-5 flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#4F7D32]"><BrandMark className="h-4 w-4" /> Guest Postings</p><h1 className="mt-2 text-center text-2xl font-semibold">{done ? "Password updated" : "Choose a new password"}</h1><p className="mt-2 text-center text-sm leading-relaxed text-[#59624D]">{done ? "Your password has been reset. Sign in using your new password." : "Set a new password for your account. Use at least 10 characters."}</p>{!done && <form onSubmit={submit} className="mt-6 space-y-4"><div><label htmlFor="new-password" className="mb-1.5 block text-sm font-medium">New password</label><div className="relative"><input id="new-password" type={showPassword ? "text" : "password"} required minLength={10} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} /><button type="button" onClick={() => setShowPassword((shown) => !shown)} className="absolute inset-y-0 right-2 inline-flex w-10 items-center justify-center rounded-lg text-[#6D775F] hover:bg-[#F7F8F3]" aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <Eye size={18} /> : <EyeOff size={18} />}</button></div></div><div><label htmlFor="confirm-password" className="mb-1.5 block text-sm font-medium">Confirm new password</label><input id="confirm-password" type={showPassword ? "text" : "password"} required minLength={10} maxLength={128} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className={inputClass} /></div>{error && <p role="alert" className="rounded-xl border border-[#F4C2B7] bg-[#FCEBE7] px-3.5 py-3 text-sm leading-relaxed text-[#9E2717]">{error}</p>}<button type="submit" disabled={busy} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#4F7D32] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#3D6428] disabled:opacity-60">{busy ? <><Loader2 size={16} className="animate-spin" /> Updating…</> : "Save new password"}</button></form>}<Link href="/account" className="mt-5 flex items-center justify-center gap-2 text-sm font-medium text-[#59624D] hover:text-[#26351F]"><ArrowLeft size={15} /> Go to sign in</Link></section></main>;
}
