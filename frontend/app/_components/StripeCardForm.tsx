"use client";

import { useEffect, useRef, useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32] focus-visible:ring-offset-2 focus-visible:ring-offset-white';
const primaryBtn = `gp-primary-button group inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#4F7D32] px-[22px] py-3 text-[14px] font-medium leading-none text-white transition-all duration-200 ease-out hover:-translate-y-[1px] hover:bg-[#F5B52E] hover:shadow-[0_8px_20px_rgba(79,125,50,0.18)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`;

declare global {
  interface Window { Stripe?: (key: string) => any; }
}

export default function StripeCardForm({ clientSecret, publishableKey, orderId, amount, onPaid, onError, onBusy }: {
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

