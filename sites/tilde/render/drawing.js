#!/usr/bin/env node
/*
 * The dimension drawing on the Tilde page, from the same numbers as the
 * render: it reads BODY, BASE, LID, KNOB, SPOUT and HANDLE out of kettle.py,
 * so the drawing and the pictures cannot disagree.
 *
 *   node sites/tilde/render/drawing.js      writes sites/tilde/img/tilde-drawing.svg
 */
'use strict';
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, 'kettle.py'), 'utf8');
function list(name) {
  const m = src.match(new RegExp(`^${name} = (\\[[\\s\\S]*?\\])\\n`, 'm'));
  if (!m) throw new Error(`no ${name} in kettle.py`);
  return JSON.parse(m[1].replace(/\(/g, '[').replace(/\)/g, ']').replace(/\s+/g, ''));
}
const BODY = list('BODY'), BASE = list('BASE'), LID = list('LID'), KNOB = list('KNOB');
const SPOUT = list('SPOUT'), SPOUT_R = list('SPOUT_R'), HANDLE = list('HANDLE');
const SPOUT_DEPTH = 0.0072, HANDLE_DEPTH = 0.0082;   // the tubes' radii in kettle.py

// Catmull-Rom through the points, as kettle.py's smooth_profile does.
function smooth(pts, per = 10) {
  const P = [pts[0], ...pts, pts[pts.length - 1]], out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    for (let s = 0; s < per; s++) {
      const t = s / per;
      out.push(p1.map((_, k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
        + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t ** 3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// Millimetres to drawing units: x right, z up.
const S = 1.32, OX = 284, OZ = 300;
const X = (m) => +(OX + m * 1000 * S).toFixed(1), Y = (m) => +(OZ - m * 1000 * S).toFixed(1);

function lathe(prof) {
  const p = smooth(prof);
  const right = p.map(([r, z]) => [r, z]), left = p.map(([r, z]) => [-r, z]).reverse();
  return 'M' + right.concat(left).map(([x, z]) => `${X(x)} ${Y(z)}`).join(' L') + ' Z';
}

// A tube seen from the side: its centre line, offset by its radius both ways.
function tube(pts, radii, depth) {
  const xz = pts.map((p) => [p[0], p[2]]);
  const c = smooth(xz, 12), rr = smooth(radii.map((r, i) => [r, i]), 12).map((v) => v[0] * depth);
  const L = [], R = [];
  for (let i = 0; i < c.length; i++) {
    const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)];
    let nx = -(b[1] - a[1]), nz = b[0] - a[0];
    const len = Math.hypot(nx, nz) || 1; nx /= len; nz /= len;
    L.push([c[i][0] + nx * rr[i], c[i][1] + nz * rr[i]]);
    R.push([c[i][0] - nx * rr[i], c[i][1] - nz * rr[i]]);
  }
  const all = L.concat(R.reverse());
  return { d: 'M' + all.map(([x, z]) => `${X(x)} ${Y(z)}`).join(' L') + ' Z', pts: all };
}

const spout = tube(SPOUT, SPOUT_R, SPOUT_DEPTH), handle = tube(HANDLE, HANDLE.map(() => 1), HANDLE_DEPTH);
const xs = [...spout.pts, ...handle.pts].map((p) => p[0]).concat(BODY.map((p) => p[0]));
const left = Math.min(...xs), right = Math.max(...xs);
const top = Math.max(...KNOB.map((p) => p[1])), widest = Math.max(...BODY.map((p) => p[0]));
const mm = (m) => Math.round(m * 1000);

function dimH(x1, x2, z, label, below) {
  const y = Y(z), t = 7;
  return `<g class="dim"><line x1="${X(x1)}" x2="${X(x2)}" y1="${y}" y2="${y}"/>`
    + `<line x1="${X(x1)}" x2="${X(x1)}" y1="${y - t}" y2="${y + t}"/><line x1="${X(x2)}" x2="${X(x2)}" y1="${y - t}" y2="${y + t}"/>`
    + `<text x="${((X(x1) + X(x2)) / 2).toFixed(1)}" y="${below ? y + 26 : y - 12}" text-anchor="middle">${label}</text></g>`;
}
function dimV(x, z1, z2, label) {
  const xx = X(x), t = 7;
  return `<g class="dim"><line x1="${xx}" x2="${xx}" y1="${Y(z1)}" y2="${Y(z2)}"/>`
    + `<line x1="${xx - t}" x2="${xx + t}" y1="${Y(z1)}" y2="${Y(z1)}"/><line x1="${xx - t}" x2="${xx + t}" y1="${Y(z2)}" y2="${Y(z2)}"/>`
    + `<text x="${xx - 14}" y="${((Y(z1) + Y(z2)) / 2 + 6).toFixed(1)}" text-anchor="end">${label}</text></g>`;
}

const W = 640, H = 400;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <style>
    .part { fill: none; stroke: var(--ink, #222); stroke-width: 1.6; stroke-linejoin: round; }
    .solid { fill: var(--surface, #fff); }
    .axis { stroke: var(--ink-faint, #999); stroke-width: 1; stroke-dasharray: 10 4 2 4; }
    .ground { stroke: var(--line-strong, #aaa); stroke-width: 1; }
    .dim line { stroke: var(--ink-quiet, #666); stroke-width: 1.2; }
    .dim text { fill: var(--ink, #222); font-family: var(--font-mono, monospace); font-size: 16px; }
  </style>
  <line class="ground" x1="${X(left) - 30}" x2="${X(right) + 30}" y1="${Y(0)}" y2="${Y(0)}"/>
  <path class="part" d="${handle.d}"/>
  <path class="part" d="${spout.d}"/>
  <path class="part solid" d="${lathe(BODY)}"/>
  <path class="part solid" d="${lathe(BASE)}"/>
  <path class="part solid" d="${lathe(LID)}"/>
  <path class="part solid" d="${lathe(KNOB)}"/>
  <line class="axis" x1="${X(0)}" x2="${X(0)}" y1="${Y(top) - 18}" y2="${Y(0) + 8}"/>
  ${dimV(left - 0.016, 0, top, `${mm(top)}`)}
  ${dimH(-widest, widest, top + 0.022, `Ø ${mm(widest * 2)}`)}
  ${dimH(left, right, -0.028, `${mm(right - left)} mm`, true)}
</svg>
`;
fs.writeFileSync(path.join(__dirname, '..', 'img', 'tilde-drawing.svg'), svg);
console.log(`wrote sites/tilde/img/tilde-drawing.svg: height ${mm(top)} mm, body ${mm(widest * 2)} mm, overall ${mm(right - left)} mm`);
