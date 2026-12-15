"use client";

import { useEffect, useState } from "react";
import { Cookie, Settings2, X } from "lucide-react";

const CONSENT_KEY = "guestpost-pro.cookie-consent.v1";
type Consent = { advertising: boolean; personalization: boolean };

function consentState(advertising: boolean, personalization: boolean) {
  return {
    ad_storage: advertising ? "granted" : "denied",
    ad_user_data: advertising ? "granted" : "denied",
    ad_personalization: personalization ? "granted" : "denied",
    analytics_storage: "denied",
    functionality_storage: "granted",
    security_storage: "granted",
  };
}

function updateGoogleConsent(adsId: string, nonce: string, consent: Consent) {
  if (!adsId) return;
  const page = window as Window & {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __guestpostAdsTagLoaded?: boolean;
  };
  page.dataLayer = page.dataLayer || [];
  page.gtag = page.gtag || function (...args: unknown[]) { page.dataLayer?.push(args); };
  page.gtag("consent", "default", consentState(false, false));
  page.gtag("consent", "update", consentState(consent.advertising, consent.personalization));

  if (!consent.advertising || page.__guestpostAdsTagLoaded) return;
  page.gtag("js", new Date());
  page.gtag("config", adsId);
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(adsId)}`;
  if (nonce) script.nonce = nonce;
  script.onload = () => { page.__guestpostAdsTagLoaded = true; };
  document.head.appendChild(script);
}

export default function CookieConsent({ adsId = "", nonce = "" }: { adsId?: string; nonce?: string }) {
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState<Consent | null>(null);
  const [open, setOpen] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [advertising, setAdvertising] = useState(false);
  const [personalization, setPersonalization] = useState(false);

  useEffect(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(CONSENT_KEY) ?? "null") as (Consent & { savedAt?: string }) | null;
      if (parsed && typeof parsed.advertising === "boolean" && typeof parsed.personalization === "boolean") {
        setSaved(parsed);
        setAdvertising(parsed.advertising);
        setPersonalization(parsed.personalization);
        updateGoogleConsent(adsId, nonce, parsed);
      } else {
        setOpen(true);
      }
    } catch {
      setOpen(true);
    }
    setReady(true);
  }, [adsId, nonce]);

  function save(consent: Consent) {
    const record = { ...consent, savedAt: new Date().toISOString() };
    localStorage.setItem(CONSENT_KEY, JSON.stringify(record));
    setSaved(consent);
    setAdvertising(consent.advertising);
    setPersonalization(consent.personalization);
    updateGoogleConsent(adsId, nonce, consent);
    setCustomizing(false);
    setOpen(false);
  }

  if (!ready) return null;
  return <>
    {saved && !open && <button type="button" onClick={() => { setAdvertising(saved.advertising); setPersonalization(saved.personalization); setOpen(true); }} className="fixed bottom-4 left-4 z-[60] inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E7E8D9] bg-white text-[#4F7D32] shadow-[0_5px_20px_rgba(38,53,31,0.12)] transition hover:-translate-y-0.5 hover:shadow-lg" aria-label="Cookie settings" title="Cookie settings"><Cookie size={18} /></button>}
    {open && <div className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-h-[calc(100dvh-1.5rem)] w-auto max-w-[760px] overflow-y-auto rounded-3xl border border-[#E7E8D9] bg-white p-5 text-[#26351F] shadow-[0_18px_55px_rgba(38,53,31,0.2)] sm:inset-x-6 sm:bottom-6 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="cookie-title">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EDF6E7] text-[#4F7D32]"><Cookie size={19} /></span>
        <div className="min-w-0 flex-1"><h2 id="cookie-title" className="text-lg font-semibold">Your privacy choices</h2><p className="mt-1 text-sm leading-relaxed text-[#59624D]">Essential storage keeps your account and checkout working. With your permission, we can use Google Ads cookies to measure ads and improve campaign relevance. You can change your choice any time.</p></div>
        {saved && <button type="button" onClick={() => setOpen(false)} className="rounded-full p-2 text-[#6D775F] hover:bg-[#F7F8F3]" aria-label="Close cookie settings"><X size={17} /></button>}
      </div>
      {customizing && <div className="mt-4 space-y-3 rounded-2xl bg-[#F7F8F3] p-4">
        <div className="flex items-center justify-between gap-4"><span><span className="block text-sm font-semibold">Essential</span><span className="text-xs text-[#6D775F]">Required for sign-in, security and checkout</span></span><span className="text-xs font-semibold text-[#4F7D32]">Always active</span></div>
        <label className="flex cursor-pointer items-center justify-between gap-4"><span><span className="block text-sm font-semibold">Advertising measurement</span><span className="text-xs text-[#6D775F]">Allows Google Ads storage and ad measurement</span></span><input type="checkbox" checked={advertising} onChange={(event) => setAdvertising(event.target.checked)} className="h-5 w-5 shrink-0 accent-[#4F7D32]" /></label>
        <label className="flex cursor-pointer items-center justify-between gap-4"><span><span className="block text-sm font-semibold">Personalized advertising</span><span className="text-xs text-[#6D775F]">Allows ad personalization using permitted data</span></span><input type="checkbox" checked={personalization} disabled={!advertising} onChange={(event) => setPersonalization(event.target.checked)} className="h-5 w-5 shrink-0 accent-[#4F7D32] disabled:opacity-40" /></label>
      </div>}
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={() => save({ advertising: false, personalization: false })} className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#D9E1CC] px-4 py-2.5 text-sm font-semibold text-[#26351F] transition hover:bg-[#F7F8F3]">Reject optional</button>
        {!customizing ? <button type="button" onClick={() => setCustomizing(true)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#D9E1CC] px-4 py-2.5 text-sm font-semibold text-[#26351F] transition hover:bg-[#F7F8F3]"><Settings2 size={16} /> Customize</button> : <button type="button" onClick={() => save({ advertising, personalization: advertising && personalization })} className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#D9E1CC] px-4 py-2.5 text-sm font-semibold text-[#26351F] transition hover:bg-[#F7F8F3]">Save choices</button>}
        <button type="button" onClick={() => save({ advertising: true, personalization: true })} className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#4F7D32] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#3D6428]">Accept all</button>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-[#6D775F]">Essential cookies are always on. Optional Google Ads tags load only after you allow advertising measurement. Read our <a href="/privacy" className="font-medium text-[#4F7D32] underline underline-offset-2">Privacy Policy</a>.</p>
    </div>}
  </>;
}
