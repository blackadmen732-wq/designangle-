#!/usr/bin/env node
/*
 * A colour system from one brand colour.
 *
 *   node tools/palette.js "#8a5a1c"                 the CSS variables, light and dark, then the contrast table
 *   node tools/palette.js "#8a5a1c" --auto          also follow the visitor's prefers-color-scheme
 *   node tools/palette.js "#8a5a1c" --site          a `theme` for a website's content.js (light)
 *   node tools/palette.js "#8a5a1c" --json          everything, for another tool
 *   node tools/palette.js "#8a5a1c" --out file.css  write the CSS to a file
 *
 * What it builds, for light and for dark:
 *   a neutral ramp   --neutral-50 ... --neutral-950, tinted toward the brand's hue
 *   an accent ramp   --accent-50 ... --accent-950, the brand's hue at eleven depths
 *   the roles        --ground --surface --surface-2 --line --line-strong
 *                    --ink --ink-quiet --ink-faint
 *                    --accent --on-accent --accent-text --accent-soft --on-accent-soft
 *                    --good --warn --bad (and --focus)
 *
 * What it guarantees (it measures every pair it prints, and exits 1 if one
 * fails, which would be a bug in this file):
 *   4.5:1  --ink, --ink-quiet, --accent-text, --good, --warn, --bad on --ground, --surface and --surface-2
 *   4.5:1  --on-accent on --accent, --on-accent-soft on --accent-soft
 *   3:1    --ink-faint (large text, icons), --line-strong (a field's edge), --focus on the same three grounds
 *
 * How: the colours are worked out in OKLCH, where equal steps look equal
 * and a hue stays the same hue as it darkens. Each text role starts at a
 * pleasant depth and is moved, lightness only, until it passes on the
 * hardest ground it can sit on. --accent is the brand colour as given, so
 * the brand stays the brand; where the brand colour is too pale or too
 * dark to be read as text, --accent-text is the same hue moved until it
 * can be. A status colour (good, warn, bad) moves its hue aside when the
 * brand sits on it, so "late" is never the brand colour.
 *
 * No dependencies. tools/tokens.js runs it over a set of hard brand
 * colours as a regression test.
 */
'use strict';
const { ratio, hex: parseHex, toHex } = require('./contrast');

/* ---- sRGB <-> OKLCH (Björn Ottosson's OKLab) ---- */
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const unlin = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(v, 0) ** (1 / 2.4) - 0.055);
function toOklch(h) {
  const [r, g, b] = parseHex(h).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return { l: L, c: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 };
}
function oklchToLinear({ l, c, h }) {
  const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.7076147010 * S];
}
const inGamut = (rgb) => rgb.every((v) => v >= -0.0005 && v <= 1.0005);
/* A colour the screen cannot show loses chroma, never hue or lightness. */
function fromOklch(col) {
  let { l, c, h } = col;
  l = Math.min(1, Math.max(0, l));
  if (!inGamut(oklchToLinear({ l, c, h }))) {
    let lo = 0, hi = c;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (inGamut(oklchToLinear({ l, c: mid, h }))) lo = mid; else hi = mid; }
    c = lo;
  }
  return toHex(oklchToLinear({ l, c, h }).map((v) => unlin(Math.min(1, Math.max(0, v)))));
}

/* Move a colour's lightness, and nothing else, until it clears `need`
   against every ground in `grounds`. dir -1 darkens, +1 lightens. */
function solve(col, grounds, need, dir) {
  const ok = (l) => { const h = fromOklch({ ...col, l }); return grounds.every((g) => ratio(h, g) >= need + 0.02); };
  if (ok(col.l)) return fromOklch(col);
  for (let l = col.l; l >= 0 && l <= 1; l += dir * 0.004) if (ok(l)) return fromOklch({ ...col, l });
  return dir < 0 ? '#000000' : '#ffffff';
}

const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const LIGHTNESS = { 50: 0.985, 100: 0.962, 200: 0.922, 300: 0.868, 400: 0.74, 500: 0.62, 600: 0.52, 700: 0.42, 800: 0.32, 900: 0.24, 950: 0.17 };
/* Chroma follows a hill: palest and darkest steps hold little colour. */
const HILL = { 50: 0.12, 100: 0.22, 200: 0.42, 300: 0.66, 400: 0.9, 500: 1, 600: 1, 700: 0.9, 800: 0.74, 900: 0.56, 950: 0.42 };

const hueGap = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

function build(brandHex) {
  const brand = toHex(parseHex(brandHex));
  const b = toOklch(brand);
  const grey = b.c < 0.02;                       // a grey brand tints nothing
  const tint = grey ? 0 : Math.min(0.014, Math.max(0.006, b.c * 0.09));
  const neutral = {}, accent = {};
  for (const s of STEPS) {
    // dark neutrals carry a little more of the hue, or they read as plain black
    neutral[s] = fromOklch({ l: LIGHTNESS[s], c: tint * (s >= 700 ? 1.35 : s <= 100 ? 0.6 : 1), h: b.h });
    accent[s] = fromOklch({ l: LIGHTNESS[s], c: Math.max(b.c, grey ? 0 : 0.06) * HILL[s], h: b.h });
  }

  // Status hues step aside when the brand sits on them (rules/RULES.md, 3).
  const status = (hue) => {
    if (grey || b.c < 0.05 || hueGap(hue, b.h) >= 24) return hue;
    const away = ((hue - b.h + 540) % 360) - 180 >= 0 ? 1 : -1;
    return (b.h + away * 38 + 360) % 360;
  };
  const HUES = { good: status(152), warn: status(72), bad: status(27) };

  function scheme(dark) {
    const r = {};
    r.ground = dark ? fromOklch({ l: 0.165, c: tint * 1.3, h: b.h }) : neutral[50];
    r.surface = dark ? fromOklch({ l: 0.208, c: tint * 1.3, h: b.h }) : '#ffffff';
    r['surface-2'] = dark ? fromOklch({ l: 0.25, c: tint * 1.3, h: b.h }) : neutral[100];
    const grounds = [r.ground, r.surface, r['surface-2']];
    const dir = dark ? 1 : -1;
    r.line = dark ? fromOklch({ l: 0.3, c: tint * 1.3, h: b.h }) : neutral[200];
    r['line-strong'] = solve({ l: dark ? 0.5 : 0.66, c: tint, h: b.h }, grounds, 3, dir);
    r.ink = dark ? fromOklch({ l: 0.955, c: tint * 0.6, h: b.h }) : fromOklch({ l: 0.2, c: tint * 1.6, h: b.h });
    r['ink-quiet'] = solve({ l: dark ? 0.74 : 0.5, c: tint * 1.2, h: b.h }, grounds, 4.5, dir);
    r['ink-faint'] = solve({ l: dark ? 0.6 : 0.64, c: tint * 1.2, h: b.h }, grounds, 3, dir);
    // The accent is the brand as given. It only moves when it could not be
    // told from the ground at all (a near-white brand on white, say).
    r.accent = Math.min(...grounds.map((g) => ratio(brand, g))) >= 1.5 ? brand : solve(b, grounds, 3, dir);
    const onWhite = ratio('#ffffff', r.accent), darkInk = fromOklch({ l: 0.18, c: Math.min(b.c, 0.04), h: b.h });
    r['on-accent'] = onWhite >= 4.5 ? '#ffffff' : ratio(darkInk, r.accent) >= 4.5 ? darkInk : (onWhite >= ratio('#000000', r.accent) ? '#ffffff' : '#000000');
    r['accent-text'] = solve(b, grounds, 4.5, dir);
    r.focus = solve(b, grounds, 3, dir);
    r['accent-soft'] = dark ? fromOklch({ l: 0.3, c: Math.min(b.c, 0.07), h: b.h }) : accent[100];
    r['on-accent-soft'] = solve({ l: dark ? 0.86 : 0.4, c: Math.min(b.c, 0.12), h: b.h }, [r['accent-soft']], 4.5, dir);
    for (const k of ['good', 'warn', 'bad'])
      r[k] = solve({ l: dark ? 0.78 : 0.52, c: k === 'warn' ? 0.12 : 0.15, h: HUES[k] }, grounds, 4.5, dir);
    return r;
  }
  const light = scheme(false), dark = scheme(true);

  const table = [];
  for (const [name, r] of [['light', light], ['dark', dark]]) {
    const grounds = ['ground', 'surface', 'surface-2'];
    const row = (fg, bg, need) => { const v = ratio(r[fg], r[bg]); table.push({ scheme: name, fg, bg, ratio: v, need, pass: v >= need }); };
    for (const fg of ['ink', 'ink-quiet', 'accent-text', 'good', 'warn', 'bad']) for (const bg of grounds) row(fg, bg, 4.5);
    for (const fg of ['ink-faint', 'line-strong', 'focus']) for (const bg of grounds) row(fg, bg, 3);
    row('on-accent', 'accent', 4.5);
    row('on-accent-soft', 'accent-soft', 4.5);
  }
  return { brand, neutral, accent, light, dark, table, moved: { accentLight: light.accent !== brand, accentDark: dark.accent !== brand } };
}

function css(p, { auto } = {}) {
  const block = (r, pad) => Object.entries(r).map(([k, v]) => `${pad}--${k}: ${v};`).join('\n');
  const ramps = (pad) => [...STEPS.map((s) => `${pad}--neutral-${s}: ${p.neutral[s]};`), ...STEPS.map((s) => `${pad}--accent-${s}: ${p.accent[s]};`)].join('\n');
  let out = `/* A colour system from ${p.brand}, by tools/palette.js. Regenerate; do not edit by hand. */\n`;
  out += `:root {\n  --brand: ${p.brand};\n${ramps('  ')}\n}\n`;
  out += `:root, .theme-light {\n  color-scheme: light;\n${block(p.light, '  ')}\n}\n`;
  out += `.theme-dark {\n  color-scheme: dark;\n${block(p.dark, '  ')}\n}\n`;
  if (auto) out += `@media (prefers-color-scheme: dark) {\n  :root:not(.theme-light) {\n    color-scheme: dark;\n${block(p.dark, '    ')}\n  }\n}\n`;
  return out;
}

function report(p) {
  const lines = ['Contrast, measured (WCAG 2.1). Text roles need 4.5:1; large text, icons and edges 3:1.', ''];
  for (const name of ['light', 'dark']) {
    lines.push(`${name}`);
    const rows = p.table.filter((t) => t.scheme === name), fgs = [...new Set(rows.map((t) => t.fg))];
    for (const fg of fgs) {
      const mine = rows.filter((t) => t.fg === fg);
      lines.push(`  ${('--' + fg).padEnd(18)} ${mine.map((t) => `${t.ratio.toFixed(2).padStart(5)} on --${t.bg}`).join('  ')}   needs ${mine[0].need}  ${mine.every((t) => t.pass) ? 'pass' : 'FAIL'}`);
    }
    lines.push('');
  }
  if (p.moved.accentLight || p.moved.accentDark) lines.push(`Note: ${p.brand} could not be told from the ${p.moved.accentLight ? 'light' : 'dark'} ground, so --accent there is the same hue, moved.`);
  const bad = p.table.filter((t) => !t.pass).length;
  lines.push(bad ? `${bad} pair(s) FAIL: a bug in tools/palette.js.` : `All ${p.table.length} pairs pass.`);
  return lines.join('\n');
}

/* A website's theme (sites/<name>/content.js), from the light scheme. */
function siteTheme(p) {
  const l = p.light;
  return { bg: l.ground, ink: l.ink, muted: l['ink-quiet'], line: l.line, soft: l['surface-2'], accent: l.accent, tag: l['accent-text'], tint: p.accent[200] };
}

module.exports = { build, css, report, siteTheme, toOklch, fromOklch };

if (require.main === module) {
  const args = process.argv.slice(2);
  const brand = args.find((a) => /^#?[0-9a-f]{3}([0-9a-f]{3})?$/i.test(a));
  if (!brand) {
    console.error('Usage: node tools/palette.js "#rrggbb" [--auto] [--site] [--json] [--out file.css]');
    process.exit(2);
  }
  const p = build(brand);
  const failed = p.table.some((t) => !t.pass);
  if (args.includes('--json')) console.log(JSON.stringify({ ...p, site: siteTheme(p) }, null, 2));
  else if (args.includes('--site')) {
    console.log('  // from tools/palette.js ' + p.brand + ' --site; the fonts are yours to choose');
    console.log('  theme: ' + JSON.stringify(siteTheme(p), null, 2).replace(/\n/g, '\n  ').replace(/"(\w+)":/g, '$1:').replace(/"/g, "'") + ',');
  } else {
    const text = css(p, { auto: args.includes('--auto') });
    const i = args.indexOf('--out');
    if (i >= 0 && args[i + 1]) { require('fs').writeFileSync(args[i + 1], text + '\n/*\n' + report(p) + '\n*/\n'); console.log(`wrote ${args[i + 1]}\n`); console.log(report(p)); }
    else console.log(text + '\n/*\n' + report(p) + '\n*/');
  }
  process.exit(failed ? 1 : 0);
}
