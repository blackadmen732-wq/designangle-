#!/usr/bin/env node
/*
 * Photograph pages so they can be looked at and rated: the first screen,
 * and further screens down the page, at each size asked for.
 *
 *   node tools/shots.js dist/hvac app-style/examples/tally-home
 *   node tools/shots.js dist/hvac --sizes 1440x900,400x860 --screens 4
 *   node tools/shots.js page.html --out docs/research/quality-audit/before --jpeg
 *
 *   --sizes    width x height, comma separated      (default 1440x900,400x860;
 *              a page marked <meta name="platform" content="desktop"> skips
 *              sizes narrower than 1000; one marked content="phone" is
 *              photographed as a phone, never stretched to a wide size)
 *   --screens  how many screens down the page       (default 1: the first)
 *   --out      folder for the pictures              (default .check/shots)
 *   --jpeg     small JPEGs, to keep in the repo as evidence
 *   --reduced  with reduced motion, so entrances have finished
 *
 * It measures nothing and passes nothing. tools/check.js finds breakage;
 * this is for the step no check can do: open the picture and judge it
 * (the report this was written for: docs/research/QUALITY-AUDIT.md).
 */
const fs = require('fs');
const path = require('path');
const { launch } = require('./browser');
const { mirror } = require('./cdn');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const VALUE = ['--sizes', '--screens', '--out'];
const opt = (f, d) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : d; };
const pages = args.filter((a, i) => !a.startsWith('--') && !VALUE.includes(args[i - 1]));
if (!pages.length) { console.error('Usage: node tools/shots.js <page.html | folder | url>... [--sizes 1440x900,400x860] [--screens n] [--out dir] [--jpeg] [--reduced]'); process.exit(2); }
const sizes = opt('--sizes', '1440x900,400x860').split(',').map((s) => { const [w, h] = s.split('x').map(Number); return { width: w, height: h }; });
const screens = Math.max(1, +opt('--screens', 1));
const OUT = path.resolve(process.cwd(), opt('--out', path.join(ROOT, '.check', 'shots')));
const jpeg = args.includes('--jpeg');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await launch();
  for (const target of pages) {
    const isUrl = /^https?:\/\//.test(target);
    let file = isUrl ? target : path.resolve(process.cwd(), target);
    if (!isUrl && fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!isUrl && !fs.existsSync(file)) { console.error('Not found: ' + target); process.exitCode = 2; continue; }
    const slug = (isUrl ? target.replace(/^https?:\/\//, '') : path.relative(ROOT, file)).replace(/[\/\\]index\.html$/, '').replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '');
    for (const size of sizes) {
      const ctx = await browser.newContext({ viewport: size, reducedMotion: args.includes('--reduced') ? 'reduce' : 'no-preference' });
      const page = await ctx.newPage();
      await mirror(page);
      await page.goto(isUrl ? file : 'file://' + file, { waitUntil: 'load' });
      const desktopOnly = await page.evaluate(() => { const m = document.querySelector('meta[name="platform"]'); return !!m && m.content === 'desktop'; });
      if (desktopOnly && size.width < 1000) { await ctx.close(); continue; }
      // A phone screen (content="phone") is never stretched across a desktop
      // window: at a wide size it is photographed as a phone, on a plain
      // backdrop the size that was asked for, so a contact sheet stays even.
      const phoneOnly = await page.evaluate(() => { const m = document.querySelector('meta[name="platform"]'); return !!m && m.content === 'phone'; });
      if (phoneOnly && size.width >= 1000) {
        if (sizes.some((z) => z.width < 1000)) { await ctx.close(); continue; }   // the phone size is in the run already
        await ctx.close();
        const pw = 400, ph = Math.min(860, size.height - 40);
        const pctx = await browser.newContext({ viewport: { width: pw, height: ph }, reducedMotion: args.includes('--reduced') ? 'reduce' : 'no-preference' });
        const pp = await pctx.newPage(); await mirror(pp);
        await pp.goto(isUrl ? file : 'file://' + file, { waitUntil: 'load' });
        await pp.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
        await pp.waitForTimeout(1600);
        const data = (await pp.screenshot({ type: 'png' })).toString('base64');
        await pctx.close();
        const fctx = await browser.newContext({ viewport: size });
        const fp = await fctx.newPage();
        await fp.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:#e9e9ec"><img src="data:image/png;base64,${data}" style="width:${pw}px;height:${ph}px;border-radius:28px;box-shadow:0 0 0 8px #111,0 24px 60px rgba(0,0,0,.25)"></body>`);
        const fname = `${slug}-${size.width}-as-phone.${jpeg ? 'jpg' : 'png'}`;
        await fp.screenshot({ path: path.join(OUT, fname), ...(jpeg ? { type: 'jpeg', quality: 62 } : {}) });
        console.log(path.relative(process.cwd(), path.join(OUT, fname)) + '   (a phone screen: framed, not stretched)');
        await fctx.close();
        continue;
      }
      await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(1600);
      for (let n = 0; n < screens; n++) {
        if (n) {
          // a real wheel, so scroll-driven motion (pins, reveals) runs as it would for a visitor
          await page.mouse.move(size.width / 2, size.height / 2);
          for (let k = 0; k < 6; k++) { await page.mouse.wheel(0, size.height * 0.9 / 6); await page.waitForTimeout(90); }
          await page.waitForTimeout(1900);   // long enough for a 1.4s scroll reveal to finish
        }
        const name = `${slug}-${size.width}${screens > 1 ? '-' + (n + 1) : ''}.${jpeg ? 'jpg' : 'png'}`;
        await page.screenshot({ path: path.join(OUT, name), ...(jpeg ? { type: 'jpeg', quality: 62 } : {}) });
        console.log(path.relative(process.cwd(), path.join(OUT, name)));
      }
      await ctx.close();
    }
  }
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(2); });
