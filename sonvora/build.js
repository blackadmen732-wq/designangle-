// Builds the SONVORA page into dist/sonvora: its own files plus the shared tokens.
// node sonvora/build.js
const fs = require('fs'), path = require('path');
const src = __dirname, root = path.join(src, '..'), out = path.join(root, 'dist', 'sonvora');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'brand'), { recursive: true });
for (const f of fs.readdirSync(src)) if (/\.(html|css|js)$/.test(f) && f !== 'build.js') fs.copyFileSync(path.join(src, f), path.join(out, f));
for (const dir of ['pulse', 'studio', 'vendor']) if (fs.existsSync(path.join(src, dir))) fs.cpSync(path.join(src, dir), path.join(out, dir), { recursive: true, filter: (p) => !/\.test\.js$|example-data\.js$/.test(p) });
for (const f of fs.readdirSync(path.join(src, 'brand'))) fs.copyFileSync(path.join(src, 'brand', f), path.join(out, 'brand', f));
fs.copyFileSync(path.join(root, 'tokens', 'tokens.css'), path.join(out, 'tokens.css'));
// Design Angle's light layer (streaks, glow, sweep): one copy, shared with the CINEVORA screens
fs.copyFileSync(path.join(root, 'app-style', 'desktop', 'art.js'), path.join(out, 'vendor', 'art.js'));
console.log('built', path.relative(root, out));
