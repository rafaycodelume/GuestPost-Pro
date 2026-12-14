"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowUpRight, CheckCircle2, ClipboardList, Clock3, Loader2, LogOut, RefreshCw, ShieldCheck } from "lucide-react";
import { getCustomerAccount, listCustomerOrders, loginCustomer, registerCustomer, resendCustomerVerification, type AdminOrder, type CustomerAccount } from "@/lib/api";

const TOKEN_KEY = "guestpost-pro.user-token";
const inputClass = "w-full rounded-xl border border-[#E7E8D9] bg-white px-4 py-3 text-sm text-[#26351F] outline-none focus:border-[#4F7D32] focus:ring-2 focus:ring-[#EDF6E7]";
const buttonClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#4F7D32] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#3D6428] disabled:opacity-60";
const secondaryClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[#E7E8D9] bg-white px-4 py-2 text-sm font-medium text-[#26351F] hover:border-[#4F7D32]";

function badgeClass(status: string) {
  if (status === "completed") return "bg-[#EAF3E5] text-[#3D6428]";
  if (status === "in_progress") return "bg-[#EAF1FF] text-[#315B9B]";
  if (status === "cancelled") return "bg-[#FCEBE7] text-[#9E2717]";
  return "bg-[#FFF1CB] text-[#70551B]";
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function safeHttpLink(value?: string) {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
  } catch { return ""; }
}

export default function CustomerAccountPage() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [account, setAccount] = useState<CustomerAccount | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [verificationSent, setVerificationSent] = useState(false);

  useEffect(() => {
    if (!sessionStorage.getItem(TOKEN_KEY)) { setLoading(false); return; }
    let cancelled = false;
    Promise.all([getCustomerAccount(), listCustomerOrders()]).then(([profile, result]) => {
      if (cancelled) return;
      setAccount(profile.user); setOrders(result.orders); setSelectedId(result.orders[0]?.id ?? "");
    }).catch(() => {
      if (cancelled) return;
      sessionStorage.removeItem(TOKEN_KEY); setError("Your sign-in expired. Please sign in again.");
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const selected = orders.find((order) => order.id === selectedId) ?? null;
  const counts = useMemo(() => ({
    active: orders.filter((order) => order.status === "pending" || order.status === "in_progress").length,
    completed: orders.filter((order) => order.status === "completed").length,
  }), [orders]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice(""); setVerificationSent(false);
    try {
      if (mode === "register") {
        const result = await registerCustomer(fullName, email, password);
        setNotice(result.message); setVerificationSent(true);
      } else {
        const result = await loginCustomer(email, password);
        sessionStorage.setItem(TOKEN_KEY, result.token);
        const [profile, list] = await Promise.all([getCustomerAccount(), listCustomerOrders()]);
        setAccount(profile.user); setOrders(list.orders); setSelectedId(list.orders[0]?.id ?? ""); setPassword("");
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Your request could not be completed."); }
    finally { setBusy(false); }
  }

  async function resendVerification() {
    setBusy(true); setError("");
    try { const result = await resendCustomerVerification(email); setNotice(result.message); setVerificationSent(true); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "A new verification email could not be requested."); }
    finally { setBusy(false); }
  }

  function signOut() {
    sessionStorage.removeItem(TOKEN_KEY); setAccount(null); setOrders([]); setSelectedId(""); setMode("login"); setNotice("You have signed out.");
  }

  if (loading) return <main className="flex min-h-screen items-center justify-center bg-[#F7F8F3] text-sm text-[#59624D]"><Loader2 size={20} className="mr-2 animate-spin" /> Loading account…</main>;

  if (!account) return (
    <main className="min-h-screen bg-[#F7F8F3] px-4 py-8 text-[#26351F] sm:px-6 sm:py-12">
      <div className="mx-auto max-w-[1040px]"><Link href="/" className="inline-flex items-center gap-2 text-sm font-medium text-[#59624D] hover:text-[#26351F]"><ArrowLeft size={16} /> Back to marketplace</Link>
        <div className="mt-7 grid overflow-hidden rounded-[28px] border border-[#E7E8D9] bg-white shadow-[0_18px_55px_rgba(38,53,31,0.07)] md:grid-cols-[0.9fr_1.1fr]">
          <section className="bg-[#4F7D32] p-7 text-white sm:p-10"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15"><ShieldCheck size={24} /></span><p className="mt-7 text-xs font-semibold uppercase tracking-[0.16em] text-white/75">GuestPost Pro</p><h1 className="mt-3 text-3xl font-semibold leading-tight">Your campaigns, all in one place.</h1><p className="mt-4 max-w-sm text-sm leading-relaxed text-white/85">Follow order progress, check publication details and open completed work.</p><p className="mt-8 hidden rounded-2xl border border-white/20 bg-white/10 p-4 text-sm leading-relaxed text-white/90 md:block"><CheckCircle2 size={16} className="mb-2" /> Verified accounts can link matching paid guest orders from your checkout email.</p></section>
          <section className="p-6 sm:p-10"><div className="flex gap-2 rounded-full bg-[#F7F8F3] p-1">
            {(["login", "register"] as const).map((item) => <button key={item} type="button" onClick={() => { setMode(item); setError(""); setNotice(""); setVerificationSent(false); }} className={"flex-1 rounded-full px-4 py-2.5 text-sm font-semibold transition " + (mode === item ? "bg-white text-[#26351F] shadow-sm" : "text-[#6D775F]")}>{item === "login" ? "Sign in" : "Create account"}</button>)}
          </div><h2 className="mt-7 text-2xl font-semibold">{mode === "login" ? "Welcome back" : "Create your account"}</h2><p className="mt-1.5 text-sm text-[#59624D]">{mode === "login" ? "Sign in to see your order history and updates." : "We’ll send a verification link to your email."}</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === "register" && <div><label htmlFor="account-name" className="mb-1.5 block text-sm font-medium">Full name</label><input id="account-name" required minLength={2} maxLength={160} autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} className={inputClass} /></div>}
            <div><label htmlFor="account-email" className="mb-1.5 block text-sm font-medium">Email address</label><input id="account-email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} /></div>
            <div><label htmlFor="account-password" className="mb-1.5 block text-sm font-medium">Password</label><input id="account-password" type="password" required minLength={mode === "register" ? 10 : 1} maxLength={128} autoComplete={mode === "register" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} />{mode === "register" && <p className="mt-1.5 text-xs text-[#6D775F]">Use at least 10 characters.</p>}</div>
            {error && <p role="alert" className="rounded-xl border border-[#F4C2B7] bg-[#FCEBE7] px-3.5 py-3 text-sm leading-relaxed text-[#9E2717]">{error}</p>}
            {notice && <p role="status" className="rounded-xl border border-[#CDE4BE] bg-[#F2F8ED] px-3.5 py-3 text-sm leading-relaxed text-[#315B20]">{notice}</p>}
            {(error.includes("Verify your email") || error.includes("verification email")) && <button type="button" onClick={resendVerification} disabled={busy} className="text-sm font-semibold text-[#4F7D32] underline underline-offset-4">Resend verification email</button>}
            {verificationSent && <button type="button" onClick={resendVerification} disabled={busy} className="text-sm font-semibold text-[#4F7D32] underline underline-offset-4">Send a fresh verification link</button>}
            <button type="submit" disabled={busy || verificationSent} className={buttonClass + " w-full"}>{busy ? <><Loader2 size={16} className="animate-spin" /> Please wait…</> : mode === "login" ? "Sign in to your account" : "Create account"}</button>
          </form><p className="mt-5 text-center text-xs leading-relaxed text-[#6D775F]">Passwords are securely hashed. Card details are handled by the payment provider.</p></section>
        </div>
      </div>
    </main>
  );

  return (
    <main className="min-h-screen bg-[#F7F8F3] text-[#26351F]"><header className="border-b border-[#E7E8D9] bg-white"><div className="mx-auto flex max-w-[1180px] items-center justify-between px-4 py-4 sm:px-6"><div><p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4F7D32]">GuestPost Pro</p><h1 className="text-lg font-semibold">My account</h1></div><div className="flex gap-2"><Link href="/" className={secondaryClass}><ArrowLeft size={15} /><span className="hidden sm:inline">Marketplace</span></Link><button type="button" onClick={signOut} className={secondaryClass}><LogOut size={15} /><span className="hidden sm:inline">Sign out</span></button></div></div></header>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-6 sm:py-10"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm text-[#59624D]">Signed in as {account.email}</p><h2 className="mt-1 text-3xl font-semibold tracking-tight">Your orders</h2><p className="mt-2 text-sm text-[#59624D]">Track progress and find publication links when your work is complete.</p></div><button type="button" disabled={busy} onClick={() => { setBusy(true); Promise.all([getCustomerAccount(), listCustomerOrders()]).then(([profile, result]) => { setAccount(profile.user); setOrders(result.orders); }).catch((reason) => setError(reason instanceof Error ? reason.message : "Orders could not be refreshed.")).finally(() => setBusy(false)); }} className={secondaryClass}><RefreshCw size={15} className={busy ? "animate-spin" : ""} /> Refresh</button></div>
        <div className="mt-6 grid grid-cols-3 gap-3"><div className="rounded-2xl border border-[#E7E8D9] bg-white p-4"><p className="text-xs font-medium text-[#6D775F]">Paid orders</p><p className="mt-1 text-2xl font-semibold">{orders.length}</p></div><div className="rounded-2xl border border-[#E7E8D9] bg-white p-4"><p className="text-xs font-medium text-[#6D775F]">In progress</p><p className="mt-1 text-2xl font-semibold">{counts.active}</p></div><div className="rounded-2xl border border-[#D9E8CE] bg-[#EDF6E7] p-4"><p className="text-xs font-medium text-[#527343]">Completed</p><p className="mt-1 text-2xl font-semibold text-[#315B20]">{counts.completed}</p></div></div>
        {error && <p role="alert" className="mt-5 rounded-xl border border-[#F4C2B7] bg-[#FCEBE7] px-4 py-3 text-sm text-[#9E2717]">{error}</p>}
        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(310px,0.85fr)_minmax(0,1.35fr)]"><section className="rounded-2xl border border-[#E7E8D9] bg-white p-4 sm:p-5"><div className="flex items-center justify-between"><h3 className="font-semibold">Order history</h3><span className="rounded-full bg-[#F7F8F3] px-2.5 py-1 text-xs font-semibold">{orders.length}</span></div>
          {orders.length === 0 ? <div className="py-10 text-center"><ClipboardList size={25} className="mx-auto text-[#8A927F]" /><p className="mt-3 text-sm font-medium">No paid orders yet</p><p className="mt-1 text-xs text-[#6D775F]">Your orders appear here after checkout.</p><Link href="/" className={buttonClass + " mt-4"}>Browse sites <ArrowUpRight size={15} /></Link></div> : <div className="mt-3 space-y-2">{orders.map((order) => <button key={order.id} type="button" onClick={() => setSelectedId(order.id)} className={"w-full rounded-xl border p-3.5 text-left transition " + (selectedId === order.id ? "border-[#4F7D32] bg-[#F4F8F0]" : "border-[#E7E8D9] hover:border-[#A9C296]")}><div className="flex items-center justify-between gap-2"><span className="font-semibold">{order.order.orderId}</span><span className={"rounded-full px-2.5 py-1 text-[11px] font-semibold " + badgeClass(order.status)}>{order.status.replace("_", " ")}</span></div><p className="mt-1 truncate text-xs text-[#59624D]">{[...order.order.sites.map((site) => site.domain), ...(order.order.packages ?? []).map((item) => "Guest Posting ×" + item.quantity)].join(", ") || "Guest posting order"}</p><div className="mt-2 flex justify-between gap-2 text-xs text-[#6D775F]"><span>{formatDate(order.createdAt)}</span><span className="font-semibold text-[#26351F]">${order.order.total} · Paid</span></div></button>)}</div>}
        </section><section className="min-h-64 rounded-2xl border border-[#E7E8D9] bg-white p-4 sm:p-6">{!selected ? <div className="flex min-h-56 flex-col items-center justify-center text-center text-[#6D775F]"><ClipboardList size={28} /><p className="mt-3 text-sm">Select an order to view details.</p></div> : <>
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E7E8D9] pb-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#6D775F]">Order details</p><h3 className="mt-1 text-2xl font-semibold">{selected.order.orderId}</h3><p className="mt-1 text-sm text-[#59624D]">Placed {formatDate(selected.createdAt)} · {selected.payment.provider}</p></div><span className={"rounded-full px-3 py-1.5 text-xs font-semibold " + badgeClass(selected.status)}>{selected.status.replace("_", " ")}</span></div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2"><div className="rounded-xl bg-[#F7F8F3] p-4"><p className="text-xs font-medium uppercase tracking-wide text-[#6D775F]">Total paid</p><p className="mt-1 text-xl font-semibold">${selected.order.total} USD</p><p className="mt-1 text-xs text-[#59624D]">{selected.payment.provider} · {selected.payment.status}</p></div><div className="rounded-xl bg-[#F7F8F3] p-4"><p className="text-xs font-medium uppercase tracking-wide text-[#6D775F]">Fulfillment</p><p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold"><Clock3 size={15} className="text-[#4F7D32]" />{selected.status === "completed" ? "Completed" : selected.status === "in_progress" ? "In progress" : selected.status === "cancelled" ? "Cancelled" : "Waiting to begin"}</p></div></div>
          <div className="mt-5"><h4 className="text-sm font-semibold">Placements</h4><div className="mt-2 divide-y divide-[#F0F1E9] rounded-xl border border-[#E7E8D9] px-3">{selected.order.sites.map((site) => <div key={site.domain} className="flex justify-between gap-3 py-3 text-sm"><span className="break-all">{site.domain}<span className="text-[#6D775F]"> · {site.category}</span></span><span className="shrink-0 font-medium">${site.price}</span></div>)}{(selected.order.packages ?? []).map((item) => <div key={item.id} className="flex justify-between gap-3 py-3 text-sm"><span>Guest Posting · {item.niche} · {item.country ?? "Any Country"} · {item.authorityTier} · {item.trafficTier} × {item.quantity}</span><span className="shrink-0 font-medium">${item.unitPrice * item.quantity}</span></div>)}</div></div>
          <div className="mt-5 rounded-2xl border border-[#E7E8D9] p-4"><h4 className="text-sm font-semibold">Campaign brief</h4><dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">{[["Website to promote", selected.order.website], ["Brand", selected.order.brand], ["Article service", [selected.order.articleChoice, selected.order.articleMethod].filter(Boolean).join(" · ")], ["Topic", selected.order.topic], ["Primary keyword", selected.order.primaryKeyword], ["Secondary keywords", selected.order.secondaryKeywords], ["Target URL", selected.order.targetUrl], ["Length and tone", [selected.order.wordCount, selected.order.tone].filter(Boolean).join(" · ")], ["Special instructions", selected.order.instructions]].filter((item) => Boolean(item[1])).map(([label, value]) => <div key={String(label)} className="min-w-0"><dt className="text-xs font-medium text-[#6D775F]">{label}</dt><dd className="mt-0.5 whitespace-pre-wrap break-words">{value}</dd></div>)}</dl>{safeHttpLink(selected.order.articleLink) && <a href={safeHttpLink(selected.order.articleLink)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 break-all text-sm font-semibold text-[#4F7D32] underline underline-offset-4">Open submitted article <ArrowUpRight size={14} className="shrink-0" /></a>}{selected.order.articleText && <details className="mt-3 rounded-xl bg-[#F7F8F3] p-3"><summary className="cursor-pointer text-sm font-medium">View submitted article text</summary><p className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap text-xs leading-relaxed text-[#59624D]">{selected.order.articleText}</p></details>}</div>
          {selected.status === "completed" ? <div className="mt-5 rounded-2xl border border-[#CDE4BE] bg-[#F2F8ED] p-4"><h4 className="text-sm font-semibold text-[#315B20]">Your publication details</h4>{selected.message && <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{selected.message}</p>}{selected.completionLinks.map((url, index) => <a key={url + index} href={url} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-2 break-all text-sm font-semibold text-[#315B20] underline underline-offset-4">{url}<ArrowUpRight size={14} className="shrink-0" /></a>)}{!selected.message && !selected.completionLinks.length && <p className="mt-2 text-sm text-[#59624D]">Your publisher report will appear here when it is ready.</p>}</div> : <p className="mt-5 flex items-start gap-2 rounded-xl bg-[#FFF8E8] p-3.5 text-sm leading-relaxed text-[#70551B]"><Clock3 size={16} className="mt-0.5 shrink-0" />We’ll update this page as your order progresses and email you when it is complete.</p>}
        </>}</section></div>
      </div>
    </main>
  );
}
