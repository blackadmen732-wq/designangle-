#!/usr/bin/env node
/*
 * The themes tools/export-theme.js writes for shadcn/ui and daisyUI.
 *
 *   node tools/test-export.js      exit 1 if any check fails
 *
 * For every site and both libraries: the export succeeds, it sets every
 * variable the library's components read (the lists below are the
 * libraries' own, from their source), and every text colour passes 4.5:1 on
 * its ground. And a theme that cannot be made readable is refused, not
 * written. Nothing is written to disk.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { exportTheme } = require('./export-theme.js');
const { ratio } = require('../build.js');

/* shadcn/ui apps/v4/registry/themes.ts (the neutral theme's light keys),
   plus destructive-foreground, which its globals.css maps. */
const SHADCN = ['background', 'foreground', 'card', 'card-foreground', 'popover', 'popover-foreground',
  'primary', 'primary-foreground', 'secondary', 'secondary-foreground', 'muted', 'muted-foreground',
  'accent', 'accent-foreground', 'destructive', 'destructive-foreground', 'border', 'input', 'ring',
  'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'radius', 'sidebar', 'sidebar-foreground',
  'sidebar-primary', 'sidebar-primary-foreground', 'sidebar-accent', 'sidebar-accent-foreground',
  'sidebar-border', 'sidebar-ring'];
/* daisyUI 5.8.3 theme/light.css. */
const DAISY = ['color-base-100', 'color-base-200', 'color-base-300', 'color-base-content',
  'color-primary', 'color-primary-content', 'color-secondary', 'color-secondary-content',
  'color-accent', 'color-accent-content', 'color-neutral', 'color-neutral-content',
  'color-info', 'color-info-content', 'color-success', 'color-success-content',
  'color-warning', 'color-warning-content', 'color-error', 'color-error-content',
  'radius-selector', 'radius-field', 'radius-box', 'size-selector', 'size-field', 'border', 'depth', 'noise'];

let failed = 0, ran = 0;
function check(label, problems) {
  ran++;
  if (!problems.length) { console.log(`  ok    ${label}`); return; }
  failed++;
  console.log(`  FAIL  ${label}`);
  for (const p of problems) console.log(`        ${p}`);
}

console.log('\nexport: a site\'s look as a shadcn/ui or daisyUI theme\n');

const ROOT = path.join(__dirname, '..');
const sites = fs.readdirSync(path.join(ROOT, 'sites')).filter((n) => fs.existsSync(path.join(ROOT, 'sites', n, 'content.js')));
for (const site of [undefined, ...sites]) {
  for (const [format, names] of [['shadcn', SHADCN], ['daisyui', DAISY]]) {
    const label = `${format} for ${site || 'the default theme'}`;
    let out = null, err = null;
    try { out = exportTheme(format, site); } catch (e) { err = e.message; }
    if (!out) { check(label, [err]); continue; }
    const set = new Set([...out.css.matchAll(/--([a-z0-9-]+)\s*:/g)].map((m) => m[1]));
    check(label, [
      ...names.filter((n) => !set.has(n)).map((n) => `does not set --${n}, which the library's components read`),
      ...out.pairs.filter(([, a, b]) => ratio(a, b) < 4.5).map(([w, a, b]) => `${w}: ${a} on ${b} is ${ratio(a, b).toFixed(2)}:1`),
      ...(format === 'daisyui' && !/--size-field: 4\.4px/.test(out.css) ? ['buttons and inputs are not 44px tall (--size-field 4.4px)'] : [])
    ]);
  }
}

/* A theme nobody could read: ink the colour of the page. */
let msg = null;
try { exportTheme('shadcn', 'unreadable', { theme: { bg: '#ffffff', ink: '#f4f4f4' } }); } catch (e) { msg = e.message; }
check('an unreadable theme is refused, and says which pair fails',
  msg && /text on the page: #f4f4f4 on #ffffff/.test(msg) ? [] : [`message was: ${msg}`]);

console.log(`\n${ran - failed}/${ran} checks passed.` + (failed ? `  ${failed} FAILED\n` : '  Every theme is readable.\n'));
process.exit(failed ? 1 : 0);
