"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createSelection, deleteSelection, getStoredCustomerToken, listSelections, type Site } from "@/lib/api";
import { SHOW_PUBLISHER_SITES } from "@/lib/catalog-visibility";
import { MarketplaceHeader, MarketplaceFooter, OrderCapsule } from "./MarketplaceChrome";

type CartContextValue = { domains: Set<string>; pending: Set<string>; ready: boolean; toggle: (site: Site) => Promise<void> };
const CartContext = createContext<CartContextValue>({ domains: new Set(), pending: new Set(), ready: false, toggle: async () => {} });
export const useTopicCart = () => useContext(CartContext);

export default function TopicChrome({ children }: { children: ReactNode }) {
  const [search, setSearch] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [customerSignedIn, setCustomerSignedIn] = useState(false);
  const [records, setRecords] = useState<Array<{ id: string; value: Record<string, unknown> }>>([]);
  const [clearing, setClearing] = useState(false);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState<Set<string>>(new Set());
  const busyDomains = useRef(new Set<string>());
  const [cartError, setCartError] = useState("");
  const refresh = useCallback(async () => {
    try {
      const data = await listSelections();
      setRecords(data.records.filter((record) => typeof record.value?.domain === "string"));
    } catch {
      setCartError("Your saved selection could not be loaded. Please try again.");
    } finally { setReady(true); }
  }, []);

  useEffect(() => {
    setCustomerSignedIn(Boolean(getStoredCustomerToken()));
    void refresh();
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [refresh]);

  function goToMarketplace() {
    if (!SHOW_PUBLISHER_SITES) { window.location.assign('/#marketplace'); return; }
    const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
    window.location.assign(`/${query}#site-listings`);
  }
  function openCheckout() { window.location.assign("/?checkout=1"); }
  async function toggle(site: Site) {
    if (clearing || busyDomains.current.has(site.domain)) return;
    busyDomains.current.add(site.domain);
    setPending(new Set(busyDomains.current));
    setCartError("");
    const existing = records.find((record) => record.value.domain === site.domain);
    const temporary = { id: `pending:${site.domain}`, value: { ...site } };
    setRecords((previous) => existing ? previous.filter((record) => record.id !== existing.id) : [...previous, temporary]);
    try {
      if (existing) {
        await deleteSelection(existing.id);
      } else {
        const { featured: _featured, ...selection } = site;
        const created = await createSelection(selection);
        setRecords((previous) => previous.map((record) => record.id === temporary.id ? { ...record, id: created.id } : record));
      }
    } catch {
      setRecords((previous) => existing ? [...previous, existing] : previous.filter((record) => record.id !== temporary.id));
      setCartError("Could not update this selection. Please try again.");
    } finally {
      busyDomains.current.delete(site.domain);
      setPending(new Set(busyDomains.current));
    }
  }
  async function clearSelection() {
    if (busyDomains.current.size || clearing) return;
    setClearing(true);
    setCartError("");
    const previous = records;
    setRecords([]);
    const results = await Promise.allSettled(previous.map((record) => deleteSelection(record.id)));
    const failed = previous.filter((_, index) => results[index].status === "rejected");
    if (failed.length) {
      setRecords(failed);
      setCartError("Some selections could not be removed. Please try again.");
    }
    setClearing(false);
  }
  const domains = new Set(records.map((record) => String(record.value.domain)));
  const baseSubtotal = Math.round(records.reduce((sum, record) => sum + (Number(record.value.price) || 0), 0) * 100) / 100;
  const headerProps = {
    isHome: false, scrolled, search, setSearch, setVisible: () => {}, mobileNav, setMobileNav,
    mobileSearchOpen, setMobileSearchOpen, cartItemCount: records.length, openCheckout, customerSignedIn, goToMarketplace,
  };
  return <CartContext.Provider value={{ domains, pending, ready: ready && !clearing, toggle }}>
    <div className="min-h-screen bg-[#FFFDF7] text-[#26351F]">
      <MarketplaceHeader {...headerProps} />
      {cartError && <p role="alert" className="mx-auto max-w-[1120px] px-4 py-2 text-sm text-[#A92E1C]">{cartError}</p>}
      <div className={records.length ? "pb-24" : ""}>{children}</div>
      <MarketplaceFooter isHome={false} search={search} setSearch={setSearch} setVisible={headerProps.setVisible} goToMarketplace={goToMarketplace} />
      <OrderCapsule cartItemCount={records.length} baseSubtotal={baseSubtotal} bulkBusy={clearing || pending.size > 0} clearSelection={clearSelection} openCheckout={openCheckout} />
    </div>
  </CartContext.Provider>;
}
