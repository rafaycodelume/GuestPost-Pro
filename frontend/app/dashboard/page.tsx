"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { adminDashboard, adminListContactInquiries, adminListOrders, adminLogin, adminSendCompletionEmail, adminSendOrderNotificationEmail, adminUpdateOrder, type AdminDashboardData, type AdminDashboardPeriod, type AdminOrder, type AdminStatus, type ContactInquiry } from "@/lib/api";
import BrandWordmark from "../_components/BrandWordmark";
import { ArrowLeft, ArrowUpRight, BarChart3, BookOpenText, Check, ClipboardList, Loader2, LogOut, Mail, MessageSquareText, Plus, RefreshCw, Search, ShieldCheck, ShoppingBag, Users, Wallet, X } from "lucide-react";

const statuses: Array<{ value: AdminStatus | "all"; label: string }> = [
  { value: "pending", label: "Pending" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "all", label: "All paid orders" },
];

const inputClass = "w-full rounded-xl border border-[#E7E8D9] bg-white px-3.5 py-2.5 text-sm text-[#26351F] outline-none focus:border-[#4F7D32] focus:ring-2 focus:ring-[#FFF8E8]";
const buttonClass = "inline-flex items-center justify-center gap-2 rounded-full bg-[#4F7D32] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#3D6428] disabled:cursor-not-allowed disabled:opacity-60";
const secondaryClass = "inline-flex items-center justify-center gap-2 rounded-full border border-[#E7E8D9] bg-white px-4 py-2.5 text-sm font-medium text-[#26351F] transition hover:border-[#4F7D32] disabled:cursor-not-allowed disabled:opacity-60";

function dateLabel(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString();
}

function statusLabel(status: AdminStatus) {
  return status.replace("_", " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

function isHttpUrl(value: string) {
  try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; }
}

function fileLinkTitle(value: string, index: number) {
  try {
    const url = new URL(value);
    if (url.hostname === "docs.google.com" && url.pathname.startsWith("/spreadsheets/")) return `Google Sheet ${index + 1}`;
    if (url.hostname === "drive.google.com") return `Google Drive file ${index + 1}`;
  } catch { /* Invalid URLs are surfaced before saving. */ }
  return `Shared file ${index + 1}`;
}

function fileLinkAction(value: string) {
  try {
    const url = new URL(value);
    if (url.hostname === "docs.google.com" && url.pathname.startsWith("/spreadsheets/")) return "Open Google Sheet";
    if (url.hostname === "drive.google.com") return "Open Google Drive file";
  } catch { /* Invalid URLs are surfaced before saving. */ }
  return "Open shared file";
}

function periodLabel(bucket: string, period: AdminDashboardPeriod) {
  if (period === "year") return bucket;
  const date = new Date(`${bucket}${period === "month" ? "-01" : ""}T00:00:00`);
  if (!Number.isFinite(date.getTime())) return bucket;
  return period === "month" ? date.toLocaleDateString(undefined, { month: "long", year: "numeric" }) : date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export default function AdminOrdersPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [contactInquiries, setContactInquiries] = useState<ContactInquiry[]>([]);
  const [inquiryError, setInquiryError] = useState("");
  const [loadingInquiries, setLoadingInquiries] = useState(false);
  const [analytics, setAnalytics] = useState<AdminDashboardData | null>(null);
  const [analyticsPeriod, setAnalyticsPeriod] = useState<AdminDashboardPeriod>("month");
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [statusFilter, setStatusFilter] = useState<AdminStatus | "all">("pending");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [sendingAdminNotification, setSendingAdminNotification] = useState(false);
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [orderNotificationConfigured, setOrderNotificationConfigured] = useState(false);
  const [status, setStatus] = useState<AdminStatus>("pending");
  const [message, setMessage] = useState("");
  const [completionLinks, setCompletionLinks] = useState<string[]>([""]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const saved = sessionStorage.getItem("guestpost-pro.admin-token");
    if (saved) setToken(saved);
  }, []);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    adminListOrders(token, statusFilter).then((result) => {
      if (cancelled) return;
      setOrders(result.orders);
      setEmailConfigured(result.emailConfigured);
      setOrderNotificationConfigured(result.orderNotificationConfigured);
      setSelectedId((current) => result.orders.some((order) => order.id === current) ? current : (result.orders[0]?.id ?? ""));
    }).catch((reason: unknown) => {
      if (cancelled) return;
      const text = reason instanceof Error ? reason.message : "Orders could not be loaded.";
      setError(text);
      if (text.includes("sign-in")) {
        sessionStorage.removeItem("guestpost-pro.admin-token");
        setToken("");
      }
    }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token, statusFilter]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const refreshInquiries = () => {
      setLoadingInquiries(true);
      adminListContactInquiries(token).then(({ inquiries }) => {
        if (!cancelled) { setContactInquiries(inquiries); setInquiryError(""); }
      }).catch((reason: unknown) => {
        if (!cancelled) setInquiryError(reason instanceof Error ? reason.message : "Contact inquiries could not be loaded.");
      }).finally(() => { if (!cancelled) setLoadingInquiries(false); });
    };
    const refreshWhenVisible = () => { if (document.visibilityState === "visible") refreshInquiries(); };
    refreshInquiries();
    const interval = window.setInterval(refreshInquiries, 20_000);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoadingAnalytics(true);
    adminDashboard(token, analyticsPeriod).then((result) => {
      if (!cancelled) setAnalytics(result);
    }).catch((reason: unknown) => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : "Dashboard analytics could not be loaded.");
    }).finally(() => { if (!cancelled) setLoadingAnalytics(false); });
    return () => { cancelled = true; };
  }, [token, analyticsPeriod]);

  const selected = orders.find((order) => order.id === selectedId) ?? null;
  const completionEmailPlacements = selected ? [
    ...selected.order.sites.map((site) => `${site.domain}${site.category ? ` · ${site.category}` : ""} · $${site.price}`),
    ...(selected.order.packages ?? []).map((item) => `Guest Posting · ${item.niche} · ${item.country ?? "Any Country"} · ${item.authorityTier} · ${item.trafficTier} · ${item.quantity} links · $${(item.unitPrice ?? 0) * item.quantity}`),
  ] : [];
  const completionPreviewMessage = message.trim() || "Your order has been completed. Thank you for choosing Guest Postings.";
  const activeCompletionLinks = completionLinks.map((link) => link.trim()).filter(Boolean);

  useEffect(() => {
    if (!selected) return;
    setStatus(selected.status);
    setMessage(selected.message);
    setCompletionLinks(selected.completionLinks?.length ? selected.completionLinks : [""]);
    setNotice("");
  }, [selected?.id]);

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return orders;
    return orders.filter((order) => [
      order.order.orderId,
      order.order.fullName,
      order.order.email,
      ...order.order.sites.map((site) => site.domain),
      ...(order.order.packages ?? []).map((item) => item.niche),
    ].some((value) => value?.toLowerCase().includes(query)));
  }, [orders, search]);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginBusy(true);
    setLoginError("");
    try {
      const result = await adminLogin(password);
      sessionStorage.setItem("guestpost-pro.admin-token", result.token);
      setPassword("");
      setToken(result.token);
    } catch (reason) {
      setLoginError(reason instanceof Error ? reason.message : "Admin sign-in failed.");
    } finally { setLoginBusy(false); }
  }

  function signOut() {
    sessionStorage.removeItem("guestpost-pro.admin-token");
    setToken("");
    setOrders([]);
    setContactInquiries([]);
    setSelectedId("");
  }

  async function refreshOrders() {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const [result, analyticsResult, inquiryResult] = await Promise.all([adminListOrders(token, statusFilter), adminDashboard(token, analyticsPeriod), adminListContactInquiries(token)]);
      setOrders(result.orders);
      setAnalytics(analyticsResult);
      setContactInquiries(inquiryResult.inquiries);
      setEmailConfigured(result.emailConfigured);
      setOrderNotificationConfigured(result.orderNotificationConfigured);
      setSelectedId((current) => result.orders.some((order) => order.id === current) ? current : (result.orders[0]?.id ?? ""));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Orders could not be loaded.");
    } finally { setLoading(false); }
  }

  async function saveOrderStatus() {
    if (!selected || !token) return;
    const links = completionLinks.map((link) => link.trim()).filter(Boolean);
    if (!links.every(isHttpUrl)) { setError("Enter a valid http or https link for each file."); return; }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await adminUpdateOrder(token, selected.id, status, message, links);
      setOrders((current) => current.map((order) => order.id === selected.id ? result.order : order));
      setEmailConfigured(result.emailConfigured);
      setNotice("Order status saved.");
      if (statusFilter !== "all" && statusFilter !== status) setStatusFilter(status);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Order status could not be saved.");
    } finally { setSaving(false); }
  }

  async function sendCompletionEmail() {
    if (!selected || !token) return;
    const links = completionLinks.map((link) => link.trim()).filter(Boolean);
    if (!links.every(isHttpUrl)) { setError("Enter a valid http or https link for each file."); return; }
    setSendingEmail(true);
    setError("");
    setNotice("");
    try {
      let completionOrder = selected;
      const linksChanged = JSON.stringify(selected.completionLinks ?? []) !== JSON.stringify(links);
      if (selected.status !== "completed" || selected.message !== message || linksChanged) {
        const updated = await adminUpdateOrder(token, selected.id, "completed", message, links);
        completionOrder = updated.order;
        setOrders((current) => current.map((order) => order.id === selected.id ? updated.order : order));
        setEmailConfigured(updated.emailConfigured);
        setStatus("completed");
        if (statusFilter !== "all" && statusFilter !== "completed") setStatusFilter("completed");
      }
      const result = await adminSendCompletionEmail(token, completionOrder.id, message, links);
      setOrders((current) => current.map((order) => order.id === selected.id ? result.order : order));
      setNotice(`Completion email sent to ${selected.order.email}.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Completion email could not be sent.");
    } finally { setSendingEmail(false); }
  }

  async function sendAdminNotificationEmail() {
    if (!selected || !token) return;
    setSendingAdminNotification(true);
    setError("");
    setNotice("");
    try {
      const result = await adminSendOrderNotificationEmail(token, selected.id);
      setOrders((current) => current.map((order) => order.id === selected.id ? result.order : order));
      setOrderNotificationConfigured(result.orderNotificationConfigured);
      setNotice("Admin order alert sent.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Admin order alert could not be sent.");
    } finally { setSendingAdminNotification(false); }
  }

  if (!token) {
    return (
      <main className="min-h-screen bg-[#FFFDF7] px-4 py-12 text-[#26351F] sm:px-6">
        <section className="mx-auto max-w-[440px] rounded-3xl border border-[#E7E8D9] bg-white p-7 shadow-[0_18px_50px_rgba(38,53,31,0.07)] sm:p-9">
          <Link href="/" className={`${secondaryClass} mb-5`}><ArrowLeft size={15} /> Back to home</Link>
          <p className="mb-5"><BrandWordmark className="text-sm" /></p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">Admin dashboard</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#59624D]">Sign in to review business analytics, customer orders and website contact messages.</p>
          <form onSubmit={signIn} className="mt-7 space-y-4">
            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#6D775F]">Admin password</label>
              <input id="admin-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} />
            </div>
            {loginError && <p role="alert" className="rounded-xl border border-[#D9361E]/20 bg-[#D9361E]/5 px-3 py-2.5 text-sm text-[#9E2717]">{loginError}</p>}
            <button type="submit" disabled={loginBusy} className={`${buttonClass} w-full`}>
              {loginBusy ? <><Loader2 size={16} className="animate-spin" /> Signing in…</> : "Sign in"}
            </button>
          </form>
        </section>
      </main>
    );
  }

  const metricCards = analytics ? [
    { label: "Registered users", value: analytics.summary.usersTotal.toLocaleString(), note: `${analytics.summary.verifiedUsers.toLocaleString()} verified · ${analytics.summary.pendingVerifications.toLocaleString()} pending`, icon: Users, tone: "bg-[#EDF6E7] text-[#3D6428]" },
    { label: "Total orders", value: analytics.summary.ordersTotal.toLocaleString(), note: `${analytics.summary.paidOrders.toLocaleString()} paid orders`, icon: ShoppingBag, tone: "bg-[#FFF4D8] text-[#8A6115]" },
    { label: "Paid revenue", value: `$${analytics.summary.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, note: "Successful payments · USD", icon: Wallet, tone: "bg-[#EAF1FF] text-[#315CA8]" },
    { label: "Open orders", value: (analytics.summary.pendingOrders + analytics.summary.inProgressOrders).toLocaleString(), note: `${analytics.summary.pendingOrders} pending · ${analytics.summary.inProgressOrders} in progress`, icon: BarChart3, tone: "bg-[#FCEBE7] text-[#9E2717]" },
  ] : [];

  return (
    <main className="min-h-screen bg-[#F7F8F3] text-[#26351F]">
      <header className="sticky top-0 z-20 border-b border-[#E7E8D9] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1480px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div><p className="flex items-center gap-1.5"><BrandWordmark className="text-[11px]" /><span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6D775F]">· Admin</span></p><h1 className="text-base font-semibold sm:text-lg">Dashboard</h1></div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" aria-label="Back to home" title="Back to home" className={secondaryClass}><ArrowLeft size={15} /><span className="hidden sm:inline">Home</span></Link>
            <Link href="/dashboard/blogs" aria-label="Blog studio" title="Blog studio" className={secondaryClass}><BookOpenText size={15} /><span className="hidden sm:inline">Blog studio</span></Link>
            <span className="mr-1 hidden items-center gap-1.5 rounded-full bg-[#EDF6E7] px-3 py-1.5 text-xs font-medium text-[#3D6428] md:inline-flex"><span className="h-1.5 w-1.5 rounded-full bg-[#4F7D32]" /> Admin workspace</span>
            <button type="button" onClick={refreshOrders} disabled={loading} aria-label="Refresh orders" className={secondaryClass}><RefreshCw size={15} className={loading ? "animate-spin" : ""} /><span className="hidden sm:inline">Refresh</span></button>
            <button type="button" onClick={signOut} className={secondaryClass}><LogOut size={15} /><span className="hidden sm:inline">Sign out</span></button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1480px] px-4 pb-10 pt-6 sm:px-6 sm:pt-8 lg:px-8">
        <section className="mb-8 rounded-3xl border border-[#E7E8D9] bg-gradient-to-br from-white via-white to-[#F1F7EB] p-5 shadow-[0_8px_30px_rgba(38,53,31,0.04)] sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#4F7D32]">Business overview</p><h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Your marketplace at a glance</h2><p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#59624D]">Track customer signups, paid orders, revenue and fulfillment across the business.</p></div>
            <label className="min-w-40 text-xs font-semibold uppercase tracking-wide text-[#6D775F]">Group activity by<select aria-label="Group analytics by" value={analyticsPeriod} onChange={(event) => setAnalyticsPeriod(event.target.value as AdminDashboardPeriod)} className={`${inputClass} mt-1.5 bg-white text-sm font-medium normal-case tracking-normal`}><option value="day">Day</option><option value="month">Month</option><option value="year">Year</option></select></label>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {metricCards.map(({ label, value, note, icon: Icon, tone }) => <article key={label} className="rounded-2xl border border-[#E7E8D9] bg-white p-4 sm:p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-medium text-[#6D775F]">{label}</p><p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-[#26351F]">{value}</p></div><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}><Icon size={19} /></span></div><p className="mt-3 text-xs text-[#6D775F]">{note}</p></article>)}
          </div>
          <div className="mt-5 overflow-hidden rounded-2xl border border-[#E7E8D9] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E8D9] px-4 py-3.5"><div><h3 className="font-semibold">Signups &amp; orders by {analyticsPeriod}</h3><p className="mt-0.5 text-xs text-[#6D775F]">All-time records · dates shown in UTC</p></div><span className="text-xs text-[#6D775F]">{loadingAnalytics ? "Updating…" : `${analytics?.periods.length ?? 0} periods`}</span></div>
            <div className="max-h-[420px] overflow-auto">
              {!analytics && loadingAnalytics ? <p className="p-6 text-center text-sm text-[#6D775F]">Loading analytics…</p> : analytics?.periods.length ? <table className="w-full min-w-[760px] text-left text-sm"><thead className="sticky top-0 bg-[#F7F8F3] text-xs uppercase tracking-wide text-[#6D775F]"><tr><th className="px-4 py-3 font-semibold">Period</th><th className="px-4 py-3 font-semibold">Signups</th><th className="px-4 py-3 font-semibold">Verified</th><th className="px-4 py-3 font-semibold">Orders</th><th className="px-4 py-3 font-semibold">Paid</th><th className="px-4 py-3 font-semibold">Revenue</th><th className="px-4 py-3 font-semibold">Fulfilled</th></tr></thead><tbody className="divide-y divide-[#EEF0E8]">{analytics.periods.map((row) => <tr key={row.bucket} className="hover:bg-[#FCFDFB]"><td className="whitespace-nowrap px-4 py-3 font-medium text-[#26351F]">{periodLabel(row.bucket, analyticsPeriod)}</td><td className="px-4 py-3 tabular-nums">{row.signups}</td><td className="px-4 py-3 tabular-nums">{row.verifiedSignups}</td><td className="px-4 py-3 tabular-nums">{row.orders}</td><td className="px-4 py-3 tabular-nums">{row.paidOrders}</td><td className="px-4 py-3 tabular-nums">${row.revenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td><td className="px-4 py-3 tabular-nums">{row.completedOrders}</td></tr>)}</tbody></table> : <p className="p-6 text-center text-sm text-[#6D775F]">No signup or order activity for this period yet.</p>}
            </div>
          </div>
        </section>
        <section aria-label="Contact inquiries" className="mb-8 overflow-hidden rounded-2xl border border-[#E7E8D9] bg-white shadow-[0_4px_18px_rgba(38,53,31,0.035)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF0E8] px-4 py-4 sm:px-5">
            <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF1FF] text-[#315CA8]"><MessageSquareText size={18} /></span><div><h2 className="font-semibold">Contact inbox</h2><p className="mt-0.5 text-xs text-[#6D775F]">Messages submitted from the website contact widget · auto-refreshes</p></div></div>
            <span className="rounded-full bg-[#F7F8F3] px-3 py-1.5 text-xs font-semibold tabular-nums text-[#59624D]">{contactInquiries.length} {contactInquiries.length === 1 ? "message" : "messages"}</span>
          </div>
          <div className="max-h-[520px] space-y-2 overflow-y-auto p-3 sm:p-4">
            {inquiryError && <p role="alert" className="rounded-xl border border-[#F4C2B7] bg-[#FCEBE7] px-4 py-3 text-sm text-[#9E2717]">Contact inbox could not refresh. {inquiryError}</p>}
            {loadingInquiries && contactInquiries.length === 0 ? <p className="p-6 text-center text-sm text-[#6D775F]">Loading contact messages…</p> : contactInquiries.length === 0 ? !inquiryError && <div className="rounded-xl border border-dashed border-[#E7E8D9] px-5 py-8 text-center"><Mail size={22} className="mx-auto text-[#8A927F]" /><p className="mt-2 text-sm font-medium text-[#26351F]">No contact messages yet</p><p className="mt-1 text-xs text-[#6D775F]">New website inquiries will appear here.</p></div> : contactInquiries.map((inquiry) => <details key={inquiry.id} className="group rounded-xl border border-[#E7E8D9] bg-[#FCFDFB]">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-3.5 py-3.5 sm:px-4"><div className="flex min-w-0 items-start gap-3"><span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#4F7D32]"><Mail size={15} /></span><div className="min-w-0"><p className="truncate text-sm font-semibold text-[#26351F]">{inquiry.subject}</p><p className="mt-1 truncate text-xs text-[#59624D]">{inquiry.name} · {inquiry.email} · Ref {inquiry.id.slice(0, 8)}</p></div></div><time dateTime={inquiry.createdAt} className="shrink-0 pt-0.5 text-[11px] text-[#6D775F]">{dateLabel(inquiry.createdAt)}</time></summary>
              <div className="border-t border-[#EEF0E8] px-4 py-4 sm:ml-11"><p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#26351F]">{inquiry.message}</p><p className={`mt-3 text-xs ${inquiry.notificationEmailSentAt ? "text-[#3D6428]" : "text-[#9E6117]"}`}>{inquiry.notificationEmailSentAt ? `Admin email sent ${dateLabel(inquiry.notificationEmailSentAt)}` : inquiry.notificationEmailError ? `Admin email alert: ${inquiry.notificationEmailError}` : "Admin email alert not sent"}</p><a href={`mailto:${encodeURIComponent(inquiry.email)}?subject=${encodeURIComponent(`Re: ${inquiry.subject}`)}`} className="mt-4 inline-flex min-h-9 items-center gap-2 rounded-full border border-[#D9E8CE] bg-white px-3.5 py-2 text-xs font-semibold text-[#3D6428] transition hover:border-[#4F7D32] hover:bg-[#F2F8ED]"><Mail size={14} /> Reply to {inquiry.name}</a></div>
            </details>)}
          </div>
        </section>
        <div className="mb-6 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#4F7D32]">Order management</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Manage customer orders</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#59624D]">Review paid orders, check the customer brief, and send publication details when work is complete.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="min-w-32 rounded-2xl border border-[#E7E8D9] bg-white px-4 py-3 shadow-[0_2px_10px_rgba(38,53,31,0.03)]"><p className="text-[11px] font-medium uppercase tracking-wide text-[#6D775F]">Orders loaded</p><p className="mt-1 text-xl font-semibold">{orders.length}<span className="ml-1 text-xs font-medium text-[#6D775F]">/ 300</span></p></div>
            <div className="min-w-32 rounded-2xl border border-[#E7E8D9] bg-white px-4 py-3 shadow-[0_2px_10px_rgba(38,53,31,0.03)]"><p className="text-[11px] font-medium uppercase tracking-wide text-[#6D775F]">Current queue</p><p className="mt-1 text-base font-semibold">{statuses.find((item) => item.value === statusFilter)?.label ?? "Orders"}</p></div>
            {selected && <div className="min-w-32 rounded-2xl border border-[#D9E8CE] bg-[#EDF6E7] px-4 py-3"><p className="text-[11px] font-medium uppercase tracking-wide text-[#527343]">Selected total</p><p className="mt-1 text-xl font-semibold text-[#315B20]">${selected.order.total} <span className="text-xs font-medium">USD</span></p></div>}
          </div>
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(320px,390px)_minmax(0,1fr)] xl:grid-cols-[minmax(340px,410px)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-2xl border border-[#E7E8D9] bg-white p-4 shadow-[0_4px_18px_rgba(38,53,31,0.035)] sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h3 className="font-semibold">Order queue</h3><p className="mt-0.5 text-xs text-[#6D775F]">Newest first · up to 300</p></div>
            <span className="rounded-full bg-[#EDF6E7] px-3 py-1 text-xs font-semibold text-[#3D6428]">{filteredOrders.length} {filteredOrders.length === 1 ? "order" : "orders"}</span>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_145px]">
            <label className="relative"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6D775F]" /><input aria-label="Search orders" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search order, customer, site" className={`${inputClass} pl-9`} /></label>
            <select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as AdminStatus | "all")} className={inputClass}>{statuses.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
          </div>
          {error && <p role="alert" className="mt-3 rounded-xl border border-[#D9361E]/20 bg-[#D9361E]/5 px-3 py-2.5 text-sm text-[#9E2717]">{error}</p>}
          <div className="mt-4 space-y-2">
            {loading && orders.length === 0 && <p className="py-8 text-center text-sm text-[#6D775F]">Loading orders…</p>}
            {!loading && filteredOrders.length === 0 && <p className="rounded-xl bg-[#FFFDF7] px-4 py-8 text-center text-sm text-[#6D775F]">No paid orders match this filter yet.</p>}
            {filteredOrders.map((order) => (
              <button key={order.id} type="button" onClick={() => setSelectedId(order.id)} className={`w-full rounded-xl border p-3.5 text-left transition ${selectedId === order.id ? "border-[#4F7D32] bg-[#F4F8F0] shadow-[inset_3px_0_0_#4F7D32]" : "border-[#E7E8D9] bg-white hover:border-[#A9C296] hover:bg-[#FCFDFB]"}`}>
                <div className="flex items-start justify-between gap-3"><span className="min-w-0 truncate text-sm font-semibold">{order.order.orderId}</span><span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${order.status === "completed" ? "bg-[#EAF3E5] text-[#3D6428]" : order.status === "cancelled" ? "bg-[#FCEBE7] text-[#9E2717]" : "bg-[#FFF1CB] text-[#70551B]"}`}>{statusLabel(order.status)}</span></div>
                <p className="mt-1 truncate text-sm text-[#59624D]">{order.order.fullName} · {order.order.email}</p>
                <div className="mt-2 flex items-center justify-between gap-3 text-xs text-[#6D775F]"><span className="truncate">{[...order.order.sites.map((site) => site.domain), ...(order.order.packages ?? []).map((item) => `Guest Posting ×${item.quantity}`)].join(", ")}</span><span className="shrink-0 font-semibold text-[#26351F]">${order.order.total} USD</span></div>
              </button>
            ))}
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-[#E7E8D9] bg-white p-4 shadow-[0_4px_18px_rgba(38,53,31,0.035)] sm:p-6 lg:p-7">
          {!selected ? <div className="flex min-h-64 flex-col items-center justify-center text-center text-[#6D775F]"><ClipboardList size={28} /><p className="mt-3 text-sm">Select an order to view its full brief.</p></div> : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E7E8D9] pb-5">
                <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6D775F]">Order detail</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">{selected.order.orderId}</h2><p className="mt-1 text-sm text-[#59624D]">Paid with {selected.payment.provider} · {dateLabel(selected.createdAt)}</p></div>
                <div className="flex flex-wrap gap-2"><span className="rounded-full bg-[#EAF3E5] px-3 py-1.5 text-xs font-semibold text-[#3D6428]">Payment {selected.payment.status}</span><span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${selected.status === "completed" ? "bg-[#EAF3E5] text-[#3D6428]" : selected.status === "cancelled" ? "bg-[#FCEBE7] text-[#9E2717]" : "bg-[#FFF1CB] text-[#70551B]"}`}>{statusLabel(selected.status)}</span></div>
              </div>

              {notice && <p role="status" className="mt-4 rounded-xl border border-[#A9C296] bg-[#EAF3E5] px-3.5 py-2.5 text-sm text-[#3D6428]">{notice}</p>}

              <div className="mt-5 grid gap-5 xl:grid-cols-2">
                <div className="space-y-5">
                  <article className="rounded-2xl bg-[#FFFDF7] p-4">
                    <h3 className="text-sm font-semibold">Customer</h3>
                    <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                      <div><dt className="text-xs text-[#6D775F]">Name</dt><dd className="mt-0.5 font-medium">{selected.order.fullName}</dd></div>
                      <div><dt className="text-xs text-[#6D775F]">Email</dt><dd className="mt-0.5 break-all font-medium">{selected.order.email}</dd></div>
                      <div><dt className="text-xs text-[#6D775F]">WhatsApp / Telegram</dt><dd className="mt-0.5 break-all font-medium">{selected.order.contact ?? selected.order.whatsapp ?? selected.order.phone ?? "—"}</dd></div>
                      <div><dt className="text-xs text-[#6D775F]">Website</dt><dd className="mt-0.5 break-all font-medium">{selected.order.website}</dd></div>
                      {selected.order.brand && <div><dt className="text-xs text-[#6D775F]">Brand</dt><dd className="mt-0.5 font-medium">{selected.order.brand}</dd></div>}
                    </dl>
                  </article>

                  <article className="rounded-2xl bg-[#FFFDF7] p-4">
                    <h3 className="text-sm font-semibold">Placements and price</h3>
                    <ul className="mt-3 space-y-2 text-sm">{selected.order.sites.map((site) => <li key={site.domain} className="flex items-center justify-between gap-3"><span className="min-w-0 break-all">{site.domain} <span className="text-[#6D775F]">· {site.category}</span></span><span className="shrink-0 font-medium">${site.price}</span></li>)}</ul>
                    {(selected.order.packages ?? []).map((item) => <div key={item.id} className="mt-3 rounded-xl border border-[#E7E8D9] bg-white p-3 text-sm"><div className="flex items-center justify-between gap-3"><span className="font-medium">Guest Posting Package</span><span className="shrink-0 font-medium">${item.unitPrice * item.quantity}</span></div><p className="mt-1 text-xs text-[#59624D]">{item.quantity} links · {item.niche} · {item.country ?? 'Any Country'} · {item.authorityTier} · {item.trafficTier}</p></div>)}
                    <div className="mt-3 space-y-1 border-t border-[#E7E8D9] pt-3 text-sm text-[#59624D]">
                      <p className="flex justify-between gap-3"><span>Placements subtotal</span><span>${selected.order.subtotal}</span></p>
                      <p className="flex justify-between gap-3"><span>Article writing</span><span>${selected.order.articleWriting}</span></p>
                      <p className="flex justify-between gap-3"><span>Word count extra</span><span>${selected.order.wordExtra}</span></p>
                      <p className="flex justify-between gap-3 border-t border-[#E7E8D9] pt-2 font-semibold text-[#26351F]"><span>Paid total</span><span>${selected.order.total} USD</span></p>
                    </div>
                  </article>

                  <article className="rounded-2xl bg-[#FFFDF7] p-4">
                    <h3 className="text-sm font-semibold">Article requirements</h3>
                    <dl className="mt-3 space-y-3 text-sm">
                      <div><dt className="text-xs text-[#6D775F]">Article</dt><dd className="mt-0.5">{selected.order.articleChoice}{selected.order.articleMethod ? ` · ${selected.order.articleMethod}` : ""}</dd></div>
                      {selected.order.topic && <div><dt className="text-xs text-[#6D775F]">Topic</dt><dd className="mt-0.5 whitespace-pre-wrap">{selected.order.topic}</dd></div>}
                      {selected.order.primaryKeyword && <div><dt className="text-xs text-[#6D775F]">Primary keyword</dt><dd className="mt-0.5">{selected.order.primaryKeyword}</dd></div>}
                      {selected.order.secondaryKeywords && <div><dt className="text-xs text-[#6D775F]">Secondary keywords</dt><dd className="mt-0.5 whitespace-pre-wrap">{selected.order.secondaryKeywords}</dd></div>}
                      {selected.order.targetUrl && <div><dt className="text-xs text-[#6D775F]">Target URL</dt><dd className="mt-0.5 break-all">{selected.order.targetUrl}</dd></div>}
                      {selected.order.wordCount && <div><dt className="text-xs text-[#6D775F]">Length / tone</dt><dd className="mt-0.5">{selected.order.wordCount}{selected.order.tone ? ` · ${selected.order.tone}` : ""}</dd></div>}
                      {selected.order.anchors && <div><dt className="text-xs text-[#6D775F]">Anchor text</dt><dd className="mt-0.5 space-y-1">{Object.entries(selected.order.anchors).map(([site, anchor]) => <p key={site} className="break-all">{site === "single" ? "Order" : site}: {anchor}</p>)}</dd></div>}
                      {selected.order.instructions && <div><dt className="text-xs text-[#6D775F]">Special instructions</dt><dd className="mt-0.5 whitespace-pre-wrap">{selected.order.instructions}</dd></div>}
                      {selected.order.articleLink && <div><dt className="text-xs text-[#6D775F]">Article link</dt><dd className="mt-0.5 break-all">{selected.order.articleLink}</dd></div>}
                      {selected.order.articleText && <div><dt className="text-xs text-[#6D775F]">Article text</dt><dd className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl border border-[#E7E8D9] bg-white p-3 text-xs leading-relaxed">{selected.order.articleText}</dd></div>}
                    </dl>
                  </article>
                </div>

                <aside className="h-fit rounded-2xl border border-[#D9E1CC] bg-[#FCFDFB] p-4 sm:p-5 xl:sticky xl:top-24">
                  <div className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EDF6E7] text-[#4F7D32]"><ArrowUpRight size={18} /></span><div><h3 className="font-semibold">Fulfillment</h3>
                  <p className="mt-1 text-sm text-[#59624D]">Change the internal status, then email the customer when complete.</p>
                  </div></div>
                  <label htmlFor="order-status" className="mb-1.5 mt-5 block text-xs font-semibold uppercase tracking-wide text-[#6D775F]">Order status</label>
                  <select id="order-status" value={status} onChange={(event) => setStatus(event.target.value as AdminStatus)} className={inputClass}>
                    {statuses.filter((option) => option.value !== "all").map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                  <label htmlFor="completion-message" className="mb-1.5 mt-4 block text-xs font-semibold uppercase tracking-wide text-[#6D775F]">Customer completion email</label>
                  <textarea id="completion-message" rows={7} maxLength={10_000} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Add the live publication URLs, report details, or a completion note. This message is sent to the customer's email." className={`${inputClass} resize-y`} />
                  <section aria-label="Customer files and links" className="mt-4 rounded-2xl border border-[#E7E8D9] bg-[#FFFDF7] p-3.5 sm:p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div><h4 className="text-sm font-semibold text-[#26351F]">Customer files &amp; Google Sheets</h4><p className="mt-1 text-xs leading-relaxed text-[#6D775F]">Add share links. They will be highlighted as “Your files &amp; links” in the email. Make sure the customer can open each file.</p></div>
                      <button type="button" onClick={() => setCompletionLinks((current) => current.length < 20 ? [...current, ""] : current)} disabled={completionLinks.length >= 20} className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#D9E1CC] bg-white px-3 py-2 text-xs font-semibold text-[#4F7D32] transition hover:border-[#4F7D32] hover:bg-[#F4F8F0] disabled:cursor-not-allowed disabled:opacity-50"><Plus size={14} /> Add URL</button>
                    </div>
                    <div className="mt-3 space-y-2.5">
                      {completionLinks.map((link, index) => (
                        <div key={`completion-link-${index}`} className="flex min-w-0 items-center gap-2">
                          <label htmlFor={`completion-link-${index}`} className="sr-only">Google Sheet or file URL {index + 1}</label>
                          <input id={`completion-link-${index}`} type="url" inputMode="url" autoComplete="url" value={link} onChange={(event) => setCompletionLinks((current) => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder="https://docs.google.com/spreadsheets/..." className={inputClass} />
                          {completionLinks.length > 1 && <button type="button" onClick={() => setCompletionLinks((current) => current.length > 1 ? current.filter((_, itemIndex) => itemIndex !== index) : [""])} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E7E8D9] bg-white text-[#6D775F] transition hover:border-[#D9361E] hover:text-[#D9361E]" aria-label={`Remove file link ${index + 1}`}><X size={15} /></button>}
                        </div>
                      ))}
                    </div>
                  </section>
                  <section aria-label="Live completion email preview" className="mt-4 overflow-hidden rounded-2xl border border-[#E7E8D9] bg-[#F4F6F2]">
                    <div className="flex items-center justify-between gap-3 border-b border-[#E7E8D9] px-3.5 py-3"><div><h4 className="text-sm font-semibold text-[#26351F]">Live email preview</h4><p className="text-[11px] text-[#6D775F]">Order details fill in automatically</p></div><span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#4F7D32]">Customer</span></div>
                    <div className="space-y-1.5 px-3.5 py-3 text-[11px] text-[#59624D]"><p className="break-all"><span className="font-semibold text-[#26351F]">To</span> · {selected.order.email}</p><p className="break-words"><span className="font-semibold text-[#26351F]">Subject</span> · Your Guest Postings order {selected.order.orderId} is complete</p></div>
                    <div className="mx-3.5 mb-3.5 rounded-xl border border-[#E7E8D9] bg-white p-4 text-xs leading-relaxed text-[#59624D] shadow-sm">
                      <p><BrandWordmark className="text-xs" /></p>
                      <h5 className="mt-5 text-base font-semibold leading-snug text-[#26351F]">Your order is complete</h5>
                      <p className="mt-3 text-[#26351F]">Hi {selected.order.fullName || "there"},</p>
                      <p className="mt-2 whitespace-pre-wrap">{completionPreviewMessage}</p>
                      {activeCompletionLinks.length > 0 && <div className="mt-4 rounded-xl border border-[#CDE4BE] bg-[#F2F8ED] p-3"><p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#315B20]">Your files &amp; links</p><p className="mt-1 text-[11px] text-[#59624D]">Open the files shared for your order below.</p><div className="mt-2 space-y-2">{activeCompletionLinks.map((link, index) => <div key={`${link}-${index}`} className="rounded-lg border border-[#D9E8CE] bg-white p-2.5"><p className="text-[11px] font-semibold text-[#26351F]">{fileLinkTitle(link, index)}</p>{isHttpUrl(link) ? <a href={link} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[11px] font-semibold text-[#4F7D32] underline underline-offset-2">{fileLinkAction(link)} →</a> : <p className="mt-1 text-[11px] font-medium text-[#D9361E]">Enter a valid http or https URL.</p>}<p className="mt-1 break-all text-[10px] leading-relaxed text-[#6D775F]">{link}</p></div>)}</div></div>}
                      <span className="mt-3 inline-flex rounded-full bg-[#EDF6E7] px-2.5 py-1 text-[10px] font-bold tracking-wide text-[#315B20]">ORDER COMPLETED</span>
                      <div className="my-4 rounded-xl border border-[#E7E8D9] p-3"><p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#59624D]">Order summary</p><p className="mt-2 text-[#26351F]"><span className="font-semibold">Order number</span><span className="float-right font-semibold">{selected.order.orderId}</span></p><p className="mt-2 font-semibold text-[#26351F]">Placements</p><ul className="mt-1 list-disc space-y-1 pl-4">{completionEmailPlacements.map((item) => <li key={item}>{item}</li>)}</ul><p className="mt-3 border-t border-[#E7E8D9] pt-2 text-sm font-bold text-[#4F7D32]">Paid total · ${selected.order.total} USD</p><p className="mt-1 text-[11px]">Payment method · {selected.payment.provider}</p></div>
                      <p className="text-[#26351F]">Guest Postings</p>
                    </div>
                  </section>
                  {error && <p role="alert" className="mt-3 rounded-xl border border-[#D9361E]/20 bg-[#D9361E]/5 px-3 py-2.5 text-sm text-[#9E2717]">{error}</p>}
                  {!emailConfigured && <p className="mt-3 text-xs leading-relaxed text-[#70551B]">SMTP is not configured yet. Status updates work; customer email will be enabled after SMTP settings are added.</p>}
                  {!orderNotificationConfigured && <p className="mt-2 text-xs leading-relaxed text-[#70551B]">New-order emails need SMTP settings and an ADMIN_NOTIFICATION_EMAIL inbox on the backend.</p>}
                  <div className="mt-4 grid gap-2">
                    <button type="button" onClick={saveOrderStatus} disabled={saving || status === selected.status && message === selected.message && JSON.stringify(activeCompletionLinks) === JSON.stringify(selected.completionLinks ?? [])} className={buttonClass}>
                      {saving ? <><Loader2 size={15} className="animate-spin" /> Saving…</> : <><Check size={15} /> Save status</>}
                    </button>
                    {status === "completed" && <button type="button" onClick={sendCompletionEmail} disabled={!emailConfigured || sendingEmail} className={secondaryClass}>
                      {sendingEmail ? <><Loader2 size={15} className="animate-spin" /> Sending…</> : <><Mail size={15} /> {selected.completionEmailSentAt ? "Send email again" : "Mark complete & email customer"}</>}
                    </button>}
                  </div>
                  <div className="mt-4 rounded-xl bg-[#FFFDF7] px-3.5 py-3 text-xs leading-relaxed text-[#59624D]">
                    <p><span className="font-semibold text-[#26351F]">Payment:</span> {selected.payment.provider} · {selected.payment.status}</p>
                    <p className="mt-1"><span className="font-semibold text-[#26351F]">Customer confirmation:</span> {selected.order.customerOrderEmailSentAt ? dateLabel(selected.order.customerOrderEmailSentAt) : "Not sent"}</p>
                    <p className="mt-1"><span className="font-semibold text-[#26351F]">Admin order alert:</span> {selected.order.adminOrderNotificationSentAt ? dateLabel(selected.order.adminOrderNotificationSentAt) : "Not sent"}</p>
                    <p className="mt-1"><span className="font-semibold text-[#26351F]">Completion email:</span> {selected.completionEmailSentAt ? dateLabel(selected.completionEmailSentAt) : "Not sent"}</p>
                    {selected.completedAt && <p className="mt-1"><span className="font-semibold text-[#26351F]">Completed:</span> {dateLabel(selected.completedAt)}</p>}
                  </div>
                  {orderNotificationConfigured && selected.order.requirementsComplete && <button type="button" onClick={sendAdminNotificationEmail} disabled={sendingAdminNotification} className={`${secondaryClass} mt-2 w-full`}>
                    {sendingAdminNotification ? <><Loader2 size={15} className="animate-spin" /> Sending admin alert…</> : <><Mail size={15} /> {selected.order.adminOrderNotificationSentAt ? "Resend admin order alert" : "Send admin order alert"}</>}
                  </button>}
                </aside>
              </div>
            </>
          )}
        </section>
        </div>
      </div>
    </main>
  );
}
