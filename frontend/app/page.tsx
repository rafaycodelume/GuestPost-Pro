"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { GoogleBusinessProfile, Trustpilot, G2, Gmail2026, Telegram, Whatsapp, MicrosoftTeams } from '@thesvg/react';
import BrandWordmark from './_components/BrandWordmark';
import { topicGuides } from '@/lib/topic-guides';
import { ApiError, beginCheckout, capturePayPalPayment, clearStoredCustomerToken, confirmStripeIntent, confirmStripePayment, createSelection, deleteSelection, getCustomerAccount, getOrder, getPaymentConfig, getStoredCustomerToken, listSelections, listSites, submitContactInquiry, submitRequirements, type CustomerAccount, type PaymentConfig, type PaymentReceipt, type Site } from '@/lib/api';
import {
  Search, ChevronDown, Plus, Check, X, Trash2, ShoppingCart, BadgeCheck,
  TrendingUp, Zap, FileText, Filter, ArrowRight, Clock, Globe, ShieldCheck,
  PenLine, Link2, RotateCcw, Menu, ArrowUpRight, ArrowUp, ArrowDown,
  ArrowUpDown, SlidersHorizontal, CheckCircle2, ArrowLeft, Loader2, Download,
  MessageCircle, UserRound, Megaphone, Layers3,
} from 'lucide-react';

const InteractiveWorldMap = dynamic(() => import('./_components/InteractiveWorldMap'), { ssr: false });

type SelectedSite = {
  domain: string;
  price: number;
  category: string;
  country?: string;
  countryCode?: string;
  da: number;
  dr: number;
  traffic: number;
  turnaround: string;
  recordId: string | null;
};



const CATEGORIES = ['All Categories', 'Technology', 'Business', 'Finance', 'Health', 'Lifestyle', 'Marketing', 'SEO', 'News', 'Travel', 'Education', 'Sports', 'CBD', 'Casino', 'iGaming', 'Entertainment', 'Culture', 'Food', 'Beauty', 'Automotive', 'Home & Garden', 'Shopping', 'Gaming'];
const PACKAGE_NICHES = ['General', 'Technology', 'Business', 'Finance', 'Health', 'Lifestyle', 'Marketing', 'SEO', 'News', 'Travel', 'Education', 'Sports', 'CBD', 'Casino', 'iGaming'];
const RAW_WHATSAPP_SUPPORT_NUMBER = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '').replace(/\D/g, '');
const WHATSAPP_SUPPORT_NUMBER = /^\d{7,15}$/.test(RAW_WHATSAPP_SUPPORT_NUMBER) ? RAW_WHATSAPP_SUPPORT_NUMBER : '';
const RAW_TELEGRAM_SUPPORT_USERNAME = (process.env.NEXT_PUBLIC_TELEGRAM_USERNAME ?? '').trim().replace(/^@/, '');
const TELEGRAM_SUPPORT_USERNAME = /^[A-Za-z0-9_]{5,32}$/.test(RAW_TELEGRAM_SUPPORT_USERNAME) ? RAW_TELEGRAM_SUPPORT_USERNAME : '';
const RAW_TEAMS_SUPPORT_URL = (process.env.NEXT_PUBLIC_TEAMS_SUPPORT_URL ?? '').trim();
const TEAMS_SUPPORT_URL = (() => { try { const url = new URL(RAW_TEAMS_SUPPORT_URL); return url.protocol === 'https:' ? url.toString() : ''; } catch { return ''; } })();
const QUICK_FILTERS = [
  { id: 'press-release', label: 'Press Release', icon: Megaphone },
  { id: 'premium', label: 'Premium Sites', icon: BadgeCheck },
  { id: 'standard', label: 'Standard Sites', icon: Layers3 },
  { id: 'basic', label: 'Basic Sites', icon: FileText },
  { id: 'global', label: 'Global Sites', icon: Globe },
] as const;
type QuickId = typeof QUICK_FILTERS[number]['id'];

function formatTraffic(n: number) {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  return `${Math.round(n / 1000)}K`;
}
function dotColor(value: number) {
  if (value >= 70) return '#4F7D32';
  if (value >= 50) return '#F5B52E';
  return '#FFD16A';
}
function countryFlag(countryCode?: string) {
  if (!countryCode || !/^[a-z]{2}$/i.test(countryCode)) return '🌐';
  return [...countryCode.toUpperCase()].map((letter) => String.fromCodePoint(127397 + letter.charCodeAt(0))).join('');
}
const PACKAGE_AUTHORITY_TIERS = Array.from({ length: 9 }, (_, index) => `DA/DR ${(index + 1) * 10}+`);
const PACKAGE_TRAFFIC_TIERS = ['100 to 1K', '1K to 5K', '5K to 10K', '10K to 50K', '50K to 100K', '100K to 500K', '500K to 1M'];
const PACKAGE_TRAFFIC_MULTIPLIERS = [1, 0.9, 1.2, 1.44, 1.728, 2.0736, 2.48832];
const PACKAGE_CATEGORY_MULTIPLIERS: Record<string, number> = { Technology: 1.1, Business: 1.15, Finance: 1.25, Lifestyle: 1.05, Education: 1.05, Sports: 1.15, Travel: 1.15, CBD: 1.25, Casino: 1.25, iGaming: 1.35 };
const PACKAGE_COUNTRY_MULTIPLIERS: Record<string, number> = { 'United Kingdom': 1.15, Canada: 1.25, Germany: 1.15, Australia: 1.05, Pakistan: 0.85, India: 0.9 };
const LEGACY_PACKAGE_TRAFFIC_TIER_MAP: Record<string, string> = { '1K+': '1K to 5K', '5K+': '5K to 10K', '10K+': '10K to 50K', '50K+': '50K to 100K' };
function packageLinkPrice(niche: string, country: string, authorityTier: string, trafficTier: string) {
  const authoritySteps = Math.max(0, PACKAGE_AUTHORITY_TIERS.indexOf(authorityTier));
  const trafficIndex = Math.max(0, PACKAGE_TRAFFIC_TIERS.indexOf(trafficTier));
  const trafficMultiplier = PACKAGE_TRAFFIC_MULTIPLIERS[trafficIndex] ?? 1;
  const categoryMultiplier = PACKAGE_CATEGORY_MULTIPLIERS[niche] ?? 1;
  const countryMultiplier = PACKAGE_COUNTRY_MULTIPLIERS[country] ?? 1;
  return Math.round(70 * 1.2 ** authoritySteps * trafficMultiplier * categoryMultiplier * countryMultiplier * 100) / 100;
}
function adjustmentLabel(multiplier: number) {
  const percent = Math.round((multiplier - 1) * 100);
  return percent === 0 ? 'Included' : `${percent > 0 ? '+' : ''}${percent}%`;
}

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32] focus-visible:ring-offset-2 focus-visible:ring-offset-white';
const primaryBtn = `gp-primary-button group inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#4F7D32] px-[22px] py-3 text-[14px] font-medium leading-none text-white transition-all duration-200 ease-out hover:-translate-y-[1px] hover:bg-[#F5B52E] hover:shadow-[0_8px_20px_rgba(79,125,50,0.18)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`;
const secondaryBtn = `inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border border-[#E7E8D9] bg-white px-[22px] py-3 text-[14px] font-medium leading-none text-[#26351F] transition-all duration-200 ease-out hover:border-[#4F7D32] hover:bg-[#FFFDF7] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`;
const addBtnBase = 'inline-flex h-10 min-w-[108px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium leading-none transition-all duration-200 ease-out active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 ';
const chipBase = 'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium leading-none transition-all duration-200 ease-out active:scale-[0.97] ';
const textBtn = 'cursor-pointer text-sm font-medium text-[#59624D] underline decoration-[#E7E8D9] underline-offset-4 transition-all duration-200 ease-out hover:text-[#26351F] hover:decoration-[#26351F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32] focus-visible:ring-offset-2 rounded-sm';

type CheckoutView = 'marketplace' | 'checkout' | 'thankyou';
type Details = { fullName: string; email: string; contact: string; website: string; brand: string };
type GuestPostPackage = { id: string; niche: string; country?: string; authorityTier: string; trafficTier: string; quantity: number; unitPrice: number };
type PlacedOrder = {
  orderId: string;
  email: string;
  sites: SelectedSite[];
  packages?: GuestPostPackage[];
  total: number;
  subtotal: number;
  articleWriting: number;
  wordExtra: number;
  articleChoice: string;
  currency?: string;
  paymentProvider?: string;
};

function placedOrderFromReceipt(receipt: PaymentReceipt): PlacedOrder {
  return {
    orderId: receipt.orderId, email: receipt.email,
    sites: receipt.sites.map((site) => ({ ...site, da: 0, dr: 0, traffic: 0, turnaround: '', recordId: null })),
    packages: receipt.packages ?? [], total: receipt.total, subtotal: receipt.total,
    articleWriting: 0, wordExtra: 0, articleChoice: '', currency: receipt.currency, paymentProvider: receipt.paymentProvider,
  };
}

function downloadReceiptPdf(receipt: PaymentReceipt, fullName = '', website = '') {
  const safe = (value: unknown) => String(value ?? '').normalize('NFKD').replace(/[^\x20-\x7E]/g, '?').replace(/[\\()]/g, '\\$&').slice(0, 100);
  const amount = (value: number) => `${value.toFixed(2)} ${receipt.currency}`;
  const lines = [
    'PAYMENT RECEIPT',
    `Order: ${receipt.orderId}`,
    `Status: PAID`,
    `Payment method: ${receipt.paymentProvider}`,
    `Receipt date: ${new Date().toLocaleString()}`,
    '',
    `Customer: ${fullName || 'Customer'}`,
    `Email: ${receipt.email || 'Not provided'}`,
    ...(website ? [`Website: ${website}`] : []),
    '',
    'ORDER ITEMS',
    ...receipt.sites.map((site) => `- ${site.domain} (${site.category})  ${amount(site.price)}`),
    ...(receipt.packages ?? []).map((item) => `- Guest posting x${item.quantity}: ${item.niche}, ${item.country || 'Any Country'}, ${item.authorityTier}, ${item.trafficTier}  ${amount(item.unitPrice * item.quantity)}`),
    '',
    `TOTAL PAID: ${amount(receipt.total)}`,
    '',
    'Thank you for choosing GuestPost Pro.',
  ].map(safe);
  const commands = ['BT', '/F1 18 Tf', '50 750 Td', '(GuestPost Pro) Tj', '/F1 10 Tf', '0 -24 Td'];
  lines.forEach((line, index) => {
    if (index > 0) commands.push('0 -17 Td');
    commands.push(`(${line}) Tj`);
  });
  commands.push('ET');
  const content = `q\n0.31 0.49 0.20 rg\n0 780 612 12 re f\nQ\n${commands.join('\n')}\n`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${content.length} >>\nstream\n${content}endstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `guestpost-pro-receipt-${receipt.orderId}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function selectedSitesFromReceipt(receipt: PaymentReceipt): SelectedSite[] {
  return receipt.sites.map((site) => ({ ...site, da: 0, dr: 0, traffic: 0, turnaround: '', recordId: null }));
}

function AnchorInputs({ sites, values, onSingle, onPerSite, singleValue, errorPrefix, errors, labelClass, inputClass, inputErrorClass }: {
  sites: SelectedSite[]; values: Record<string, string>; onSingle: (value: string) => void;
  onPerSite: (domain: string, value: string) => void; singleValue: string; errorPrefix: string;
  errors: Record<string, string>; labelClass: string; inputClass: string; inputErrorClass: string;
}) {
  if (sites.length > 1) {
    return (
      <div className="space-y-3">
        {sites.map((site) => (
          <div key={site.domain}>
            <label className={labelClass} htmlFor={`${errorPrefix}-${site.domain}`}>Anchor Text for {site.domain} *</label>
            <input id={`${errorPrefix}-${site.domain}`} value={values[site.domain] || ''} onChange={(event) => onPerSite(site.domain, event.target.value)} placeholder='e.g. "best SEO tools"' className={errors[`anchor-${site.domain}`] ? inputErrorClass : inputClass} />
            {errors[`anchor-${site.domain}`] && <p className="mt-1.5 text-[13px] text-[#26351F]">{errors[`anchor-${site.domain}`]}</p>}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div>
      <label className={labelClass} htmlFor={`${errorPrefix}-single`}>Anchor Text *</label>
      <input id={`${errorPrefix}-single`} value={singleValue} onChange={(event) => onSingle(event.target.value)} placeholder='e.g. "best SEO tools"' className={errors.anchor ? inputErrorClass : inputClass} />
      {errors.anchor && <p className="mt-1.5 text-[13px] text-[#26351F]">{errors.anchor}</p>}
    </div>
  );
}

declare global {
  interface Window { Stripe?: (key: string) => any; }
}

function StripeCardForm({ clientSecret, publishableKey, orderId, amount, onPaid, onError, onBusy }: {
  clientSecret: string; publishableKey: string; orderId: string; amount: number;
  onPaid: (paymentIntentId: string) => void; onError: (message: string) => void; onBusy: (busy: boolean) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const cardElementRef = useRef<any>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stripeParts, setStripeParts] = useState<{ stripe: any } | null>(null);
  useEffect(() => {
    let cancelled = false;
    const load = () => new Promise<void>((resolve, reject) => {
      if (window.Stripe) return resolve();
      const old = document.querySelector<HTMLScriptElement>('script[data-stripe-js]');
      if (old) { old.addEventListener('load', () => resolve(), { once: true }); old.addEventListener('error', () => reject(new Error('Stripe could not load. Check your connection.')), { once: true }); return; }
      const script = document.createElement('script'); script.src = 'https://js.stripe.com/v3/'; script.async = true; script.dataset.stripeJs = 'true';
      script.onload = () => resolve(); script.onerror = () => reject(new Error('Stripe could not load. Check your connection.')); document.head.appendChild(script);
    });
    load().then(() => {
      if (cancelled || !window.Stripe || !host.current) return;
      const stripe = window.Stripe(publishableKey);
      const elements = stripe.elements({ clientSecret, appearance: { theme: 'stripe', variables: { colorPrimary: '#4F7D32', colorText: '#26351F', borderRadius: '12px' } } });
      const cardElement = elements.create('card', {
        disableLink: true,
        hidePostalCode: true,
        style: { base: { color: '#26351F', fontFamily: 'system-ui, sans-serif', fontSize: '16px', '::placeholder': { color: '#7B8371' } }, invalid: { color: '#D9361E' } },
      });
      cardElement.mount(host.current);
      cardElementRef.current = cardElement;
      setStripeParts({ stripe }); setReady(true);
    }).catch((error: unknown) => onErrorRef.current(error instanceof Error ? error.message : 'Stripe could not load.'));
    return () => { cancelled = true; cardElementRef.current?.unmount(); cardElementRef.current = null; setReady(false); setStripeParts(null); };
  }, [clientSecret, publishableKey]);
  async function pay() {
    if (!stripeParts || busy) return;
    setBusy(true); onBusy(true); onError('');
    const returnUrl = `${window.location.origin}${window.location.pathname}?payment=stripe-return&order=${encodeURIComponent(orderId)}`;
    const result = await stripeParts.stripe.confirmCardPayment(clientSecret, {
      payment_method: { card: cardElementRef.current },
      return_url: returnUrl,
    }, { handleActions: true });
    if (result.error) { onError(result.error.message || 'Card payment could not be completed.'); setBusy(false); onBusy(false); return; }
    if (result.paymentIntent?.id && result.paymentIntent.status === 'succeeded') onPaid(result.paymentIntent.id);
    else { onError('Stripe is still confirming your payment. This page will update when it finishes.'); setBusy(false); onBusy(false); }
  }
  return <div className="mt-4 rounded-2xl border border-[#E7E8D9] bg-white p-4">
    <div ref={host} />
    <button type="button" onClick={pay} disabled={!ready || busy} className={`${primaryBtn} mt-4 w-full`}>{busy ? <><Loader2 size={15} className="animate-spin" /> Confirming payment…</> : <>Pay ${amount.toFixed(2)} securely <ShieldCheck size={15} /></>}</button>
    {!ready && <p className="mt-2 text-center text-xs text-[#6D775F]">Loading secure card form…</p>}
  </div>;
}

const STEPS = ['Your sites', 'Payment', 'Details & requirements'];

export default function App() {
  const [sites, setSites] = useState<Site[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All Categories');
  const [country, setCountry] = useState('Any Country');
  const [authority, setAuthority] = useState('Any DA/DR');
  const [traffic, setTraffic] = useState('Any Traffic');
  const [price, setPrice] = useState('Any Price');
  const [tat, setTat] = useState('Any Time');
  const [sort, setSort] = useState('Featured');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [visible, setVisible] = useState(12);
  const [quick, setQuick] = useState<QuickId[]>([]);
  const [selected, setSelected] = useState<SelectedSite[]>([]);
  const [packageQuantity, setPackageQuantity] = useState(0);
  const [packageNiche, setPackageNiche] = useState('General');
  const [packageCountry, setPackageCountry] = useState('Any Country');
  const [packageAuthorityTier, setPackageAuthorityTier] = useState('DA/DR 10+');
const [packageTrafficTier, setPackageTrafficTier] = useState('100 to 1K');
  const [packageAnchor, setPackageAnchor] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detailSite, setDetailSite] = useState<Site | null>(null);
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const [syncError, setSyncError] = useState('');
  const [checkoutNote, setCheckoutNote] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [customerSignedIn, setCustomerSignedIn] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [contactMode, setContactMode] = useState<'channels' | 'email'>('channels');
  const [contactForm, setContactForm] = useState({ name: '', subject: '', email: '', message: '', company: '' });
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactFeedback, setContactFeedback] = useState<{ text: string; error: boolean } | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const scrolledRef = useRef(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkResult, setBulkResult] = useState<{ saved: number; remaining: number; error: string | null; reloadError: string | null } | null>(null);
  const toastTimer = useRef<number | null>(null);
  const recoveredPaidOrder = useRef(false);
  const explicitCheckoutRequested = useRef(false);
  const coverageMapRef = useRef<HTMLDivElement>(null);
  const [coverageMapEnabled, setCoverageMapEnabled] = useState(false);
  const [coverageWires, setCoverageWires] = useState<{ width: number; height: number; routes: Array<{ path: string; startX: number; startY: number; x: number; y: number }> } | null>(null);
  const [activeCoverageRegion, setActiveCoverageRegion] = useState<number | null>(null);

  // ---- Checkout state ----
  const [view, setView] = useState<CheckoutView>('marketplace');
  const [step, setStep] = useState(1);
  const [details, setDetails] = useState<Details>({ fullName: '', email: '', contact: '', website: '', brand: '' });
  const [checkoutAccount, setCheckoutAccount] = useState<CustomerAccount | null>(null);
  const [detailsErrors, setDetailsErrors] = useState<Partial<Details>>({});
  const [articleChoice, setArticleChoice] = useState<'have' | 'need' | null>(null);
  const [articleMethod, setArticleMethod] = useState<'text' | 'link'>('text');
  const [needWriting, setNeedWriting] = useState(false);
  const [articleErrors, setArticleErrors] = useState<Record<string, string>>({});
  const [reqTopic, setReqTopic] = useState('');
  const [reqPrimaryKeyword, setReqPrimaryKeyword] = useState('');
  const [reqSecondaryKeywords, setReqSecondaryKeywords] = useState('');
  const [reqTargetUrl, setReqTargetUrl] = useState('');
  const [reqAnchor, setReqAnchor] = useState('');
  const [reqPerSiteAnchor, setReqPerSiteAnchor] = useState<Record<string, string>>({});
  const [reqWordCount, setReqWordCount] = useState('1000 words (+$0)');
  const [reqTone, setReqTone] = useState('Professional');
  const [reqInstructions, setReqInstructions] = useState('');
  const [haveText, setHaveText] = useState('');
  const [haveLink, setHaveLink] = useState('');
  const [haveTargetUrl, setHaveTargetUrl] = useState('');
  const [haveAnchor, setHaveAnchor] = useState('');
  const [havePerSiteAnchor, setHavePerSiteAnchor] = useState<Record<string, string>>({});
  const [haveUnique, setHaveUnique] = useState(false);
  const [payment, setPayment] = useState<'Stripe' | 'PayPal'>('Stripe');
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig | null>(null);
  const [agree, setAgree] = useState(false);
  const [agreeError, setAgreeError] = useState('');
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState('');
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);
  const [trackNote, setTrackNote] = useState('');
  const [paymentClientSecret, setPaymentClientSecret] = useState('');
  const [stripeModalOpen, setStripeModalOpen] = useState(false);
  const [activeOrderId, setActiveOrderId] = useState('');
  const [paidReceipt, setPaidReceipt] = useState<PaymentReceipt | null>(null);
  const [lastPaidOrder, setLastPaidOrder] = useState<{ orderId: string; email: string; total: number; currency: string; paymentProvider: string } | null>(null);
  const [savingRequirements, setSavingRequirements] = useState(false);
  const [draftLoaded, setDraftLoaded] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedCategory = params.get('category');
    if (requestedCategory && CATEGORIES.includes(requestedCategory)) setCategory(requestedCategory);
    const checkoutRequested = params.get('checkout') === '1';
    explicitCheckoutRequested.current = checkoutRequested;
    if (checkoutRequested) {
      params.delete('checkout');
      const query = params.toString();
      window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
    }
    try {
      const lastPaid = localStorage.getItem('guestpost-pro.last-paid');
      if (lastPaid) setLastPaidOrder(JSON.parse(lastPaid));
      const raw = localStorage.getItem('guestpost-pro.checkout-draft');
      if (raw) {
        const draft = JSON.parse(raw);
        if (draft.details) setDetails(draft.details);
        if (typeof draft.packageQuantity === 'number') setPackageQuantity(draft.packageQuantity);
        if (draft.packageNiche) setPackageNiche(draft.packageNiche);
        if (draft.packageCountry) setPackageCountry(draft.packageCountry);
        if (draft.packageAuthorityTier) setPackageAuthorityTier(draft.packageAuthorityTier);
        if (draft.packageTrafficTier) setPackageTrafficTier(PACKAGE_TRAFFIC_TIERS.includes(draft.packageTrafficTier) ? draft.packageTrafficTier : LEGACY_PACKAGE_TRAFFIC_TIER_MAP[draft.packageTrafficTier] || PACKAGE_TRAFFIC_TIERS[0]);
        if (draft.packageAnchor) setPackageAnchor(draft.packageAnchor);
        if (draft.articleChoice) setArticleChoice(draft.articleChoice);
        if (draft.articleMethod) setArticleMethod(draft.articleMethod);
        if (typeof draft.needWriting === 'boolean') setNeedWriting(draft.needWriting);
        for (const key of ['reqTopic', 'reqPrimaryKeyword', 'reqSecondaryKeywords', 'reqTargetUrl', 'reqAnchor', 'reqWordCount', 'reqTone', 'reqInstructions', 'haveText', 'haveLink', 'haveTargetUrl', 'haveAnchor'] as const) if (typeof draft[key] === 'string') ({ reqTopic: setReqTopic, reqPrimaryKeyword: setReqPrimaryKeyword, reqSecondaryKeywords: setReqSecondaryKeywords, reqTargetUrl: setReqTargetUrl, reqAnchor: setReqAnchor, reqWordCount: setReqWordCount, reqTone: setReqTone, reqInstructions: setReqInstructions, haveText: setHaveText, haveLink: setHaveLink, haveTargetUrl: setHaveTargetUrl, haveAnchor: setHaveAnchor }[key])(draft[key]);
        if (draft.reqPerSiteAnchor) setReqPerSiteAnchor(draft.reqPerSiteAnchor);
        if (draft.havePerSiteAnchor) setHavePerSiteAnchor(draft.havePerSiteAnchor);
        if (typeof draft.haveUnique === 'boolean') setHaveUnique(draft.haveUnique);
        if (draft.payment === 'Stripe' || draft.payment === 'PayPal') setPayment(draft.payment);
        if (typeof draft.agree === 'boolean') setAgree(draft.agree);
        if (draft.view === 'checkout' && [1, 2, 3].includes(draft.step)) {
          if (getStoredCustomerToken()) { setView('checkout'); setStep(draft.step); }
        }
        if (draft.activeOrderId) setActiveOrderId(draft.activeOrderId);
        if (draft.paidReceipt) setPaidReceipt(draft.paidReceipt);
      }
    } catch { localStorage.removeItem('guestpost-pro.checkout-draft'); }
    if (checkoutRequested && getStoredCustomerToken()) { setView('checkout'); setStep(1); }
    else if (checkoutRequested) { window.location.replace('/account?returnTo=checkout'); }
    setDraftLoaded(true);
  }, []);

  useEffect(() => {
    if (!draftLoaded) return;
    localStorage.setItem('guestpost-pro.checkout-draft', JSON.stringify({ details, packageQuantity, packageNiche, packageCountry, packageAuthorityTier, packageTrafficTier, packageAnchor, articleChoice, articleMethod, needWriting, reqTopic, reqPrimaryKeyword, reqSecondaryKeywords, reqTargetUrl, reqAnchor, reqPerSiteAnchor, reqWordCount, reqTone, reqInstructions, haveText, haveLink, haveTargetUrl, haveAnchor, havePerSiteAnchor, haveUnique, payment, agree, view: view === 'thankyou' ? 'checkout' : view, step: view === 'thankyou' ? 3 : step, activeOrderId, paidReceipt }));
  }, [draftLoaded, details, packageQuantity, packageNiche, packageCountry, packageAuthorityTier, packageTrafficTier, packageAnchor, articleChoice, articleMethod, needWriting, reqTopic, reqPrimaryKeyword, reqSecondaryKeywords, reqTargetUrl, reqAnchor, reqPerSiteAnchor, reqWordCount, reqTone, reqInstructions, haveText, haveLink, haveTargetUrl, haveAnchor, havePerSiteAnchor, haveUnique, payment, agree, view, step, activeOrderId, paidReceipt]);

  useEffect(() => {
    if (!draftLoaded) return;
    if (!getStoredCustomerToken()) { setCustomerSignedIn(false); return; }
    getCustomerAccount().then(({ user }) => {
      setCustomerSignedIn(true);
      setCheckoutAccount(user);
      setDetails((current) => ({ ...current, fullName: current.fullName || user.fullName, email: user.email }));
    }).catch((error: unknown) => {
      setCustomerSignedIn(false);
      if (error instanceof ApiError && error.status === 401) {
        clearStoredCustomerToken();
        if (explicitCheckoutRequested.current) window.location.replace('/account?returnTo=checkout');
        else setView('marketplace');
      }
    });
  }, [draftLoaded]);

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 8;
      if (next === scrolledRef.current) return;
      scrolledRef.current = next;
      setScrolled(next);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (view !== 'checkout' || paymentConfig) return;
    let cancelled = false;
    getPaymentConfig().then((config) => {
      if (cancelled) return;
      setPaymentConfig(config);
      if (!config.stripe && config.paypal) setPayment('PayPal');
    }).catch(() => {
      if (!cancelled) setPaymentConfig({ currency: 'USD', stripe: false, paypal: false, stripeTestMode: false, paypalSandbox: true });
    });
    return () => { cancelled = true; };
  }, [view, paymentConfig]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const flow = params.get('payment');
    const savedId = localStorage.getItem('guestpost-pro.checkout-draft');
    if (!flow) {
      if (savedId) {
        try {
          const draft = JSON.parse(savedId);
          if (draft.activeOrderId) getOrder(draft.activeOrderId).then(async (order) => {
            let receipt: PaymentReceipt | null = order.paymentStatus === 'paid' ? order : null;
            if (!receipt && order.paymentProvider === 'Stripe' && order.paymentReference) {
              try { receipt = await confirmStripeIntent(order.paymentReference); } catch { /* payment is not confirmed yet; keep the saved checkout ready */ }
            }
            if (receipt?.paymentStatus === 'paid') {
              recoveredPaidOrder.current = true; setPaidReceipt(receipt); setActiveOrderId(order.orderId); setSelected(selectedSitesFromReceipt(receipt)); setView('checkout'); setStep(3);
              const lastPaid = { orderId: receipt.orderId, email: receipt.email, total: receipt.total, currency: receipt.currency, paymentProvider: receipt.paymentProvider };
              localStorage.setItem('guestpost-pro.last-paid', JSON.stringify(lastPaid)); setLastPaidOrder(lastPaid);
              if (receipt.requirementsComplete) { setPlacedOrder(placedOrderFromReceipt(receipt)); setView('thankyou'); }
              window.scrollTo({ top: 0 });
            }
          }).catch(() => {});
        } catch { /* invalid draft is cleared by the draft restore effect */ }
      }
      return;
    }
    const cleanUrl = () => window.history.replaceState({}, '', window.location.pathname);
    if (flow === 'cancelled') {
      setToast({ id: Date.now(), text: 'Payment was cancelled. Your saved checkout is still here.' });
      setView('checkout'); setStep(2);
      cleanUrl();
      return;
    }
    const savedDraft = savedId ? JSON.parse(savedId) : {};
    const orderId = params.get('order') || savedDraft.activeOrderId;
    const confirm = flow === 'paypal-return'
      ? (params.get('token') ? capturePayPalPayment(params.get('token')!) : Promise.reject(new Error('PayPal order is missing.')))
      : flow === 'stripe-success' && params.get('session_id')
        ? confirmStripePayment(params.get('session_id')!)
        : flow === 'stripe-return' && params.get('payment_intent')
          ? confirmStripeIntent(params.get('payment_intent')!)
          : Promise.reject(new Error('The payment reference is missing.'));
    confirm.then((receipt) => {
      recoveredPaidOrder.current = true; setPaidReceipt(receipt); setActiveOrderId(receipt.orderId); setSelected(selectedSitesFromReceipt(receipt)); setPaymentClientSecret('');
      const lastPaid = { orderId: receipt.orderId, email: receipt.email, total: receipt.total, currency: receipt.currency, paymentProvider: receipt.paymentProvider };
      localStorage.setItem('guestpost-pro.last-paid', JSON.stringify(lastPaid)); setLastPaidOrder(lastPaid);
      setView(receipt.requirementsComplete ? 'thankyou' : 'checkout'); setStep(3);
      if (receipt.requirementsComplete) setPlacedOrder(placedOrderFromReceipt(receipt));
      window.scrollTo({ top: 0 });
    }).catch((error: unknown) => {
      setToast({ id: Date.now(), text: error instanceof Error ? error.message : 'Payment could not be confirmed. Please contact support before retrying.' });
      if (orderId) { setActiveOrderId(orderId); setView('checkout'); setStep(2); }
    }).finally(cleanUrl);
  }, []);

  function showToast(text: string) {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), text });
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }

  async function reloadRecords() {
    const data = await listSelections();
    const rows = data.records as Array<{ id: string; value: SelectedSite }>;
    const mapped = rows.filter((r) => r.value && typeof r.value.domain === 'string').map((r) => ({ ...r.value, recordId: r.id }));
    setSelected(mapped);
  }

  async function createRow(site: Site) {
    const { featured: _featured, ...selection } = site;
    return createSelection(selection);
  }

  useEffect(() => {
    let cancelled = false;
    const cacheKey = 'guestpost-pro.catalog.v1';
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey) ?? 'null') as { savedAt?: number; sites?: Site[] } | null;
      if (cached && Date.now() - Number(cached.savedAt) < 2 * 60 * 1000 && Array.isArray(cached.sites)) {
        setSites(cached.sites);
        setCatalogLoading(false);
      }
    } catch {
      try { localStorage.removeItem(cacheKey); } catch { /* storage may be disabled by the browser */ }
    }

    listSites().then((catalog) => {
      if (!cancelled) {
        setSites(catalog);
        try { localStorage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), sites: catalog })); } catch { /* browsing still works when storage is unavailable */ }
      }
    }).catch(() => {
      if (!cancelled) setSyncError('The marketplace API could not be reached. Check that the backend is running and try again.');
    }).finally(() => {
      if (!cancelled) setCatalogLoading(false);
    });

    listSelections().then((data) => {
      if (cancelled) return;
      const rows = data.records as Array<{ id: string; value: SelectedSite }>;
      const mapped = rows.filter((r) => r.value && typeof r.value.domain === 'string').map((r) => ({ ...r.value, recordId: r.id }));
      if (!recoveredPaidOrder.current || mapped.length > 0) setSelected(mapped);
    }).catch(() => {
      if (!cancelled) setSyncError((current) => current || 'Your saved selection could not be loaded. You can still browse the site catalog.');
    });

    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const authorityMin = authority === 'Any DA/DR' ? 0 : parseInt(authority, 10);
    const trafficMin = traffic === 'Any Traffic' ? 0 : parseInt(traffic.replace('K+', '000').replace('K', '000'), 10) || 0;
    const list = sites.filter((s) => {
      if (q && !s.domain.toLowerCase().includes(q)) return false;
      if (category !== 'All Categories' && s.category !== category) return false;
      if (country !== 'Any Country' && s.country !== country) return false;
      if (s.da < authorityMin || s.dr < authorityMin) return false;
      if (s.traffic < trafficMin) return false;
      if (price === 'Under $50' && s.price >= 50) return false;
      if (price === '$50-$100' && (s.price < 50 || s.price > 100)) return false;
      if (price === '$100-$200' && (s.price < 100 || s.price > 200)) return false;
      if (price === '$200-$500' && (s.price < 200 || s.price > 500)) return false;
      if (price === '$500+' && s.price < 500) return false;
      if (tat !== 'Any Time' && s.turnaround !== tat) return false;
      const authorityFloor = Math.min(s.da, s.dr);
      if (quick.includes('press-release') && !/press[\s-]?releases?/i.test(s.category)) return false;
      if (quick.includes('premium') && authorityFloor < 80) return false;
      if (quick.includes('standard') && (authorityFloor < 50 || authorityFloor >= 80)) return false;
      if (quick.includes('basic') && authorityFloor >= 50) return false;
      if (quick.includes('global') && s.country !== 'Global') return false;
      return true;
    });
    const sorted = [...list];
    if (sort === 'Price Low to High') sorted.sort((a, b) => a.price - b.price);
    if (sort === 'Price High to Low') sorted.sort((a, b) => b.price - a.price);
    if (sort === 'Highest DA') sorted.sort((a, b) => (sortDir === 'asc' ? a.da - b.da : b.da - a.da));
    if (sort === 'Highest DR') sorted.sort((a, b) => (sortDir === 'asc' ? a.dr - b.dr : b.dr - a.dr));
    if (sort === 'Highest Traffic') sorted.sort((a, b) => (sortDir === 'asc' ? a.traffic - b.traffic : b.traffic - a.traffic));
    if (sort === 'Featured') sorted.sort((a, b) => a.featured - b.featured);
    return sorted;
  }, [sites, search, category, country, authority, traffic, price, tat, sort, sortDir, quick]);

  const shown = filtered.slice(0, visible);
  const availableCountries = useMemo(() => [...new Set(sites.map((site) => site.country).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b)), [sites]);
  const coverageRegions = useMemo(() => {
    const regions = [
      { name: 'North America', countries: ['United States', 'Canada'], codes: ['US', 'CA'] },
      { name: 'Europe', countries: ['United Kingdom', 'Germany', 'France', 'Spain', 'Netherlands'], codes: ['GB', 'DE', 'FR', 'ES', 'NL'] },
      { name: 'Asia & Middle East', countries: ['United Arab Emirates', 'India', 'Pakistan', 'Singapore', 'Thailand', 'Indonesia'], codes: ['AE', 'IN', 'PK', 'SG', 'TH', 'ID'] },
      { name: 'Oceania', countries: ['Australia'], codes: ['AU'] },
    ];
    return regions.map((region) => ({
      ...region,
      count: sites.filter((site) => region.countries.includes(site.country ?? '')).length,
    }));
  }, [sites]);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)');
    let observer: IntersectionObserver | null = null;
    const watchCoverage = () => {
      observer?.disconnect();
      observer = null;
      if (!desktop.matches) {
        setCoverageMapEnabled(false);
        return;
      }
      const host = coverageMapRef.current;
      if (!host) return;
      observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) {
          setCoverageMapEnabled(true);
          observer?.disconnect();
        }
      }, { rootMargin: '320px 0px' });
      observer.observe(host);
    };
    watchCoverage();
    desktop.addEventListener('change', watchCoverage);
    return () => {
      observer?.disconnect();
      desktop.removeEventListener('change', watchCoverage);
    };
  }, []);

  useEffect(() => {
    if (!coverageMapEnabled) return;
    const host = coverageMapRef.current;
    if (!host) return;

    const measure = () => {
      const bounds = host.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const cards = Array.from(host.querySelectorAll<HTMLElement>('[data-coverage-region]'));
      const pins = Array.from(host.querySelectorAll<SVGCircleElement>('[data-coverage-pin]'));
      if (!cards.length || cards.length !== pins.length) return;

      const routes = cards.map((card, index) => {
        const cardBounds = card.getBoundingClientRect();
        const pinBounds = pins[index].getBoundingClientRect();
        const endX = pinBounds.left + pinBounds.width / 2 - bounds.left;
        const endY = pinBounds.top + pinBounds.height / 2 - bounds.top;
        const startX = Math.max(cardBounds.left - bounds.left, Math.min(endX, cardBounds.right - bounds.left));
        const startY = Math.max(cardBounds.top - bounds.top, Math.min(endY, cardBounds.bottom - bounds.top));
        const dx = endX - startX;
        const dy = endY - startY;
        const distance = Math.hypot(dx, dy) || 1;
        const bend = Math.min(34, distance * 0.12);
        const normalX = (-dy / distance) * bend;
        const normalY = (dx / distance) * bend;
        const control1X = startX + dx * 0.34 + normalX;
        const control1Y = startY + dy * 0.34 + normalY;
        const control2X = startX + dx * 0.68 + normalX;
        const control2Y = startY + dy * 0.68 + normalY;
        const path = `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${control1X.toFixed(1)} ${control1Y.toFixed(1)}, ${control2X.toFixed(1)} ${control2Y.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`;
        return { path, startX, startY, x: endX, y: endY };
      });
      setCoverageWires({ width: bounds.width, height: bounds.height, routes });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    host.querySelectorAll('[data-coverage-region], svg').forEach((element) => observer.observe(element));
    const mapObserver = new MutationObserver(() => {
      if (host.querySelector('svg[aria-label^="Interactive world map"]')) measure();
    });
    mapObserver.observe(host, { childList: true, subtree: true });
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      mapObserver.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [coverageMapEnabled]);
  const globalListingsCount = sites.filter((site) => site.country === 'Global').length;
  const selectedIds = new Set(selected.map((s) => s.domain));
  const total = selected.reduce((sum, s) => sum + s.price, 0);
  const packagePrice = packageLinkPrice(packageNiche, packageCountry, packageAuthorityTier, packageTrafficTier);
  const packageAuthoritySteps = Math.max(0, PACKAGE_AUTHORITY_TIERS.indexOf(packageAuthorityTier));
  const packageTrafficIndex = Math.max(0, PACKAGE_TRAFFIC_TIERS.indexOf(packageTrafficTier));
  const packageTrafficMultiplier = PACKAGE_TRAFFIC_MULTIPLIERS[packageTrafficIndex] ?? 1;
  const packageCategoryMultiplier = PACKAGE_CATEGORY_MULTIPLIERS[packageNiche] ?? 1;
  const packageCountryMultiplier = PACKAGE_COUNTRY_MULTIPLIERS[packageCountry] ?? 1;
  const packageSubtotal = Math.round(packageQuantity * packagePrice * 100) / 100;
  const orderUnits = selected.length + packageQuantity;
  const cartItemCount = orderUnits;
  const hasOrderItems = cartItemCount > 0;
  const baseSubtotal = total + packageSubtotal;
  const allShownSelected = shown.length > 0 && shown.every((s) => selectedIds.has(s.domain));
  const activeColumn = sort === 'Highest DA' ? 'da' : sort === 'Highest DR' ? 'dr' : sort === 'Highest Traffic' ? 'traffic' : sort.includes('Price') ? 'price' : null;

  // ---- Checkout pricing (live) ----
  const articleWritingCost = articleChoice === 'need' && needWriting ? 29 * orderUnits : 0;
  const wordCountExtra = articleChoice === 'need' && needWriting && reqWordCount.startsWith('1500') ? 15 * orderUnits : 0;
  const checkoutTotal = Math.round((total + packageSubtotal + articleWritingCost + wordCountExtra) * 100) / 100;
  const orderDraftLocked = Boolean(activeOrderId && !paidReceipt);

  function resetFilters() {
    setSearch(''); setCategory('All Categories'); setCountry('Any Country'); setAuthority('Any DA/DR');
    setTraffic('Any Traffic'); setPrice('Any Price'); setTat('Any Time'); setSort('Featured'); setSortDir('desc'); setVisible(12); setQuick([]); setBulkResult(null);
  }
  function applyFilter(fn: () => void) { fn(); setVisible(12); }
  function toggleQuick(id: QuickId) {
    setQuick((prev) => prev.includes(id) ? [] : [id]);
    setVisible(12);
  }
  function handleSort(column: 'da' | 'dr' | 'traffic' | 'price') {
    setVisible(12);
    if (column === 'price') {
      if (sort === 'Price Low to High') setSort('Price High to Low');
      else if (sort === 'Price High to Low') setSort('Price Low to High');
      else setSort('Price Low to High');
      return;
    }
    const label = column === 'da' ? 'Highest DA' : column === 'dr' ? 'Highest DR' : 'Highest Traffic';
    if (sort === label) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSort(label); setSortDir('desc'); }
  }
  function onSortSelect(value: string) {
    setSort(value);
    if (value === 'Price Low to High') setSortDir('asc');
    if (value === 'Price High to Low' || value.startsWith('Highest')) setSortDir('desc');
    setVisible(12);
  }

  const activePills: Array<{ id: string; label: string; clear: () => void }> = [];
  if (search.trim()) activePills.push({ id: 'search', label: `“${search.trim()}”`, clear: () => setSearch('') });
  if (category !== 'All Categories') activePills.push({ id: 'cat', label: category, clear: () => setCategory('All Categories') });
  if (country !== 'Any Country') activePills.push({ id: 'country', label: country, clear: () => setCountry('Any Country') });
  if (authority !== 'Any DA/DR') activePills.push({ id: 'authority', label: `DA & DR ${authority}`, clear: () => setAuthority('Any DA/DR') });
  if (traffic !== 'Any Traffic') activePills.push({ id: 'traffic', label: `Traffic ${traffic}`, clear: () => setTraffic('Any Traffic') });
  if (price !== 'Any Price') activePills.push({ id: 'price', label: price, clear: () => setPrice('Any Price') });
  if (tat !== 'Any Time') activePills.push({ id: 'tat', label: tat, clear: () => setTat('Any Time') });
  quick.forEach((id) => {
    const q = QUICK_FILTERS.find((x) => x.id === id);
    if (q) activePills.push({ id: `quick-${id}`, label: q.label, clear: () => toggleQuick(id) });
  });

  async function toggleSite(site: Site) {
    if (selectedIds.has(site.domain)) {
      const existing = selected.find((s) => s.domain === site.domain);
      setSelected((prev) => prev.filter((s) => s.domain !== site.domain));
      setSyncError('');
      showToast(`Removed ${site.domain}`);
      if (existing?.recordId) {
        try { await deleteSelection(existing.recordId); }
        catch { setSyncError('That site was removed here, but the saved copy could not be deleted. Please try again.'); }
      }
      return;
    }
    const next: SelectedSite = { ...site, recordId: 'pending' };
    setSelected((prev) => [...prev, next]);
    setSaving(site.domain);
    setSyncError('');
    try {
      const created = await createRow(site);
      if (created?.id) setSelected((prev) => prev.map((s) => (s.domain === site.domain ? { ...s, recordId: created.id } : s)));
      showToast(`Added ${site.domain}`);
    } catch {
      setSelected((prev) => prev.filter((s) => s.domain !== site.domain));
      setSyncError('Selection saved on this page only — the saved list could not be reached. Try removing and adding it again.');
    } finally { setSaving(null); }
  }

  async function toggleSelectAllShown() {
    if (bulkBusy) return;
    if (allShownSelected) {
      const toRemove = selected.filter((s) => shown.some((x) => x.domain === s.domain));
      setBulkBusy(true);
      setBulkResult(null);
      try {
        for (const s of toRemove) {
          if (s.recordId && s.recordId !== 'pending') await deleteSelection(s.recordId);
        }
        await reloadRecords();
      } catch { setSyncError('Some saved selections could not be removed. Please try again.'); }
      setBulkBusy(false);
      return;
    }
    const rows = shown.filter((s) => !selectedIds.has(s.domain));
    if (rows.length === 0) return;
    setBulkBusy(true);
    setBulkResult(null);
    let saved = 0;
    let error: string | null = null;
    try {
      for (const row of rows) {
        await createRow(row);
        saved += 1;
      }
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
    let reloadError: string | null = null;
    try { await reloadRecords(); } catch (e) { reloadError = e instanceof Error ? e.message : String(e); }
    setBulkResult({ saved, remaining: rows.length - saved, error, reloadError });
    setBulkBusy(false);
    if (saved > 0) showToast(`Added ${saved} ${saved === 1 ? 'site' : 'sites'}`);
  }

  async function clearSelection() {
    if (bulkBusy) return;
    const toRemove = [...selected];
    setBulkBusy(true);
    try {
      for (const s of toRemove) {
        if (s.recordId && s.recordId !== 'pending') await deleteSelection(s.recordId);
      }
      setSelected([]);
      setPackageQuantity(0);
      setPackageAnchor('');
    } catch { setSyncError('Some saved selections could not be removed. Please try again.'); }
    setBulkBusy(false);
  }

  async function removeSelected(domain: string) {
    const site = sites.find((s) => s.domain === domain);
    if (site) await toggleSite(site);
  }

  function openDetail(site: Site) { setDetailSite(site); }
  function closeDetail() { setDetailSite(null); }

  async function sendContactMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setContactSubmitting(true);
    setContactFeedback(null);
    try {
      const result = await submitContactInquiry(contactForm);
      setContactForm({ name: '', subject: '', email: '', message: '', company: '' });
      const confirmation = result.adminEmailSent
        ? `Message saved and the admin email alert was sent (Ref ${result.inquiryId.slice(0, 8)}).`
        : result.adminEmailConfigured
          ? `Message saved (Ref ${result.inquiryId.slice(0, 8)}), but the admin email alert failed. It is still available in the admin inbox. ${result.adminEmailError}`
          : `Message saved (Ref ${result.inquiryId.slice(0, 8)}), but admin email notifications are not configured. It is still available in the admin inbox.`;
      setContactFeedback({ text: confirmation, error: false });
    } catch (reason) {
      setContactFeedback({ text: reason instanceof Error ? reason.message : "Your message couldn't be sent. Please try again.", error: true });
    } finally { setContactSubmitting(false); }
  }

  // ---- Checkout navigation ----
  function openCheckout() {
    if (!hasOrderItems) return;
    setDrawerOpen(false);
    if (!getStoredCustomerToken()) {
      window.location.assign('/account?returnTo=checkout');
      return;
    }
    setView('checkout');
    setStep(1);
    setPlaceError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function goToMarketplace() {
    setMobileNav(false);
    setMobileSearchOpen(false);
    if (window.location.hash !== '#site-listings') window.history.pushState(null, '', '#site-listings');
    // Let the mobile menu collapse before scrolling to the first publisher listing.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.getElementById('site-listings')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
  }
  function goToStep(n: number) { setStep(n); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  function backToSitesBeforePayment() {
    if (paidReceipt) return;
    setActiveOrderId(''); setPaymentClientSecret(''); setPlaceError(''); goToStep(1);
  }

  function validateDetails(): boolean {
    const errs: Partial<Details> = {};
    if (!details.fullName.trim()) errs.fullName = 'Full name is required.';
    if (!details.email.trim()) errs.email = 'Email is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email.trim())) errs.email = 'Enter a valid email address.';
    if (!details.contact.trim()) errs.contact = 'A WhatsApp number or Telegram username is required.';
    else if (details.contact.trim().length < 3) errs.contact = 'Enter a valid WhatsApp number or Telegram username.';
    if (!details.website.trim()) errs.website = 'Website to promote is required.';
    setDetailsErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function anchorErrorsFor(target: Record<string, string>, single: string): Record<string, string> {
    const errs: Record<string, string> = {};
    if (selected.length > 1) {
      selected.forEach((s) => { if (!(target[s.domain] || '').trim()) errs[`anchor-${s.domain}`] = 'Anchor text is required.'; });
    } else if (selected.length === 1 && !single.trim()) errs.anchor = 'Anchor text is required.';
    return errs;
  }

  function validateArticle(): boolean {
    const errs: Record<string, string> = {};
    if (!articleChoice) errs.choice = 'Please choose whether you already have an article.';
    if (articleChoice === 'need') {
      if (!reqTopic.trim()) errs.topic = 'Article topic is required.';
      if (!reqPrimaryKeyword.trim()) errs.primaryKeyword = 'Primary keyword is required.';
      if (!reqTargetUrl.trim()) errs.targetUrl = 'Target URL is required.';
      Object.assign(errs, anchorErrorsFor(reqPerSiteAnchor, reqAnchor));
      if (packageQuantity > 0 && !packageAnchor.trim()) errs.packageAnchor = 'Anchor text for package links is required.';
    }
    if (articleChoice === 'have') {
      if (articleMethod === 'text' && !haveText.trim()) errs.articleText = 'Paste your full article text.';
      if (articleMethod === 'link' && !haveLink.trim()) errs.articleLink = 'Paste your Google Docs link / article URL.';
      if (!haveTargetUrl.trim()) errs.targetUrl = 'Target URL is required.';
      Object.assign(errs, anchorErrorsFor(havePerSiteAnchor, haveAnchor));
      if (packageQuantity > 0 && !packageAnchor.trim()) errs.packageAnchor = 'Anchor text for package links is required.';
    }
    setArticleErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function resetCheckout() {
    setStep(1);
    setDetails({ fullName: '', email: '', contact: '', website: '', brand: '' });
    setDetailsErrors({});
    setArticleChoice(null);
    setArticleMethod('text');
    setNeedWriting(false);
    setArticleErrors({});
    setReqTopic(''); setReqPrimaryKeyword(''); setReqSecondaryKeywords(''); setReqTargetUrl(''); setReqAnchor(''); setReqPerSiteAnchor({});
    setReqWordCount('1000 words (+$0)'); setReqTone('Professional'); setReqInstructions('');
    setHaveText(''); setHaveLink(''); setHaveTargetUrl(''); setHaveAnchor(''); setHavePerSiteAnchor({}); setHaveUnique(false); setPackageAnchor('');
    setPayment(paymentConfig?.stripe ? 'Stripe' : 'PayPal'); setAgree(false); setAgreeError(''); setPlaceError(''); setPlacedOrder(null); setTrackNote('');
    setPaymentClientSecret(''); setStripeModalOpen(false); setActiveOrderId(''); setPaidReceipt(null);
  }

  async function placeOrder() {
    if (!getStoredCustomerToken()) { window.location.assign('/account?returnTo=checkout'); return; }
    if (!articleChoice) { setArticleErrors({ choice: 'Choose article writing or provide your own article before payment.' }); return; }
    if (articleChoice === 'need' && !needWriting) { setArticleErrors({ writing: 'Choose the article writing option before payment.' }); return; }
    if (!agree) { setAgreeError('Please agree to the terms to place your order.'); return; }
    setAgreeError(''); setPlaceError('');
    const orderId = activeOrderId || `GP-${Math.floor(10000 + Math.random() * 90000)}`;
    setActiveOrderId(orderId);
    setPlacing(true);
    try {
      const checkout = await beginCheckout({
          orderId, email: '', fullName: '', contact: '', website: '', brand: '',
          sites: selected.map((s) => ({ domain: s.domain, price: s.price, category: s.category })),
          packages: packageQuantity > 0 ? [{ id: 'guest-post-standard', niche: packageNiche, country: packageCountry, authorityTier: packageAuthorityTier, trafficTier: packageTrafficTier, quantity: packageQuantity }] : [],
          subtotal: total + packageSubtotal, articleWriting: articleWritingCost, wordExtra: wordCountExtra, total: checkoutTotal,
          articleChoice: articleChoice === 'need' ? 'Need writing' : 'Have article', payment, articleMethod: articleChoice === 'have' ? articleMethod : null,
          topic: '', primaryKeyword: '', secondaryKeywords: '', targetUrl: '', anchors: {},
          wordCount: articleChoice === 'need' ? reqWordCount : null, tone: articleChoice === 'need' ? reqTone : null,
          instructions: '', articleText: '', articleLink: '',
      }, `order-${orderId}`);
      if (checkout.url) { window.location.assign(checkout.url); return; }
      if (!checkout.clientSecret) throw new Error('Stripe did not return a secure card form. Please retry.');
      setPaymentClientSecret(checkout.clientSecret);
      setStripeModalOpen(true);
    } catch (e) {
      setPlacing(false);
      setPlaceError(e instanceof Error ? e.message : 'Your order could not be saved. Please try again.');
      return;
    }
    setPlacing(false);
  }

  async function handleStripePaid(intentId: string) {
    try {
      const receipt = await confirmStripeIntent(intentId);
      recoveredPaidOrder.current = true; setPaidReceipt(receipt); setActiveOrderId(receipt.orderId); setSelected(selectedSitesFromReceipt(receipt)); setPaymentClientSecret(''); setStripeModalOpen(false); setView('checkout'); setStep(3);
      const lastPaid = { orderId: receipt.orderId, email: receipt.email, total: receipt.total, currency: receipt.currency, paymentProvider: receipt.paymentProvider };
      localStorage.setItem('guestpost-pro.last-paid', JSON.stringify(lastPaid)); setLastPaidOrder(lastPaid);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setPlaceError(error instanceof Error ? error.message : 'Stripe payment could not be verified. Your card payment is being checked; do not pay again.');
    }
  }

  async function finishOrder() {
    if (!activeOrderId || !paidReceipt) { setPlaceError('We could not find your paid order. Refresh this page to restore it.'); return; }
    if (!validateDetails()) return;
    if (!validateArticle()) return;
    setSavingRequirements(true); setPlaceError('');
    try {
      const saved = await submitRequirements(activeOrderId, {
        fullName: details.fullName.trim(), email: details.email.trim(), contact: details.contact.trim(),
        website: details.website.trim(), brand: details.brand.trim(),
        articleMethod: articleChoice === 'have' ? articleMethod : null,
        topic: reqTopic, primaryKeyword: reqPrimaryKeyword, secondaryKeywords: reqSecondaryKeywords,
        targetUrl: articleChoice === 'need' ? reqTargetUrl : haveTargetUrl,
        anchors: {
          ...(selected.length > 1 ? (articleChoice === 'need' ? reqPerSiteAnchor : havePerSiteAnchor) : selected.length === 1 ? { single: articleChoice === 'need' ? reqAnchor : haveAnchor } : {}),
          ...(packageQuantity > 0 ? { package: packageAnchor } : {}),
        },
        tone: articleChoice === 'need' ? reqTone : null, instructions: reqInstructions,
        articleText: articleChoice === 'have' && articleMethod === 'text' ? haveText : '',
        articleLink: articleChoice === 'have' && articleMethod === 'link' ? haveLink : '',
      });
      const receipt = { ...paidReceipt, email: saved.email, requirementsComplete: true };
      setPaidReceipt(receipt); setPlacedOrder(placedOrderFromReceipt(receipt)); setSelected([]); setPackageQuantity(0); setView('thankyou');
      downloadReceiptPdf(receipt, details.fullName.trim(), details.website.trim());
      const lastPaid = { orderId: receipt.orderId, email: receipt.email, total: receipt.total, currency: receipt.currency, paymentProvider: receipt.paymentProvider };
      localStorage.setItem('guestpost-pro.last-paid', JSON.stringify(lastPaid)); setLastPaidOrder(lastPaid);
      setTrackNote(saved.emailNotifications?.customerSent
        ? 'Order placed. Your confirmation email has been sent.'
        : saved.emailNotifications?.customerPending
          ? 'Order placed and saved. Your confirmation email is being sent and should arrive shortly.'
          : saved.emailNotifications?.customerConfigured
            ? 'Order placed and saved. The confirmation email could not be sent; please contact support if you need help.'
            : 'Order placed and saved. Email confirmation is not configured yet.');
    } catch (error) {
      setPlaceError(error instanceof Error ? error.message : 'Your order requirements could not be saved. Your payment remains recorded; retry when ready.');
    } finally { setSavingRequirements(false); }
  }

  async function backToMarketplaceFromThankYou() {
    resetCheckout();
    setView('marketplace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const selectClass = 'w-full cursor-pointer rounded-xl border border-[#E7E8D9] bg-white px-3 py-2.5 pr-9 text-sm font-medium text-[#26351F] outline-none transition duration-200 ease-out focus:border-[#4F7D32] focus:ring-2 focus:ring-[#FFF8E8] hover:border-[#D9E1CC]';
  const labelClass = 'mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6D775F]';
  const inputClass = 'w-full rounded-xl border border-[#E7E8D9] bg-white px-3.5 py-2.5 text-sm font-medium text-[#26351F] outline-none transition duration-200 ease-out placeholder:text-[#6D775F] focus:border-[#4F7D32] focus:ring-2 focus:ring-[#FFF8E8] [overflow-wrap:anywhere]';
  const inputErrorClass = 'w-full rounded-xl border border-[#D9361E] bg-white px-3.5 py-2.5 text-sm font-medium text-[#26351F] outline-none transition duration-200 ease-out placeholder:text-[#6D775F] focus:border-[#D9361E] focus:ring-2 focus:ring-[#FFF8E8] [overflow-wrap:anywhere]';

  function SearchField({ id, compact = false }: { id: string; compact?: boolean }) {
    return (
      <div className="relative w-full">
        <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6D775F]" />
        <input
          id={id}
          value={search}
          onChange={(e) => applyFilter(() => setSearch(e.target.value))}
          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); goToMarketplace(); } }}
          placeholder={compact ? 'Search sites…' : 'Search by domain'}
          className={`w-full rounded-full border border-[#E7E8D9] bg-white text-sm font-medium text-[#26351F] outline-none transition duration-200 ease-out placeholder:text-[#6D775F] focus:border-[#4F7D32] focus:ring-2 focus:ring-[#FFF8E8] [overflow-wrap:anywhere] ${compact ? 'py-2.5 pl-10 pr-9' : 'py-2.5 pl-10 pr-9'}`}
        />
        {search && (
          <button type="button" onClick={() => setSearch('')} aria-label="Clear search" className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-[#FFF8E8] p-1 text-[#59624D] transition duration-200 ease-out hover:bg-[#E7E8D9] hover:text-[#26351F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]"><X size={13} /></button>
        )}
      </div>
    );
  }

  function FilterPanel({ prefix }: { prefix: string }) {
    return (
      <div>
        <div className="mb-5 flex flex-wrap gap-2" aria-label="Quick filters">
          {QUICK_FILTERS.map((q) => {
            const active = quick.includes(q.id);
            return (
              <button key={q.id} onClick={() => toggleQuick(q.id)} aria-pressed={active} className={`${chipBase} ${active ? 'bg-[#4F7D32] text-white' : 'border border-[#E7E8D9] bg-white text-[#59624D] hover:border-[#4F7D32] hover:text-[#26351F]'} ${focusRing}`}>
                <q.icon size={13} /> {q.label} {active && <Check size={13} />}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className={labelClass} htmlFor={`${prefix}-search`}>Search website</label>
            <SearchField id={`${prefix}-search`} />
          </div>
          <div><label className={labelClass} htmlFor={`${prefix}-category`}>Category</label><select id={`${prefix}-category`} value={category} onChange={(e) => applyFilter(() => setCategory(e.target.value))} className={selectClass}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div><label className={labelClass} htmlFor={`${prefix}-country`}>Country</label><select id={`${prefix}-country`} value={country} onChange={(e) => applyFilter(() => setCountry(e.target.value))} className={selectClass}><option>Any Country</option>{availableCountries.map((value) => <option key={value} value={value}>{countryFlag(sites.find((site) => site.country === value)?.countryCode)} {value}</option>)}</select></div>
          <div><label className={labelClass} htmlFor={`${prefix}-authority`}>Minimum DA & DR</label><select id={`${prefix}-authority`} value={authority} onChange={(e) => applyFilter(() => setAuthority(e.target.value))} className={selectClass}>{['Any DA/DR', ...Array.from({ length: 9 }, (_, index) => `${(index + 1) * 10}+`)].map((v) => <option key={v}>{v}</option>)}</select></div>
          <div><label className={labelClass} htmlFor={`${prefix}-traffic`}>Monthly traffic</label><select id={`${prefix}-traffic`} value={traffic} onChange={(e) => applyFilter(() => setTraffic(e.target.value))} className={selectClass}>{['Any Traffic', '1K+', '10K+', '50K+', '100K+', '500K+'].map((v) => <option key={v}>{v}</option>)}</select></div>
          <div><label className={labelClass} htmlFor={`${prefix}-price`}>Price</label><select id={`${prefix}-price`} value={price} onChange={(e) => applyFilter(() => setPrice(e.target.value))} className={selectClass}>{['Any Price', 'Under $50', '$50-$100', '$100-$200', '$200-$500', '$500+'].map((v) => <option key={v}>{v}</option>)}</select></div>
          <div><label className={labelClass} htmlFor={`${prefix}-tat`}>Turnaround</label><select id={`${prefix}-tat`} value={tat} onChange={(e) => applyFilter(() => setTat(e.target.value))} className={selectClass}>{['Any Time', ...Array.from(new Set(sites.map((site) => site.turnaround))).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))].map((v) => <option key={v}>{v}</option>)}</select></div>
          <div><label className={labelClass} htmlFor={`${prefix}-sort`}>Sort by</label><select id={`${prefix}-sort`} value={sort} onChange={(e) => onSortSelect(e.target.value)} className={selectClass}>{['Featured', 'Price Low to High', 'Price High to Low', 'Highest DA', 'Highest DR', 'Highest Traffic'].map((v) => <option key={v}>{v}</option>)}</select></div>
        </div>
      </div>
    );
  }

  function AddButton({ site, full = false }: { site: Site; full?: boolean }) {
    const added = selectedIds.has(site.domain);
    return (
      <button
        disabled={saving === site.domain || bulkBusy}
        onClick={(e) => { e.stopPropagation(); toggleSite(site); }}
        aria-pressed={added}
        aria-label={added ? `Remove ${site.domain} from order` : `Add ${site.domain} to order`}
        className={`${addBtnBase} ${full ? 'w-full' : ''} ${added ? 'border-[#FFF8E8] bg-[#FFF8E8] text-[#4F7D32] hover:border-[#4F7D32] hover:bg-[#4F7D32] hover:text-white' : 'border-[#E7E8D9] bg-white text-[#26351F] hover:border-[#4F7D32] hover:bg-[#4F7D32] hover:text-white'} ${focusRing}`}
      >
        {added ? <><Check size={14} /> Added</> : <><Plus size={14} /> Add to order</>}
      </button>
    );
  }

  function SortHeader({ column, label }: { column: 'da' | 'dr' | 'traffic' | 'price'; label: string }) {
    const active = activeColumn === column;
    const asc = column === 'price' ? sort === 'Price Low to High' : sortDir === 'asc';
    return (
      <button onClick={() => handleSort(column)} className={`inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium uppercase tracking-[0.08em] transition duration-200 ease-out hover:text-[#26351F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32] focus-visible:ring-offset-2 rounded-sm ${active ? 'text-[#26351F]' : 'text-[#6D775F]'}`} aria-label={`Sort by ${label} ${active ? (asc ? 'ascending' : 'descending') : ''}`}>
        {label}
        {active ? (asc ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ArrowUpDown size={12} className="opacity-60" />}
      </button>
    );
  }

  function PriceRows({ showExtras = true }: { showExtras?: boolean }) {
    return (
      <div className="space-y-2.5 text-sm">
        <div className="flex items-center justify-between"><span className="text-[#59624D]">Sites Subtotal</span><span className="font-medium text-[#26351F] tabular-nums">${total}</span></div>
        {packageQuantity > 0 && <div className="flex items-center justify-between"><span className="text-[#59624D]">Guest Posting ({packageQuantity} × ${packagePrice.toFixed(2)})</span><span className="font-medium text-[#26351F] tabular-nums">${packageSubtotal.toFixed(2)}</span></div>}
        <div className="flex items-center justify-between"><span className="text-[#59624D]">Service Fee</span><span className="font-medium text-[#26351F] tabular-nums">$0</span></div>
        {showExtras && (
          <>
            <div className="flex items-center justify-between"><span className="text-[#59624D]">Article Writing {articleWritingCost > 0 ? `($29 × ${orderUnits})` : ''}</span><span className="font-medium text-[#26351F] tabular-nums">${articleWritingCost}</span></div>
            <div className="flex items-center justify-between"><span className="text-[#59624D]">Word Count Extra {wordCountExtra > 0 ? `($15 × ${orderUnits})` : ''}</span><span className="font-medium text-[#26351F] tabular-nums">${wordCountExtra}</span></div>
          </>
        )}
        <div className="flex items-center justify-between border-t border-[#E7E8D9] pt-3"><span className="font-semibold text-[#26351F]">Total</span><span className="text-[20px] font-semibold text-[#26351F] tabular-nums">${showExtras ? checkoutTotal : baseSubtotal}</span></div>
      </div>
    );
  }

  const faqs = [
    { q: 'How do I compare publisher sites?', a: 'Use the category, DA, DR, traffic estimate, price and turnaround shown on each listing to build a shortlist that fits your brief.' },
    { q: 'How do I review publisher listings?', a: 'Each listing shows the website, category, country, DA/DR, traffic estimate, turnaround and price. Availability and placement terms are confirmed while processing your order.' },
    { q: 'Can I supply my own article?', a: 'The order form lets you provide article text or a link, or specify an article to be written.' },
    { q: 'What happens when I place an order?', a: 'First choose whether you need an article written, then pay with the available payment method. After payment, add your contact details, target URL and article requirements. The order is submitted when you finish that final step.' },
  ];

  const anchorSummary = articleChoice === 'need'
    ? `${selected.length > 1 ? selected.map((s) => `${s.domain}: ${reqPerSiteAnchor[s.domain] || '—'}`).join(' · ') : (selected.length === 1 ? reqAnchor || '—' : '')}${packageQuantity > 0 ? `${selected.length > 0 ? ' · ' : ''}Package: ${packageAnchor || '—'}` : ''}`
    : `${selected.length > 1 ? selected.map((s) => `${s.domain}: ${havePerSiteAnchor[s.domain] || '—'}`).join(' · ') : (selected.length === 1 ? haveAnchor || '—' : '')}${packageQuantity > 0 ? `${selected.length > 0 ? ' · ' : ''}Package: ${packageAnchor || '—'}` : ''}`;

  return (
    <div data-safe-area-inset-root className="min-h-screen bg-white text-[#26351F]" style={{ boxSizing: 'border-box', paddingTop: 'env(safe-area-inset-top, 0px)' }}>
      {toast && (
        <div key={toast.id} role="status" className="animate-fade-in fixed right-4 z-[60] flex items-center gap-2 rounded-full border border-[#E7E8D9] bg-white px-4 py-2.5 text-xs font-medium text-[#26351F] shadow-[0_8px_30px_rgba(38,53,31,0.08)] sm:text-sm" style={{ top: 'calc(env(safe-area-inset-top, 0px) + 80px)' }}>
          <CheckCircle2 size={16} className="shrink-0 text-[#4F7D32]" /> <span className={toast.text.startsWith('Cart empty') ? 'whitespace-nowrap' : '[overflow-wrap:anywhere]'}>{toast.text}</span>
        </div>
      )}

      {/* ============ CHECKOUT VIEW ============ */}
      {view === 'checkout' && (
        <div className="bg-white">
          <header data-safe-area-sticky-top className="sticky z-40 border-b border-[#E7E8D9] bg-white/95 backdrop-blur" style={{ top: 'env(safe-area-inset-top, 0px)' }}>
            <div className="mx-auto flex h-[68px] max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6">
              <button onClick={() => { if (paidReceipt) { showToast('Your payment is saved. Submit the order requirements to finish.'); return; } setActiveOrderId(''); setPaymentClientSecret(''); setView('marketplace'); }} aria-label="Back to Marketplace" title="Back to Marketplace" className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full text-sm font-medium text-[#26351F] transition duration-200 ease-out hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]"><ArrowLeft size={16} /><span className="hidden sm:inline">Back to Marketplace</span></button>
              <BrandWordmark className="shrink-0 text-[16px] sm:text-[19px]" />
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#FFF8E8] px-2.5 py-2 text-[12px] font-medium text-[#26351F] sm:gap-2 sm:px-3.5 sm:text-[13px]">Total <span className="font-semibold tabular-nums">${checkoutTotal}</span></span>
            </div>
          </header>

          <main className="mx-auto max-w-[1200px] px-4 pb-24 pt-8 sm:px-6 sm:pt-10">
            <h1 className="text-[clamp(1.7rem,4vw,2.25rem)] font-semibold leading-tight tracking-[-0.02em] text-[#26351F]">Checkout</h1>
            <p className="mt-2 text-[15px] text-[#59624D]">{cartItemCount} {cartItemCount === 1 ? 'placement' : 'placements'} in your order · Step {step} of 3</p>

            {/* Stepper */}
            <ol className="mt-8" aria-label="Checkout steps">
              <li className="flex items-start gap-0 sm:gap-2">
                {STEPS.map((label, i) => {
                  const n = i + 1;
                  const done = n < step;
                  const current = n === step;
                  return (
                    <div key={label} className="flex flex-1 items-start gap-2 last:flex-none">
                      <div className="flex flex-col items-start gap-2">
                        <button onClick={() => { if (n < step && !paidReceipt) goToStep(n); }} disabled={n >= step || (!!paidReceipt && n < step)} className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border text-[13px] font-semibold transition duration-200 ease-out ${done ? 'border-[#4F7D32] bg-[#4F7D32] text-white' : current ? 'border-[#26351F] bg-[#4F7D32] text-white' : 'border-[#E7E8D9] bg-white text-[#6D775F]'} ${n < step ? '' : 'cursor-default'} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]`} aria-current={current ? 'step' : undefined}>
                          {done ? <Check size={15} /> : n}
                        </button>
                        <span className={`text-[12px] font-medium leading-tight sm:text-[13px] ${current ? 'text-[#26351F]' : done ? 'text-[#26351F]' : 'text-[#6D775F]'}`}>{n}. {label}</span>
                      </div>
                      {i < STEPS.length - 1 && <span className={`mt-[18px] hidden h-px flex-1 sm:block ${done ? 'bg-[#4F7D32]' : 'bg-[#E7E8D9]'}`} aria-hidden="true" />}
                    </div>
                  );
                })}
              </li>
            </ol>

            {/* STEP 1 */}
            {step === 1 && (
              <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_340px]">
                <section aria-label="Review order">
                  <h2 className="text-[20px] font-semibold text-[#26351F]">Review Order</h2>
                  <div className="mt-4 space-y-3">
                    {selected.length === 0 && packageQuantity === 0 && <p className="rounded-2xl border border-[#E7E8D9] px-4 py-6 text-sm text-[#59624D]">No sites or packages selected.</p>}
                    {selected.map((s) => (
                      <article key={s.domain} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E7E8D9] bg-white p-4">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF8E8] text-[13px] font-semibold text-[#26351F]">{s.domain[0].toUpperCase()}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate whitespace-nowrap font-medium text-[#26351F]" title={s.domain}>{s.domain}</p>
                          <p className="mt-0.5 text-[13px] text-[#6D775F]">{s.category} · DA {s.da} · DR {s.dr} · {s.turnaround}</p>
                        </div>
                        <span className="shrink-0 text-[15px] font-semibold text-[#26351F] tabular-nums">${s.price}</span>
                        <button onClick={() => removeSelected(s.domain)} className="cursor-pointer rounded-full border border-[#E7E8D9] p-2 text-[#59624D] transition duration-200 ease-out hover:border-[#26351F] hover:text-[#26351F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]" aria-label={`Remove ${s.domain}`}><X size={15} /></button>
                      </article>
                    ))}
                    {packageQuantity > 0 && <article className="flex items-center justify-between gap-3 rounded-2xl border border-[#D9E1CC] bg-[#FFFDF7] p-4"><div><p className="font-medium text-[#26351F]">Guest Posting Package</p><p className="mt-0.5 text-[13px] text-[#59624D]">{packageNiche} · {packageCountry} · {packageAuthorityTier} · {packageTrafficTier} · {packageQuantity} links</p></div><span className="shrink-0 font-semibold text-[#26351F] tabular-nums">${packageSubtotal.toFixed(2)}</span></article>}
                  </div>
                  <p className="mt-3 text-[13px] text-[#6D775F]">Each selected site is one placement.</p>
                </section>
                <aside className="rounded-2xl border border-[#E7E8D9] bg-[#FFFDF7] p-5 lg:sticky lg:top-32">
                  <h3 className="text-[16px] font-semibold text-[#26351F]">Order Summary</h3>
                  <div className="mt-4"><PriceRows showExtras={false} /></div>
                  <button onClick={() => { if (!hasOrderItems) return; goToStep(2); }} disabled={!hasOrderItems} className={`${primaryBtn} mt-5 w-full`}>Continue to payment <ArrowRight size={15} className="transition-transform duration-200 ease-out group-hover:translate-x-[2px]" /></button>
                </aside>
              </div>
            )}

            {/* STEP 2 */}
            {step === 2 && (
              <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_340px]">
                <section aria-label="Article choice before payment">
                  <h2 className="text-[20px] font-semibold text-[#26351F]">Pay securely to continue</h2>
                  <p className="mt-1 text-sm text-[#59624D]">Select the article service. We will collect your contact and campaign details after payment.</p>
                  <div className="mt-7">
                    <fieldset disabled={orderDraftLocked}>
                      <legend className={labelClass}>Article service *</legend>
                      <div className="mt-2 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Article service">
                        {[
                          { value: 'have' as const, title: 'I have my article', detail: 'Use your own article · No writing charge' },
                          { value: 'need' as const, title: 'Write an article for me', detail: 'We write it for you · $29 per placement' },
                        ].map((option) => (
                          <label key={option.value} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors ${articleChoice === option.value ? 'border-[#4F7D32] bg-[#FFF8E8]' : 'border-[#E7E8D9] bg-white hover:border-[#D9E1CC]'} ${orderDraftLocked ? 'cursor-not-allowed opacity-60' : ''}`}>
                            <input type="radio" name="article-choice" value={option.value} checked={articleChoice === option.value} onChange={() => { setArticleChoice(option.value); setNeedWriting(option.value === 'need'); setArticleErrors({}); }} className="mt-1 h-4 w-4 shrink-0 accent-[#4F7D32]" />
                            <span><span className="block text-sm font-semibold text-[#26351F]">{option.title}</span><span className="mt-1 block text-[13px] leading-relaxed text-[#59624D]">{option.detail}</span></span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    {articleErrors.choice && <p className="mt-1.5 text-[13px] text-[#D9361E]">{articleErrors.choice}</p>}
                    {articleChoice === 'need' && <div className="mt-4 grid gap-4 sm:grid-cols-2"><div><label className={labelClass} htmlFor="co-words">Article length</label><select id="co-words" disabled={orderDraftLocked} value={reqWordCount} onChange={(event) => setReqWordCount(event.target.value)} className={selectClass}><option>800 words</option><option>1000 words (+$0)</option><option>1500 words (+$15/site)</option></select></div><div className="self-end rounded-xl bg-[#FFF8E8] px-3.5 py-3 text-[13px] text-[#26351F]">Article writing: <strong>${articleWritingCost.toFixed(2)}</strong>{wordCountExtra > 0 && <> · 1500 word extra: <strong>${wordCountExtra.toFixed(2)}</strong></>}</div></div>}
                  </div>
                  <div className="mt-7 flex flex-col gap-3 sm:flex-row"><button onClick={backToSitesBeforePayment} disabled={orderDraftLocked} className={secondaryBtn}><ArrowLeft size={15} /> Back to sites</button></div>
                </section>
                <aside className="rounded-2xl border border-[#E7E8D9] bg-[#FFFDF7] p-5 lg:sticky lg:top-32">
                  <h3 className="text-[16px] font-semibold text-[#26351F]">Order summary</h3>
                  <div className="mt-4"><PriceRows /></div>
                  <div className="mt-5 border-t border-[#E7E8D9] pt-4">
                    <p className={labelClass}>Payment method</p>
                    <div className="space-y-2" role="radiogroup" aria-label="Payment method">
                      {(['Stripe', 'PayPal'] as const).filter((method) => paymentConfig?.[method === 'Stripe' ? 'stripe' : 'paypal']).map((method) => <label key={method} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition ${payment === method ? 'border-[#4F7D32] bg-[#FFF8E8] text-[#26351F]' : 'border-[#E7E8D9] bg-white text-[#59624D]'}`}><input type="radio" name="payment" checked={payment === method} onChange={() => { setPayment(method); setPaymentClientSecret(''); setStripeModalOpen(false); setActiveOrderId(''); }} className="h-4 w-4 accent-[#4F7D32]" />{method === 'Stripe' ? 'Debit / credit card' : 'PayPal'}</label>)}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#59624D]">{payment === 'Stripe' ? 'Secure card payment stays in this checkout. Card details go directly to Stripe.' : 'PayPal approval opens securely, then returns here to finish your order.'}{paymentConfig?.stripeTestMode && payment === 'Stripe' ? ' Stripe test mode is on.' : ''}{paymentConfig?.paypalSandbox && payment === 'PayPal' ? ' PayPal sandbox is on.' : ''}</p>
                  </div>
                  {paymentConfig && !paymentConfig.stripe && !paymentConfig.paypal && <p role="status" className="mt-4 rounded-xl border border-[#F4C2B7] bg-white px-3 py-2.5 text-[13px] leading-relaxed text-[#9F2919]">Payments are not configured yet. For testing, add matching Stripe test keys (sk_test_ and pk_test_) on the backend. Live Stripe payments also require a webhook signing secret; configure PayPal credentials if you want PayPal checkout.</p>}
                  <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm text-[#59624D]"><input type="checkbox" checked={agree} onChange={(event) => { setAgree(event.target.checked); setAgreeError(''); }} className="mt-0.5 h-4 w-4 shrink-0 accent-[#4F7D32]" /><span>I agree to the order terms and payment total.</span></label>
                  <p className="mt-1 pl-[26px] text-xs text-[#6D775F]">Review our <Link href="/terms" className="font-medium text-[#4F7D32] underline underline-offset-2">Terms &amp; Conditions</Link> and <Link href="/privacy" className="font-medium text-[#4F7D32] underline underline-offset-2">Privacy Policy</Link>.</p>
                  {agreeError && <p className="mt-1.5 text-[13px] text-[#D9361E]">{agreeError}</p>}
                  {placeError && <p role="status" className="mt-3 rounded-xl border border-[#E7E8D9] bg-white px-3 py-2.5 text-[13px] text-[#D9361E]">{placeError}</p>}
                  <button onClick={() => payment === 'Stripe' && paymentClientSecret ? setStripeModalOpen(true) : placeOrder()} disabled={placing || !paymentConfig?.[payment === 'Stripe' ? 'stripe' : 'paypal']} className={`${primaryBtn} mt-5 w-full whitespace-nowrap`}>{placing ? <><Loader2 size={15} className="animate-spin" /> Saving your order…</> : payment === 'Stripe' ? <>{paymentClientSecret ? 'Open card form' : 'Continue to payment'} <ArrowRight size={15} /></> : <>Continue to PayPal · ${checkoutTotal.toFixed(2)} <ArrowRight size={15} /></>}</button>
                  {!paymentConfig && <p className="mt-2 text-center text-xs text-[#6D775F]">Loading payment methods…</p>}
                </aside>
              </div>
            )}

            {/* STEP 3 */}
            {step === 3 && (
              <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_340px]">
                <section aria-label="Article">
                  <h2 className="text-[22px] font-semibold leading-tight text-[#26351F]">Submit your campaign requirements</h2>
                  {paidReceipt && <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-[#EDF6E7] px-3 py-1.5 text-[13px] font-medium text-[#315B20]"><CheckCircle2 size={15} /> Payment confirmed · {paidReceipt.orderId}</p>}
                  <div className="mt-6 rounded-2xl border border-[#E7E8D9] bg-white p-4 sm:p-5">
                    <h3 className="text-[17px] font-semibold text-[#26351F]">Your details</h3>
                    <p className="mt-1 text-[13px] text-[#59624D]">We need these details to send your receipt and manage the placement.</p>
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div><label className={labelClass} htmlFor="co-name">Full Name *</label><input id="co-name" autoComplete="name" value={details.fullName} onChange={(e) => setDetails({ ...details, fullName: e.target.value })} placeholder="Your full name" className={detailsErrors.fullName ? inputErrorClass : inputClass} />{detailsErrors.fullName && <p className="mt-1.5 text-[13px] text-[#D9361E]">{detailsErrors.fullName}</p>}</div>
                      <div><label className={labelClass} htmlFor="co-email">Account email *</label><input id="co-email" type="email" autoComplete="email" readOnly={Boolean(checkoutAccount)} value={checkoutAccount?.email ?? details.email} onChange={(e) => setDetails({ ...details, email: e.target.value })} placeholder="you@example.com" className={detailsErrors.email ? inputErrorClass : inputClass} />{checkoutAccount && <p className="mt-1.5 text-[12px] text-[#6D775F]">Order updates will go to your verified account email.</p>}{detailsErrors.email && <p className="mt-1.5 text-[13px] text-[#D9361E]">{detailsErrors.email}</p>}</div>
                      <div><label className={labelClass} htmlFor="co-contact">WhatsApp Number or Telegram Username *</label><input id="co-contact" required autoComplete="off" value={details.contact} onChange={(e) => setDetails({ ...details, contact: e.target.value })} placeholder="+92 300 1234567 or @username" className={detailsErrors.contact ? inputErrorClass : inputClass} />{detailsErrors.contact && <p className="mt-1.5 text-[13px] text-[#D9361E]">{detailsErrors.contact}</p>}</div>
                      <div><label className={labelClass} htmlFor="co-website">Website to Promote *</label><input id="co-website" value={details.website} onChange={(e) => setDetails({ ...details, website: e.target.value })} placeholder="yoursite.com" className={detailsErrors.website ? inputErrorClass : inputClass} />{detailsErrors.website && <p className="mt-1.5 text-[13px] text-[#D9361E]">{detailsErrors.website}</p>}</div>
                      <div className="sm:col-span-2"><label className={labelClass} htmlFor="co-brand">Brand / Business Name</label><input id="co-brand" value={details.brand} onChange={(e) => setDetails({ ...details, brand: e.target.value })} placeholder="Your brand or business" className={inputClass} /></div>
                    </div>
                  </div>
                  {articleErrors.choice && <p className="mt-2 text-[13px] text-[#26351F]">{articleErrors.choice}</p>}
                  {articleChoice === 'need' && (
                    <div className="animate-fade-in mt-6 space-y-5">
                      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                          <div className="sm:col-span-2"><label className={labelClass} htmlFor="req-topic">Article Topic *</label><input id="req-topic" value={reqTopic} onChange={(e) => setReqTopic(e.target.value)} placeholder="What should the article be about?" className={articleErrors.topic ? inputErrorClass : inputClass} />{articleErrors.topic && <p className="mt-1.5 text-[13px] text-[#26351F]">{articleErrors.topic}</p>}</div>
                          <div><label className={labelClass} htmlFor="req-primary">Primary Keyword *</label><input id="req-primary" value={reqPrimaryKeyword} onChange={(e) => setReqPrimaryKeyword(e.target.value)} placeholder="e.g. best SEO tools" className={articleErrors.primaryKeyword ? inputErrorClass : inputClass} />{articleErrors.primaryKeyword && <p className="mt-1.5 text-[13px] text-[#26351F]">{articleErrors.primaryKeyword}</p>}</div>
                          <div><label className={labelClass} htmlFor="req-secondary">Secondary Keywords</label><input id="req-secondary" value={reqSecondaryKeywords} onChange={(e) => setReqSecondaryKeywords(e.target.value)} placeholder="Comma separated" className={inputClass} /></div>
                          <div className="sm:col-span-2"><label className={labelClass} htmlFor="req-target">Target URL *</label><input id="req-target" value={reqTargetUrl} onChange={(e) => setReqTargetUrl(e.target.value)} placeholder="https://yoursite.com/page" className={articleErrors.targetUrl ? inputErrorClass : inputClass} />{articleErrors.targetUrl && <p className="mt-1.5 text-[13px] text-[#26351F]">{articleErrors.targetUrl}</p>}</div>
                          {selected.length > 0 && <div className="sm:col-span-2"><AnchorInputs sites={selected} values={reqPerSiteAnchor} onSingle={setReqAnchor} onPerSite={(d, v) => setReqPerSiteAnchor((p) => ({ ...p, [d]: v }))} singleValue={reqAnchor} errorPrefix="req" errors={articleErrors} labelClass={labelClass} inputClass={inputClass} inputErrorClass={inputErrorClass} /></div>}
                          {packageQuantity > 0 && <div className="sm:col-span-2"><label className={labelClass} htmlFor="req-package-anchor">Anchor Text for Package Links *</label><input id="req-package-anchor" value={packageAnchor} onChange={(event) => setPackageAnchor(event.target.value)} placeholder="e.g. best SEO tools" className={articleErrors.packageAnchor ? inputErrorClass : inputClass} />{articleErrors.packageAnchor && <p className="mt-1.5 text-[13px] text-[#26351F]">{articleErrors.packageAnchor}</p>}</div>}
                          <div><label className={labelClass} htmlFor="req-words">Word Count</label><select id="req-words" value={reqWordCount} disabled className={selectClass}><option>800 words</option><option>1000 words (+$0)</option><option>1500 words (+$15/site)</option></select></div>
                          <div><label className={labelClass} htmlFor="req-tone">Tone</label><select id="req-tone" value={reqTone} onChange={(e) => setReqTone(e.target.value)} className={selectClass}>{['Professional', 'Conversational', 'Informative', 'Sales'].map((t) => <option key={t}>{t}</option>)}</select></div>
                          <div className="sm:col-span-2"><label className={labelClass} htmlFor="req-instructions">Special Instructions</label><textarea id="req-instructions" value={reqInstructions} onChange={(e) => setReqInstructions(e.target.value)} rows={4} placeholder="Anything our writer should know…" className={`${inputClass} resize-y`} /></div>
                      </div>
                    </div>
                  )}

                  {articleChoice === 'have' && (
                    <div className="animate-fade-in mt-6 space-y-5">
                      <div className="inline-flex rounded-full border border-[#E7E8D9] bg-white p-1" role="tablist" aria-label="Article submission method">
                        {(['text', 'link'] as const).map((m) => (
                          <button key={m} role="tab" aria-selected={articleMethod === m} onClick={() => setArticleMethod(m)} className={`cursor-pointer rounded-full px-4 py-2 text-[13px] font-medium transition duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32] ${articleMethod === m ? 'bg-[#4F7D32] text-white' : 'text-[#59624D] hover:text-[#26351F]'}`}>{m === 'text' ? 'Paste Article Text' : 'Paste Link'}</button>
                        ))}
                      </div>
                      {articleMethod === 'text' && (
                        <div><label className={labelClass} htmlFor="have-text">Full Article *</label><textarea id="have-text" value={haveText} onChange={(e) => setHaveText(e.target.value)} rows={10} placeholder="Paste your full article here…" className={`${articleErrors.articleText ? inputErrorClass : inputClass} resize-y`} />{articleErrors.articleText && <p className="mt-1.5 text-[13px] text-[#26351F]">{articleErrors.articleText}</p>}</div>
                      )}
                      {articleMethod === 'link' && (
                        <div>
                          <label className={labelClass} htmlFor="have-link">Google Docs Link / Article URL *</label>
                          <input id="have-link" value={haveLink} onChange={(e) => setHaveLink(e.target.value)} placeholder="Paste your Google Docs link or article URL" className={articleErrors.articleLink ? inputErrorClass : inputClass} />
                          {articleErrors.articleLink && <p className="mt-1.5 text-[13px] text-[#26351F]">{articleErrors.articleLink}</p>}
                          <p className="mt-1.5 text-[13px] text-[#59624D]">Make sure link is public / anyone with link can view</p>
                        </div>
                      )}
                      <div><label className={labelClass} htmlFor="have-target">Target URL *</label><input id="have-target" value={haveTargetUrl} onChange={(e) => setHaveTargetUrl(e.target.value)} placeholder="https://yoursite.com/page" className={articleErrors.targetUrl ? inputErrorClass : inputClass} />{articleErrors.targetUrl && <p className="mt-1.5 text-[13px] text-[#26351F]">{articleErrors.targetUrl}</p>}</div>
                      {selected.length > 0 && <AnchorInputs sites={selected} values={havePerSiteAnchor} onSingle={setHaveAnchor} onPerSite={(d, v) => setHavePerSiteAnchor((p) => ({ ...p, [d]: v }))} singleValue={haveAnchor} errorPrefix="have" errors={articleErrors} labelClass={labelClass} inputClass={inputClass} inputErrorClass={inputErrorClass} />}
                      {packageQuantity > 0 && <div><label className={labelClass} htmlFor="have-package-anchor">Anchor Text for Package Links *</label><input id="have-package-anchor" value={packageAnchor} onChange={(event) => setPackageAnchor(event.target.value)} placeholder="e.g. best SEO tools" className={articleErrors.packageAnchor ? inputErrorClass : inputClass} />{articleErrors.packageAnchor && <p className="mt-1.5 text-[13px] text-[#26351F]">{articleErrors.packageAnchor}</p>}</div>}
                      <label className="flex cursor-pointer items-start gap-2.5 text-sm text-[#59624D]">
                        <input type="checkbox" checked={haveUnique} onChange={(e) => setHaveUnique(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#4F7D32]" />
                        <span>My article is 800+ words and unique</span>
                      </label>
                    </div>
                  )}

                </section>
                <aside className="rounded-2xl border border-[#E7E8D9] bg-[#FFFDF7] p-5 lg:sticky lg:top-32">
                  <h3 className="text-[16px] font-semibold text-[#26351F]">Paid order summary</h3>
                  <p className="mt-2 text-sm text-[#59624D]">{cartItemCount} {cartItemCount === 1 ? 'placement' : 'placements'}{details.email ? ` · ${details.email}` : ''}</p>
                  <ul className="mt-3 space-y-1.5 text-[13px] text-[#59624D]">
                    {selected.map((site) => <li key={site.domain} className="flex justify-between gap-3"><span className="min-w-0 truncate">{site.domain}</span><span className="shrink-0 tabular-nums">${site.price}</span></li>)}
                    {packageQuantity > 0 && <li className="flex justify-between gap-3"><span className="min-w-0 truncate">Guest Posting × {packageQuantity} ({packageNiche}, {packageCountry}, {packageAuthorityTier}, {packageTrafficTier})</span><span className="shrink-0 tabular-nums">${packageSubtotal.toFixed(2)}</span></li>}
                  </ul>
                  <div className="mt-4"><PriceRows /></div>
                  <div className="mt-4 rounded-xl bg-[#EDF6E7] px-3.5 py-3 text-[13px] text-[#315B20]"><strong>Payment received</strong><span className="mt-1 block">{paidReceipt?.paymentProvider} · ${paidReceipt?.total.toFixed(2)} {paidReceipt?.currency}</span></div>
                  {placeError && <p role="status" className="mt-3 rounded-xl border border-[#F4C2B7] bg-white px-3 py-2.5 text-[13px] text-[#D9361E]">{placeError}</p>}
                  <button onClick={finishOrder} disabled={savingRequirements} className={`${primaryBtn} mt-5 w-full`}>{savingRequirements ? <><Loader2 size={15} className="animate-spin" /> Saving requirements…</> : <>Submit requirements <Check size={15} /></>}</button>
                  <p className="mt-2 text-center text-xs leading-relaxed text-[#6D775F]">Your paid order is already saved. You can safely refresh and continue later.</p>
                </aside>
              </div>
            )}
          </main>
        </div>
      )}

      {view === 'checkout' && stripeModalOpen && paymentClientSecret && paymentConfig?.stripePublishableKey && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-[#26351F]/55 p-4 pt-[max(1rem,env(safe-area-inset-top,0px))]" onClick={() => { if (!placing) setStripeModalOpen(false); }}>
          <section className="my-auto w-full max-w-md rounded-3xl border border-[#E7E8D9] bg-white p-5 shadow-[0_24px_80px_rgba(20,30,15,0.25)] sm:p-6" role="dialog" aria-modal="true" aria-labelledby="stripe-payment-title" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div><h2 id="stripe-payment-title" className="text-xl font-semibold text-[#26351F]">Card payment</h2><p className="mt-1 text-sm text-[#59624D]">Enter your card details securely with Stripe.</p></div>
              <button type="button" onClick={() => setStripeModalOpen(false)} disabled={placing} className="rounded-full border border-[#E7E8D9] p-2 text-[#59624D] transition hover:bg-[#FFFDF7] disabled:opacity-50" aria-label="Close card payment"><X size={18} /></button>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl bg-[#FFFDF7] px-4 py-3 text-sm"><span className="text-[#59624D]">Order total</span><strong className="text-base text-[#26351F]">${checkoutTotal.toFixed(2)} USD</strong></div>
            <StripeCardForm clientSecret={paymentClientSecret} publishableKey={paymentConfig.stripePublishableKey} orderId={activeOrderId} amount={checkoutTotal} onPaid={handleStripePaid} onError={(message) => setPlaceError(message)} onBusy={setPlacing} />
            {placeError && <p role="status" className="mt-3 rounded-xl border border-[#F4C2B7] bg-white px-3 py-2.5 text-[13px] text-[#D9361E]">{placeError}</p>}
          </section>
        </div>
      )}

      {/* ============ THANK YOU ============ */}
      {view === 'thankyou' && placedOrder && (
        <main className="mx-auto max-w-[720px] px-4 pb-24 pt-10 text-center sm:px-6">
          <span className="mx-auto flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#FFF8E8] text-[#4F7D32]"><Check size={36} /></span>
          <h1 className="mt-6 text-[clamp(1.8rem,5vw,2.5rem)] font-semibold leading-tight tracking-[-0.02em] text-[#26351F]">Payment Confirmed</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#59624D]">Your payment was confirmed by {placedOrder.paymentProvider ?? 'the payment provider'} and your requirements are saved to the order. Keep this order ID for your reference.</p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#FFF8E8] px-4 py-2 text-sm font-medium text-[#26351F]">Order ID <span className="font-semibold tabular-nums">{placedOrder.orderId}</span></p>
          {paidReceipt && <div><button type="button" onClick={() => downloadReceiptPdf(paidReceipt, details.fullName.trim(), details.website.trim())} className={`${primaryBtn} mt-4`}><Download size={16} /> Download receipt PDF</button><p className="mt-2 text-xs text-[#6D775F]">A copy was downloaded when you completed your order.</p></div>}
          <div className="mt-6 rounded-2xl border border-[#E7E8D9] bg-[#FFFDF7] p-5 text-left">
            <div className="grid gap-4 sm:grid-cols-3">
              <div><p className={labelClass}>Placements Ordered</p><p className="text-sm font-medium text-[#26351F]">{placedOrder.sites.length + (placedOrder.packages ?? []).reduce((sum, item) => sum + item.quantity, 0)}</p><p className="mt-1 text-[13px] leading-relaxed text-[#59624D] [overflow-wrap:anywhere]">{[...placedOrder.sites.map((s) => s.domain), ...(placedOrder.packages ?? []).map((item) => `Guest Posting × ${item.quantity} (${item.niche}, ${item.country || 'Any Country'}, ${item.authorityTier}, ${item.trafficTier})`)].join(', ')}</p></div>
              <div><p className={labelClass}>Paid Total</p><p className="text-sm font-medium text-[#26351F] tabular-nums">${placedOrder.total} {placedOrder.currency ?? 'USD'}</p></div>
              <div><p className={labelClass}>Report Email</p><p className="text-sm font-medium text-[#26351F] [overflow-wrap:anywhere]">{placedOrder.email}</p></div>
            </div>
          </div>
          <ol className="mt-6 grid gap-3 text-left sm:grid-cols-3">
            {['Payment confirmed', 'Publisher fulfillment (manual)', 'Publication report (manual)'].map((t, i) => (
              <li key={t} className="rounded-2xl border border-[#E7E8D9] p-4"><span className={`flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-semibold ${i === 0 ? 'bg-[#4F7D32] text-white' : 'bg-[#FFF8E8] text-[#4F7D32]'}`}>{i === 0 ? <Check size={14} /> : i + 1}</span><p className="mt-3 text-sm font-medium text-[#26351F]">{t}</p></li>
            ))}
          </ol>
          {trackNote && <p role="status" className="mt-4 rounded-2xl bg-[#FFF8E8] px-4 py-3 text-sm text-[#4F7D32]">{trackNote}</p>}
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <button onClick={backToMarketplaceFromThankYou} className={primaryBtn}>Back to Marketplace</button>
            <button onClick={async () => { try { await navigator.clipboard.writeText(placedOrder.orderId); setTrackNote('Order ID copied to clipboard.'); } catch { setTrackNote(`Order ID: ${placedOrder.orderId}`); } }} className={secondaryBtn}>Copy Order ID</button>
          </div>
        </main>
      )}

      {/* ============ MARKETPLACE (hidden during checkout / thank you) ============ */}
      {view === 'marketplace' && (
        <>
          <header data-safe-area-sticky-top className={`sticky z-40 border-b bg-white transition-[border-color,box-shadow] duration-200 ease-out ${scrolled ? 'border-[#E7E8D9] shadow-[0_1px_0_rgba(38,53,31,0.025),0_6px_18px_rgba(38,53,31,0.035)]' : 'border-transparent'}`} style={{ top: 'env(safe-area-inset-top, 0px)' }}>
            <div className="mx-auto flex h-[68px] max-w-[1600px] items-center gap-3 px-4 sm:gap-5 sm:px-6">
              <a href="#home" className="flex shrink-0 items-center gap-2.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]">
                <img src="/icon.svg" alt="" aria-hidden="true" className="h-8 w-8 rounded-[9px] shadow-sm" />
              </a>
              <nav className="hidden shrink-0 items-center gap-5 text-[13px] font-medium text-[#59624D] xl:flex 2xl:gap-7 2xl:text-[14px]" aria-label="Primary">
                <a href="#home" className="text-[#26351F] transition duration-200 ease-out hover:text-[#26351F]">Home</a>
                <a href="#site-listings" onClick={(event) => { event.preventDefault(); goToMarketplace(); }} className="transition duration-200 ease-out hover:text-[#26351F]">Marketplace</a>
                <a href="#marketplace" className="transition duration-200 ease-out hover:text-[#26351F]">Pricing</a>
                <a href="#reviews" className="transition duration-200 ease-out hover:text-[#26351F]">Reviews</a>
              </nav>
              <form className="relative mx-auto hidden w-full max-w-[380px] flex-1 md:block" role="search" onSubmit={(event) => { event.preventDefault(); goToMarketplace(); }}>
                <label className="sr-only" htmlFor="header-site-search">Search publisher sites</label>
                <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#7C8573]" />
                <input id="header-site-search" value={search} onChange={(event) => { setSearch(event.target.value); setVisible(12); }} placeholder="Search publisher sites…" className="h-11 w-full rounded-full border border-[#E7E8D9] bg-[#F7F8F3] pl-11 pr-10 text-sm text-[#26351F] outline-none transition placeholder:text-[#7C8573] hover:border-[#D5DDCB] focus:border-[#4F7D32] focus:bg-white focus:ring-2 focus:ring-[#EDF6E7]" />
                {search && <button type="button" onClick={() => setSearch('')} aria-label="Clear site search" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white p-1.5 text-[#59624D] transition hover:bg-[#EDF6E7] hover:text-[#26351F]"><X size={13} /></button>}
              </form>
              <div className="ml-auto flex shrink-0 items-center gap-2">
                {hasOrderItems && <button type="button" onClick={openCheckout} className="relative inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E7E8D9] bg-white text-[#26351F] transition duration-200 ease-out hover:border-[#4F7D32] hover:bg-[#FFFDF7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]" aria-label={`View cart, ${cartItemCount} ${cartItemCount === 1 ? 'item' : 'items'}`} title={`Cart · ${cartItemCount} ${cartItemCount === 1 ? 'item' : 'items'}`}>
                  <ShoppingCart size={18} />
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-[#4F7D32] px-1 text-[10px] font-semibold leading-none text-white tabular-nums">{cartItemCount > 99 ? '99+' : cartItemCount}</span>
                </button>}
                <Link href="/account" aria-label={customerSignedIn ? "My Account" : "Sign in"} title={customerSignedIn ? "My Account" : "Sign in"} className={`${secondaryBtn} !inline-flex !h-10 !w-10 !shrink-0 !px-0 !py-0 !text-[13px] min-[360px]:!w-auto min-[360px]:!px-3 sm:!h-auto sm:!w-auto sm:!px-4 sm:!py-2.5`}><UserRound size={15} /><span className="hidden min-[360px]:inline sm:hidden">{customerSignedIn ? "My Account" : "Sign in"}</span><span className="hidden sm:inline">{customerSignedIn ? "My Account" : "Sign in"}</span></Link>
                <a href="#marketplace" onClick={(event) => { event.preventDefault(); goToMarketplace(); }} className={`${primaryBtn} !hidden !px-4 !py-2.5 !text-[13px] sm:!inline-flex`}>View Sites <ArrowRight size={15} className="transition-transform duration-200 ease-out group-hover:translate-x-[2px]" /></a>
                <button onClick={() => { setMobileNav(false); setMobileSearchOpen((open) => !open); }} className="cursor-pointer rounded-full border border-[#E7E8D9] bg-white p-2 text-[#26351F] transition duration-200 ease-out hover:border-[#26351F] md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]" aria-label={mobileSearchOpen ? "Close site search" : "Open site search"} aria-expanded={mobileSearchOpen} aria-controls="mobile-header-search">{mobileSearchOpen ? <X size={18} /> : <Search size={18} />}</button>
                <button onClick={() => { setMobileSearchOpen(false); setMobileNav((v) => !v); }} className="cursor-pointer rounded-full border border-[#E7E8D9] bg-white p-2 text-[#26351F] transition duration-200 ease-out hover:border-[#26351F] xl:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]" aria-label={mobileNav ? "Close navigation" : "Open navigation"} aria-expanded={mobileNav} aria-controls="mobile-navigation">{mobileNav ? <X size={18} /> : <Menu size={18} />}</button>
              </div>
            </div>
            {mobileSearchOpen && <div id="mobile-header-search" className="border-t border-[#E7E8D9] bg-white px-4 py-3 md:hidden"><form className="relative mx-auto max-w-xl" role="search" onSubmit={(event) => { event.preventDefault(); goToMarketplace(); }}><label htmlFor="mobile-header-search-input" className="sr-only">Search publisher sites</label><Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6D775F]" /><input id="mobile-header-search-input" autoFocus value={search} onChange={(event) => { setSearch(event.target.value); setVisible(12); }} placeholder="Search publisher sites…" className="h-11 w-full rounded-full border border-[#E7E8D9] bg-[#F7F8F3] pl-10 pr-10 text-sm text-[#26351F] outline-none placeholder:text-[#7C8573] focus:border-[#4F7D32] focus:bg-white focus:ring-2 focus:ring-[#EDF6E7]" />{search && <button type="button" onClick={() => setSearch('')} aria-label="Clear site search" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white p-1.5 text-[#59624D] hover:bg-[#EDF6E7]"><X size={13} /></button>}</form></div>}
            {mobileNav && (
              <nav id="mobile-navigation" className="border-t border-[#E7E8D9] bg-white px-4 py-3 xl:hidden">
                <div className="grid gap-1 text-sm font-medium text-[#59624D]">
                  <a href="#home" onClick={() => setMobileNav(false)} className="rounded-lg px-2 py-2 transition duration-200 ease-out hover:bg-[#FFFDF7] hover:text-[#26351F]">Home</a>
                  <a href="#site-listings" onClick={(event) => { event.preventDefault(); goToMarketplace(); }} className="rounded-lg px-2 py-2 transition duration-200 ease-out hover:bg-[#FFFDF7] hover:text-[#26351F]">Marketplace</a>
                  <a href="#how-it-works" onClick={() => setMobileNav(false)} className="rounded-lg px-2 py-2 transition duration-200 ease-out hover:bg-[#FFFDF7] hover:text-[#26351F]">How it works</a>
                  <a href="#marketplace" onClick={() => setMobileNav(false)} className="rounded-lg px-2 py-2 transition duration-200 ease-out hover:bg-[#FFFDF7] hover:text-[#26351F]">Pricing</a>
                  <a href="#reviews" onClick={() => setMobileNav(false)} className="rounded-lg px-2 py-2 transition duration-200 ease-out hover:bg-[#FFFDF7] hover:text-[#26351F]">Reviews</a>
                  <a href="#faq" onClick={() => setMobileNav(false)} className="rounded-lg px-2 py-2 transition duration-200 ease-out hover:bg-[#FFFDF7] hover:text-[#26351F]">FAQ</a>
                  <Link href="/account" onClick={() => setMobileNav(false)} className={`${secondaryBtn} mt-1 w-full`}>{customerSignedIn ? "My Account" : "Sign in"} <UserRound size={15} /></Link>
                  <a href="#marketplace" onClick={(event) => { event.preventDefault(); goToMarketplace(); }} className={`${primaryBtn} mt-1`}>View Sites <ArrowRight size={15} className="transition-transform duration-200 ease-out group-hover:translate-x-[2px]" /></a>
                </div>
              </nav>
            )}
          </header>

          <main id="home" className={hasOrderItems ? 'pb-[calc(10rem+env(safe-area-inset-bottom,0px))] sm:pb-24' : 'pb-24'}>
            {lastPaidOrder && <div className="mx-auto max-w-[1400px] px-4 pt-5 sm:px-6"><div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CDE4BE] bg-[#F2F8ED] px-4 py-3 text-sm text-[#315B20]"><span className="inline-flex items-center gap-2 font-medium"><CheckCircle2 size={17} /> Payment received for order <strong className="tabular-nums">{lastPaidOrder.orderId}</strong></span><span className="ml-auto inline-flex items-center gap-3 text-[13px]">${lastPaidOrder.total.toFixed(2)} {lastPaidOrder.currency} · {lastPaidOrder.paymentProvider}<button type="button" onClick={() => { localStorage.removeItem('guestpost-pro.last-paid'); setLastPaidOrder(null); }} className="rounded-full p-1 text-[#315B20] transition hover:bg-[#DDEED3]" aria-label="Dismiss payment notice" title="Dismiss"><X size={16} /></button></span></div></div>}
            <section className="bg-white">
              <div className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 sm:py-20">
                <p className="inline-flex max-w-full items-center gap-2 whitespace-nowrap rounded-full bg-[#FFF8E8] px-3 py-1.5 text-[11px] font-medium text-[#26351F] sm:px-3.5 sm:text-[13px]">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#F5B52E]" aria-hidden="true" />
                  <span className="sm:hidden">{sites.length} publisher sites <span className="text-[#6D775F]">·</span> Compare</span>
                  <span className="hidden sm:inline">{sites.length} publisher listings <span className="text-[#6D775F]">•</span> Compare before ordering</span>
                </p>
                <h1 className="mt-6 max-w-[820px] text-[clamp(2.4rem,5vw,3.25rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-[#26351F]">
                  Find high-authority sites for <span className="serif-accent text-[#4F7D32]">guest posting</span>
                </h1>
                <p className="mt-5 max-w-[620px] text-[18px] leading-relaxed text-[#59624D]">
                  Compare DA and DR scores separately, plus estimated monthly traffic, turnaround and per-link price. Choose sites that fit your niche and budget.
                </p>
                <form className="mt-8 flex max-w-[620px] flex-col gap-2 sm:flex-row sm:items-center" onSubmit={(e) => { e.preventDefault(); goToMarketplace(); }}>
                  <label className="sr-only" htmlFor="hero-search">Search websites</label>
                  <div className="relative flex-1">
                    <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6D775F]" />
                    <input id="hero-search" value={search} onChange={(e) => { setSearch(e.target.value); setVisible(12); }} placeholder="Search by domain, e.g. techdailyhub.com" className="w-full rounded-full border border-[#E7E8D9] bg-white py-3 pl-11 pr-10 text-[15px] text-[#26351F] outline-none transition duration-200 ease-out placeholder:text-[#6D775F] focus:border-[#4F7D32] focus:ring-2 focus:ring-[#FFF8E8] [overflow-wrap:anywhere]" />
                    {search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-[#FFF8E8] p-1 text-[#59624D] hover:text-[#26351F]"><X size={13} /></button>}
                  </div>
                  <button type="submit" className={primaryBtn}>Browse Sites <ArrowRight size={15} className="transition-transform duration-200 ease-out group-hover:translate-x-[2px]" /></button>
                </form>
                <p className="mt-2 max-w-[620px] pl-3 text-xs text-[#6D775F]">Search matches website domains. Use marketplace filters for country, category, DA/DR and traffic.</p>
                <ul className="mt-8 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-2">
                  {['DA/DR scores', 'Est. traffic', 'Delivery time', 'Price / link'].map((t) => (
                    <li key={t} className="inline-flex min-h-8 w-full min-w-0 items-center gap-1 rounded-xl border border-[#E7E8D9] bg-white px-2 py-1.5 text-[11px] leading-none text-[#59624D] sm:min-h-0 sm:w-auto sm:gap-1.5 sm:rounded-none sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:text-[13px] sm:leading-normal"><Check size={12} className="shrink-0 text-[#4F7D32]" /><span className="whitespace-nowrap">{t}</span></li>
                  ))}
                </ul>
                <dl className="mt-7 grid grid-cols-2 gap-2.5 sm:mt-10 sm:grid-cols-3 sm:gap-y-8 lg:grid-cols-6 lg:gap-x-0">
                  {[
                    [sites.length ? `DA ${Math.max(...sites.map((site) => site.da))}` : '—', 'Highest listed DA'],
                    [sites.length ? `DR ${Math.max(...sites.map((site) => site.dr))}` : '—', 'Highest listed DR'],
                    [String(sites.length), 'Publisher listings'],
                    [String(CATEGORIES.length - 1), 'Marketplace categories'],
                    [sites.length ? '$' + Math.min(...sites.map((site) => site.price)) : '—', 'Lowest price per link'],
                    [sites.length ? '$' + Math.max(...sites.map((site) => site.price)) : '—', 'Highest price per link'],
                  ].map(([v, l], i) => (
                    <div key={l} className={`min-w-0 rounded-2xl border border-[#E7E8D9] bg-white p-3 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 ${i !== 0 ? 'sm:border-l sm:border-[#E7E8D9] sm:pl-6 lg:pl-8' : ''}`}>
                      <dt className="sr-only">{l}</dt>
                      <dd className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[#26351F] tabular-nums sm:text-[26px]">{v}</dd>
                      <dd className="mt-1 text-[11px] leading-snug text-[#6D775F] sm:text-[13px] sm:leading-normal">{l}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="border-b border-[#E7E8D9]" aria-hidden="true" />
            </section>

            <section id="marketplace" className="mx-auto max-w-[1400px] scroll-mt-24 px-4 pt-14 sm:px-6 sm:pt-20">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-[28px] font-semibold tracking-[-0.02em] text-[#26351F]">Browse guest posting sites</h2>
                  <p className="mt-2 max-w-[560px] text-[15px] leading-relaxed text-[#59624D]">Compare the listed DA and DR scores, estimated monthly traffic, turnaround and price per link.</p>
                </div>
                <p className="text-sm text-[#6D775F]"><span className="font-semibold text-[#26351F] tabular-nums">{filtered.length}</span> sites found</p>
              </div>
              <article className={`mt-6 rounded-3xl border p-3 transition-colors sm:p-6 ${packageQuantity > 0 ? 'border-[#4F7D32] bg-[#FFFDF7]' : 'border-[#E7E8D9] bg-white'}`} aria-label="Guest posting package">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <input type="checkbox" checked={packageQuantity > 0} onChange={(event) => setPackageQuantity(event.target.checked ? 1 : 0)} className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-[#4F7D32]" aria-label="Add guest posting package" />
                    <div className="min-w-0">
                      <div className="flex min-w-0 flex-nowrap items-center gap-1.5 sm:gap-2">
                        <h3 className="whitespace-nowrap text-base font-semibold text-[#26351F] sm:text-lg">Guest Posting <span className="hidden font-medium sm:inline">({packageNiche} · {packageAuthorityTier})</span></h3>
                        <span className="hidden shrink-0 whitespace-nowrap rounded-full bg-[#F2F4EE] px-2.5 py-1 text-xs font-medium text-[#59624D] sm:inline-flex">{packageAuthorityTier}</span>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#59624D]">Base rate is $70/link before niche, country and traffic adjustments. Each DA/DR tier adds 20%.</p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-[#D9E1CC] bg-white px-4 py-2 text-sm font-semibold text-[#4F7D32] tabular-nums">${packagePrice.toFixed(2)} <span className="font-normal">/ link</span></span>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                  <label className="block min-w-0 text-xs font-medium text-[#59624D]">Niche
                    <select value={packageNiche} onChange={(event) => setPackageNiche(event.target.value)} className={`${selectClass} mt-1.5 text-xs sm:text-sm`}>
                      {PACKAGE_NICHES.map((item) => <option key={item}>{item}</option>)}
                    </select>
                  </label>
                  <label className="block min-w-0 text-xs font-medium text-[#59624D]">Country
                    <select value={packageCountry} onChange={(event) => setPackageCountry(event.target.value)} className={`${selectClass} mt-1.5 text-xs sm:text-sm`}><option>Any Country</option>{availableCountries.map((item) => <option key={item} value={item}>{countryFlag(sites.find((site) => site.country === item)?.countryCode)} {item}</option>)}</select>
                  </label>
                  <label className="block min-w-0 text-xs font-medium text-[#59624D]">DA / DR
                    <select value={packageAuthorityTier} onChange={(event) => setPackageAuthorityTier(event.target.value)} className={`${selectClass} mt-1.5 text-xs sm:text-sm`}>{PACKAGE_AUTHORITY_TIERS.map((tier) => <option key={tier}>{tier}</option>)}</select>
                  </label>
                  <label className="block min-w-0 text-xs font-medium text-[#59624D]">Monthly traffic
                    <select value={packageTrafficTier} onChange={(event) => setPackageTrafficTier(event.target.value)} className={`${selectClass} mt-1.5 text-xs sm:text-sm`}>{PACKAGE_TRAFFIC_TIERS.map((tier) => <option key={tier}>{tier}</option>)}</select>
                  </label>
                </div>
                <div className="mt-4 rounded-2xl bg-[#FFFDF7] px-4 py-3 text-[13px] text-[#59624D]" aria-live="polite">
                  <p className="font-semibold text-[#26351F]">Per-link price breakdown · ${packagePrice.toFixed(2)}</p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
                    <span>Base: $70</span>
                    <span>DA/DR {packageAuthorityTier}: {packageAuthoritySteps === 0 ? 'Included' : `+${Math.round((1.2 ** packageAuthoritySteps - 1) * 100)}% (${packageAuthoritySteps} tier steps)`}</span>
                    <span>Traffic {packageTrafficTier}: {adjustmentLabel(packageTrafficMultiplier)}</span>
                    <span>{packageNiche}: {adjustmentLabel(packageCategoryMultiplier)}</span>
                    <span>Country {packageCountry === 'Any Country' ? '(any)' : packageCountry}: {adjustmentLabel(packageCountryMultiplier)}</span>
                  </div>
                  <p className="mt-2">Set links to 1 or more to add this package to your order; set quantity to 0 to leave it out. Subtotal: <strong className="text-[#26351F]">${packageSubtotal.toFixed(2)}</strong>.</p>
                </div>
                <div className="mt-5 grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                  <div>
                    <input type="range" min="0" max="100" value={packageQuantity} onChange={(event) => setPackageQuantity(Number(event.target.value))} aria-label="Package link quantity" className="h-2 w-full cursor-pointer accent-[#4F7D32]" />
                    <div className="mt-1 flex justify-between px-1 text-[11px] text-[#6D775F]"><span>0</span><span>1</span><span>10</span><span>50</span><span>100 links</span></div>
                  </div>
                  <div className="inline-flex items-center gap-4 rounded-full border border-[#E7E8D9] bg-white px-3 py-2">
                    <button type="button" onClick={() => setPackageQuantity((count) => Math.max(0, count - 1))} disabled={packageQuantity === 0} className="cursor-pointer p-1 text-[#59624D] disabled:opacity-40" aria-label="Remove one guest post link">−</button>
                    <span className="min-w-6 text-center font-semibold tabular-nums text-[#26351F]">{packageQuantity}</span>
                    <button type="button" onClick={() => setPackageQuantity((count) => Math.min(100, count + 1))} disabled={packageQuantity === 100} className="cursor-pointer p-1 text-[#4F7D32] disabled:opacity-40" aria-label="Add one guest post link">+</button>
                  </div>
                  <p className="min-w-24 text-right text-xs text-[#6D775F]">Subtotal <span className="mt-0.5 block text-lg font-semibold text-[#26351F] tabular-nums">${packageSubtotal.toFixed(2)}</span></p>
                </div>
              </article>
              <div className="mt-8 hidden rounded-2xl border border-[#E7E8D9] bg-white p-4 sm:p-6 md:block">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <p className="flex items-center gap-2 text-sm font-medium text-[#26351F]"><Filter size={15} className="text-[#6D775F]" /> Filters</p>
                  <button onClick={resetFilters} className={textBtn}>Reset filters</button>
                </div>
                <FilterPanel prefix="desk" />
              </div>
              <div data-safe-area-sticky-top className="sticky z-30 -mx-4 mt-6 border-y border-[#E7E8D9] bg-white px-4 py-3 sm:-mx-6 sm:px-6" style={{ top: 'calc(env(safe-area-inset-top, 0px) + 68px)' }}>
                <div className="flex items-center gap-2">
                  <button onClick={() => setFiltersOpen(true)} className={`${secondaryBtn} !px-4 !py-2.5 !text-[13px] md:hidden`}><SlidersHorizontal size={14} /> Filters {activePills.length > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#4F7D32] px-1 text-[11px] font-medium text-white tabular-nums">{activePills.length}</span>}</button>
                  <div className="min-w-0 flex-1"><SearchField id="sticky-search" compact /></div>
                  <span className="hidden shrink-0 items-center gap-1.5 rounded-full bg-[#FFF8E8] px-3.5 py-2 text-[13px] font-medium text-[#26351F] sm:inline-flex"><span className="tabular-nums">{filtered.length} sites</span><span className="text-[#6D775F]">•</span><span className="tabular-nums">{selected.length} selected</span></span>
                </div>
              </div>
              <p className="mt-3 text-[13px] text-[#6D775F] sm:hidden"><span className="font-medium text-[#26351F] tabular-nums">{filtered.length} sites</span> • <span className="font-medium text-[#26351F] tabular-nums">{selected.length} selected</span></p>
              {activePills.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
                  {activePills.map((p) => (
                    <button key={p.id} onClick={p.clear} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#E7E8D9] bg-white px-3 text-[13px] font-medium text-[#26351F] transition-all duration-200 ease-out hover:border-[#26351F] hover:bg-[#FFFDF7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]"><span className="max-w-[220px] truncate [overflow-wrap:anywhere]">{p.label}</span><X size={13} className="shrink-0 text-[#6D775F]" /></button>
                  ))}
                  <button onClick={resetFilters} className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[#E7E8D9] bg-white px-3 text-[13px] font-medium text-[#59624D] transition-all duration-200 ease-out hover:border-[#26351F] hover:text-[#26351F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]">Clear All <X size={13} /></button>
                </div>
              )}
              {syncError && <p role="status" className="mt-4 rounded-2xl border border-[#E7E8D9] bg-[#FFFDF7] px-4 py-3 text-sm text-[#59624D]">{syncError}</p>}
              {bulkResult && (
                <p role="status" className="mt-4 rounded-2xl border border-[#E7E8D9] bg-[#FFFDF7] px-4 py-3 text-sm text-[#59624D]">
                  Saved {bulkResult.saved} · Remaining {bulkResult.remaining}{bulkResult.error ? ` · ${bulkResult.error}` : ''}{bulkResult.reloadError ? ` · Reload: ${bulkResult.reloadError}` : ''}
                </p>
              )}
              <div id="site-listings" className="h-px scroll-mt-[140px]" aria-hidden="true" />
              {filtered.length === 0 && catalogLoading ? (
                <div role="status" className="mt-6 rounded-2xl border border-[#E7E8D9] bg-white px-6 py-14 text-center text-sm text-[#59624D]">Loading marketplace sites…</div>
              ) : filtered.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-[#E7E8D9] bg-white px-6 py-14 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF8E8] text-[#4F7D32]"><Globe size={20} /></span>
                  <h3 className="mt-4 text-lg font-semibold text-[#26351F]">No sites match</h3>
                  <p className="mt-1 text-sm text-[#59624D]">Try widening a filter or starting from the full list.</p>
                  <button onClick={resetFilters} className={`${secondaryBtn} mt-5`}>Reset filters</button>
                </div>
              ) : (
                <>
                  <div className="minimal-scroll mt-6 hidden overflow-x-auto border-y border-[#E7E8D9] md:block">
                    <table className="w-full min-w-[1040px] border-collapse bg-white text-left text-sm">
                      <thead>
                        <tr className="border-b border-[#E7E8D9] text-[11px] uppercase tracking-[0.08em] text-[#6D775F]">
                          <th className="px-2 py-3 font-medium"><label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={allShownSelected} disabled={bulkBusy} onChange={toggleSelectAllShown} className="h-4 w-4 cursor-pointer accent-[#4F7D32]" aria-label="Select all shown sites" /><span className="sr-only">Select all</span></label></th>
                          <th className="px-2 py-3 font-medium">Website</th>
                          <th className="px-4 py-3 font-medium">Category</th>
                          <th className="px-4 py-3 font-medium">Country</th>
                          <th className="px-4 py-3 font-medium"><SortHeader column="da" label="DA" /></th>
                          <th className="px-4 py-3 font-medium"><SortHeader column="dr" label="DR" /></th>
                          <th className="px-4 py-3 font-medium"><SortHeader column="traffic" label="Organic Traffic" /></th>
                          <th className="px-4 py-3 font-medium">Turnaround</th>
                          <th className="px-4 py-3 font-medium">Link type</th>
                          <th className="px-4 py-3 font-medium"><SortHeader column="price" label="Price" /></th>
                          <th className="px-2 py-3 text-right font-medium">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shown.map((site) => {
                          const added = selectedIds.has(site.domain);
                          return (
                            <tr key={site.domain} onClick={() => toggleSite(site)} className={`cursor-pointer border-b border-[#F3F3E8] transition-colors duration-150 ease-out hover:bg-[#FFFDF7] ${added ? 'bg-[#F4F8F0]' : ''}`}>
                              <td className="px-2 py-[18px]"><input type="checkbox" checked={added} onClick={(event) => event.stopPropagation()} onChange={() => toggleSite(site)} className="h-4 w-4 cursor-pointer accent-[#4F7D32]" aria-label={`Select ${site.domain}`} /></td>
                              <td className="px-2 py-[18px]"><div className="flex items-center gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF8E8] text-[13px] font-semibold text-[#26351F]">{site.domain[0].toUpperCase()}</span><div className="min-w-0"><button onClick={(event) => { event.stopPropagation(); openDetail(site); }} title={site.domain} className="block max-w-[190px] cursor-pointer truncate whitespace-nowrap rounded-sm text-left text-[15px] font-medium text-[#26351F] underline decoration-transparent underline-offset-4 transition duration-200 ease-out hover:decoration-[#26351F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]">{site.domain}</button><p className="mt-0.5 text-xs text-[#6D775F]">{site.category}</p></div></div></td>
                              <td className="px-4 py-[18px] text-[14px] text-[#59624D]">{site.category}</td>
                              <td className="px-4 py-[18px] text-[14px] text-[#59624D]"><span className="mr-2" aria-hidden="true">{countryFlag(site.countryCode)}</span>{site.country || 'Not listed'}</td>
                              <td className="px-4 py-[18px]"><span className="inline-flex items-center gap-2 text-[14px] font-medium text-[#26351F] tabular-nums"><span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: dotColor(site.da) }} aria-hidden="true" />{site.da}</span></td>
                              <td className="px-4 py-[18px]"><span className="inline-flex items-center gap-2 text-[14px] font-medium text-[#26351F] tabular-nums"><span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: dotColor(site.dr) }} aria-hidden="true" />{site.dr}</span></td>
                              <td className="px-4 py-[18px] text-[14px] font-medium text-[#26351F] tabular-nums">{formatTraffic(site.traffic)}<span className="ml-1 text-xs font-normal text-[#6D775F]">/ mo</span></td>
                              <td className="px-4 py-[18px]"><span className="inline-flex items-center gap-1.5 text-[14px] text-[#59624D]"><Clock size={13} className="text-[#6D775F]" />{site.turnaround}</span></td>
                              <td className="px-4 py-[18px] text-[14px] text-[#59624D]">{site.linkType ?? 'Not listed'}</td>
                              <td className="px-4 py-[18px]"><span className="text-[15px] font-semibold text-[#26351F] tabular-nums">${site.price}</span></td>
                              <td className="px-2 py-[18px] text-right"><AddButton site={site} /></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="mt-6 grid gap-3 md:hidden">
                    {shown.map((site) => {
                      return (
                        <article key={site.domain} role="checkbox" aria-checked={selectedIds.has(site.domain)} aria-label={`Select ${site.domain}`} tabIndex={0} onClick={() => toggleSite(site)} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); toggleSite(site); } }} className={`cursor-pointer rounded-2xl border p-4 transition duration-200 ease-out hover:border-[#A9C296] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32] ${selectedIds.has(site.domain) ? 'border-[#4F7D32] bg-[#F4F8F0]' : 'border-[#E7E8D9] bg-white'}`}>
                          <div className="flex items-start gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFF8E8] text-[13px] font-semibold text-[#26351F]">{site.domain[0].toUpperCase()}</span>
                            <div className="min-w-0 flex-1"><button onClick={(event) => { event.stopPropagation(); openDetail(site); }} title={site.domain} className="block max-w-full cursor-pointer truncate whitespace-nowrap text-left text-[15px] font-medium text-[#26351F]">{site.domain}</button><p className="mt-0.5 text-xs text-[#6D775F]">{site.category} • {countryFlag(site.countryCode)} {site.country || 'Country not listed'}</p></div>
                            <span className="shrink-0 text-[15px] font-semibold text-[#26351F] tabular-nums">${site.price}</span>
                          </div>
                          <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-[#F3F3E8] pt-3 text-center">
                            <div><dt className="text-[11px] uppercase tracking-[0.06em] text-[#6D775F]">DA</dt><dd className="mt-0.5 text-sm font-medium text-[#26351F] tabular-nums">{site.da}</dd></div>
                            <div><dt className="text-[11px] uppercase tracking-[0.06em] text-[#6D775F]">DR</dt><dd className="mt-0.5 text-sm font-medium text-[#26351F] tabular-nums">{site.dr}</dd></div>
                            <div><dt className="text-[11px] uppercase tracking-[0.06em] text-[#6D775F]">Traffic</dt><dd className="mt-0.5 text-sm font-medium text-[#26351F] tabular-nums">{formatTraffic(site.traffic)}/mo</dd></div>
                          </dl>
                          <div className="mt-3 flex items-center justify-between gap-3"><div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#59624D]"><span className="inline-flex items-center gap-1.5"><Clock size={13} className="text-[#6D775F]" />{site.turnaround}</span><span>{site.linkType ?? 'Not listed'}</span></div><AddButton site={site} /></div>
                        </article>
                      );
                    })}
                  </div>
                  <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-[#6D775F]">Showing <span className="font-medium text-[#26351F] tabular-nums">{shown.length === 0 ? 0 : 1}–{shown.length}</span> of <span className="font-medium text-[#26351F] tabular-nums">{filtered.length}</span></p>
                    {visible < filtered.length && (<button onClick={() => setVisible((v) => v + 12)} className={`${secondaryBtn} w-full sm:w-auto`}>Show more ({shown.length} of {filtered.length}) <ChevronDown size={15} /></button>)}
                  </div>
                </>
              )}
            </section>
            <section aria-labelledby="topic-guides-title" className="mx-auto max-w-[1400px] px-4 pt-12 sm:px-6 sm:pt-20">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#4F7D32]">Explore by niche</p><h2 id="topic-guides-title" className="mt-2 text-[28px] font-semibold tracking-[-0.02em] text-[#26351F]">Find publishers for your topic</h2></div>
                <p className="max-w-md text-sm leading-6 text-[#59624D]">Explore placement guides and open the marketplace with your niche selected.</p>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {topicGuides.map((topic) => <Link key={topic.slug} href={`/topics/${topic.slug}`} className="group rounded-2xl border border-[#E7E8D9] bg-white p-5 transition hover:-translate-y-0.5 hover:border-[#B8CAA9] hover:shadow-[0_8px_24px_rgba(38,53,31,.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]"><span className="flex items-center justify-between gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDF6E7] text-[#4F7D32]"><Layers3 size={17} /></span><ArrowUpRight size={16} className="text-[#6D775F] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span><h3 className="mt-3 font-semibold text-[#26351F]">{topic.title}</h3><p className="mt-1 text-sm leading-6 text-[#59624D]">{topic.summary}</p></Link>)}
              </div>
            </section>
            <section aria-labelledby="coverage-title" className="mx-auto hidden max-w-[1400px] scroll-mt-24 px-4 pt-10 sm:px-6 sm:pt-16 md:block">
              <div className="relative isolate overflow-hidden rounded-[28px] border border-[#DDE6D5] bg-gradient-to-br from-[#F2F7EF] via-[#F8F9F5] to-[#FFF9E8] px-4 py-8 shadow-[0_18px_50px_rgba(38,53,31,0.06)] sm:px-8 sm:py-10 lg:px-12">
                <div className="pointer-events-none absolute -right-16 -top-20 -z-10 h-64 w-64 rounded-full bg-[#FFD16A]/20 blur-3xl" aria-hidden="true" />
                <div className="mx-auto max-w-2xl text-center">
                  <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-[#DDE6D5] bg-white/80 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#3D6428]"><Globe size={14} /> Publisher coverage</p>
                  <h2 id="coverage-title" className="mt-3 text-[25px] font-semibold tracking-[-0.03em] text-[#26351F] sm:text-[32px]">Reach publishers across key markets</h2>
                  <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[#59624D] sm:text-[15px]">Explore publisher listings by region, compare country options and find a fit for your campaign.</p>
                </div>

                <div ref={coverageMapRef} onPointerMove={(event) => { if (event.pointerType !== 'mouse') return; const map = coverageMapRef.current; if (!map) return; const bounds = map.getBoundingClientRect(); const x = event.clientX - bounds.left; const y = event.clientY - bounds.top; map.style.setProperty('--map-x', `${((x / bounds.width) - 0.5) * -14}px`); map.style.setProperty('--map-y', `${((y / bounds.height) - 0.5) * -10}px`); map.style.setProperty('--spot-x', `${x}px`); map.style.setProperty('--spot-y', `${y}px`); }} onPointerLeave={() => { const map = coverageMapRef.current; if (!map) return; map.style.setProperty('--map-x', '0px'); map.style.setProperty('--map-y', '0px'); map.style.setProperty('--spot-x', '50%'); map.style.setProperty('--spot-y', '50%'); }} className="relative mx-auto mt-6 max-w-[1280px] overflow-hidden sm:mt-7 md:mt-5 xl:h-[680px] xl:overflow-visible">
                  {coverageMapEnabled && <InteractiveWorldMap activeRegion={activeCoverageRegion} style={{ transform: 'scale(1.04)' }} className="absolute left-1/2 top-0 h-[250px] w-[175%] max-w-none -translate-x-1/2 sm:h-[330px] sm:w-[150%] md:h-[420px] md:w-[140%] xl:h-[670px] xl:w-full" />}
                  <div aria-hidden="true" className="pointer-events-none absolute z-0 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFD16A]/20 blur-3xl transition-[left,top] duration-150 ease-out" style={{ left: 'var(--spot-x, 50%)', top: 'var(--spot-y, 50%)' }} />
                  {coverageWires && <svg aria-hidden="true" viewBox={`0 0 ${coverageWires.width} ${coverageWires.height}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 z-[1] hidden h-full w-full overflow-visible xl:block">
                    <g fill="none" stroke="#4F7D32" strokeLinecap="round" vectorEffect="non-scaling-stroke">
                      {coverageWires.routes.map((route, index) => <path key={`glow-${index}`} d={route.path} strokeWidth="7" strokeOpacity=".09" />)}
                      <g className="coverage-wire" strokeWidth="1.6" strokeDasharray="4 7" strokeOpacity=".72">
                        {coverageWires.routes.map((route, index) => <path key={`wire-${index}`} className={activeCoverageRegion === index ? 'coverage-wire-active' : ''} d={route.path} />)}
                      </g>
                    </g>
                    <g fill="#FFFFFF" stroke="#4F7D32" strokeWidth="2" vectorEffect="non-scaling-stroke">
                      {coverageWires.routes.map((route, index) => <circle key={`source-${index}`} cx={route.startX} cy={route.startY} r="3.5" />)}
                    </g>
                    <g fill="#FFFFFF" stroke="#4F7D32" strokeWidth="2.5" vectorEffect="non-scaling-stroke">
                      {coverageWires.routes.map((route, index) => <circle key={`target-${index}`} cx={route.x} cy={route.y} r="5.5" />)}
                    </g>
                    <g className="coverage-wire-particles" aria-hidden="true">
                      {coverageWires.routes.map((route, index) => <circle key={`particle-${index}`} className={activeCoverageRegion === index ? 'coverage-wire-particle coverage-wire-particle-active' : 'coverage-wire-particle'} r="3.2">
                        <animateMotion dur={`${4.8 + index * 0.45}s`} begin={`${index * 0.55}s`} repeatCount="indefinite" path={route.path} />
                        <animate attributeName="opacity" values="0.28;1;0.28" dur={`${4.8 + index * 0.45}s`} begin={`${index * 0.55}s`} repeatCount="indefinite" />
                      </circle>)}
                    </g>
                  </svg>}

                  <div className="relative z-10 mt-[250px] grid grid-cols-1 content-start gap-3 pb-2 sm:mt-[340px] sm:grid-cols-2 sm:gap-3 md:mt-[430px] xl:mt-0 xl:h-full xl:grid-cols-1 xl:pb-0">
                    {coverageRegions.map((region, index) => (
                      <article key={region.name} data-coverage-region={index} tabIndex={0} onPointerEnter={() => setActiveCoverageRegion(index)} onPointerLeave={() => setActiveCoverageRegion(null)} onFocus={() => setActiveCoverageRegion(index)} onBlur={() => setActiveCoverageRegion(null)} className={`coverage-region-card min-w-0 min-h-[132px] rounded-2xl border border-[#E7E8D9] bg-white p-4 shadow-[0_12px_32px_rgba(38,53,31,0.10)] xl:absolute xl:w-[310px] ${activeCoverageRegion === index ? 'coverage-region-card-active' : ''} ${index === 0 ? 'xl:left-[1%] xl:-top-[18%]' : index === 1 ? 'xl:left-[58%] xl:top-[1%]' : index === 2 ? 'xl:left-[35%] xl:top-[36%]' : 'xl:left-[48%] xl:top-[76%]'}`}>
                        <div className="flex items-center gap-1.5" aria-label={`${region.codes.length} country flags`}>{region.codes.map((code, countryIndex) => <span key={code} title={region.countries[countryIndex]} className="relative inline-flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white shadow-[0_0_0_1px_rgba(38,53,31,0.14)]"><span className="text-[13px] leading-none" aria-hidden="true">{countryFlag(code)}</span><Image src={`https://thesvg.org/icons/flag-${code.toLowerCase()}/circle.svg`} alt="" aria-hidden="true" width={24} height={24} unoptimized loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none'; }} className="absolute inset-0 h-full w-full object-cover" /></span>)}</div>
                        <p className="mt-2 text-[13px] leading-[1.4] text-[#26351F]">{region.countries.join(', ')}</p>
                        <div className="mt-2 flex items-center justify-between gap-2"><h3 className="min-w-0 truncate text-[12px] font-medium text-[#6D775F]">{region.name}</h3><span className="shrink-0 rounded-full bg-[#EDF6E7] px-2.5 py-1 text-[10px] font-semibold text-[#3D6428]">{region.count} {region.count === 1 ? 'site' : 'sites'}</span></div>
                      </article>
                    ))}
                  </div>
                </div>
              </div>
            </section>
            <section id="how-it-works" className="mx-auto max-w-[1400px] scroll-mt-24 px-4 pt-24 sm:px-6">
              <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
                <div><h2 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] text-[#26351F]">How it works</h2><p className="mt-3 max-w-[360px] text-[15px] leading-relaxed text-[#59624D]">Three simple steps from shortlist to live link.</p><a href="#marketplace" className="group mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#26351F] underline decoration-[#D9E1CC] underline-offset-4 transition duration-200 ease-out hover:decoration-[#26351F]">Browse sites <ArrowRight size={14} className="transition-transform duration-200 ease-out group-hover:translate-x-[2px]" /></a></div>
                <div className="relative grid gap-6 sm:grid-cols-3">
                  <div className="absolute left-0 right-0 top-5 hidden border-t border-[#E7E8D9] sm:block" aria-hidden="true" />
                  {[
                    { icon: Filter, n: '01', t: 'Choose publisher sites', d: 'Compare DA, DR, estimated traffic, delivery and price, then add placements to your order.' },
                    { icon: PenLine, n: '02', t: 'Choose article service & pay', d: 'Select article writing or your own article, review the total and pay securely.' },
                    { icon: Link2, n: '03', t: 'Send your brief', d: 'After payment, enter your contact details, target URL and article requirements to submit the order.' },
                  ].map((s) => (
                    <article key={s.t} className="relative border-t border-[#E7E8D9] pt-6 sm:border-t-0"><span className="relative z-10 flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF8E8] text-[13px] font-semibold text-[#4F7D32] ring-4 ring-white">{s.n}</span><span className="mt-5 flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#6D775F]"><s.icon size={17} /></span><h3 className="mt-3 text-[16px] font-semibold text-[#26351F]">{s.t}</h3><p className="mt-2 text-sm leading-relaxed text-[#59624D]">{s.d}</p></article>
                  ))}
                </div>
              </div>
            </section>
            <section id="reviews" className="mt-20 scroll-mt-24 px-4 sm:px-6">
              <div className="relative mx-auto max-w-[1400px] overflow-hidden rounded-[30px] border border-[#E4E8D8] bg-[#F6F8F1] px-5 py-7 shadow-[0_22px_60px_rgba(38,53,31,.08)] sm:px-8 sm:py-9 lg:px-11 lg:py-10">
                <div className="pointer-events-none absolute -right-28 -top-44 h-[420px] w-[420px] rounded-full border border-[#DDE5D3]/70" aria-hidden="true" />
                <div className="pointer-events-none absolute -right-8 -top-24 h-[280px] w-[280px] rounded-full border border-[#E3E9DC]/80" aria-hidden="true" />
                <div className="pointer-events-none absolute bottom-0 right-[27%] h-40 w-40 rounded-full bg-[#F5B52E]/[0.12] blur-3xl" aria-hidden="true" />
                <div className="relative grid items-end gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-10">
                  <div className="max-w-2xl">
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#DCE6D3] bg-white/80 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4F7D32]"><ShieldCheck size={14} /> Independent review profiles</span>
                    <h2 className="mt-4 text-[29px] font-semibold leading-[1.1] tracking-[-0.035em] text-[#26351F] sm:text-[38px]">Find us on trusted review platforms.</h2>
                    <p className="mt-3 max-w-xl text-sm leading-6 text-[#59624D] sm:text-[15px]">Choose a platform to read customer feedback at its original source.</p>
                  </div>
                  <div className="flex max-w-[310px] items-center gap-3 rounded-2xl border border-[#E4E8D8] bg-white/85 px-4 py-3.5 text-[#59624D] shadow-sm sm:px-5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF3D0] text-[#4F7D32]"><ArrowUpRight size={18} /></span>
                    <p className="text-[13px] leading-5 sm:text-sm">Reviews and ratings are shown on each platform’s own profile.</p>
                  </div>
                </div>
                <div className="relative mt-7 grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
                  {[
                    { name: 'Google Business Profile', url: process.env.NEXT_PUBLIC_GOOGLE_PROFILE_URL, brand: 'google', action: 'Read Google reviews', accent: 'border-[#4285F4]', accentColor: '#4285F4', logoWrap: 'bg-[#EEF4FF]' },
                    { name: 'Trustpilot', url: process.env.NEXT_PUBLIC_TRUSTPILOT_PROFILE_URL, brand: 'trustpilot', action: 'Read Trustpilot reviews', accent: 'border-[#00B67A]', accentColor: '#00B67A', logoWrap: 'bg-[#EAF8F2]' },
                    { name: 'G2', url: process.env.NEXT_PUBLIC_G2_PROFILE_URL, brand: 'g2', action: 'Read G2 reviews', accent: 'border-[#FF492C]', accentColor: '#FF492C', logoWrap: 'bg-[#FFF0ED]' },
                    { name: 'Clutch', url: process.env.NEXT_PUBLIC_CLUTCH_PROFILE_URL, brand: 'clutch', action: 'Read Clutch reviews', accent: 'border-[#E62415]', accentColor: '#E62415', logoWrap: 'bg-[#F2F5F6]' },
                  ].map((platform) => {
                    const logo = platform.brand === 'google'
                      ? <GoogleBusinessProfile className="h-10 w-10 shrink-0" role="img" aria-label="Google Business Profile logo" />
                      : platform.brand === 'trustpilot'
                        ? <Trustpilot className="h-6 w-[100px] max-w-full shrink-0" role="img" aria-label="Trustpilot logo" />
                        : platform.brand === 'g2'
                          ? <G2 className="h-10 w-10 shrink-0" role="img" aria-label="G2 logo" />
                          : <svg className="h-5 w-[76px] max-w-full shrink-0" viewBox="0 0 405.7 115" role="img" aria-label="Clutch logo" xmlns="http://www.w3.org/2000/svg"><circle cx="299.2" cy="75.3" r="13.3" fill="#e62415" /><path fill="#17313b" d="M105.6 0h17.6v113.5h-17.6zm81.7 78.5c0 17.6-14.4 19-18.8 19-11 0-12.6-10.3-12.6-16.5V37.1h-17.7v43.8c-.1 10.9 3 19.9 9 25.9a32.1 32.1 0 0 0 40.1 2.1v4.6H205V37.1h-17.7zm55.9-67.1h-17.7v25.7h-12.3v16.7h12.3v59.7h17.7V53.8h14.5V37.1h-14.5zM315 91.8c-4 3.6-9.3 5.6-15.1 5.6a21.6 21.6 0 0 1-22.2-22.3c0-12.9 9.1-21.9 22.2-21.9 5.7 0 11.1 1.9 15.2 5.5l2.8 2.4 12.4-12.4-3.1-2.8a40.6 40.6 0 0 0-27.3-10.3c-23 0-39.7 16.6-39.7 39.4a39 39 0 0 0 39.7 39.9c10.5 0 20.3-3.7 27.5-10.4l3-2.8-12.6-12.4zm81.7-48a32.1 32.1 0 0 0-40.1-2.1V0h-17.7v113.5h17.7V72.2c0-17.6 14.4-19 18.8-19 11 0 12.6 10.3 12.6 16.5v43.9h17.7V69.7a36 36 0 0 0-9-25.9M79.5 86.3A36.7 36.7 0 0 1 53 97.4c-20.5 0-35.4-16.1-35.4-38.2C17.6 37 32.5 20.9 53 20.9c9.9 0 19.3 3.9 26.4 11l2.8 2.8 12.3-12.3-2.7-2.8A54.2 54.2 0 0 0 52.9 3.4C22.8 3.4 0 27.4 0 59.3 0 91 22.8 115 52.9 115c14.9 0 28.7-5.8 38.9-16.3l2.7-2.8-12.2-12.5z" /></svg>;
                    const className = `group relative flex min-h-[164px] flex-col justify-between gap-5 overflow-hidden rounded-2xl border border-[#E9EBDD] bg-white p-5 text-left shadow-[0_10px_28px_rgba(0,0,0,.12)] transition duration-300 sm:min-h-[176px] sm:p-6 ${platform.accent} ${platform.url ? 'cursor-pointer hover:-translate-y-1 hover:border-[#DDE7D4] hover:shadow-[0_18px_38px_rgba(0,0,0,.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B52E]' : ''}`;
                    const card = <><span className="absolute inset-x-0 top-0 h-1 opacity-80" style={{ backgroundColor: platform.accentColor }} aria-hidden="true" /><span className="flex w-full items-center justify-between gap-3"><span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-105 ${platform.logoWrap}`}>{logo}</span><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E8EBDD] bg-[#FAFBF7] text-[#59624D] transition duration-200 group-hover:border-[#D9E5CF] group-hover:bg-[#EDF6E7] group-hover:text-[#4F7D32]">{platform.url ? <ArrowUpRight size={17} className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /> : <span className="h-1.5 w-1.5 rounded-full bg-[#BBC4B1]" />}</span></span><span className="block min-w-0"><span className="block truncate text-[15px] font-semibold tracking-[-0.015em] text-[#26351F] sm:text-base">{platform.name}</span><span className={`mt-1.5 block text-[12px] font-medium ${platform.url ? 'text-[#4F7D32]' : 'text-[#7B8272]'}`}>{platform.url ? platform.action : 'Profile link coming soon'}</span></span></>;
                    return platform.url ? <a key={platform.name} href={platform.url} target="_blank" rel="noopener noreferrer" className={className}>{card}</a> : <div key={platform.name} aria-disabled="true" className={className}>{card}</div>;
                  })}
                </div>
              </div>
            </section>
            <section className="mt-24 bg-[#FFFDF7] py-24">
              <div className="mx-auto max-w-[1400px] px-4 sm:px-6">
                <h2 className="max-w-[560px] text-[28px] font-semibold leading-tight tracking-[-0.02em] text-[#26351F]">Compare publisher listings</h2>
                <p className="mt-3 max-w-[560px] text-[15px] leading-relaxed text-[#59624D]">Review each publisher’s metrics, delivery estimate and price before building an order.</p>
                <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    { icon: BadgeCheck, t: 'Publisher metrics', d: 'Compare the DA and DR shown on each listing before adding it to your order.' },
                    { icon: TrendingUp, t: 'Traffic estimates', d: 'Review the listed monthly traffic estimate alongside each publisher’s other metrics.' },
                    { icon: Zap, t: 'Clear delivery ranges', d: 'See the listed turnaround before you add a placement to your selection.' },
                    { icon: FileText, t: 'Order summary', d: 'Review publisher placements, article requirements and order total before submitting.' },
                  ].map((c) => (
                    <article key={c.t} className="border-t border-[#E7E8D9] pt-6"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF8E8] text-[#4F7D32]"><c.icon size={17} /></span><h3 className="mt-5 text-[16px] font-semibold text-[#26351F]">{c.t}</h3><p className="mt-2 text-sm leading-relaxed text-[#59624D]">{c.d}</p></article>
                  ))}
                </div>
              </div>
            </section>
            <section id="faq" className="mx-auto max-w-[1400px] scroll-mt-24 px-4 pt-24 sm:px-6">
              <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
                <div><h2 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] text-[#26351F]">Frequently asked questions</h2><p className="mt-3 max-w-[360px] text-[15px] leading-relaxed text-[#59624D]">Answers to the questions buyers ask most before choosing a site.</p></div>
                <div className="divide-y divide-[#E7E8D9] border-y border-[#E7E8D9]">
                  {faqs.map((f, i) => (
                    <div key={f.q}>
                      <button onClick={() => setFaqOpen(faqOpen === i ? null : i)} className="flex w-full cursor-pointer items-center justify-between gap-4 py-5 text-left transition duration-200 ease-out hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32] rounded-sm" aria-expanded={faqOpen === i}><span className="text-[15px] font-medium text-[#26351F]">{f.q}</span><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition duration-200 ease-out ${faqOpen === i ? 'rotate-180 border-[#26351F] bg-[#4F7D32] text-white' : 'border-[#E7E8D9] text-[#59624D]'}`}><ChevronDown size={15} /></span></button>
                      {faqOpen === i && <p className="pb-5 pr-10 text-sm leading-relaxed text-[#59624D]">{f.a}</p>}
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </main>
          <footer className="mt-20 bg-[#202D1B] text-white">
            <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
              <div className="grid items-center gap-8 border-b border-white/10 py-10 sm:py-14 lg:grid-cols-[1fr_auto_1fr] lg:gap-12 lg:py-16">
                <div className="max-w-sm">
                  <p className="text-lg font-semibold tracking-tight text-white">Guest posting, made clearer.</p>
                  <p className="mt-2 text-sm leading-6 text-white/65">Compare publisher metrics, countries and pricing before you choose a placement.</p>
                  <a href="#marketplace" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#D4E9C8] transition hover:text-white">Explore the marketplace <ArrowRight size={15} /></a>
                </div>
                <a href="#home" className="mx-auto flex flex-col items-center gap-3 rounded-xl text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4E9C8]" aria-label="GuestPost Pro home">
                  <img src="/icon.svg" alt="" aria-hidden="true" className="h-16 w-16 rounded-[18px] shadow-lg" />
                </a>
                <form className="w-full max-w-md lg:ml-auto" role="search" onSubmit={(event) => { event.preventDefault(); setVisible(12); goToMarketplace(); }}>
                  <label htmlFor="footer-site-search" className="mb-2 block text-sm font-semibold text-white">Search publisher sites</label>
                  <div className="flex gap-2 rounded-full border border-white/15 bg-white/[0.07] p-1.5 transition focus-within:border-[#B7D7A7] focus-within:ring-2 focus-within:ring-[#B7D7A7]/20">
                    <Search size={17} className="ml-2.5 mt-2 shrink-0 text-white/55" />
                    <input id="footer-site-search" value={search} onChange={(event) => { setSearch(event.target.value); setVisible(12); }} placeholder="Type a website domain…" className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-white outline-none placeholder:text-white/45" />
                    <button type="submit" className="shrink-0 rounded-full bg-[#4F7D32] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#5D8F3C]">Search</button>
                  </div>
                </form>
              </div>
              <div className="grid gap-7 border-b border-white/10 py-8 sm:grid-cols-3 sm:gap-10 sm:py-9">
                <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/80">Marketplace</p><ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/60"><li><a href="#marketplace" className="transition hover:text-white">Browse sites</a></li><li><a href="#how-it-works" className="transition hover:text-white">How it works</a></li><li><a href="#reviews" className="transition hover:text-white">Reviews</a></li><li><a href="#faq" className="transition hover:text-white">FAQ</a></li></ul></div>
                <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/80">Company</p><ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/60"><li><Link href="/about" className="transition hover:text-white">About</Link></li><li><Link href="/contact" className="transition hover:text-white">Contact</Link></li><li><Link href="/blogs" className="transition hover:text-white">Blog</Link></li></ul></div>
                <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/80">Policies</p><ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/60"><li><Link href="/privacy" className="transition hover:text-white">Privacy</Link></li><li><Link href="/terms" className="transition hover:text-white">Terms</Link></li><li><Link href="/disclaimer" className="transition hover:text-white">Disclaimer</Link></li></ul></div>
              </div>
              <p className="py-4 text-center text-xs text-white/45">© {new Date().getFullYear()} GuestPost Pro. All rights reserved.</p>
            </div>
          </footer>
        </>
      )}

      {/* SELECTED BAR — marketplace only */}
      {view === 'marketplace' && hasOrderItems && (
        <div className="animate-slide-up fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] sm:px-6 sm:pb-4">
          <div className="mx-auto flex max-w-[720px] flex-col gap-2 rounded-2xl border border-[#E7E8D9] bg-white p-3 shadow-[0_8px_30px_rgba(38,53,31,0.06)] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:rounded-full sm:py-2.5 sm:pl-5 sm:pr-2.5">
            <p className="flex w-full min-w-0 items-center justify-between gap-2 text-xs font-medium text-[#26351F] sm:w-auto sm:justify-start sm:gap-2.5 sm:text-sm"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF8E8] text-[#4F7D32]"><ShoppingCart size={15} /></span><span className="min-w-0"><span className="tabular-nums">{cartItemCount} {cartItemCount === 1 ? 'placement' : 'placements'} selected</span> <span className="text-[#6D775F]">•</span> Total <span className="font-semibold tabular-nums">${baseSubtotal}</span></span></p>
            <div className="flex w-full items-center justify-end gap-1 sm:w-auto">
              <button onClick={clearSelection} disabled={bulkBusy} className="cursor-pointer rounded-full px-3 py-2 text-xs font-medium text-[#59624D] transition duration-200 ease-out hover:text-[#26351F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32] disabled:opacity-60">Clear</button>
              <button onClick={openCheckout} disabled={!hasOrderItems} className={`${primaryBtn} !px-5 !py-2.5 !text-[13px]`}>Review order <ArrowUpRight size={15} className="transition-transform duration-200 ease-out group-hover:translate-x-[2px]" /></button>
            </div>
          </div>
        </div>
      )}

      {filtersOpen && view === 'marketplace' && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#4F7D32]/40 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]" onClick={() => setFiltersOpen(false)}>
          <div className="flex min-h-full items-end justify-center sm:items-center">
            <div className="w-full max-w-lg rounded-t-3xl border border-[#E7E8D9] bg-white p-5 shadow-[0_8px_30px_rgba(38,53,31,0.06)] sm:rounded-3xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Filters">
              <div className="mb-5 flex items-start justify-between"><div><h2 className="text-lg font-semibold text-[#26351F]">Filters</h2><p className="text-sm text-[#59624D]"><span className="tabular-nums">{filtered.length}</span> sites • <span className="tabular-nums">{selected.length}</span> selected</p></div><button onClick={() => setFiltersOpen(false)} className="cursor-pointer rounded-full border border-[#E7E8D9] bg-white p-2 text-[#26351F] transition duration-200 ease-out hover:border-[#26351F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]" aria-label="Close filters"><X size={16} /></button></div>
              <FilterPanel prefix="mob" />
              <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#E7E8D9] pt-4"><button onClick={resetFilters} className={textBtn}>Reset filters</button><button onClick={() => setFiltersOpen(false)} className={primaryBtn}>Show {filtered.length} sites <ArrowRight size={15} className="transition-transform duration-200 ease-out group-hover:translate-x-[2px]" /></button></div>
            </div>
          </div>
        </div>
      )}

      {detailSite && view === 'marketplace' && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#4F7D32]/40 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[env(safe-area-inset-bottom,0px)]" onClick={closeDetail}>
          <div className="flex min-h-full items-stretch justify-end">
            <div className="flex min-h-full w-full max-w-md flex-col border-l border-[#E7E8D9] bg-white shadow-[0_8px_30px_rgba(38,53,31,0.06)]" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`${detailSite.domain} details`}>
              <div className="flex items-start justify-between border-b border-[#E7E8D9] px-5 py-4"><div className="min-w-0"><p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6D775F]">{detailSite.category}</p><h2 title={detailSite.domain} className="mt-2 max-w-full truncate whitespace-nowrap text-lg font-semibold text-[#26351F]">{detailSite.domain}</h2></div><button onClick={closeDetail} className="cursor-pointer rounded-full border border-[#E7E8D9] bg-white p-2 text-[#26351F] transition duration-200 ease-out hover:border-[#26351F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]" aria-label="Close details"><X size={16} /></button></div>
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                <dl className="grid grid-cols-2 gap-3">{[['DA', String(detailSite.da)], ['DR', String(detailSite.dr)], ['Country', `${countryFlag(detailSite.countryCode)} ${detailSite.country || 'Not listed'}`], ['Organic traffic', `${formatTraffic(detailSite.traffic)}/mo`], ['Turnaround', detailSite.turnaround], ['Link type', detailSite.linkType ?? 'Not listed'], ['Category', detailSite.category], ['Price', `$${detailSite.price} USD`]].map(([k, v]) => (<div key={k} className="rounded-2xl border border-[#E7E8D9] px-4 py-3"><dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6D775F]">{k}</dt><dd className="mt-1 text-[15px] font-medium text-[#26351F] tabular-nums [overflow-wrap:anywhere]">{v}</dd></div>))}</dl>
              </div>
              <div className="border-t border-[#E7E8D9] px-5 py-4"><AddButton site={detailSite} full /><button onClick={closeDetail} className={`${secondaryBtn} mt-2 w-full`}>Continue browsing</button></div>
            </div>
          </div>
        </div>
      )}

      {drawerOpen && view === 'marketplace' && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#4F7D32]/40 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[env(safe-area-inset-bottom,0px)]" onClick={() => setDrawerOpen(false)}>
          <div className="flex min-h-full items-stretch justify-end">
            <div className="flex min-h-full w-full max-w-md flex-col border-l border-[#E7E8D9] bg-white shadow-[0_8px_30px_rgba(38,53,31,0.06)]" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Selected sites">
              <div className="flex items-start justify-between border-b border-[#E7E8D9] px-5 py-4"><div><h2 className="text-lg font-semibold text-[#26351F]">Selected sites</h2><p className="text-sm text-[#59624D]">{selected.length} {selected.length === 1 ? 'site' : 'sites'} in your selection</p></div><button onClick={() => setDrawerOpen(false)} className="cursor-pointer rounded-full border border-[#E7E8D9] bg-white p-2 text-[#26351F] transition duration-200 ease-out hover:border-[#26351F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]" aria-label="Close selected sites"><X size={16} /></button></div>
              <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
                {selected.length === 0 && <p className="text-sm text-[#59624D]">No sites selected.</p>}
                {selected.map((s) => (
                  <div key={s.domain} className="flex items-center justify-between gap-3 rounded-2xl border border-[#E7E8D9] bg-white p-3.5"><div className="min-w-0"><p title={s.domain} className="truncate whitespace-nowrap font-medium text-[#26351F]">{s.domain}</p><p className="mt-0.5 text-xs text-[#6D775F]">{s.category} · DA {s.da} · DR {s.dr} · {s.turnaround}</p></div><div className="flex shrink-0 items-center gap-3"><span className="font-semibold text-[#26351F] tabular-nums">${s.price}</span><button onClick={() => removeSelected(s.domain)} className="cursor-pointer rounded-full border border-[#E7E8D9] p-2 text-[#59624D] transition duration-200 ease-out hover:text-[#26351F] hover:border-[#26351F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]" aria-label={`Remove ${s.domain}`}><Trash2 size={15} /></button></div></div>
                ))}
                {checkoutNote && <p role="status" className="rounded-2xl bg-[#FFF8E8] px-4 py-3 text-sm text-[#4F7D32]">{checkoutNote}</p>}
              </div>
              <div className="border-t border-[#E7E8D9] px-5 py-4">
                <div className="mb-3 flex items-center justify-between"><span className="font-medium text-[#26351F]">Total</span><span className="text-xl font-semibold text-[#26351F] tabular-nums">${total}</span></div>
                <button onClick={() => { setCheckoutNote(''); openCheckout(); }} disabled={selected.length === 0} className={primaryBtn + ' w-full'}>Checkout <ArrowRight size={15} className="transition-transform duration-200 ease-out group-hover:translate-x-[2px]" /></button>
                <button onClick={() => setDrawerOpen(false)} className={`${secondaryBtn} mt-2 w-full`}>Continue browsing</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className={`fixed right-4 z-[45] sm:right-6 ${view === 'marketplace' && hasOrderItems ? 'bottom-[calc(8.5rem+env(safe-area-inset-bottom,0px))] xl:bottom-[calc(1rem+env(safe-area-inset-bottom,0px))]' : 'bottom-[calc(1rem+env(safe-area-inset-bottom,0px))]'}`}>
        {contactOpen && (
          <section id="support-contact-panel" className="animate-fade-in absolute bottom-14 right-0 max-h-[min(38rem,calc(100dvh-6rem))] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-[#E7E8D9] bg-white p-4 shadow-[0_12px_36px_rgba(38,53,31,0.16)]" aria-label="Contact support">
            {contactMode === 'email' ? <>
              <div className="flex items-center gap-2"><button type="button" onClick={() => { setContactMode('channels'); setContactFeedback(null); }} className="rounded-full p-1.5 text-[#59624D] transition hover:bg-[#F7F8F3] hover:text-[#26351F]" aria-label="Back to contact options"><ArrowLeft size={17} /></button><div><h2 className="text-base font-semibold text-[#26351F]">Email our team</h2><p className="text-xs text-[#59624D]">We’ll reply to the email you provide.</p></div></div>
              <form onSubmit={sendContactMessage} className="mt-4 space-y-3">
                <div><label htmlFor="support-name" className="mb-1 block text-xs font-medium text-[#26351F]">Name <span className="text-[#D9361E]">*</span></label><input id="support-name" required minLength={2} maxLength={120} autoComplete="name" value={contactForm.name} onChange={(event) => { setContactFeedback(null); setContactForm({ ...contactForm, name: event.target.value }); }} className={`${inputClass} !py-2.5`} /></div>
                <div><label htmlFor="support-subject" className="mb-1 block text-xs font-medium text-[#26351F]">Subject <span className="text-[#D9361E]">*</span></label><input id="support-subject" required minLength={3} maxLength={160} value={contactForm.subject} onChange={(event) => { setContactFeedback(null); setContactForm({ ...contactForm, subject: event.target.value }); }} className={`${inputClass} !py-2.5`} /></div>
                <div><label htmlFor="support-email" className="mb-1 block text-xs font-medium text-[#26351F]">Email address <span className="text-[#D9361E]">*</span></label><input id="support-email" type="email" required maxLength={254} autoComplete="email" value={contactForm.email} onChange={(event) => { setContactFeedback(null); setContactForm({ ...contactForm, email: event.target.value }); }} placeholder="you@example.com" className={`${inputClass} !py-2.5`} /></div>
                <div><label htmlFor="support-message" className="mb-1 block text-xs font-medium text-[#26351F]">How can we help? <span className="text-[#D9361E]">*</span></label><textarea id="support-message" required minLength={10} maxLength={5000} rows={4} value={contactForm.message} onChange={(event) => { setContactFeedback(null); setContactForm({ ...contactForm, message: event.target.value }); }} className={`${inputClass} resize-y !py-2.5`} /></div>
                <div className="absolute -left-[10000px] h-px w-px overflow-hidden" aria-hidden="true"><label htmlFor="support-company">Company</label><input id="support-company" name="company" tabIndex={-1} autoComplete="off" value={contactForm.company} onChange={(event) => setContactForm({ ...contactForm, company: event.target.value })} /></div>
                {contactFeedback && <p role={contactFeedback.error ? 'alert' : 'status'} className={`rounded-xl px-3 py-2.5 text-xs leading-relaxed ${contactFeedback.error ? 'border border-[#F4C2B7] bg-[#FCEBE7] text-[#9E2717]' : 'border border-[#CDE4BE] bg-[#F2F8ED] text-[#315B20]'}`}>{contactFeedback.text}</p>}
                <button type="submit" disabled={contactSubmitting} className={`${primaryBtn} w-full !px-3 !py-3`}>{contactSubmitting ? <><Loader2 size={15} className="animate-spin" /> Sending…</> : <>Send a message <ArrowUpRight size={15} /></>}</button>
              </form>
            </> : <>
              <h2 className="text-base font-semibold text-[#26351F]">Need a hand?</h2>
              <p className="mt-1 text-sm text-[#59624D]">Choose a channel to reach our team.</p>
              <div className="mt-4 space-y-2">
                {WHATSAPP_SUPPORT_NUMBER ? (
                  <a href={`https://wa.me/${WHATSAPP_SUPPORT_NUMBER}`} target="_blank" rel="noreferrer" className="flex min-h-12 items-center gap-3 rounded-xl border border-[#E7E8D9] px-3 text-sm font-medium text-[#26351F] transition hover:border-[#25D366] hover:bg-[#F4FFF7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]"><Whatsapp className="h-[21px] w-[21px] shrink-0" role="img" aria-label="WhatsApp logo" /><span className="flex-1">WhatsApp</span><ArrowUpRight size={15} className="text-[#6D775F]" /></a>
                ) : (
                  <div className="flex min-h-12 items-center gap-3 rounded-xl border border-[#E7E8D9] px-3 text-sm text-[#6D775F]"><Whatsapp className="h-[21px] w-[21px] shrink-0" role="img" aria-label="WhatsApp logo" /><span className="flex-1">WhatsApp</span><span className="text-xs">Not configured</span></div>
                )}
                {TELEGRAM_SUPPORT_USERNAME ? (
                  <a href={`https://t.me/${TELEGRAM_SUPPORT_USERNAME}`} target="_blank" rel="noreferrer" className="flex min-h-12 items-center gap-3 rounded-xl border border-[#E7E8D9] px-3 text-sm font-medium text-[#26351F] transition hover:border-[#229ED9] hover:bg-[#F3FAFE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#229ED9]"><Telegram className="h-5 w-5 shrink-0" role="img" aria-label="Telegram logo" /><span className="flex-1">Telegram</span><ArrowUpRight size={15} className="text-[#6D775F]" /></a>
                ) : (
                  <div className="flex min-h-12 items-center gap-3 rounded-xl border border-[#E7E8D9] px-3 text-sm text-[#6D775F]"><Telegram className="h-5 w-5 shrink-0" role="img" aria-label="Telegram logo" /><span className="flex-1">Telegram</span><span className="text-xs">Not configured</span></div>
                )}
                {TEAMS_SUPPORT_URL ? (
                  <a href={TEAMS_SUPPORT_URL} target="_blank" rel="noreferrer" className="flex min-h-12 items-center gap-3 rounded-xl border border-[#E7E8D9] px-3 text-sm font-medium text-[#26351F] transition hover:border-[#6264A7] hover:bg-[#F5F5FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6264A7]"><MicrosoftTeams className="h-5 w-5 shrink-0" role="img" aria-label="Microsoft Teams logo" /><span className="flex-1">Microsoft Teams</span><ArrowUpRight size={15} className="text-[#6D775F]" /></a>
                ) : (
                  <div className="flex min-h-12 items-center gap-3 rounded-xl border border-[#E7E8D9] px-3 text-sm text-[#6D775F]"><MicrosoftTeams className="h-5 w-5 shrink-0" role="img" aria-label="Microsoft Teams logo" /><span className="flex-1">Microsoft Teams</span><span className="text-xs">Not configured</span></div>
                )}
                <button type="button" onClick={() => { setContactMode('email'); setContactFeedback(null); }} className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-[#E7E8D9] px-3 text-left text-sm font-medium text-[#26351F] transition hover:border-[#4F7D32] hover:bg-[#F4F8F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]"><Gmail2026 className="h-5 w-5 shrink-0" role="img" aria-label="Gmail logo" /><span className="flex-1">Email support</span><ArrowUpRight size={15} className="text-[#6D775F]" /></button>
              </div>
            </>}
          </section>
        )}
        <button type="button" onClick={() => setContactOpen((open) => !open)} aria-label={contactOpen ? 'Close contact options' : 'Open contact options'} aria-expanded={contactOpen} aria-controls="support-contact-panel" className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#4F7D32] px-4 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(38,53,31,0.18)] transition hover:-translate-y-0.5 hover:bg-[#3E6428] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32] focus-visible:ring-offset-2">
          {contactOpen ? <X size={18} /> : <MessageCircle size={18} />}<span>Contact</span>
        </button>
      </div>
    </div>
  );
}
