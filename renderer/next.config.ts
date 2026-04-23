import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export for Electron production build
  output: process.env.ELECTRON_BUILD === '1' ? 'export' : undefined,
  // Disable image optimization (not needed for static export)
  images: { unoptimized: true },
  // Trailing slash required for static file serving in Electron
  trailingSlash: process.env.ELECTRON_BUILD === '1',
};

export default nextConfig;
