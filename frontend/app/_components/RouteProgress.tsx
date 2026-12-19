"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import BrandMark from "./BrandMark";

function RouteProgressIndicator() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const routeKey = `${pathname}${query ? `?${query}` : ""}`;
  const [visible, setVisible] = useState(false);
  const visibleRef = useRef(false);
  const expectedRouteRef = useRef<string | null>(null);
  const startedAtRef = useRef(0);
  const showTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const clearTimers = () => {
      if (showTimerRef.current) clearTimeout(showTimerRef.current);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      showTimerRef.current = null;
      hideTimerRef.current = null;
    };

    const start = (destination: string) => {
      clearTimers();
      // The account screen has its own auth-aware loader; avoid stacking both.
      if (destination.split("?")[0] === "/account") {
        expectedRouteRef.current = null;
        visibleRef.current = false;
        setVisible(false);
        return;
      }
      expectedRouteRef.current = destination;
      startedAtRef.current = Date.now();
      showTimerRef.current = setTimeout(() => {
        visibleRef.current = true;
        setVisible(true);
      }, 140);
      // A failed or interrupted navigation must never leave the page covered.
      hideTimerRef.current = setTimeout(() => {
        expectedRouteRef.current = null;
        visibleRef.current = false;
        setVisible(false);
      }, 12_000);
    };

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank" || anchor.hasAttribute("download")) return;

      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const destination = `${url.pathname}${url.search}`;
      if (destination === routeKey || (url.pathname === pathname && url.hash)) return;
      start(destination);
    };

    const onPopState = () => {
      const destination = `${window.location.pathname}${window.location.search}`;
      if (destination !== routeKey) start(destination);
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);

    return () => {
      clearTimers();
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
    };
  }, [pathname, routeKey]);

  useEffect(() => {
    if (expectedRouteRef.current !== routeKey) return;
    expectedRouteRef.current = null;
    if (showTimerRef.current) clearTimeout(showTimerRef.current);
    showTimerRef.current = null;
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = null;

    if (!visibleRef.current) return;
    const remaining = Math.max(0, 260 - (Date.now() - startedAtRef.current));
    hideTimerRef.current = setTimeout(() => {
      visibleRef.current = false;
      setVisible(false);
      hideTimerRef.current = null;
    }, remaining);
  }, [routeKey]);

  if (!visible) return null;
  return (
    <div className="route-progress-overlay" role="status" aria-live="polite" aria-label="Loading page">
      <div className="route-progress-card">
        <span className="route-progress-mark"><BrandMark className="h-6 w-6" /></span>
        <span className="route-progress-name">Guest Postings</span>
        <span className="route-progress-spinner" aria-hidden="true" />
        <span className="route-progress-caption">Loading page…</span>
      </div>
      <span className="route-progress-track" aria-hidden="true"><span /></span>
    </div>
  );
}

export default function RouteProgress() {
  return <Suspense fallback={null}><RouteProgressIndicator /></Suspense>;
}
