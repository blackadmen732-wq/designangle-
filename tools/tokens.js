#!/usr/bin/env node
/*
 * One set of tokens, kept that way.
 *
 * tokens/tokens.css holds the space scale, the corners, the touch sizes and
 * the motion that the websites, the app screens and the owner panel share,
 * and the names of the colour roles they all give. This checks that it is
 * still the only place those values are set:
 *
 *   - the owner panel's copy (it ships as one file) matches the source
 *   - DESIGN.md's generated colour, spacing, corner and motion blocks match
 *     the source and build.js's default theme, and its fonts are the defaults
 *   - tokens/motion.json matches the source, and each spring is still the
 *     curve its damping and response make (app-style/tools/spring.js)
 *   - no stylesheet sets a shared value itself, so two values cannot drift
 *   - the app style imports the file, and every built site starts with it
 *   - every system still gives the colour roles: --ground, --surface,
 *     --ink, --ink-quiet, --line
 *
 *   node tools/tokens.js           exit 1 if anything has drifted
 *   node tools/tokens.js --sync    rewrite the panel's copy, DESIGN.md's
 *                                  generated blocks and tokens/motion.json,
 *                                  then check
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

/* DESIGN.md carries the same values as YAML, in the format any AI coding tool
   reads (github.com/google-labs-code/design.md). Four of its blocks are
   written from the sources below and never by hand; each opens with GEN. */
const DESIGN = 'DESIGN.md';
const GEN = '# Written by `node tools/tokens.js --sync`. Change tokens/tokens.css or build.js, not this block.';
const { DEFAULT_THEME } = require('../build.js');

function designBlocks() {
  const value = {};
  for (const m of noComments(rule).matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) value[m[1]] = m[2].trim();
  const resolve = (v) => { const r = /^var\((--[a-z0-9-]+)\)$/.exec(v); return r ? resolve(value[r[1]]) : v; };
  const q = JSON.stringify;
  const t = DEFAULT_THEME;
  const colors = {
    primary: t.accent,     // --accent: the one colour that means "act here"
    ground: t.bg, surface: t.soft, ink: t.ink, 'ink-quiet': t.muted, line: t.line,
    tint: t.tint, tag: t.tag, 'on-primary': '#ffffff'
  };
  const spacing = {};
  for (const k of Object.keys(value)) { const m = /^--space-(\d+)$/.exec(k); if (m) spacing[m[1]] = value[k]; }
  for (const k of ['gutter', 'tap', 'control']) spacing[k] = value[`--${k}`];
  const rounded = {};
  for (const k of Object.keys(value)) { const m = /^--radius-(.+)$/.exec(k); if (m) rounded[m[1]] = value[k]; }
  /* Each motion token is a duration from tokens.css paired with the curve
     that file's comments give it: productive on --ease-out, expressive and
     travelling on a spring. */
  const pairs = {
    press: ['--t-press', '--ease-out'], quick: ['--t-quick', '--ease-out'], enter: ['--t-enter', '--ease-out'],
    button: ['--t-button', '--ease-productive'], tooltip: ['--t-tooltip', '--ease-productive'],
    dropdown: ['--t-dropdown', '--ease-productive'], toast: ['--t-toast', '--ease-productive'],
    modal: ['--t-modal', '--ease-productive'], page: ['--t-page', '--ease-productive']
  };
  /* The springs (--spring, --spring-sheet, and --ease-expressive, which is
     --spring) are CSS linear() curves. The design.md format accepts only
     keywords, steps() and cubic-bezier() as a timingFunction, and its linter
     rejects linear(...), so DESIGN.md names the springs in prose instead. */
  const missing = [...Object.values(pairs).flat(), '--spring', '--spring-sheet', '--t-spring', '--t-sheet',
    '--t-expand', '--t-reveal', '--ease-expressive'].filter((n) => !(n in value));
  if (missing.length) throw new Error(`${TOKENS} no longer sets ${missing.join(', ')}; update the pairs in tools/tokens.js`);
  const easing = /^(linear|ease|ease-in|ease-out|ease-in-out|steps\(.+\)|cubic-bezier\(.+\))$/;
  const odd = Object.entries(pairs).filter(([, [, e]]) => !easing.test(resolve(value[e])));
  if (odd.length) throw new Error(`motion ${odd.map(([k]) => k).join(', ')} resolve to a curve the design.md format rejects; move them to the springs in DESIGN.md's prose`);
  const flat = (key, obj) => `${key}:\n` + Object.entries(obj).map(([k, v]) => `  ${q(k)}: ${q(v)}`).join('\n');
  return {
    colors: flat('colors', colors),
    spacing: flat('spacing', spacing),
    rounded: flat('rounded', rounded),
    motion: 'motion:\n' + Object.entries(pairs).map(([k, [d, e]]) =>
      `  ${q(k)}:\n    duration: ${q(resolve(value[d]))}\n    timingFunction: ${q(resolve(value[e]))}`).join('\n')
  };
}
const BLOCK = /```yaml\n# Written by `node tools\/tokens\.js --sync`[^\n]*\n([a-z]+):[\s\S]*?```/g;
const writeBlocks = (md, blocks) => md.replace(BLOCK, (all, key) => blocks[key] ? '```yaml\n' + GEN + '\n' + blocks[key] + '\n```' : all);

/* tokens/motion.json: the motion as numbers, for code that animates in
   JavaScript (Motion for React, GSAP, element.animate()), so it moves with
   the same timing and the same springs as the CSS. The springs are given by
   Apple's two numbers; the check below remakes each one with
   app-style/tools/spring.js and fails if tokens.css no longer holds that
   curve and duration. */
const MOTION = 'tokens/motion.json';
const SPRINGS = {
  spring: { damping: 1, response: 0.3, duration: '--t-spring', use: 'moves: a screen pushed in, a shared element, a bar filling' },
  'spring-sheet': { damping: 0.8, response: 0.3, duration: '--t-sheet', use: 'sheets: a little overshoot, as a thrown sheet has' }
};
const { spring: makeSpring } = require('../app-style/tools/spring.js');
const tokenValues = () => Object.fromEntries([...noComments(rule).matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)].map((m) => [m[1], m[2].trim()]));
function motionJson() {
  const value = tokenValues();
  const resolve = (v) => { const r = /^var\((--[a-z0-9-]+)\)$/.exec(v); return r ? resolve(value[r[1]]) : v; };
  const durations = {}, easings = {}, springs = {};
  for (const [k, v] of Object.entries(value)) {
    const t = /^--t-(.+)$/.exec(k); if (t) durations[t[1]] = parseFloat(v);
    const e = /^--(ease-.+)$/.exec(k), bez = /^cubic-bezier\(([^)]+)\)$/.exec(resolve(v));
    if (e && bez) easings[e[1]] = bez[1].split(',').map(Number);
  }
  for (const [name, sp] of Object.entries(SPRINGS)) {
    const w = (2 * Math.PI) / sp.response, round = (n) => +n.toFixed(2);
    springs[name] = {
      use: sp.use, damping: sp.damping, response: sp.response, durationMs: parseFloat(value[sp.duration]),
      css: value[`--${name}`],
      motion: { type: 'spring', stiffness: round(w * w), damping: round(2 * sp.damping * w), mass: 1 },
      swiftui: `.spring(response: ${sp.response}, dampingFraction: ${sp.damping})`
    };
  }
  return JSON.stringify({
    about: 'Written by `node tools/tokens.js --sync` from tokens/tokens.css. Do not edit. Durations are ms; easings are cubic-bezier control points; each spring gives Apple\'s damping and response, the CSS linear() curve with its duration, the same spring for Motion (motion.dev) as stiffness, damping and mass, and for SwiftUI.',
    durations, easings, springs
  }, null, 2) + '\n';
}

if (process.argv.includes('--sync')) {
  fs.writeFileSync(path.join(ROOT, MOTION), motionJson());
  console.log(`  wrote ${MOTION}`);
  const md = read(DESIGN);
  fs.writeFileSync(path.join(ROOT, DESIGN), writeBlocks(md, designBlocks()));
  console.log(`  wrote the generated blocks in ${DESIGN}`);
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

const springProblems = [];
const tv = tokenValues();
for (const [name, sp] of Object.entries(SPRINGS)) {
  const made = makeSpring(sp.damping, sp.response);
  if (tv[`--${name}`] !== made.css) springProblems.push(`--${name} is not the curve of damping ${sp.damping}, response ${sp.response}. Remake it: node app-style/tools/spring.js ${sp.damping} ${sp.response}`);
  if (parseFloat(tv[sp.duration]) !== made.ms) springProblems.push(`${sp.duration} is ${tv[sp.duration]}; that spring takes ${made.ms}ms`);
}
check(`the springs in ${TOKENS} are the ones their damping and response make`, springProblems);
const motionFile = fs.existsSync(path.join(ROOT, MOTION)) ? read(MOTION) : null;
check(`${MOTION} carries the same motion, for JavaScript`,
  motionFile === null ? [`no ${MOTION}. Run: node tools/tokens.js --sync`]
    : motionFile !== motionJson() ? [`${MOTION} differs from ${TOKENS}. Run: node tools/tokens.js --sync`] : []);

const md = read(DESIGN);
const blocks = designBlocks();
const found = [...md.matchAll(BLOCK)].map((m) => m[1]);
check(`${DESIGN} carries the same values, in the design.md format`, [
  ...Object.keys(blocks).filter((k) => !found.includes(k)).map((k) => `no generated \`${k}\` block. Add one opening with the GEN line, then: node tools/tokens.js --sync`),
  ...(writeBlocks(md, blocks) !== md ? [`its generated blocks differ from ${TOKENS} and build.js. Run: node tools/tokens.js --sync`] : [])
]);
const family = (stack) => stack.split(',')[0].trim().replace(/^["']|["']$/g, '');
const typeFamilies = [...md.matchAll(/^\s+fontFamily:\s*"?([^"\n]+)"?\s*$/gm)].map((m) => m[1].trim());
const themeFamilies = [family(DEFAULT_THEME.display), family(DEFAULT_THEME.body)];
check(`${DESIGN}'s typography names the default fonts in build.js`,
  !typeFamilies.length ? ['no fontFamily in the typography block']
    : typeFamilies.filter((f) => !themeFamilies.includes(f))
      .map((f) => `fontFamily "${f}" is not ${themeFamilies.join(' or ')}, the defaults in build.js`));

const panelOwn = (panel.match(/<style>([\s\S]*?)<\/style>/g) || []).join('\n')
  .split(panelCopy || '\u0000').join('');
const own = { [APP]: read(APP), [SITE]: read(SITE), [PANEL]: panelOwn };
for (const [file, css] of Object.entries(own)) {
  const clash = [...new Set(defined(css).filter((n) => tokenSet.has(n)))];
  check(`${file} leaves the shared values to the tokens`,
    clash.map((n) => `sets ${n} itself; take it from ${TOKENS}, or give the local value its own name`));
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

console.log(`\n${ran - failed}/${ran} checks passed.`
  + (failed ? `  ${failed} FAILED\n` : '  One set of tokens.\n'));
process.exit(failed ? 1 : 0);
