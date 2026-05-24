/**
 * FocusTrap
 *
 * Constrains keyboard focus to its children while mounted. Focus is moved to
 * the first focusable child on mount; when the user tabs past the last child
 * focus wraps to the first, and vice-versa for Shift+Tab.
 *
 * Used by ShortcutOverlay and the Ledger modal (future waves).
 */
"use client";

import React, { useEffect, useRef } from "react";

const FOCUSABLE_SELECTORS = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTORS)).filter(
    (el) => !el.closest("[aria-hidden='true']"),
  );
}

export type FocusTrapProps = {
  /** Whether the trap is active. When false the component is a transparent pass-through. */
  active: boolean;
  children: React.ReactNode;
};

export function FocusTrap({ active, children }: FocusTrapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Element to restore focus to when the trap deactivates.
  const restoreRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!active) return;

    // Capture the currently focused element so we can restore it on unmount.
    restoreRef.current = document.activeElement as HTMLElement | null;

    const container = containerRef.current;
    if (!container) return;

    // Move focus into the trap immediately.
    const focusable = getFocusableElements(container);
    if (focusable.length > 0) {
      focusable[0].focus();
    } else {
      container.focus();
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;

      const focusableNow = getFocusableElements(container);
      if (focusableNow.length === 0) {
        e.preventDefault();
        return;
      }

      const first = focusableNow[0];
      const last = focusableNow[focusableNow.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    container.addEventListener("keydown", handleKeyDown);
    return () => container.removeEventListener("keydown", handleKeyDown);
  }, [active]);

  // Restore focus when the trap deactivates / unmounts.
  useEffect(() => {
    if (!active && restoreRef.current) {
      restoreRef.current.focus();
      restoreRef.current = null;
    }
  }, [active]);

  return (
    <div
      ref={containerRef}
      // Allow the container itself to receive programmatic focus if it has no
      // focusable children.
      tabIndex={-1}
      style={{ outline: "none" }}
    >
      {children}
    </div>
  );
}
