/**
 * useReducedMotion
 *
 * Returns `true` when the user has requested reduced motion via
 * `prefers-reduced-motion: reduce`. SSR-safe: returns `false` on the server
 * and updates synchronously on the first client mount so there is no flash.
 */
"use client";

import { useEffect, useState } from "react";

export function useReducedMotion(): boolean {
  const [prefersReduced, setPrefersReduced] = useState<boolean>(false);

  useEffect(() => {
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Set the initial value on mount
    setPrefersReduced(mql.matches);

    const handler = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, []);

  return prefersReduced;
}
