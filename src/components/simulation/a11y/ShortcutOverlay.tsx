/**
 * ShortcutOverlay
 *
 * A focus-trapped modal that lists all registered keyboard shortcuts. Toggled
 * by pressing `?`; dismissed by pressing `Esc` or clicking the close button.
 * Styled with codex parchment CSS variables.
 *
 * Mount this component once near the root of any simulation view. It
 * self-registers the `?` key via `useKeyboardShortcuts`.
 *
 * Usage:
 * ```tsx
 * const shortcuts = useKeyboardShortcuts();
 * <ShortcutOverlay shortcuts={shortcuts} />
 * ```
 */
"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { ShortcutEntry } from "@/hooks/simulation/useKeyboardShortcuts";
import { FocusTrap } from "./FocusTrap";

export type ShortcutOverlayProps = {
  /**
   * All registered shortcuts to display. Typically the `shortcuts` array
   * returned by `useKeyboardShortcuts`.
   */
  shortcuts: ShortcutEntry[];
  /**
   * Called by `useKeyboardShortcuts.registerShortcut` so the overlay can
   * self-register the `?` key. Pass the `registerShortcut` function from the
   * hook.
   */
  registerShortcut: (entry: ShortcutEntry) => void;
  /**
   * Called by `useKeyboardShortcuts.unregisterShortcut` on unmount. Pass the
   * `unregisterShortcut` function from the hook.
   */
  unregisterShortcut: (key: string) => void;
};

export function ShortcutOverlay({
  shortcuts,
  registerShortcut,
  unregisterShortcut,
}: ShortcutOverlayProps) {
  const [open, setOpen] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const toggle = useCallback(() => setOpen((prev) => !prev), []);
  const close = useCallback(() => setOpen(false), []);

  // Self-register the `?` shortcut so it appears in the overlay list.
  useEffect(() => {
    registerShortcut({
      key: "?",
      handler: toggle,
      description: "Toggle keyboard shortcut help",
    });
    return () => unregisterShortcut("?");
  }, [registerShortcut, unregisterShortcut, toggle]);

  // Close on Escape key (the FocusTrap also catches Tab but not Esc).
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, close]);

  if (!open) return null;

  return (
    // Backdrop
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      aria-modal="true"
      role="dialog"
      aria-label="Keyboard shortcuts"
      onClick={(e) => {
        // Close when clicking the backdrop (not the modal card itself)
        if (e.target === e.currentTarget) close();
      }}
    >
      <FocusTrap active={open}>
        {/* Modal card — parchment style */}
        <div
          className="relative w-full max-w-md rounded border border-[var(--codex-border)] bg-[var(--codex-parchment,#1a1610)] p-6 shadow-xl"
          style={{ color: "var(--codex-ink)" }}
        >
          {/* Header */}
          <div className="mb-4 flex items-center justify-between">
            <h2
              className="font-[family-name:var(--font-cinzel,serif)] text-sm font-semibold tracking-widest uppercase"
              style={{ color: "var(--codex-gold)" }}
            >
              Keyboard Shortcuts
            </h2>
            <button
              ref={closeButtonRef}
              onClick={close}
              aria-label="Close keyboard shortcuts"
              className="rounded p-1 text-[var(--codex-ink-muted)] hover:text-[var(--codex-gold)] focus:outline-none focus:ring-1 focus:ring-[var(--codex-gold)]"
            >
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M2 2l12 12M14 2L2 14" />
              </svg>
            </button>
          </div>

          {/* Shortcut table */}
          {shortcuts.length === 0 ? (
            <p
              className="text-sm"
              style={{ color: "var(--codex-ink-muted)" }}
            >
              No shortcuts registered.
            </p>
          ) : (
            <ul className="space-y-2">
              {shortcuts.map((entry) => (
                <li
                  key={entry.key}
                  className="flex items-center justify-between border-b border-[var(--codex-border)] pb-2 last:border-none last:pb-0"
                >
                  <span className="text-sm" style={{ color: "var(--codex-ink)" }}>
                    {entry.description}
                  </span>
                  <kbd
                    className="ml-4 min-w-[2rem] rounded border border-[var(--codex-border)] bg-[var(--codex-border)] px-2 py-0.5 text-center font-mono text-xs"
                    style={{ color: "var(--codex-gold)" }}
                  >
                    {entry.key}
                  </kbd>
                </li>
              ))}
            </ul>
          )}

          {/* Footer hint */}
          <p
            className="mt-4 text-xs"
            style={{ color: "var(--codex-ink-muted)" }}
          >
            Press <kbd className="font-mono">Esc</kbd> or{" "}
            <kbd className="font-mono">?</kbd> to close
          </p>
        </div>
      </FocusTrap>
    </div>
  );
}
