import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  trailingSlash: true,
  // Deployed under 8gi.org/policy/ireland via a Vercel rewrite in 8gi-governance.
  // basePath prefixes all router links; assetPrefix ensures _next/static chunks
  // are requested at /policy/ireland/_next/... so the single rewrite rule in
  // 8gi-governance covers both pages and assets.
  // Public-folder files (/geodata, /a11y) are fetched via NEXT_PUBLIC_ASSET_HOST
  // (set in Vercel to the govmapped deployment URL) to bypass the proxy entirely.
  basePath: '/policy/ireland',
  assetPrefix: '/policy/ireland',
};

export default nextConfig;
