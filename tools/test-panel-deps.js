#!/usr/bin/env node
/*
 * Verifies that DesignAngle's tooling and docs stay decoupled from any
 * hard-coded `portal/` backend path during the DesignAngle <-> DesignFox
 * separation (see docs/DESIGNFOX-CONTRACT.md).
 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { resolvePanel } = require('./panel-path');

const ROOT = path.resolve(__dirname, '..');

let ran = 0;
let failed = 0;

function test(name, fn) {
  ran++;
  try {
    fn();
    console.log(`  ok    ${name}`);
  } catch (err) {
    failed++;
    console.log(`  FAIL  ${name}`);
    console.log(`        ${err.message}`);
  }
}

console.log('\npanel-deps: DesignAngle tooling stays resilient across DesignFox separation\n');

test('resolvePanel() finds the current owner dashboard UI', () => {
  const info = resolvePanel();
  assert(info && info.rel === 'portal/app/index.html', `expected portal/app/index.html, got ${JSON.stringify(info)}`);
  assert(fs.existsSync(info.abs), 'resolved panel path does not exist');
});

test('tools/tokens.js passes cleanly when DA_PANEL_PATH=none', () => {
  const out = execFileSync(process.execPath, [path.join(ROOT, 'tools/tokens.js')], {
    cwd: ROOT,
    env: { ...process.env, DA_PANEL_PATH: 'none' },
    encoding: 'utf8',
  });
  assert(out.includes('skipping panel token checks'), 'expected graceful skip note');
});

test('tools/tokens.js validates a relocated owner dashboard UI via DA_PANEL_PATH', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'da-panel-'));
  try {
    const relocated = path.join(tmpDir, 'index.html');
    fs.copyFileSync(path.join(ROOT, 'portal/app/index.html'), relocated);
    const out = execFileSync(process.execPath, [path.join(ROOT, 'tools/tokens.js')], {
      cwd: ROOT,
      env: { ...process.env, DA_PANEL_PATH: relocated },
      encoding: 'utf8',
    });
    assert(out.includes('the owner panel carries an exact copy'), 'expected panel token check to run');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('docs/DESIGNFOX-CONTRACT.md documents all three v1 endpoints and recovery gate', () => {
  const doc = fs.readFileSync(path.join(ROOT, 'docs/DESIGNFOX-CONTRACT.md'), 'utf8');
  for (const token of ['/collect', '/service-area', '/settings', 'mhahkbssltukjhusjsjf', 'DO NOT DEPLOY']) {
    assert(doc.includes(token), `missing "${token}" in docs/DESIGNFOX-CONTRACT.md`);
  }
});

test('duplicate backend source is removed; legacy deployment warning stays in contract', () => {
  assert(!fs.existsSync(path.join(ROOT, 'portal/functions/collect/index.ts')), 'duplicate collector remains');
  assert(!fs.existsSync(path.join(ROOT, 'portal/schema.sql')), 'duplicate schema remains');
  const doc = fs.readFileSync(path.join(ROOT, 'docs/DESIGNFOX-CONTRACT.md'), 'utf8');
  assert(doc.includes('DO NOT DEPLOY') && doc.includes('tech/functions/collect/index.ts'), 'missing legacy collector warning');
});

console.log(`\n${ran - failed}/${ran} checks passed.${failed ? `  ${failed} FAILED` : ''}\n`);
process.exit(failed ? 1 : 0);
