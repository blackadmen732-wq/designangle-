// A static build: Next.js renders every page to HTML at build time (out/), the same kind of files
// Vercel serves for SONVORA today. Server features can be switched on later without changing the pages.
export default {
  output: 'export',
  trailingSlash: false,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_DEMO: process.env.DEMO === '1' ? '1' : '' },
};
