'use client';
import { useEffect } from 'react';

// The site's own scripts (config, catalog, player, menu, studio…), started once React has taken over the
// page so they never change markup React is still reading. async=false keeps them running in the order
// listed, exactly as the old pages ran them at the end of <body>, while they still download in parallel.
export default function PageScripts({ srcs }) {
  useEffect(() => {
    if (window.__sonvoraScripts) return; // React may run effects twice in development
    window.__sonvoraScripts = true;
    const list = [...srcs];
    if (process.env.NEXT_PUBLIC_DEMO === '1') {
      // preview builds only: made-up songs and a banner saying so (sonvora/demo/demo.js)
      const at = list.indexOf('/config.js');
      list.splice(at + 1, 0, '/demo.js');
    }
    for (const src of list) {
      const s = document.createElement('script');
      s.src = src;
      s.async = false;
      document.body.appendChild(s);
    }
  }, [srcs]);
  return null;
}
