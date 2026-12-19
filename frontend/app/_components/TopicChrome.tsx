"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { deleteSelection, getStoredCustomerToken, listSelections } from "@/lib/api";
import { MarketplaceHeader, MarketplaceFooter, OrderCapsule } from "./MarketplaceChrome";

const CartContext = createContext<{ refresh: () => Promise<void> }>({ refresh: async () => {} });
export const useTopicCart = () => useContext(CartContext);

export default function TopicChrome({ children }: { children: ReactNode }) {
  const [search, setSearch] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [customerSignedIn, setCustomerSignedIn] = useState(false);
  const [records, setRecords] = useState<Array<{ id: string; value: Record<string, unknown> }>>([]);
  const [clearing, setClearing] = useState(false);
  const [cartError, setCartError] = useState("");
  const refresh = useCallback(async () => {
    try {
      const data = await listSelections();
      setRecords(data.records.filter((record) => typeof record.value?.domain === "string"));
    } catch {
      setCartError("Your saved selection could not be loaded. Please try again.");
    }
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
    const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
    window.location.assign(`/${query}#site-listings`);
  }
  function openCheckout() { window.location.assign("/?checkout=1"); }
  async function clearSelection() {
    setClearing(true);
    setCartError("");
    const results = await Promise.allSettled(records.map((record) => deleteSelection(record.id)));
    if (results.some((result) => result.status === "rejected")) setCartError("Some selections could not be removed. Please try again.");
    await refresh();
    setClearing(false);
  }
  const baseSubtotal = Math.round(records.reduce((sum, record) => sum + (Number(record.value.price) || 0), 0) * 100) / 100;
  const headerProps = {
    isHome: false, scrolled, search, setSearch, setVisible: () => {}, mobileNav, setMobileNav,
    mobileSearchOpen, setMobileSearchOpen, cartItemCount: records.length, openCheckout, customerSignedIn, goToMarketplace,
  };
  return <CartContext.Provider value={{ refresh }}>
    <div className="min-h-screen bg-[#FFFDF7] text-[#26351F]">
      <MarketplaceHeader {...headerProps} />
      {cartError && <p role="alert" className="mx-auto max-w-[1120px] px-4 py-2 text-sm text-[#A92E1C]">{cartError}</p>}
      <div className={records.length ? "pb-24" : ""}>{children}</div>
      <MarketplaceFooter isHome={false} search={search} setSearch={setSearch} setVisible={headerProps.setVisible} goToMarketplace={goToMarketplace} />
      <OrderCapsule cartItemCount={records.length} baseSubtotal={baseSubtotal} bulkBusy={clearing} clearSelection={clearSelection} openCheckout={openCheckout} />
    </div>
  </CartContext.Provider>;
}
