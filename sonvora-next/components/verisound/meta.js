// Page metadata shared by the VERISOUND pages.
export function meta(title, description, path = '') {
  const url = 'https://sonvoramusic.com/technology/verisound' + path;
  return {
    title: title ? `${title} · VERISOUND · SONVORA` : 'VERISOUND · SONVORA Technology',
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', siteName: 'SONVORA', url, title: title ? `${title} · VERISOUND` : 'VERISOUND', description,
      images: [{ url: 'https://sonvoramusic.com/brand/og.png', width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image' },
    icons: { icon: [{ url: '/brand/mark.svg', type: 'image/svg+xml' }] },
  };
}
export const viewport = { themeColor: '#08090c' };
