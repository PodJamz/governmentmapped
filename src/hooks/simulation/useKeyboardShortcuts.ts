/**
 * useKeyboardShortcuts
 *
 * A pluggable shortcut registry. Callers register `ShortcutEntry` records;
 * the hook wires up a global keydown listener and dispatches to the matching
 * handler. The returned list is used by `ShortcutOverlay` to render the help
 * panel.
 *
 * The hook itself is key-agnostic — it handles no built-in keys. The `?`
 * shortcut that opens `ShortcutOverlay` is registered by the component that
 * mounts the overlay.
 *
 * Usage:
 * ```tsx
 * const { registerShortcut, unregisterShortcut, shortcuts } = useKeyboardShortcuts();
 *
 * useEffect(() => {
 *   registerShortcut({ key: "t", handler: () => openTimeline(), description: "Open timeline" });
 * }, [registerShortcut]);
 * ```
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ShortcutEntry = {
  /** Single character key, e.g. "?" or "t". Case-insensitive. */
  key: string;
  /** Callback invoked when the key is pressed (no modifier required). */
  handler: () => void;
  /** Human-readable label shown in ShortcutOverlay. */
  description: string;
};

export type UseKeyboardShortcutsReturn = {
  /** Register a new shortcut. Calling with a duplicate key replaces the previous entry. */
  registerShortcut: (entry: ShortcutEntry) => void;
  /** Remove a shortcut by key. */
  unregisterShortcut: (key: string) => void;
  /** Current snapshot of all registered shortcuts (for rendering the overlay). */
  shortcuts: ShortcutEntry[];
};

export function useKeyboardShortcuts(): UseKeyboardShortcutsReturn {
  const [shortcuts, setShortcuts] = useState<ShortcutEntry[]>([]);
  // Keep a ref so the keydown listener always sees the latest registry
  // without needing to be re-registered on every state change.
  const shortcutsRef = useRef<ShortcutEntry[]>([]);

  const registerShortcut = useCallback((entry: ShortcutEntry) => {
    setShortcuts((prev) => {
      const filtered = prev.filter((s) => s.key.toLowerCase() !== entry.key.toLowerCase());
      const next = [...filtered, entry];
      shortcutsRef.current = next;
      return next;
    });
  }, []);

  const unregisterShortcut = useCallback((key: string) => {
    setShortcuts((prev) => {
      const next = prev.filter((s) => s.key.toLowerCase() !== key.toLowerCase());
      shortcutsRef.current = next;
      return next;
    });
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Do not fire when focus is inside a text-input-like element
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable
      ) {
        return;
      }
      // Do not fire when a modifier key is held (prevents collisions with
      // browser / OS shortcuts).
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const pressed = e.key.toLowerCase();
      const match = shortcutsRef.current.find((s) => s.key.toLowerCase() === pressed);
      if (match) {
        e.preventDefault();
        match.handler();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return { registerShortcut, unregisterShortcut, shortcuts };
}
