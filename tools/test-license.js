#!/usr/bin/env node
// A trades site in Florida cannot launch without its licence number, and the
// number shows in the footer. node tools/test-license.js
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const root = path.join(__dirname, '..'), slug = 'licensetest', dir = path.join(root, 'sites', slug);
if (fs.existsSync(dir)) { console.error(`sites/${slug} already exists; not touching it`); process.exit(1); }
let bad = 0, n = 0;
const ok = (what, pass) => { n++; if (!pass) bad++; console.log(`  ${pass ? 'ok   ' : 'FAIL '} ${what}`); };
const run = (...a) => { const r = spawnSync('node', a, { cwd: root, encoding: 'utf8' }); return r.stdout + r.stderr; };
const write = (city, license, type = 'HVACBusiness') => fs.writeFileSync(path.join(dir, 'content.js'),
  `const c = JSON.parse(JSON.stringify(require('../hvac/content.js')));
c.seo.type = ${JSON.stringify(type)}; c.seo.address = { addressLocality: ${JSON.stringify(city)} };
${license ? `c.license = ${JSON.stringify(license)};` : ''} module.exports = c;\n`);
const blockers = () => run('tools/launch-check.js', slug).split('confirm with the client')[0];
try {
  fs.mkdirSync(dir); fs.cpSync(path.join(root, 'sites/hvac/img'), path.join(dir, 'img'), { recursive: true });
  write('Hialeah, FL'); ok('Florida HVAC with no licence is blocked', /licence number/.test(blockers()));
  write('Hialeah, FL', '[license number]'); ok('a placeholder does not count as a licence', /licence number/.test(blockers()));
  write('Hialeah, FL', 'CAC0000000'); ok('with a number it is not blocked for that', !/licence number/.test(blockers()));
  run('build.js', slug);
  ok('the number is in the footer', /<footer>[\s\S]*License CAC0000000/.test(fs.readFileSync(path.join(root, 'dist', slug, 'index.html'), 'utf8')));
  write('Dublin, OH'); ok('outside Florida it is asked, not blocked', !/licence number/.test(blockers()) && /licence number/.test(run('tools/launch-check.js', slug)));
  write('Hialeah, FL', '', 'Restaurant'); ok('a restaurant is never asked', !/licence number/.test(run('tools/launch-check.js', slug)));
} finally {
  fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(path.join(root, 'dist', slug), { recursive: true, force: true });
}
console.log(`\n${n - bad}/${n} checks passed.`);
process.exit(bad ? 1 : 0);
