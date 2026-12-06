// Builds the SONVORA page into dist/sonvora: its own files plus the shared tokens.
// node sonvora/build.js
const fs = require('fs'), path = require('path');
const src = __dirname, root = path.join(src, '..'), out = path.join(root, 'dist', 'sonvora');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'brand'), { recursive: true });
for (const f of ['index.html', 'style.css', 'app.js']) fs.copyFileSync(path.join(src, f), path.join(out, f));
for (const f of fs.readdirSync(path.join(src, 'brand'))) fs.copyFileSync(path.join(src, 'brand', f), path.join(out, 'brand', f));
fs.copyFileSync(path.join(root, 'tokens', 'tokens.css'), path.join(out, 'tokens.css'));
console.log('built', path.relative(root, out));
