// Builds the SONVORA page into dist/sonvora: its own files plus the shared tokens.
// node sonvora/build.js
// DEMO=1 node sonvora/build.js builds a separate preview into dist/sonvora-demo, filled with made-up
// demo songs (sonvora/demo/demo.js). That file is never part of the normal build.
const fs = require('fs'), path = require('path');
const demo = process.env.DEMO === '1';
const src = __dirname, root = path.join(src, '..'), out = path.join(root, 'dist', demo ? 'sonvora-demo' : 'sonvora');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'brand'), { recursive: true });
for (const f of fs.readdirSync(src)) if (/\.(html|css|js|txt|xml)$/.test(f) && f !== 'build.js') fs.copyFileSync(path.join(src, f), path.join(out, f));
for (const dir of ['pulse', 'studio', 'vendor', 'fonts', 'media']) if (fs.existsSync(path.join(src, dir))) fs.cpSync(path.join(src, dir), path.join(out, dir), { recursive: true, filter: (p) => !/\.test\.js$|example-data\.js$|\.md$/.test(p) });
for (const f of fs.readdirSync(path.join(src, 'brand'))) fs.copyFileSync(path.join(src, 'brand', f), path.join(out, 'brand', f));
fs.copyFileSync(path.join(root, 'tokens', 'tokens.css'), path.join(out, 'tokens.css'));
if (demo) {
  fs.copyFileSync(path.join(src, 'demo', 'demo.js'), path.join(out, 'demo.js'));
  const tag = (html, pre) => html.replace(/(<script src="(?:\.\.\/)?config\.js"><\/script>)/, `$1\n<script src="${pre}demo.js"></script>`);
  for (const f of fs.readdirSync(out)) if (f.endsWith('.html')) fs.writeFileSync(path.join(out, f), tag(fs.readFileSync(path.join(out, f), 'utf8'), ''));
}
console.log('built', path.relative(root, out));
