#!/usr/bin/env node
/*
 * One set of tokens, kept that way.
 *
 * tokens/tokens.css holds the space scale, the corners, the touch sizes, the
 * motion and the type scale that the websites, the app screens and the owner
 * panel share, and the names of the colour roles they all give. This checks
 * that it is still the only place those values are set:
 *
 *   - the owner panel's copy (it ships as one file) matches the source
 *   - no stylesheet sets a shared value itself, so two values cannot drift
 *   - the app style imports the file, and every built site starts with it
 *   - every system still gives the colour roles: --ground, --surface,
 *     --ink, --ink-quiet, --line
 *   - the type scale has its seven roles, in order, at 400 and at 1440 wide,
 *     and tokens/roles.css spends every one of them
 *   - the colour system (tools/palette.js) keeps its contrast promise for a
 *     set of hard brand colours, light and dark
 *
 *   node tools/tokens.js           exit 1 if anything has drifted
 *   node tools/tokens.js --sync    rewrite the panel's copy, then check
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const TOKENS = 'tokens/tokens.css';
const APP = 'app-style/app-style.css';
const SITE = 'template/site.css';
const PANEL = 'portal/app/index.html';
const BEGIN = '/* tokens:begin. A copy of tokens/tokens.css, written by '
  + '`node tools/tokens.js --sync`. Change that file, not this block. */';
const END = '/* tokens:end */';
const ROLES = ['--ground', '--surface', '--ink', '--ink-quiet', '--line'];

const noComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const defined = (css) => [...noComments(css).matchAll(/(--[a-z0-9-]+)\s*:/gi)].map((m) => m[1]);

const source = read(TOKENS);
const start = source.indexOf(':root {');
const rule = source.slice(start, source.lastIndexOf('}') + 1);
const copy = `${BEGIN}\n${rule}\n${END}`;

if (process.argv.includes('--sync')) {
  let panel = read(PANEL);
  const a = panel.indexOf(BEGIN), b = panel.indexOf(END);
  if (a >= 0 && b > a) panel = panel.slice(0, a) + copy + panel.slice(b + END.length);
  else panel = panel.replace('<style>\n', `<style>\n${copy}\n`);
  fs.writeFileSync(path.join(ROOT, PANEL), panel);
  console.log(`  wrote the tokens into ${PANEL}`);
}

let failed = 0, ran = 0;
function check(label, problems) {
  ran++;
  if (!problems.length) { console.log(`  ok    ${label}`); return; }
  failed++;
  console.log(`  FAIL  ${label}`);
  for (const p of problems) console.log(`        ${p}`);
}

console.log('\ntokens: one source for the websites, the apps and the panel\n');

const names = defined(rule);
const tokenSet = new Set(names);
check(`${TOKENS} sets each of its ${names.length} tokens once`,
  names.filter((n, i) => names.indexOf(n) !== i).map((n) => `${n} is set twice`));

const panel = read(PANEL);
const a = panel.indexOf(BEGIN), b = panel.indexOf(END);
const panelCopy = a >= 0 && b > a ? panel.slice(a, b + END.length) : null;
check(`the owner panel carries an exact copy`,
  panelCopy === null ? [`${PANEL} has no tokens block. Run: node tools/tokens.js --sync`]
    : panelCopy !== copy ? [`${PANEL}'s copy differs from ${TOKENS}. Run: node tools/tokens.js --sync`] : []);

const panelOwn = (panel.match(/<style>([\s\S]*?)<\/style>/g) || []).join('\n')
  .split(panelCopy || '\u0000').join('');
const own = { [APP]: read(APP), [SITE]: read(SITE), [PANEL]: panelOwn };
for (const [file, css] of Object.entries(own)) {
  const clash = [...new Set(defined(css).filter((n) => tokenSet.has(n)))];
  check(`${file} leaves the shared values to the tokens`,
    clash.map((n) => `sets ${n} itself; take it from ${TOKENS}, or give the local value its own name`));
}

/* The opt-in site layouts (template/layouts/css/) and the plain tool parts
   (app-style/tool.css) take their sizes from the tokens too. Their colours
   are not in the files at all: build.js writes the roles into each page from
   the site's brand colour (tools/palette.js), and a tool screen links a
   palette file made the same way. */
const LAYOUT_CSS = 'template/layouts/css';
const more = (fs.existsSync(path.join(ROOT, LAYOUT_CSS)) ? fs.readdirSync(path.join(ROOT, LAYOUT_CSS)).filter((f) => f.endsWith('.css')).map((f) => `${LAYOUT_CSS}/${f}`) : [])
  .concat(['app-style/tool.css'].filter((f) => fs.existsSync(path.join(ROOT, f))));
check(`${more.length} more stylesheets (the opt-in layouts, the tool parts) leave the shared values to the tokens`,
  more.flatMap((f) => [...new Set(defined(read(f)).filter((n) => tokenSet.has(n)))].map((n) => `${f} sets ${n} itself; take it from ${TOKENS}`)));
{
  const dist = path.join(ROOT, 'dist');
  const pages = fs.existsSync(dist) ? fs.readdirSync(dist).map((d) => path.join(dist, d, 'index.html')).filter((f) => fs.existsSync(f)) : [];
  const optIn = pages.filter((f) => /<body class="page layout-/.test(fs.readFileSync(f, 'utf8')));
  if (optIn.length)
    check(`every built opt-in layout page carries the colour roles from its brand colour (${optIn.length} in dist/)`,
      optIn.flatMap((f) => {
        const style = (fs.readFileSync(f, 'utf8').match(/<style>(:root\{[^<]*)<\/style>/) || [])[1] || '';
        return ROLES.filter((r) => !style.includes(`${r}:`)).map((r) => `${path.relative(ROOT, f)} has no ${r}. Rebuild it: node build.js`);
      }));
}

const app = noComments(read(APP));
const firstRule = app.search(/[^\s@][^;{]*\{/);
const imp = app.indexOf('@import url("../tokens/tokens.css")');
check(`${APP} imports the tokens before its first rule`,
  imp < 0 ? ['no @import url("../tokens/tokens.css")']
    : imp > firstRule ? ['the @import comes after a rule, so browsers ignore it'] : []);

const dist = path.join(ROOT, 'dist');
const built = fs.existsSync(dist)
  ? fs.readdirSync(dist).filter((d) => fs.existsSync(path.join(dist, d, 'site.css'))) : [];
if (built.length)
  check(`every built site's stylesheet starts with the tokens (${built.length} in dist/)`,
    built.filter((d) => !fs.readFileSync(path.join(dist, d, 'site.css'), 'utf8').startsWith(source))
      .map((d) => `dist/${d}/site.css does not. Rebuild: node build.js ${d}`));

for (const [file, css] of Object.entries(own)) {
  const has = new Set(defined(css));
  check(`${file} gives the colour roles`,
    ROLES.filter((r) => !has.has(r)).map((r) => `no ${r}; set it (an alias of the local name is fine)`));
}

// The type scale: seven roles, each a size and (but for mono) a leading.
// A fluid size is clamp(min, line, max): min is the size at 400 wide, max at 1440.
{
  const body = noComments(rule);
  const value = (n) => (body.match(new RegExp(`${n}\\s*:\\s*([^;]+);`)) || [])[1];
  const TYPE = ['display', 'title', 'heading', 'body', 'small', 'label', 'mono'];
  const problems = [], at = { 400: [], 1440: [] };
  for (const r of TYPE) {
    const v = value(`--type-${r}`);
    if (!v) { problems.push(`no --type-${r}`); continue; }
    if (r !== 'mono' && !value(`--leading-${r}`)) problems.push(`no --leading-${r}`);
    if (r === 'mono') continue;
    const px = [...v.matchAll(/(-?[\d.]+)px/g)].map((m) => +m[1]);
    const lo = px[0], hi = /clamp\(/.test(v) ? px[px.length - 1] : px[0];
    if (/clamp\(/.test(v)) {
      // the middle term must be the straight line from min at 400 to max at 1440
      const m = v.match(/calc\(\s*([\d.]+)px\s*\+\s*([\d.]+)\s*\*\s*\(100vw\s*-\s*400px\)\s*\/\s*1040\s*\)/);
      if (!m) problems.push(`--type-${r}: write the fluid term as calc(MINpx + (MAX - MIN) * (100vw - 400px) / 1040)`);
      else if (+m[1] !== lo || Math.abs(+m[1] + +m[2] - hi) > 0.01) problems.push(`--type-${r}: the line runs ${m[1]}px to ${+m[1] + +m[2]}px but the clamp says ${lo}px to ${hi}px`);
    }
    at[400].push([r, lo]); at[1440].push([r, hi]);
  }
  for (const w of [400, 1440]) for (let i = 1; i < at[w].length; i++)
    if (at[w][i][1] >= at[w][i - 1][1]) problems.push(`at ${w} wide, ${at[w][i][0]} (${at[w][i][1]}px) is not smaller than ${at[w][i - 1][0]} (${at[w][i - 1][1]}px)`);
  const bodyMin = (at[400].find(([r]) => r === 'body') || [])[1];
  if (bodyMin < 16) problems.push(`body is ${bodyMin}px on a phone; under 16px an iPhone zooms fields and paragraphs strain`);
  const labelMin = (at[400].find(([r]) => r === 'label') || [])[1];
  if (labelMin < 12) problems.push(`label is ${labelMin}px; nothing meant to be read goes under 12px`);
  check(`the type scale has its ${TYPE.length} roles, in order at 400 and 1440 wide`, problems);

  const ROLES_CSS = 'tokens/roles.css';
  const roles = fs.existsSync(path.join(ROOT, ROLES_CSS)) ? noComments(read(ROLES_CSS)) : null;
  check(`${ROLES_CSS} spends every type role and sets no size of its own`,
    roles === null ? [`${ROLES_CSS} is missing`] : [
      ...TYPE.filter((r) => !new RegExp(`\\.type-${r}\\b[^{]*\\{[^}]*var\\(--type-${r}\\)`).test(roles)).map((r) => `.type-${r} does not use var(--type-${r})`),
      ...[...roles.matchAll(/font-size\s*:\s*([^;}]+)/g)].filter((m) => !/^var\(--type-/.test(m[1].trim())).map((m) => `font-size: ${m[1].trim()} is not a type token`),
      ...defined(roles).filter((n) => tokenSet.has(n)).map((n) => `sets ${n} itself`)]);
}

// The colour system: one brand colour in, every text role readable out.
// Hard cases on purpose: a yellow, white, black, a grey, a neon, and the
// accents of the example sites.
{
  const { build } = require('./palette');
  const HARD = ['#ffe600', '#ffffff', '#000000', '#808080', '#00ff88', '#7c3aed', '#ff7a00', '#f5f0e6',
    '#db2235', '#0b63ce', '#8a5a1c', '#1f6b45', '#e8b4b8', '#0a0a23'];
  const problems = [];
  let pairs = 0;
  for (const c of HARD) {
    const p = build(c);
    pairs += p.table.length;
    for (const t of p.table.filter((x) => !x.pass)) problems.push(`${c} ${t.scheme}: --${t.fg} on --${t.bg} is ${t.ratio.toFixed(2)}:1, needs ${t.need}:1`);
    for (const s of ['light', 'dark']) for (const r of ROLES) if (!p[s][r.slice(2)]) problems.push(`${c} ${s}: no ${r}`);
  }
  check(`tools/palette.js keeps its contrast promise (${HARD.length} brand colours, light and dark, ${pairs} pairs)`, problems);
}

console.log(`\n${ran - failed}/${ran} checks passed.`
  + (failed ? `  ${failed} FAILED\n` : '  One set of tokens.\n'));
process.exit(failed ? 1 : 0);
