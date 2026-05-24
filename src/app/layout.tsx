import type { Metadata } from "next";
import { Cinzel, Cormorant_Garamond, EB_Garamond, JetBrains_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { AccessibilityPanel } from "@/components/AccessibilityPanel";
import { CodexNavbar } from "@/components/CodexNavbar";

// Codex parchment palette, mirrored from src/app/globals.css (--codex-* tokens).
// Hex values are inlined because Clerk's appearance.elements does not resolve CSS
// custom properties at the per-element level. Hues 270-350 (purple/pink/violet)
// are banned by 8GI brand and must not appear in any Clerk-rendered surface.
const clerkAppearance = {
  variables: {
    colorPrimary: "#a67c2a",
    colorDanger: "#7a1f2e",
    colorSuccess: "#5a6b2a",
    colorWarning: "#a67c2a",
    colorNeutral: "#1c1612",
    colorBackground: "#e8dcc4",
    colorText: "#1c1612",
    colorTextSecondary: "#4a4238",
    colorTextOnPrimaryBackground: "#1c1612",
    colorInputBackground: "#dccfaf",
    colorInputText: "#1c1612",
    colorShimmer: "rgba(166, 124, 42, 0.18)",
    borderRadius: "0px",
    fontFamily: '"EB Garamond", Georgia, serif',
  },
  elements: {
    avatarBox: {
      backgroundColor: "#a67c2a",
      color: "#1c1612",
      border: "1px solid #1c1612",
    },
    userButtonAvatarBox: {
      backgroundColor: "#a67c2a",
      color: "#1c1612",
      border: "1px solid #1c1612",
    },
    userButtonAvatarImage: {
      backgroundColor: "#a67c2a",
    },
    userButtonTrigger: {
      boxShadow: "none",
      "&:focus": { boxShadow: "0 0 0 2px #c9a227" },
      "&:hover": { boxShadow: "0 0 0 1px #c9a227" },
    },
    userButtonPopoverCard: {
      backgroundColor: "#e8dcc4",
      color: "#1c1612",
      border: "1px solid rgba(28, 22, 18, 0.22)",
      borderRadius: "0px",
    },
    userButtonPopoverActionButton: {
      color: "#1c1612",
      "&:hover": { backgroundColor: "#dccfaf", color: "#1c1612" },
    },
    userButtonPopoverActionButtonText: { color: "#1c1612" },
    userButtonPopoverActionButtonIcon: { color: "#1c1612" },
    userButtonPopoverFooter: { display: "none" },
    formButtonPrimary: {
      backgroundColor: "#a67c2a",
      color: "#1c1612",
      border: "1px solid #1c1612",
      borderRadius: "0px",
      textTransform: "uppercase",
      letterSpacing: "0.14em",
      "&:hover": { backgroundColor: "#c9a227", color: "#1c1612" },
      "&:focus": { backgroundColor: "#c9a227", color: "#1c1612", boxShadow: "none" },
      "&:active": { backgroundColor: "#a67c2a", color: "#1c1612" },
    },
    formButtonReset: {
      color: "#1c1612",
      "&:hover": { color: "#7a1f2e" },
    },
    card: {
      backgroundColor: "#e8dcc4",
      color: "#1c1612",
      border: "1px solid rgba(28, 22, 18, 0.22)",
      borderRadius: "0px",
      boxShadow: "0 12px 40px rgba(28, 22, 18, 0.12)",
    },
    headerTitle: { color: "#1c1612" },
    headerSubtitle: { color: "#4a4238" },
    socialButtonsBlockButton: {
      borderColor: "rgba(28, 22, 18, 0.22)",
      color: "#1c1612",
      "&:hover": { backgroundColor: "#dccfaf", color: "#1c1612" },
    },
    socialButtonsBlockButtonText: { color: "#1c1612" },
    dividerLine: { backgroundColor: "rgba(28, 22, 18, 0.22)" },
    dividerText: { color: "#4a4238" },
    formFieldLabel: { color: "#1c1612" },
    formFieldInput: {
      backgroundColor: "#dccfaf",
      color: "#1c1612",
      borderColor: "rgba(28, 22, 18, 0.22)",
      borderRadius: "0px",
      "&:focus": { borderColor: "#a67c2a", boxShadow: "0 0 0 1px #a67c2a" },
    },
    formFieldInputShowPasswordButton: { color: "#1c1612" },
    formFieldAction: { color: "#a67c2a", "&:hover": { color: "#7a1f2e" } },
    footerAction: { color: "#4a4238" },
    footerActionText: { color: "#4a4238" },
    footerActionLink: { color: "#a67c2a", "&:hover": { color: "#7a1f2e" } },
    identityPreviewText: { color: "#1c1612" },
    identityPreviewEditButton: { color: "#a67c2a" },
    badge: {
      backgroundColor: "#a67c2a",
      color: "#1c1612",
      borderRadius: "0px",
    },
    alert: { backgroundColor: "#dccfaf", color: "#1c1612", border: "1px solid #7a1f2e" },
    alertText: { color: "#1c1612" },
    spinner: { color: "#a67c2a" },
  },
} as const;

const ebGaramond = EB_Garamond({
  variable: "--font-eb-garamond",
  subsets: ["latin"],
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  display: "swap",
});

const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Eire — Government of Ireland map",
  description: "Radial map of Irish public sector bodies (manuscript-inspired atlas)",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider appearance={clerkAppearance}>
      <html lang="en">
        <head>
          {/* Widget styles served from public/a11y/; a static <link> is the only
              mechanism that keeps it in the exported document <head>. */}
          {/* eslint-disable-next-line @next/next/no-css-tags */}
          <link rel="stylesheet" href="/a11y/a11y-menu.css" />
        </head>
        <body
          className={`${ebGaramond.variable} ${cormorant.variable} ${cinzel.variable} ${jetbrainsMono.variable} antialiased`}
        >
          <CodexNavbar />
          <div id="main-content">{children}</div>
          <AccessibilityPanel />
        </body>
      </html>
    </ClerkProvider>
  );
}
