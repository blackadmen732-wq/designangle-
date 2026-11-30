/*
 * One way to start the browser, for every tool that looks at a page.
 *
 *   const { launch } = require('./browser');
 *   const browser = await launch({ args: [...] });
 *
 * Where the browser comes from, in order:
 *   1. CHROME_PATH, when it names a file that exists: any Chromium or Chrome.
 *   2. Playwright's own Chromium (PLAYWRIGHT_BROWSERS_PATH, or its cache).
 *   3. A Chromium or Chrome already on the machine (the usual places).
 * It never downloads one. If none is found it says what to set, and the
 * tool exits 2 ("could not run"), which is not the same as a failed check.
 *
 * Playwright itself is found the normal way first, then in the global
 * node_modules (npm root -g), so a sandbox with a global install and no
 * local node_modules still works.
 */
const fs = require('fs');
const path = require('path');

function playwright() {
  try { return require('playwright'); } catch {}
  const roots = (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean);
  try { roots.push(require('child_process').execFileSync('npm', ['root', '-g'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()); } catch {}
  for (const r of roots) { try { return require(path.join(r, 'playwright')); } catch {} }
  console.error('This needs Playwright:  npm i -D playwright  (a global install is found too).\nIt does not need to download a browser: set CHROME_PATH to any Chromium or Chrome.');
  process.exit(2);
}

const USUAL = [
  '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
  '/opt/pw-browsers/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];

async function launch(opts = {}) {
  const { chromium } = playwright();
  const tries = [];
  const env = process.env.CHROME_PATH;
  if (env && fs.existsSync(env)) tries.push({ ...opts, executablePath: env });
  else if (env) console.error(`CHROME_PATH is set to ${env}, which does not exist; trying Playwright's own browser.`);
  tries.push(opts);
  for (const p of USUAL) if (p !== env && fs.existsSync(p)) tries.push({ ...opts, executablePath: p });
  let last;
  for (const t of tries) {
    try { return await chromium.launch(t); } catch (e) { last = e; }
  }
  console.error('No browser could be started. Set CHROME_PATH to a Chromium or Chrome binary, or run: npx playwright install chromium\n  (' + String(last && last.message).split('\n')[0].slice(0, 160) + ')');
  process.exit(2);
}

module.exports = { launch, playwright };
