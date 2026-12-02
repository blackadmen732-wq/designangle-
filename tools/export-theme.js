#!/usr/bin/env node
/*
 * A site's look as a theme for a component library.
 *
 * Design Angle draws its own websites and does not ship a component library.
 * When the job is a React app or a plain HTML page built on one, this turns a
 * site's theme (colours, fonts) and the shared corners and touch size into
 * that library's own theme, so its components come out in the client's look:
 *
 *   node tools/export-theme.js shadcn [site]     shadcn/ui (React, Tailwind v4)
 *   node tools/export-theme.js daisyui [site]    daisyUI 5 (any HTML, Tailwind v4)
 *   ... --out path/to/file.css                   write it instead of printing it
 *
 * With no site, the kit's default theme. The variable names are the
 * libraries' own, read from their source on 2 December 2026: shadcn/ui
 * apps/v4/registry/themes.ts and globals.css (github.com/shadcn-ui/ui,
 * c1ead5c), daisyUI 5.8.3 theme/light.css. Both MIT.
 *
 * Every text-on-ground pair the theme defines is checked before anything is
 * written: a foreground is picked or darkened until it passes 4.5:1, and if
 * one still cannot, the export stops and says which. A theme that hands a
 * library unreadable button text is worse than no theme.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { DEFAULT_THEME, themeOf, ratio, textSafe } = require('../build.js');

const ROOT = path.join(__dirname, '..');
const tokens = Object.fromEntries([...fs.readFileSync(path.join(ROOT, 'tokens', 'tokens.css'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)].map((m) => [m[1], m[2].trim()]));

/* The kit has no error colour of its own: a form error is said in words.
   Libraries need one, so this red, darkened in its own hue to 4.5:1 on the
   site's ground. It is the kit's choice, not the client's. */
const RED = '#d92d20';
const WHITE = '#ffffff';

/* The one of two inks that reads better on a fill. */
const onFill = (fill, a, b) => (ratio(fill, a) >= ratio(fill, b) ? a : b);

function roles(site, name) {
  const t = site ? themeOf(site, `sites/${name}/content.js`) : Object.assign({}, DEFAULT_THEME);
  const r = {
    ground: t.bg, ink: t.ink, surface: t.soft, line: t.line, tint: t.tint,
    accent: t.accent, tag: t.tag,
    display: t.display, body: t.body, fontsUrl: t.fontsUrl
  };
  /* The brand colour, darkened in its own hue only if it has to be, so it
     reads as small text too: both libraries write links and ghost buttons
     in their primary colour, not only fill buttons with it. */
  r.accentText = textSafe(r.accent, r.ground);
  r.primary = r.accentText;
  r.onAccent = onFill(r.primary, WHITE, r.ink);
  r.quiet = textSafe(t.muted, r.surface);                  // secondary text, readable on the tinted surface too
  r.danger = textSafe(RED, r.ground);
  r.onDanger = onFill(r.danger, WHITE, r.ink);
  r.onInk = onFill(r.ink, r.ground, WHITE);
  return r;
}

/* Every pair a library will draw text with, as [what, ink, ground]. */
function pairs(r) {
  return [
    ['text on the page', r.ink, r.ground],
    ['text on the tinted surface', r.ink, r.surface],
    ['secondary text on the page', r.quiet, r.ground],
    ['secondary text on the tinted surface', r.quiet, r.surface],
    ['text on the brand colour', r.onAccent, r.primary],
    ['brand colour as small text (links)', r.primary, r.ground],
    ['text on the tint', r.ink, r.tint],
    ['text on the error colour', r.onDanger, r.danger],
    ['white on the error colour (shadcn\'s destructive button is always white text)', WHITE, r.danger],
    ['error colour as small text', r.danger, r.ground],
    ['text on the ink', r.onInk, r.ink]
  ];
}

function guard(r, label) {
  const bad = pairs(r).filter(([, a, b]) => ratio(a, b) < 4.5);
  if (bad.length) throw new Error(`${label}: cannot make a readable theme.\n`
    + bad.map(([w, a, b]) => `  ${w}: ${a} on ${b} is ${ratio(a, b).toFixed(2)}:1, needs 4.5:1`).join('\n'));
}

const header = (lib, label, r) => `/* ${lib} theme for ${label}, written by \`node tools/export-theme.js\`.
   Colours and fonts from the site's theme, corners and touch size from
   tokens/tokens.css. Every text colour here passes 4.5:1 on its ground.${r.fontsUrl ? `
   Load the fonts: <link rel="stylesheet" href="${r.fontsUrl}">` : ''} */\n`;

function shadcn(r, label) {
  const v = {
    background: r.ground, foreground: r.ink,
    card: r.ground, 'card-foreground': r.ink,
    popover: r.ground, 'popover-foreground': r.ink,
    primary: r.primary, 'primary-foreground': r.onAccent,
    secondary: r.surface, 'secondary-foreground': r.ink,
    muted: r.surface, 'muted-foreground': r.quiet,
    accent: r.tint, 'accent-foreground': r.ink,
    destructive: r.danger, 'destructive-foreground': r.onDanger,
    border: r.line, input: r.line, ring: r.accentText,
    /* Charts: five steps of the brand colour, from full strength toward the
       ink and toward the page, so one series or a ranked set reads as the
       brand. Unrelated series need distinct hues a brand does not supply:
       choose those for the chart (the dataviz method), not from here. */
    'chart-1': r.accent,
    'chart-2': `color-mix(in oklab, ${r.accent} 70%, ${r.ink})`,
    'chart-3': `color-mix(in oklab, ${r.accent} 45%, ${r.ink})`,
    'chart-4': `color-mix(in oklab, ${r.accent} 60%, ${r.ground})`,
    'chart-5': `color-mix(in oklab, ${r.accent} 35%, ${r.ground})`,
    radius: tokens['--radius-m'],
    sidebar: r.surface, 'sidebar-foreground': r.ink,
    'sidebar-primary': r.primary, 'sidebar-primary-foreground': r.onAccent,
    'sidebar-accent': r.tint, 'sidebar-accent-foreground': r.ink,
    'sidebar-border': r.line, 'sidebar-ring': r.accentText,
    'font-sans': r.body, 'font-heading': r.display
  };
  const colour = Object.keys(v).filter((k) => !/^(radius|font-)/.test(k));
  return header('shadcn/ui', label, r)
    + `:root {\n${Object.entries(v).map(([k, x]) => `  --${k}: ${x};`).join('\n')}\n}\n\n`
    + `@theme inline {\n`
    + `  --font-sans: var(--font-sans);\n  --font-heading: var(--font-heading);\n`
    + `  --radius-sm: calc(var(--radius) * 0.6);\n  --radius-md: calc(var(--radius) * 0.8);\n  --radius-lg: var(--radius);\n`
    + `  --radius-xl: calc(var(--radius) * 1.4);\n  --radius-2xl: calc(var(--radius) * 1.8);\n`
    + colour.map((k) => `  --color-${k}: var(--${k});`).join('\n') + '\n}\n\n'
    /* shadcn's own base layer: without it Tailwind v4 draws every border in
       the text colour, and a card's hairline came out near-black. */
    + `@layer base {\n  * { @apply border-border outline-ring/50; }\n  body { @apply bg-background text-foreground font-sans; }\n`
    + `  h1, h2, h3 { font-family: var(--font-heading); }\n}\n`;
}

function daisyui(r, label, slug) {
  const px = (v) => parseFloat(v);
  const v = {
    'color-base-100': r.ground, 'color-base-200': r.surface, 'color-base-300': r.line, 'color-base-content': r.ink,
    'color-primary': r.primary, 'color-primary-content': r.onAccent,
    'color-secondary': r.surface, 'color-secondary-content': r.ink,
    'color-accent': r.tint, 'color-accent-content': r.ink,
    'color-neutral': r.ink, 'color-neutral-content': r.onInk,
    /* info, success and warning: daisyUI 5.8.3's light theme, unchanged.
       error: the same red as shadcn's destructive. */
    'color-info': 'oklch(74% 0.16 232.661)', 'color-info-content': 'oklch(29% 0.066 243.157)',
    'color-success': 'oklch(76% 0.177 163.223)', 'color-success-content': 'oklch(37% 0.077 168.94)',
    'color-warning': 'oklch(82% 0.189 84.429)', 'color-warning-content': 'oklch(41% 0.112 45.904)',
    'color-error': r.danger, 'color-error-content': r.onDanger,
    'radius-selector': tokens['--radius-s'],   // checkboxes, toggles, badges
    'radius-field': tokens['--radius-m'],      // buttons, inputs, selects
    'radius-box': tokens['--radius-xl'],       // cards, modals, alerts
    'size-selector': '0.25rem',
    /* daisyUI makes a field 10 x --size-field tall: 4.4px gives the kit's
       44px touch target (--tap). */
    'size-field': `${px(tokens['--tap']) / 10}px`,
    border: '1px', depth: '0', noise: '0'
  };
  return header('daisyUI 5', label, r)
    + `@plugin "daisyui/theme" {\n  name: "${slug}";\n  default: true;\n  prefersdark: false;\n  color-scheme: light;\n`
    + Object.entries(v).map(([k, x]) => `  --${k}: ${x};`).join('\n') + '\n}\n'
    + `\n/* The site's fonts, for daisyUI's components and the page. */\n`
    + `:root { --font-display: ${r.display}; --font-body: ${r.body}; }\nbody { font-family: var(--font-body); }\n`
    + `h1, h2, h3 { font-family: var(--font-display); }\n`;
}

const FORMATS = { shadcn, daisyui };

/* `given` is a content.js object already in hand (tests use it), in place of
   reading sites/<siteName>/content.js. */
function exportTheme(format, siteName, given) {
  if (!FORMATS[format]) throw new Error(`no format "${format}"; use ${Object.keys(FORMATS).join(' or ')}`);
  let site = given || null;
  if (siteName && !site) {
    const p = path.join(ROOT, 'sites', siteName, 'content.js');
    if (!fs.existsSync(p)) throw new Error(`no site "${siteName}" in sites/`);
    site = require(p);
  }
  const label = siteName ? `sites/${siteName}` : 'the default theme';
  const r = roles(site, siteName);
  guard(r, label);
  return { css: FORMATS[format](r, label, siteName || 'design-angle'), roles: r, pairs: pairs(r) };
}

module.exports = { exportTheme, FORMATS };

if (require.main === module) {
  const args = process.argv.slice(2);
  const oi = args.indexOf('--out');
  const out = oi >= 0 ? args.splice(oi, 2)[1] : null;
  const [format, siteName] = args;
  try {
    const { css } = exportTheme(format, siteName);
    if (out) { fs.writeFileSync(out, css); console.error(`wrote ${out}`); } else process.stdout.write(css);
  } catch (e) { console.error(`\nExport failed.\n  ${e.message}\n`); process.exit(1); }
}
