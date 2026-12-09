import type { NextConfig } from 'next';

/**
 * Static export (`out/`), served by the `shinoda-design-system` Cloudflare
 * Worker as plain assets. See docs/hosting.md.
 *
 * Response headers (noindex, referrer, nosniff, caching) live in
 * `public/_headers`: `headers()` here does nothing under `output: 'export'`.
 */
const nextConfig: NextConfig = {
  output: 'export',
};

export default nextConfig;
