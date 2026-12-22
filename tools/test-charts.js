#!/usr/bin/env node
/*
 * A chart that looks right and says the wrong number is worse than no chart.
 * This checks that app-charts.js draws what it is given:
 *
 *   - a total that only grows is never drawn falling, or above its points
 *   - shares are whole per cents that add up to exactly 100
 *   - a ranking is in order whatever order it was given, and does not
 *     reorder the caller's own list
 *   - a day offers only free time that is still ahead, never hides a double
 *     booking, and never drops what starts early or ends late
 *   - names are escaped, and each chart is one stop for the Tab key
 *
 *   node tools/test-charts.js             no browser, about a second
 *   node tools/test-charts.js --browser   also opens app-style/charts and
 *                                         presses it: bar heights in pixels,
 *                                         the nearest dot, a finger sliding,
 *                                         the arrow keys, reduced motion, and
 *                                         the contrast of every label colour
 *
 * Exit code 1 if anything is wrong.
 */
'use strict';
const path = require('path');
const C = require('../app-style/app-charts.js');

let ran = 0, failed = 0;
const ok = (what, good, saw) => { ran++; if (!good) failed++; console.log(`  ${good ? 'ok   ' : 'FAIL '} ${what}${good || saw === undefined ? '' : `   saw ${JSON.stringify(saw)}`}`); };
const near = (a, b, by) => Math.abs(a - b) <= by;
// The same numbers every run: a failure can be run again.
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const count = (s, re) => (s.match(re) || []).length;

/* ---- the line ---- */
{
  let worst = 0;
  for (let k = 0; k < 400; k++) {
    let x = 0, y = 0; const p = Array.from({ length: 2 + Math.floor(rnd() * 12) }, () => [(x += .5 + rnd() * 90), (y += rnd() < .3 ? 0 : rnd() * 60)]);
    const seg = C.smooth(p).slice(1).split('C').map((s) => s.split(',').map(Number));
    for (let i = 1; i < seg.length; i++) {
      const a = p[i - 1][1], b = p[i][1], [, y1, , y2] = seg[i];
      for (let t = 0; t <= 1; t += .05) { const v = (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t * t * y2 + t ** 3 * b; worst = Math.max(worst, a - v, v - b); }
    }
  }
  ok('a growing total never falls or passes its points (400 random days)', worst < .02, worst);
  const one = C.line({ from: 8, to: 18, points: [{ x: 9, y: 40, tone: 'got', say: '$40', data: { id: 1 } }] }), none = C.line({ from: 8, to: 18, points: [] });
  ok('a day with one sale, and one with none, still draw', !/NaN|undefined|Infinity/.test(one + none));
  const l = C.line({ from: 0, to: 10, now: 5, points: [1, 3, 6].map((x, i) => ({ x, y: (i + 1) * 10, tone: 'got', say: 's', data: { i }, on: i === 1 })) });
  ok('its dots are one stop for the Tab key, the chosen one', count(l, /tabindex="0"/g) === 1 && /data-i="1"[^>]*tabindex="0"/.test(l));
  const no = C.line({ from: 0, to: 10, points: [{ x: 1, y: 10, tone: 'got' }, { x: 2, y: 10, tone: 'no' }, { x: 3, y: 20, tone: 'got' }] });
  ok('a no-show has a dot but does not bend the line', count(no, /class="ch-dot/g) === 3 && count(no.match(/class="ch-stroke" d="([^"]+)"/)[1], /C/g) === 3);
}

/* ---- bars ---- */
{
  const cols = [[120, 0, 0], [30, 20, 150], [0, 0, 0], [80, 0, 0]].map(([got, owe, come], i) => ({ parts: { got, owe, come }, tick: 'MTWT'[i], say: 's' + i, now: i === 1 }));
  const h = C.bars({ label: 'Money', cols }), v = [...h.matchAll(/class="ch-stack" style="--v:([\d.]+)/g)].map((m) => +m[1]);
  ok('each bar is its total over the biggest', v.join() === [.6, 1, 0, .4].join(), v);
  ok('its columns are one stop for the Tab key, today', count(h, /tabindex="0"/g) === 1 && /ch-bar now"[^>]*tabindex="0"/.test(h));
  ok('an empty week draws', !/NaN|Infinity/.test(C.bars({ label: 'x', cols: [{ parts: {}, tick: 'M', say: '' }] })));
  ok('a small still chart is one picture with one label', /role="img" aria-label="x"/.test(C.bars({ label: 'x', still: true, cols })) && !/<button/.test(C.bars({ label: 'x', still: true, cols })));
}

/* ---- shares, splits, rankings ---- */
{
  let bad = null;
  for (let k = 0; k < 3000 && !bad; k++) { const v = Array.from({ length: 1 + Math.floor(rnd() * 6) }, () => Math.round(rnd() * (k % 3 ? 100 : 9)) + (k % 5 ? 0 : rnd())), s = C.shares(v), t = s.reduce((a, b) => a + b, 0); if (v.some(Boolean) && (t !== 100 || s.some((x, i) => Math.abs(x - v[i] / v.reduce((a, b) => a + b, 0) * 100) >= 1))) bad = [v, s]; }
  ok('shares add up to 100, each within one of the truth (3000 random splits)', !bad, bad);
  ok('three equal parts are 34, 33, 33', C.shares([1, 1, 1]).join() === '34,33,33', C.shares([1, 1, 1]));
  const s = C.split([{ name: 'A', tone: 'got', v: 90 }, { name: 'B', tone: 'owe', v: 10 }, { name: 'C', tone: 'come', v: 0 }]);
  ok('a part too thin for its share says it in the legend; an empty part is left out', /B 10%<\/li>/.test(s) && !/>A 90%/.test(s) && !/C<\/li>/.test(s));
  const rows = [{ name: 'b', v: 2, text: '2' }, { name: 'a', v: 9, text: '9' }, { name: 'c', v: 5, text: '5' }], r = C.rank(rows);
  ok('the longest comes first, and the caller’s list keeps its order', [...r.matchAll(/<span>(\w)<\/span>/g)].map((m) => m[1]).join('') === 'acb' && rows.map((x) => x.name).join('') === 'bac');
}

/* ---- the day ---- */
{
  const lane = (jobs, o) => C.day({ from: 9, to: 17, label: 'd', open: (k, a, z) => ({ data: { at: a, to: z }, say: `${a} to ${z}` }), lanes: [{ name: 'x', jobs }], ...o });
  const gaps = (h) => [...h.matchAll(/class="day-open" data-at="([\d.]+)" data-to="([\d.]+)"/g)].map((m) => `${m[1]}-${m[2]}`).join(' ');
  const A = { at: 10, to: 11, name: 'A' }, B = { at: 13, to: 14.5, name: 'B' };
  ok('free time is what is left between the jobs, in any order', gaps(lane([B, A])) === '9-10 11-13 14.5-17', gaps(lane([B, A])));
  ok('what is already past is never offered', gaps(lane([A, B], { now: 11.6 })) === '12-13 14.5-17', gaps(lane([A, B], { now: 11.6 })));
  ok('a gap shorter than asked for is not offered', gaps(lane([A, B], { free: 2.25 })) === '14.5-17', gaps(lane([A, B], { free: 2.25 })));
  const two = lane([A, { at: 10.5, to: 12, name: 'C', say: 'C at 10:30' }]);
  ok('a double booking is drawn, ringed and said out loud', count(two, /class="day-block/g) === 2 && /clash/.test(two) && /C at 10:30, at the same time as another/.test(two));
  ok('back to back is not a double booking', !/clash/.test(lane([A, { at: 11, to: 12, name: 'D' }])));
  const long = lane([{ at: 9, to: 15, name: 'long' }, { at: 10, to: 11, name: 'in' }, { at: 14, to: 16, name: 'late' }]);
  ok('one that starts inside a longer one counts, even after a short one', count(long, /clash/g) === 2, count(long, /clash/g));
  const out = lane([{ at: 7.5, to: 8.5, name: 'early' }, { at: 16.5, to: 18.25, name: 'late' }]);
  ok('the day stretches to hold an early start and a late end', /--h:768px/.test(out) && !/top:-/.test(out), out.match(/--h:[^;]+/));
  ok('free time is only offered inside the hours it is open', gaps(out) === '9-16.5', gaps(out));
  const short = lane([{ at: 9, to: 9.25, name: 'q' }, { at: 9.5, to: 10, name: 'h' }]);
  ok('a quarter of an hour is still 44 to press', +short.match(/height:([\d.]+)px/)[1] >= 44, short.match(/height:([\d.]+)px/)[1]);
  const half = [...lane([{ at: 9.5, to: 17, name: 'all day' }], { free: .5 }).matchAll(/class="day-open"[^>]*height:([\d.]+)px/g)].map((m) => +m[1]);
  ok('so is a free half hour, when half hours are offered', half.length === 1 && half[0] >= 44, half);
  const notch = (now) => count(lane([A, B], { now }), /day-notch/g);
  ok('only what is going on now carries the line of now', [9.5, 10, 10.5, 11, 12, 13.2, 16].map(notch).join('') === '0010010', [9.5, 10, 10.5, 11, 12, 13.2, 16].map(notch).join(''));
}

/* ---- names ---- */
{
  const bad = '"><img src=x onerror=alert(1)>&', data = { id: bad }, all = [
    C.line({ from: 0, to: 9, label: bad, ticks: [[1, bad]], points: [{ x: 1, y: 1, tone: bad, say: bad, data }] }), C.bars({ label: bad, cols: [{ parts: { got: 1 }, tick: bad, say: bad }] }), C.week([{ day: bad, num: bad, full: 1, say: bad, data }]), C.rank([{ name: bad, v: 1, text: bad }]),
    C.split([{ name: bad, v: 1, tone: bad }]), C.heat({ rows: [bad], cols: [bad], v: [[1]], label: bad, low: bad, high: bad }), C.ring({ v: 1, big: bad, small: bad, tone: bad }), C.day({ from: 1, to: 9, label: bad, lanes: [{ name: bad, jobs: [{ at: 2, to: 4, name: bad, small: bad, say: bad, tone: bad, pic: bad, data }] }], open: () => ({ data, say: bad }) })];
  ok('a name with markup in it stays a name, in every chart', all.every((h) => !/<img src=x/.test(h)), all.findIndex((h) => /<img src=x/.test(h)));
}

/* ---- in a browser ---- */
async function pressed() {
  let chromium; try { ({ chromium } = require('playwright')); } catch { console.error('--browser needs Playwright:  npm i -D playwright'); process.exit(2); }
  const { mirror } = require('./cdn'), url = 'file://' + path.join(__dirname, '..', 'app-style', 'charts', 'index.html');
  const b = await chromium.launch(), open = async (o) => { const c = await b.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, ...o }), p = await c.newPage(); p.problems = []; p.on('pageerror', (e) => p.problems.push(e.message)); await mirror(p); await p.goto(url, { waitUntil: 'load' }); return p; };
  const [p, r] = await Promise.all([open({}), open({ reducedMotion: 'reduce' })]);

  const tall = await p.evaluate(() => [...document.querySelectorAll('.ch-bars')].map((c) => { const room = c.clientHeight - 24, max = Math.max(...[...c.querySelectorAll('.ch-stack')].map((s) => +s.style.getPropertyValue('--v'))); return Math.max(...[...c.querySelectorAll('.ch-stack')].map((s) => Math.abs(s.getBoundingClientRect().height - room * s.style.getPropertyValue('--v') / max))); }));
  ok('every bar is as tall as its number says, to a pixel', tall.length === 4 && tall.every((d) => d < 1), tall);
  const fill = await p.evaluate(() => [...document.querySelectorAll('.ch-rank')].map((l) => Math.max(...[...l.querySelectorAll('i:last-child')].map((i) => Math.abs(i.firstElementChild.getBoundingClientRect().width - i.getBoundingClientRect().width * i.style.getPropertyValue('--v'))))));
  ok('every rank is as long as its number says, to a pixel', fill.every((d) => d < 1), fill);

  // At every tenth of an hour, on both grounds: the pill, the line and the notches stay off every name.
  const struck = await p.evaluate(() => [...document.querySelectorAll('.day-lanes')].slice(0, 2).flatMap((was) => {
    const box = document.createElement('div'), hit = []; was.parentNode.append(box);
    for (let now = 9.1; now < 15; now += .1) {
      box.innerHTML = AppCharts.day({ from: 9, to: 15, now, label: 'd', lanes: [{ name: 'a', jobs: [{ at: 9, to: 9.5, name: 'Wilhelmina Ashdown-Carter', small: 'Kids cut' }, { at: 10, to: 12, name: 'Bo', small: 'Haircut' }] }, { name: 'b', jobs: [{ at: 9.5, to: 11, name: 'Cy Moore', small: 'Skin fade' }, { at: 12, to: 14, name: 'Di Cruz', small: 'Cut and beard' }] }] });
      const pill = box.querySelector('.day-now i').getBoundingClientRect(), y = box.querySelector('.day-now').getBoundingClientRect();
      for (const b of box.querySelectorAll('.day-block')) for (const t of b.querySelectorAll('b, small')) {
        const q = t.getBoundingClientRect(), k = b.getBoundingClientRect(), n = b.querySelector('.day-notch'), level = (r) => r.top < q.bottom && r.bottom > q.top;
        if ((level(pill) && pill.right > q.left && pill.left < q.right) || (n && level(y) && (q.left < k.left + 8 || q.right > k.right - 8)) || (!n && level(y) && k.top < y.top && k.bottom > y.bottom) || q.bottom > k.bottom - 2 || q.top < k.top + 2) hit.push(now.toFixed(1) + ' ' + t.textContent);
      }
    }
    box.remove(); return hit;
  }));
  ok('the line of now never crosses a name, and a name never touches its edge', !struck.length, struck.slice(0, 6));

  // A tap that misses the mark, between two dots, takes the nearer one.
  const plot = p.locator('.ch-plot').first(); await plot.scrollIntoViewIfNeeded();
  const dots = await plot.locator('.ch-dot').evaluateAll((l) => l.map((d) => { const q = d.getBoundingClientRect(); return [q.left + 22, q.top + 22]; }));
  const say = async () => plot.locator('[aria-pressed="true"]').evaluateAll((l) => l.map((x) => x.dataset.i).join());
  const [a, z] = [dots[4], dots[5]], picks = [];
  for (const t of [.35, .65]) { await p.touchscreen.tap(a[0] + (z[0] - a[0]) * t, a[1] + (z[1] - a[1]) * t + 14); picks.push(await say()); }
  ok('a tap between two dots takes the nearer', picks.join(' ') === '4 5', picks);
  await plot.locator('.ch-dot[tabindex="0"]').focus(); await p.keyboard.press('ArrowRight'); const right = await p.evaluate(() => document.activeElement.dataset.i); await p.keyboard.press('End'); const end = await p.evaluate(() => document.activeElement.dataset.i);
  ok('the arrow keys walk along the dots', right === '3' && end === '6', [right, end]);

  // A finger sliding over the bars reads each one; letting go ends it, a tap stays.
  const bars = p.locator('.ch-bars').first(); await bars.scrollIntoViewIfNeeded(); const q = await bars.boundingBox(), at = (i) => q.x + (i + .5) * q.width / 7, on = () => bars.locator('[aria-pressed="true"]').evaluateAll((l) => l.map((x) => x.dataset.i).join());
  const cdp = await p.context().newCDPSession(p), touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: q.y + 90 }] });
  const frame = () => p.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))));   // a move is delivered with the next frame
  const seen = []; await touch('touchStart', at(1)); seen.push(await on()); for (const i of [2, 3, 4]) { await touch('touchMove', at(i)); await frame(); seen.push(await on()); } await touch('touchEnd'); seen.push((await on()) || '-');
  ok('a finger slides over the bars and reads each; letting go ends it', seen.join(' ') === '1 2 3 4 -', seen);
  await p.touchscreen.tap(at(2), q.y + 90); const kept = await on(); await p.touchscreen.tap(at(2), q.y + 90); const gone = await on();
  ok('a tap on a bar stays, a second one ends it', kept === '2' && gone === '', [kept, gone]);
  await bars.locator('[tabindex="0"]').focus(); await p.keyboard.press('Home'); await p.keyboard.press('ArrowRight'); const keyed = await on();
  ok('the arrow keys walk along the bars', keyed === '1', keyed);

  // The words that lie on a colour, on both grounds.
  const ink = await p.evaluate(() => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), lum = (v) => { c.fillStyle = v; c.fillRect(0, 0, 1, 1); const [r, g, b] = [...c.getImageData(0, 0, 1, 1).data].map((x) => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    return ['.ui-dark', '.ui-light'].flatMap((g) => { const s = getComputedStyle(document.querySelector(g)); return ['got', 'owe', 'mine', 'alt'].map((t) => { const [x, y] = [lum(s.getPropertyValue('--' + t).trim()), lum(s.getPropertyValue('--on-' + t).trim())].sort((m, n) => n - m); return [g.slice(4) + ' ' + t, +((x + .05) / (y + .05)).toFixed(2)]; }); }); });
  ok('words on every colour are 4.5:1 or more, on both grounds', ink.every(([, v]) => v >= 4.5), ink.filter(([, v]) => v < 4.5));

  const moving = await r.evaluate(() => { document.querySelectorAll('.both').forEach((x) => { x.classList.add('arrive'); x.querySelectorAll(':scope > .ui > *').forEach((c) => c.classList.add('arrives')); }); return document.getAnimations().flatMap((x) => x.effect.getKeyframes().flatMap((k) => Object.keys(k))).filter((k) => /transform|translate|scale|filter|stroke/i.test(k)).length; });
  ok('nothing moves or blurs when less motion is asked for', moving === 0, moving);
  ok('no script errors', !p.problems.length && !r.problems.length, [...p.problems, ...r.problems]);
  await b.close();
}

(async () => {
  if (process.argv.includes('--browser')) await pressed();
  console.log(`\n${ran - failed}/${ran} checks passed.${failed ? '' : '  The charts draw what they are given.'}`);
  process.exit(failed ? 1 : 0);
})();
