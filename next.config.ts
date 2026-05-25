import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  trailingSlash: true,
  // Deployed under 8gi.org/policy/ireland via a Vercel rewrite in 8gi-governance.
  // All Next.js router links and _next/static asset paths are automatically
  // prefixed; public-folder files (/geodata, /a11y) are served at the root and
  // proxied by a separate rewrite in 8gi-governance.
  basePath: '/policy/ireland',
};

export default nextConfig;
