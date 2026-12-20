/*
 * Shared resolver for the Owner Dashboard UI HTML file.
 *
 * The dashboard's visual interface stays in DesignAngle while its backend
 * migrates to DesignFox (see docs/DESIGNFOX-CONTRACT.md). Tools call this
 * helper instead of hard-coding `portal/app/index.html` so:
 *   - current checks keep validating `portal/app/index.html` unchanged
 *   - relocating the UI to `app-style/panel/index.html` or `dashboard/index.html`
 *     works without editing every tool
 *   - running tools without a local panel file degrades gracefully instead of
 *     crashing with ENOENT
 *
 * Override via DA_PANEL_PATH (relative to repo root, or "none" to disable).
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CANDIDATES = [
  'portal/app/index.html',
  'app-style/panel/index.html',
  'dashboard/index.html',
];

function resolvePanel() {
  if (Object.prototype.hasOwnProperty.call(process.env, 'DA_PANEL_PATH')) {
    const raw = (process.env.DA_PANEL_PATH || '').trim();
    if (!raw || raw.toLowerCase() === 'none') return null;
    const abs = path.isAbsolute(raw) ? raw : path.resolve(ROOT, raw);
    if (!fs.existsSync(abs)) return null;
    return { abs, rel: path.relative(ROOT, abs).replace(/\\/g, '/') };
  }
  for (const rel of CANDIDATES) {
    const abs = path.join(ROOT, rel);
    if (fs.existsSync(abs)) return { abs, rel };
  }
  return null;
}

module.exports = { ROOT, CANDIDATES, resolvePanel };
