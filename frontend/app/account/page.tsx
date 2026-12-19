"use client";

import Link from "next/link";
import BrandWordmark from "../_components/BrandWordmark";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowUpRight, BadgeCheck, Check, CheckCircle2, ChevronRight, CircleCheck, CircleX, ClipboardList, Clock3, Eye, EyeOff, Loader2, LogOut, RefreshCw, Search, ShieldCheck, ShoppingBag, Wallet } from "lucide-react";
import { ApiError, clearStoredCustomerToken, getCustomerAccount, getStoredCustomerToken, listCustomerOrders, loginCustomer, registerCustomer, resendCustomerVerification, requestCustomerPasswordReset, setStoredCustomerToken, type AdminOrder, type CustomerAccount } from "@/lib/api";

const inputClass = "w-full rounded-xl border border-[#E7E8D9] bg-white px-4 py-3 text-sm text-[#26351F] outline-none focus:border-[#4F7D32] focus:ring-2 focus:ring-[#EDF6E7]";
const buttonClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#4F7D32] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#3D6428] disabled:opacity-60";
const secondaryClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[#E7E8D9] bg-white px-4 py-2 text-sm font-medium text-[#26351F] hover:border-[#4F7D32]";

function badgeClass(status: string) {
  if (status === "completed") return "bg-[#EAF3E5] text-[#3D6428]";
  if (status === "in_progress") return "bg-[#EAF1FF] text-[#315B9B]";
  if (status === "cancelled") return "bg-[#FCEBE7] text-[#9E2717]";
  return "bg-[#FFF1CB] text-[#70551B]";
}

function statusLabel(status: string) {
  return status.replace("_", " ").replace(/\b\w/g, (character) => character.toUpperCase());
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
  const [showPassword, setShowPassword] = useState(false);
  const [forgotPassword, setForgotPassword] = useState(false);
  const [account, setAccount] = useState<CustomerAccount | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [verificationSent, setVerificationSent] = useState(false);
  const [orderFilter, setOrderFilter] = useState<"all" | "pending" | "in_progress" | "completed" | "cancelled">("all");
  const [orderSearch, setOrderSearch] = useState("");

  useEffect(() => {
    const returnToCheckout = new URLSearchParams(window.location.search).get("returnTo") === "checkout";
    if (returnToCheckout) setNotice("Sign in or create an account to continue checkout. Verify your email first; you’ll return to your saved cart afterward.");
    if (!getStoredCustomerToken()) { setLoading(false); return; }
    let cancelled = false;
    getCustomerAccount().then((profile) => {
      if (cancelled) return;
      setAccount(profile.user);
      setLoading(false);
      setOrdersLoading(true);
      listCustomerOrders().then((result) => {
        if (cancelled) return;
        setOrders(result.orders); setSelectedId(result.orders[0]?.id ?? "");
      }).catch((reason) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Your orders could not be loaded.");
      }).finally(() => { if (!cancelled) setOrdersLoading(false); });
    }).catch((reason) => {
      if (cancelled) return;
      const message = reason instanceof Error ? reason.message : "Your account could not be loaded. Please try again.";
      if (reason instanceof ApiError && reason.status === 401) {
        clearStoredCustomerToken();
        setError("Your sign-in expired. Please sign in again.");
      } else {
        setError(message);
      }
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const selected = orders.find((order) => order.id === selectedId) ?? null;
  const counts = useMemo(() => ({
    active: orders.filter((order) => order.status === "pending" || order.status === "in_progress").length,
    completed: orders.filter((order) => order.status === "completed").length,
    cancelled: orders.filter((order) => order.status === "cancelled").length,
    spent: orders.filter((order) => order.payment.status === "paid").reduce((total, order) => total + order.order.total, 0),
  }), [orders]);
  const filteredOrders = useMemo(() => {
    const query = orderSearch.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStatus = orderFilter === "all" || order.status === orderFilter;
      const placements = [...order.order.sites.map((site) => site.domain), ...(order.order.packages ?? []).map((item) => item.niche)];
      const matchesQuery = !query || [order.order.orderId, ...placements].some((value) => value.toLowerCase().includes(query));
      return matchesStatus && matchesQuery;
    });
  }, [orders, orderFilter, orderSearch]);

  async function refreshAccount() {
    setBusy(true); setError("");
    try {
      const [profile, result] = await Promise.all([getCustomerAccount(), listCustomerOrders()]);
      setAccount(profile.user); setOrders(result.orders);
      setSelectedId((current) => result.orders.some((order) => order.id === current) ? current : (result.orders[0]?.id ?? ""));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Your account could not be refreshed."); }
    finally { setBusy(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice(""); setVerificationSent(false);
    try {
      if (mode === "register") {
        const returnTo = new URLSearchParams(window.location.search).get("returnTo") === "checkout" ? "checkout" : undefined;
        const result = await registerCustomer(fullName, email, password, returnTo);
        setNotice(result.message); setVerificationSent(true);
      } else {
        const result = await loginCustomer(email, password);
        setStoredCustomerToken(result.token);
        if (new URLSearchParams(window.location.search).get("returnTo") === "checkout") {
          window.location.assign("/?checkout=1");
          return;
        }
        const [profile, list] = await Promise.all([getCustomerAccount(), listCustomerOrders()]);
        setAccount(profile.user); setOrders(list.orders); setSelectedId(list.orders[0]?.id ?? ""); setPassword("");
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Your request could not be completed."); }
    finally { setBusy(false); }
  }

  async function requestPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const result = await requestCustomerPasswordReset(email);
      setNotice(result.message);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Password reset could not be requested."); }
    finally { setBusy(false); }
  }

  async function resendVerification() {
    setBusy(true); setError("");
    try { const result = await resendCustomerVerification(email); setNotice(result.message); setVerificationSent(true); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "A new verification email could not be requested."); }
    finally { setBusy(false); }
  }

  function signOut() {
    clearStoredCustomerToken(); setAccount(null); setOrders([]); setSelectedId(""); setMode("login"); setNotice("You have signed out.");
  }

  if (loading) return <main className="flex min-h-screen items-center justify-center bg-[#F7F8F3] text-sm text-[#59624D]"><Loader2 size={20} className="mr-2 animate-spin" /> Loading account…</main>;

  if (!account) return (
    <main className="min-h-dvh bg-[#F7F8F3] text-[#26351F] lg:grid lg:grid-cols-[1.05fr_0.95fr]">
      <aside className="relative hidden min-h-dvh overflow-hidden bg-[#315522] px-10 py-9 text-white lg:flex lg:flex-col lg:justify-between xl:px-16 xl:py-12">
        <div className="pointer-events-none absolute -right-28 -top-28 h-96 w-96 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -bottom-40 -left-28 h-[520px] w-[520px] rounded-full border border-white/10" />
        <Link href="/" className="relative z-10 inline-flex w-fit items-center gap-3" aria-label="Guest Postings home">
          <img src="/icon.svg" alt="" aria-hidden="true" className="h-9 w-9 shrink-0 rounded-xl" />
          <BrandWordmark className="text-lg [&>span]:!text-white" />
        </Link>
        <div className="relative z-10 mx-auto w-full max-w-2xl py-10">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold tracking-wide text-white/90"><ShieldCheck size={15} /> YOUR CAMPAIGNS, IN ONE PLACE</p>
          <h1 className="max-w-lg text-4xl font-semibold leading-[1.12] tracking-tight xl:text-5xl">Guest posting, with every order in view.</h1>
          <p className="mt-5 max-w-md text-base leading-7 text-white/75">Sign in to follow campaign progress, review requirements and open your completed placement details.</p>
          <div className="mt-9 grid grid-cols-3 gap-3">
            {[[ClipboardList, "Order history", "See each order"], [CheckCircle2, "Live progress", "Track fulfillment"], [ShieldCheck, "Secure account", "Verified email"]].map(([Icon, title, description]) => {
              const FeatureIcon = Icon as typeof ClipboardList;
              return <div key={title as string} className="flex min-w-0 flex-col items-start gap-2 rounded-2xl border border-white/15 bg-white/10 p-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15"><FeatureIcon size={16} /></span><span><span className="block whitespace-nowrap text-sm font-semibold">{title as string}</span><span className="mt-0.5 block whitespace-nowrap text-xs text-white/70">{description as string}</span></span></div>;
            })}
          </div>
        </div>
        <p className="relative z-10 text-xs text-white/60">Your placements, requirements and delivery details stay connected.</p>
      </aside>

      <section className="flex min-h-dvh flex-col px-5 py-4 sm:px-8 sm:py-6 lg:justify-center lg:px-12 lg:py-8 xl:px-16">
        <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col lg:flex-none">
          <header className="flex items-center justify-between gap-3 lg:justify-end">
            <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#315522] lg:hidden"><img src="/icon.svg" alt="" aria-hidden="true" className="h-7 w-7 rounded-lg" /><BrandWordmark /></Link>
            <Link href="/" className="inline-flex items-center gap-1.5 rounded-full px-2 py-2 text-sm font-medium text-[#59624D] transition hover:text-[#26351F]"><ArrowLeft size={15} /><span className="hidden sm:inline">Back to marketplace</span><span className="sm:hidden">Marketplace</span></Link>
          </header>

          <div className="my-auto py-5 lg:py-6">
            {!forgotPassword && <div className="flex gap-1 rounded-full border border-[#E7E8D9] bg-white p-1">
              {(["login", "register"] as const).map((item) => <button key={item} type="button" onClick={() => { setMode(item); setError(""); setNotice(""); setVerificationSent(false); setShowPassword(false); }} className={"flex-1 rounded-full px-3 py-2 text-sm font-semibold transition " + (mode === item ? "bg-[#4F7D32] text-white shadow-sm" : "text-[#6D775F] hover:bg-[#F7F8F3]")}>{item === "login" ? "Sign in" : "Create account"}</button>)}
            </div>}
            <div className="mt-5">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-[28px]">{forgotPassword ? "Reset your password" : mode === "login" ? "Welcome back" : "Create your account"}</h2>
              <p className="mt-1 text-sm leading-relaxed text-[#59624D]">{forgotPassword ? "We’ll email you a secure link to choose a new password." : mode === "login" ? "Sign in to see your order history and updates." : "We’ll send a verification link to your email."}</p>
            </div>
            <form onSubmit={forgotPassword ? requestPasswordReset : submit} className="mt-5 space-y-3">
              {mode === "register" && <div><label htmlFor="account-name" className="mb-1 block text-sm font-medium">Full name</label><input id="account-name" required minLength={2} maxLength={160} autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} className={inputClass} /></div>}
              <div><label htmlFor="account-email" className="mb-1 block text-sm font-medium">Email address</label><input id="account-email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} /></div>
              {!forgotPassword && <div><label htmlFor="account-password" className="mb-1 block text-sm font-medium">Password</label><div className="relative"><input id="account-password" type={showPassword ? "text" : "password"} required minLength={mode === "register" ? 10 : 1} maxLength={128} autoComplete={mode === "register" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass + " pr-12"} /><button type="button" onClick={() => setShowPassword((shown) => !shown)} className="absolute inset-y-0 right-2 inline-flex w-10 items-center justify-center rounded-lg text-[#6D775F] hover:bg-[#F7F8F3] hover:text-[#26351F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>{showPassword ? <Eye size={18} /> : <EyeOff size={18} />}</button></div>{mode === "register" && <p className="mt-1 text-xs text-[#6D775F]">Use at least 10 characters.</p>}</div>}
              {mode === "login" && !forgotPassword && <div className="-mt-1 text-right"><button type="button" onClick={() => { setForgotPassword(true); setError(""); setNotice(""); setPassword(""); }} className="text-sm font-semibold text-[#4F7D32] hover:text-[#3D6428]">Forgot password?</button></div>}
              {error && <p role="alert" className="rounded-xl border border-[#F4C2B7] bg-[#FCEBE7] px-3.5 py-2.5 text-sm leading-relaxed text-[#9E2717]">{error}</p>}
              {notice && <p role="status" className="rounded-xl border border-[#CDE4BE] bg-[#F2F8ED] px-3.5 py-2.5 text-sm leading-relaxed text-[#315B20]">{notice}</p>}
              {(error.includes("Verify your email") || error.includes("verification email")) && <button type="button" onClick={resendVerification} disabled={busy} className="text-sm font-semibold text-[#4F7D32] underline underline-offset-4">Resend verification email</button>}
              {verificationSent && <button type="button" onClick={resendVerification} disabled={busy} className="text-sm font-semibold text-[#4F7D32] underline underline-offset-4">Send a fresh verification link</button>}
              <button type="submit" disabled={busy || verificationSent} className={buttonClass + " w-full !min-h-12 !mt-2"}>{busy ? <><Loader2 size={16} className="animate-spin" /> Please wait…</> : forgotPassword ? "Send reset link" : mode === "login" ? "Sign in to your account" : "Create account"}</button>
            </form>
            {forgotPassword && <button type="button" onClick={() => { setForgotPassword(false); setError(""); setNotice(""); }} className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-[#59624D] hover:text-[#26351F]"><ArrowLeft size={15} /> Back to sign in</button>}
            <p className="mt-3 text-center text-[11px] leading-4 text-[#6D775F]">Secure account <span aria-hidden="true">·</span> Payments handled by provider</p>
          </div>
          <p className="pb-1 text-center text-[11px] text-[#7D8774]">Guest Postings · Secure customer access</p>
        </div>
      </section>
    </main>
  );

  return (
    <main className="min-h-screen overflow-x-clip bg-[#F7F8F3] text-[#26351F]">
      <header className="sticky top-0 z-20 border-b border-[#E7E8D9] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link href="/" className="group flex min-w-0 items-center gap-3" aria-label="Guest Postings home">
            <span className="min-w-0"><span className="flex items-center gap-1.5"><BrandWordmark className="text-[11px]" /></span><span className="block truncate text-sm font-semibold">Customer dashboard</span></span>
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            <Link href="/" aria-label="Back to marketplace" className={`${secondaryClass} min-h-10 px-3 sm:px-4`}><ArrowLeft size={15} /><span className="hidden sm:inline">Marketplace</span></Link>
            <button type="button" onClick={signOut} aria-label="Sign out" className={`${secondaryClass} min-h-10 px-3 sm:px-4`}><LogOut size={15} /><span className="hidden sm:inline">Sign out</span></button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 pb-12 pt-6 sm:px-6 sm:pt-9 lg:px-8">
        <section className="relative overflow-hidden rounded-3xl border border-[#D9E8CE] bg-gradient-to-br from-white via-white to-[#EDF6E7] p-5 shadow-[0_8px_30px_rgba(38,53,31,0.04)] sm:p-7 lg:p-8">
          <div className="relative z-10 flex flex-wrap items-end justify-between gap-5">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-[#EDF6E7] px-3 py-1.5 text-xs font-semibold text-[#3D6428]"><BadgeCheck size={14} /> Verified customer account</p>
              <h1 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">Welcome, {account.fullName.split(" ")[0]}</h1>
              <p className="mt-2 break-all text-sm text-[#59624D]">{account.email}</p>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#59624D]">Your orders, campaign details and published links are collected here.</p>
            </div>
            <button type="button" disabled={busy} onClick={refreshAccount} className={secondaryClass + " min-h-11 bg-white px-4"}>
              <RefreshCw size={15} className={busy ? "animate-spin" : ""} /> {busy ? "Refreshing…" : "Refresh orders"}
            </button>
          </div>
        </section>

        {error && <p role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-[#F4C2B7] bg-[#FCEBE7] px-4 py-3 text-sm leading-relaxed text-[#9E2717]"><CircleX size={17} className="mt-0.5 shrink-0" />{error}</p>}

        <section aria-label="Account order summary" className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          {[
            { label: "Paid orders", value: orders.length.toLocaleString(), icon: ShoppingBag, tone: "bg-[#EAF1FF] text-[#315CA8]" },
            { label: "Open orders", value: counts.active.toLocaleString(), icon: Clock3, tone: "bg-[#FFF4D8] text-[#8A6115]" },
            { label: "Completed", value: counts.completed.toLocaleString(), icon: CheckCircle2, tone: "bg-[#EDF6E7] text-[#3D6428]" },
            { label: "Total spent", value: `$${counts.spent.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, icon: Wallet, tone: "bg-[#F4EDF9] text-[#70478D]" },
          ].map(({ label, value, icon: Icon, tone }) => <article key={label} className="min-w-0 rounded-2xl border border-[#E7E8D9] bg-white p-3.5 shadow-[0_3px_14px_rgba(38,53,31,0.025)] sm:p-5">
            <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="text-[11px] font-medium leading-tight text-[#6D775F] sm:text-xs">{label}</p><p className="mt-2 break-all text-lg font-semibold tracking-tight tabular-nums sm:text-2xl">{value}</p></div><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl sm:h-9 sm:w-9 ${tone}`}><Icon size={16} /></span></div>
          </article>)}
        </section>

        <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(300px,0.82fr)_minmax(0,1.45fr)] xl:gap-6">
          <section className="min-w-0 overflow-hidden rounded-2xl border border-[#E7E8D9] bg-white shadow-[0_4px_18px_rgba(38,53,31,0.035)]">
            <div className="border-b border-[#EEF0E8] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">Order history</h2><p className="mt-0.5 text-xs text-[#6D775F]">Choose an order to view its progress</p></div><span className="rounded-full bg-[#F7F8F3] px-2.5 py-1 text-xs font-semibold tabular-nums">{filteredOrders.length}</span></div>
              {orders.length > 0 && <div className="mt-4 space-y-2.5">
                <label className="relative block"><span className="sr-only">Search orders</span><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#7C8573]" /><input value={orderSearch} onChange={(event) => setOrderSearch(event.target.value)} placeholder="Search order or site" className={`${inputClass} py-2.5 pl-9`} /></label>
                <label className="block"><span className="sr-only">Filter by status</span><select value={orderFilter} onChange={(event) => setOrderFilter(event.target.value as typeof orderFilter)} className={`${inputClass} py-2.5`}><option value="all">All statuses</option><option value="pending">Pending</option><option value="in_progress">In progress</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></label>
              </div>}
            </div>
            {ordersLoading ? <div className="flex items-center justify-center gap-2 px-5 py-10 text-sm text-[#6D775F]"><Loader2 size={17} className="animate-spin" /> Loading your orders…</div> : orders.length === 0 ? <div className="px-5 py-10 text-center sm:px-7"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4F8F0] text-[#4F7D32]"><ClipboardList size={23} /></span><h3 className="mt-4 text-base font-semibold">No orders yet</h3><p className="mx-auto mt-1.5 max-w-xs text-sm leading-relaxed text-[#6D775F]">Paid orders linked to this email will appear here with their status and delivery details.</p><Link href="/" className={buttonClass + " mt-5"}>Browse marketplace <ArrowUpRight size={15} /></Link></div> : filteredOrders.length === 0 ? <div className="px-5 py-10 text-center text-sm text-[#6D775F]">No orders match your search.</div> : <div className="max-h-[320px] overscroll-contain space-y-2 overflow-y-auto p-3 sm:max-h-[480px] sm:p-4 lg:max-h-[720px]">
              {filteredOrders.map((order) => {
                const placements = [...order.order.sites.map((site) => site.domain), ...(order.order.packages ?? []).map((item) => `Guest Posting ×${item.quantity}`)];
                const isSelected = selectedId === order.id;
                return <button key={order.id} type="button" aria-pressed={isSelected} onClick={() => setSelectedId(order.id)} className={`group w-full rounded-xl border p-3.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32] sm:p-4 ${isSelected ? "border-[#4F7D32] bg-[#F4F8F0] shadow-[inset_3px_0_0_#4F7D32]" : "border-[#E7E8D9] hover:border-[#A9C296] hover:bg-[#FCFDFB]"}`}>
                  <div className="flex items-start justify-between gap-2"><span className="min-w-0 truncate text-sm font-semibold">{order.order.orderId}</span><span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${badgeClass(order.status)}`}>{statusLabel(order.status)}</span></div>
                  <p className="mt-2 line-clamp-2 break-words text-xs leading-relaxed text-[#59624D]">{placements.join(", ") || "Guest posting order"}</p>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E7E8D9]/80 pt-2.5 text-xs"><span className="text-[#6D775F]">{formatDate(order.createdAt)}</span><span className="font-semibold tabular-nums text-[#26351F]">${order.order.total.toFixed(2)}</span></div>
                </button>;
              })}
            </div>}
          </section>

          <section aria-label="Selected order details" className="min-w-0 rounded-2xl border border-[#E7E8D9] bg-white p-4 shadow-[0_4px_18px_rgba(38,53,31,0.035)] sm:p-6 lg:p-7">
            {!selected ? <div className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-[#DDE2D5] bg-[#FCFDFB] px-5 text-center text-[#6D775F]"><ClipboardList size={28} /><p className="mt-3 text-sm font-medium text-[#26351F]">Your order details will show here</p><p className="mt-1 max-w-sm text-xs leading-relaxed">Place an order, or choose an order from the history panel.</p></div> : <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E7E8D9] pb-5">
                <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6D775F]">Selected order</p><h2 className="mt-1 break-all text-2xl font-semibold tracking-tight">{selected.order.orderId}</h2><p className="mt-1.5 text-sm text-[#59624D]">Placed {formatDate(selected.createdAt)} · {selected.payment.provider}</p></div>
                <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${badgeClass(selected.status)}`}>{selected.status === "completed" ? <CircleCheck size={14} /> : selected.status === "cancelled" ? <CircleX size={14} /> : <Clock3 size={14} />}{statusLabel(selected.status)}</span>
              </div>

              {selected.status === "cancelled" ? <div className="mt-5 flex items-start gap-3 rounded-xl border border-[#F4C2B7] bg-[#FCEBE7] p-4 text-sm text-[#8F2A1D]"><CircleX size={18} className="mt-0.5 shrink-0" /><div><p className="font-semibold">This order was cancelled</p><p className="mt-1 leading-relaxed">If you have a question about the payment or cancellation, contact our support team.</p></div></div> : <div className="mt-5 rounded-2xl border border-[#E7E8D9] bg-[#FCFDFB] p-4 sm:p-5">
                <div className="grid grid-cols-3 gap-2 sm:gap-4">
                  {["Order received", "In progress", "Completed"].map((label, index) => {
                    const currentStage = selected.status === "completed" ? 2 : selected.status === "in_progress" ? 1 : 0;
                    const done = index < currentStage;
                    const active = index === currentStage;
                    return <div key={label} className="relative text-center">
                      {index < 2 && <span className={`absolute left-[58%] top-4 h-0.5 w-[84%] sm:top-5 ${index < currentStage ? "bg-[#4F7D32]" : "bg-[#DDE2D5]"}`} />}
                      <span className={`relative mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold sm:h-10 sm:w-10 ${done || active ? "bg-[#4F7D32] text-white" : "border border-[#DDE2D5] bg-white text-[#8A927F]"}`}>{done ? <Check size={15} /> : index + 1}</span>
                      <p className={`relative mt-2 text-[10px] leading-tight sm:text-xs ${active ? "font-semibold text-[#315B20]" : done ? "font-medium text-[#59624D]" : "text-[#8A927F]"}`}>{label}</p>
                    </div>;
                  })}
                </div>
                <p className="mt-4 border-t border-[#E7E8D9] pt-3 text-xs leading-relaxed text-[#59624D]">{selected.status === "completed" ? "Your order is complete. Publication files and links are below." : selected.status === "in_progress" ? "Our team is working on your order. We’ll email you when it’s complete." : "Payment is confirmed. Your order is waiting for fulfillment."}</p>
              </div>}

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-[#F7F8F3] p-4"><p className="text-xs font-medium uppercase tracking-wide text-[#6D775F]">Amount paid</p><p className="mt-1 text-xl font-semibold tabular-nums">${selected.order.total.toFixed(2)} <span className="text-xs font-medium text-[#59624D]">USD</span></p><p className="mt-1 text-xs text-[#59624D]">{selected.payment.provider} · {statusLabel(selected.payment.status)}</p></div>
                <div className="rounded-xl bg-[#F7F8F3] p-4"><p className="text-xs font-medium uppercase tracking-wide text-[#6D775F]">Placements</p><p className="mt-1 text-xl font-semibold tabular-nums">{selected.order.sites.length + (selected.order.packages ?? []).reduce((sum, item) => sum + item.quantity, 0)}</p><p className="mt-1 text-xs text-[#59624D]">Sites and guest post links</p></div>
              </div>

              <section className="mt-6"><div className="flex items-end justify-between gap-3"><div><h3 className="text-sm font-semibold">Order placements</h3><p className="mt-0.5 text-xs text-[#6D775F]">The services included in this order</p></div><span className="text-xs font-medium text-[#6D775F]">{selected.order.sites.length + (selected.order.packages ?? []).reduce((sum, item) => sum + item.quantity, 0)} total</span></div>
                <div className="mt-3 divide-y divide-[#EEF0E8] rounded-xl border border-[#E7E8D9] px-3 sm:px-4">
                  {selected.order.sites.map((site) => <div key={site.domain} className="flex min-w-0 items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="break-all text-sm font-semibold text-[#26351F]">{site.domain}</p><p className="mt-0.5 text-xs text-[#6D775F]">{site.category}</p></div><span className="shrink-0 text-sm font-semibold tabular-nums">${site.price.toFixed(2)}</span></div>)}
                  {(selected.order.packages ?? []).map((item) => <div key={item.id} className="flex min-w-0 items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="break-words text-sm font-semibold text-[#26351F]">Guest posting · {item.niche}</p><p className="mt-0.5 break-words text-xs text-[#6D775F]">{item.country ?? "Any Country"} · {item.authorityTier} · {item.trafficTier} · {item.quantity} links</p></div><span className="shrink-0 text-sm font-semibold tabular-nums">${(item.unitPrice * item.quantity).toFixed(2)}</span></div>)}
                </div>
              </section>

              <details className="mt-5 rounded-xl border border-[#E7E8D9] bg-white">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-sm font-semibold"><span>Campaign requirements</span><ChevronRight size={16} className="text-[#6D775F] transition-transform open:rotate-90" /></summary>
                <div className="border-t border-[#EEF0E8] px-4 py-4">
                  <dl className="grid gap-x-5 gap-y-3 text-sm sm:grid-cols-2">{[["Website to promote", selected.order.website], ["Brand", selected.order.brand], ["Article service", [selected.order.articleChoice, selected.order.articleMethod].filter(Boolean).join(" · ")], ["Topic", selected.order.topic], ["Primary keyword", selected.order.primaryKeyword], ["Secondary keywords", selected.order.secondaryKeywords], ["Target URL", selected.order.targetUrl], ["Length and tone", [selected.order.wordCount, selected.order.tone].filter(Boolean).join(" · ")], ["Special instructions", selected.order.instructions]].filter((item) => Boolean(item[1])).map(([label, value]) => <div key={String(label)} className="min-w-0"><dt className="text-xs font-medium text-[#6D775F]">{label}</dt><dd className="mt-0.5 break-words whitespace-pre-wrap text-[#26351F]">{value}</dd></div>)}</dl>
                  {safeHttpLink(selected.order.articleLink) && <a href={safeHttpLink(selected.order.articleLink)} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 break-all text-sm font-semibold text-[#4F7D32] underline underline-offset-4">Open submitted article <ArrowUpRight size={14} className="shrink-0" /></a>}
                  {selected.order.articleText && <details className="mt-4 rounded-xl bg-[#F7F8F3] p-3"><summary className="cursor-pointer text-sm font-medium">View submitted article text</summary><p className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap text-xs leading-relaxed text-[#59624D]">{selected.order.articleText}</p></details>}
                </div>
              </details>

              {selected.status === "completed" ? <section className="mt-5 rounded-2xl border border-[#CDE4BE] bg-[#F2F8ED] p-4 sm:p-5"><div className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#3D6428]"><CircleCheck size={19} /></span><div><h3 className="text-sm font-semibold text-[#315B20]">Your order is complete</h3><p className="mt-0.5 text-xs leading-relaxed text-[#527343]">Publication details and delivery files from our team.</p></div></div>
                {selected.message && <p className="mt-4 whitespace-pre-wrap rounded-xl border border-[#D9E8CE] bg-white/80 p-3.5 text-sm leading-relaxed text-[#26351F]">{selected.message}</p>}
                {selected.completionLinks.filter((url) => safeHttpLink(url)).length > 0 && <div className="mt-4 space-y-2">{selected.completionLinks.filter((url) => safeHttpLink(url)).map((url, index) => <a key={url + index} href={safeHttpLink(url)} target="_blank" rel="noopener noreferrer" className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-[#D9E8CE] bg-white px-3.5 py-3 text-sm transition hover:border-[#4F7D32]"><span className="min-w-0 break-all font-medium text-[#315B20]">{url}</span><ArrowUpRight size={15} className="shrink-0" /></a>)}</div>}
                {!selected.message && !selected.completionLinks.some((url) => safeHttpLink(url)) && <p className="mt-3 text-sm text-[#59624D]">Your publication report will appear here when it is ready.</p>}
              </section> : selected.status !== "cancelled" && <p className="mt-5 flex items-start gap-2 rounded-xl bg-[#FFF8E8] p-3.5 text-xs leading-relaxed text-[#70551B]"><Clock3 size={16} className="mt-0.5 shrink-0" />We’ll keep this order updated here and email you when it is complete.</p>}
            </>}
          </section>
        </div>
      </div>
    </main>
  );
}
