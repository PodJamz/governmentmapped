"use client"

import Script from "next/script"

type AccessibilityPanelProps = {
  position?: "top-right" | "bottom-left"
}

export function AccessibilityPanel({ position = "top-right" }: AccessibilityPanelProps = {}) {
  const anchorStyle: React.CSSProperties =
    position === "top-right"
      ? { position: "fixed", top: "12px", right: "12px", zIndex: 50 }
      : { position: "fixed", bottom: "12px", left: "12px", zIndex: 50 }
  return (
    <>
      <span data-a11y-menu-anchor style={anchorStyle} />
      <svg
        width="0"
        height="0"
        style={{ position: "absolute" }}
        aria-hidden="true"
      >
        <defs>
          <filter id="a11y-cb-prot">
            <feColorMatrix
              type="matrix"
              values="0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0"
            />
          </filter>
          <filter id="a11y-cb-deut">
            <feColorMatrix
              type="matrix"
              values="0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0"
            />
          </filter>
          <filter id="a11y-cb-trit">
            <feColorMatrix
              type="matrix"
              values="0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0"
            />
          </filter>
        </defs>
      </svg>
      <Script src="/a11y/a11y-menu.js" strategy="afterInteractive" />
    </>
  )
}

export default AccessibilityPanel
