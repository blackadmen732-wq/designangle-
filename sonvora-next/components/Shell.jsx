// The page around every SONVORA screen. Each group of pages in app/(…) passes its body class and,
// where the page had one, the small script that applies the saved light or dark theme before paint.
// Those scripts change <html> before React starts, so React is told not to treat that as an error.
export default function Shell({ bodyClass, headScript, children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>{headScript ? <script dangerouslySetInnerHTML={{ __html: headScript }} /> : null}</head>
      <body className={bodyClass || undefined} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
