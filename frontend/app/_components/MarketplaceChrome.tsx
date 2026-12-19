"use client";

import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Menu, Search, ShoppingCart, UserRound, X } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32] focus-visible:ring-offset-2 focus-visible:ring-offset-white';
const primaryBtn = `gp-primary-button group inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#4F7D32] px-[22px] py-3 text-[14px] font-medium leading-none text-white transition-all duration-200 ease-out hover:-translate-y-[1px] hover:bg-[#F5B52E] hover:shadow-[0_8px_20px_rgba(79,125,50,0.18)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`;
const secondaryBtn = `inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border border-[#E7E8D9] bg-white px-[22px] py-3 text-[14px] font-medium leading-none text-[#26351F] transition-all duration-200 ease-out hover:border-[#4F7D32] hover:bg-[#FFFDF7] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`;

type HeaderProps = {
  isHome?: boolean; scrolled: boolean; search: string; setSearch: (value: string) => void; setVisible: (value: number) => void;
  mobileNav: boolean; setMobileNav: Dispatch<SetStateAction<boolean>>; mobileSearchOpen: boolean; setMobileSearchOpen: Dispatch<SetStateAction<boolean>>;
  cartItemCount: number; openCheckout: () => void; customerSignedIn: boolean; goToMarketplace: () => void;
};

export function MarketplaceHeader({ isHome = true, scrolled, search, setSearch, setVisible, mobileNav, setMobileNav, mobileSearchOpen, setMobileSearchOpen, cartItemCount, openCheckout, customerSignedIn, goToMarketplace }: HeaderProps) {
  const hasOrderItems = cartItemCount > 0;
  const homeLink = (hash: string) => isHome ? hash : '/' + hash;
  return (
          <header data-safe-area-sticky-top className={`sticky z-40 border-b bg-white transition-[border-color,box-shadow] duration-200 ease-out ${scrolled ? 'border-[#E7E8D9] shadow-[0_1px_0_rgba(38,53,31,0.025),0_6px_18px_rgba(38,53,31,0.035)]' : 'border-transparent'}`} style={{ top: 'env(safe-area-inset-top, 0px)' }}>
            <div className="mx-auto flex h-[68px] max-w-[1600px] items-center gap-3 px-4 sm:gap-5 sm:px-6">
              <a href={homeLink("#home")} className="flex shrink-0 items-center gap-2.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]">
                <img src="/icon.svg" alt="" aria-hidden="true" className="h-8 w-8 rounded-[9px] shadow-sm" />
              </a>
              <nav className="hidden shrink-0 items-center gap-5 text-[13px] font-medium text-[#59624D] xl:flex 2xl:gap-7 2xl:text-[14px]" aria-label="Primary">
                <a href={homeLink("#home")} className="text-[#26351F] transition duration-200 ease-out hover:text-[#26351F]">Home</a>
                <a href={homeLink("#site-listings")} onClick={(event) => { event.preventDefault(); goToMarketplace(); }} className="transition duration-200 ease-out hover:text-[#26351F]">Marketplace</a>
                <a href={homeLink("#marketplace")} className="transition duration-200 ease-out hover:text-[#26351F]">Pricing</a>
                <a href={homeLink("#reviews")} className="transition duration-200 ease-out hover:text-[#26351F]">Reviews</a>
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
                <a href={homeLink("#marketplace")} onClick={(event) => { event.preventDefault(); goToMarketplace(); }} className={`${primaryBtn} !hidden !px-4 !py-2.5 !text-[13px] sm:!inline-flex`}>View Sites <ArrowRight size={15} className="transition-transform duration-200 ease-out group-hover:translate-x-[2px]" /></a>
                <button onClick={() => { setMobileNav(false); setMobileSearchOpen((open) => !open); }} className="cursor-pointer rounded-full border border-[#E7E8D9] bg-white p-2 text-[#26351F] transition duration-200 ease-out hover:border-[#26351F] md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]" aria-label={mobileSearchOpen ? "Close site search" : "Open site search"} aria-expanded={mobileSearchOpen} aria-controls="mobile-header-search">{mobileSearchOpen ? <X size={18} /> : <Search size={18} />}</button>
                <button onClick={() => { setMobileSearchOpen(false); setMobileNav((v) => !v); }} className="cursor-pointer rounded-full border border-[#E7E8D9] bg-white p-2 text-[#26351F] transition duration-200 ease-out hover:border-[#26351F] xl:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32]" aria-label={mobileNav ? "Close navigation" : "Open navigation"} aria-expanded={mobileNav} aria-controls="mobile-navigation">{mobileNav ? <X size={18} /> : <Menu size={18} />}</button>
              </div>
            </div>
            {mobileSearchOpen && <div id="mobile-header-search" className="border-t border-[#E7E8D9] bg-white px-4 py-3 md:hidden"><form className="relative mx-auto max-w-xl" role="search" onSubmit={(event) => { event.preventDefault(); goToMarketplace(); }}><label htmlFor="mobile-header-search-input" className="sr-only">Search publisher sites</label><Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6D775F]" /><input id="mobile-header-search-input" autoFocus value={search} onChange={(event) => { setSearch(event.target.value); setVisible(12); }} placeholder="Search publisher sites…" className="h-11 w-full rounded-full border border-[#E7E8D9] bg-[#F7F8F3] pl-10 pr-10 text-sm text-[#26351F] outline-none placeholder:text-[#7C8573] focus:border-[#4F7D32] focus:bg-white focus:ring-2 focus:ring-[#EDF6E7]" />{search && <button type="button" onClick={() => setSearch('')} aria-label="Clear site search" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white p-1.5 text-[#59624D] hover:bg-[#EDF6E7]"><X size={13} /></button>}</form></div>}
            {mobileNav && (
              <nav id="mobile-navigation" className="border-t border-[#E7E8D9] bg-white px-4 py-3 xl:hidden">
                <div className="grid gap-1 text-sm font-medium text-[#59624D]">
                  <a href={homeLink("#home")} onClick={() => setMobileNav(false)} className="rounded-lg px-2 py-2 transition duration-200 ease-out hover:bg-[#FFFDF7] hover:text-[#26351F]">Home</a>
                  <a href={homeLink("#site-listings")} onClick={(event) => { event.preventDefault(); goToMarketplace(); }} className="rounded-lg px-2 py-2 transition duration-200 ease-out hover:bg-[#FFFDF7] hover:text-[#26351F]">Marketplace</a>
                  <a href={homeLink("#how-it-works")} onClick={() => setMobileNav(false)} className="rounded-lg px-2 py-2 transition duration-200 ease-out hover:bg-[#FFFDF7] hover:text-[#26351F]">How it works</a>
                  <a href={homeLink("#marketplace")} onClick={() => setMobileNav(false)} className="rounded-lg px-2 py-2 transition duration-200 ease-out hover:bg-[#FFFDF7] hover:text-[#26351F]">Pricing</a>
                  <a href={homeLink("#reviews")} onClick={() => setMobileNav(false)} className="rounded-lg px-2 py-2 transition duration-200 ease-out hover:bg-[#FFFDF7] hover:text-[#26351F]">Reviews</a>
                  <a href={homeLink("#faq")} onClick={() => setMobileNav(false)} className="rounded-lg px-2 py-2 transition duration-200 ease-out hover:bg-[#FFFDF7] hover:text-[#26351F]">FAQ</a>
                  <Link href="/account" onClick={() => setMobileNav(false)} className={`${secondaryBtn} mt-1 w-full`}>{customerSignedIn ? "My Account" : "Sign in"} <UserRound size={15} /></Link>
                  <a href={homeLink("#marketplace")} onClick={(event) => { event.preventDefault(); goToMarketplace(); }} className={`${primaryBtn} mt-1`}>View Sites <ArrowRight size={15} className="transition-transform duration-200 ease-out group-hover:translate-x-[2px]" /></a>
                </div>
              </nav>
            )}
          </header>
  );
}

export function MarketplaceFooter({ isHome = true, search, setSearch, setVisible, goToMarketplace }: Pick<HeaderProps, 'isHome' | 'search' | 'setSearch' | 'setVisible' | 'goToMarketplace'>) {
  const homeLink = (hash: string) => isHome ? hash : '/' + hash;
  return (
          <footer className="mt-20 bg-[#202D1B] text-white">
            <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
              <div className="grid items-center gap-8 border-b border-white/10 py-10 sm:py-14 lg:grid-cols-[1fr_auto_1fr] lg:gap-12 lg:py-16">
                <div className="max-w-sm">
                  <p className="text-lg font-semibold tracking-tight text-white">Guest posting, made clearer.</p>
                  <p className="mt-2 text-sm leading-6 text-white/65">Compare publisher metrics, countries and pricing before you choose a placement.</p>
                  <a href={homeLink("#marketplace")} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#D4E9C8] transition hover:text-white">Explore the marketplace <ArrowRight size={15} /></a>
                </div>
                <a href={homeLink("#home")} className="mx-auto flex flex-col items-center gap-3 rounded-xl text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4E9C8]" aria-label="Guest Postings home">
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
                <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/80">Marketplace</p><ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/60"><li><a href={homeLink("#marketplace")} className="transition hover:text-white">Browse sites</a></li><li><a href={homeLink("#how-it-works")} className="transition hover:text-white">How it works</a></li><li><a href={homeLink("#reviews")} className="transition hover:text-white">Reviews</a></li><li><a href={homeLink("#faq")} className="transition hover:text-white">FAQ</a></li></ul></div>
                <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/80">Company</p><ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/60"><li><Link href="/about" className="transition hover:text-white">About</Link></li><li><Link href="/contact" className="transition hover:text-white">Contact</Link></li><li><Link href="/blogs" className="transition hover:text-white">Blog</Link></li></ul></div>
                <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/80">Policies</p><ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/60"><li><Link href="/privacy" className="transition hover:text-white">Privacy</Link></li><li><Link href="/terms" className="transition hover:text-white">Terms</Link></li><li><Link href="/disclaimer" className="transition hover:text-white">Disclaimer</Link></li></ul></div>
              </div>
              <p className="py-4 text-center text-xs text-white/45">© {new Date().getFullYear()} Guest Postings. All rights reserved.</p>
            </div>
          </footer>
  );
}

export function OrderCapsule({ cartItemCount, baseSubtotal, bulkBusy = false, clearSelection, openCheckout }: { cartItemCount: number; baseSubtotal: number; bulkBusy?: boolean; clearSelection: () => void; openCheckout: () => void }) {
  const hasOrderItems = cartItemCount > 0;
  if (!hasOrderItems) return null;
  return (
        <div className="animate-slide-up fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] sm:px-6 sm:pb-4">
          <div className="mx-auto flex max-w-[720px] flex-col gap-2 rounded-2xl border border-[#E7E8D9] bg-white p-3 shadow-[0_8px_30px_rgba(38,53,31,0.06)] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:rounded-full sm:py-2.5 sm:pl-5 sm:pr-2.5">
            <p className="flex w-full min-w-0 items-center justify-between gap-2 text-xs font-medium text-[#26351F] sm:w-auto sm:justify-start sm:gap-2.5 sm:text-sm"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF8E8] text-[#4F7D32]"><ShoppingCart size={15} /></span><span className="min-w-0"><span className="tabular-nums">{cartItemCount} {cartItemCount === 1 ? 'placement' : 'placements'} selected</span> <span className="text-[#6D775F]">•</span> Total <span className="font-semibold tabular-nums">${baseSubtotal}</span></span></p>
            <div className="flex w-full items-center justify-end gap-1 sm:w-auto">
              <button onClick={clearSelection} disabled={bulkBusy} className="cursor-pointer rounded-full px-3 py-2 text-xs font-medium text-[#59624D] transition duration-200 ease-out hover:text-[#26351F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F7D32] disabled:opacity-60">Clear</button>
              <button onClick={openCheckout} disabled={!hasOrderItems} className={`${primaryBtn} !px-5 !py-2.5 !text-[13px]`}>Review order <ArrowUpRight size={15} className="transition-transform duration-200 ease-out group-hover:translate-x-[2px]" /></button>
            </div>
          </div>
        </div>
  );
}
