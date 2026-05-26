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

  // Redirect old root-level URLs (governmentmapped legacy paths) to the canonical
  // 8gi.org/policy/ireland location. basePath: false makes the source path match
  // requests at the root, not under /policy/ireland — so internal links within
  // the app are unaffected.
  async redirects() {
    const NEW_BASE = 'https://www.8gi.org/policy/ireland';
    return [
      { source: '/', destination: NEW_BASE, permanent: true, basePath: false },
      { source: '/projects', destination: `${NEW_BASE}/projects`, permanent: true, basePath: false },
      { source: '/projects/:slug', destination: `${NEW_BASE}/projects/:slug`, permanent: true, basePath: false },
      { source: '/ask', destination: `${NEW_BASE}/ask`, permanent: true, basePath: false },
      { source: '/accountability', destination: `${NEW_BASE}/accountability`, permanent: true, basePath: false },
      { source: '/accountability/:path*', destination: `${NEW_BASE}/accountability/:path*`, permanent: true, basePath: false },
    ];
  },
};

export default nextConfig;
