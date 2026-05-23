import type { Metadata } from "next";
import { Cinzel, Cormorant_Garamond, EB_Garamond, JetBrains_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { AccessibilityPanel } from "@/components/AccessibilityPanel";

// Codex parchment palette, mirrored from src/app/globals.css (--codex-* tokens).
// Mapped onto Clerk's appearance variables so the sign-in modal inherits the theme.
const clerkAppearance = {
  variables: {
    colorPrimary: "#a67c2a",
    colorBackground: "#e8dcc4",
    colorText: "#1c1612",
    colorInputBackground: "#dccfaf",
    colorInputText: "#1c1612",
    borderRadius: "0px",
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
          {children}
          <AccessibilityPanel />
        </body>
      </html>
    </ClerkProvider>
  );
}
