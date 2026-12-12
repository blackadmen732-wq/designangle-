// Copies the site's shared files from ../sonvora into public/ before every build, so the scripts,
// styles, fonts and images exist once, in sonvora/, for both the old pages and the Next.js pages.
// page-scripts/ holds the scripts that used to sit inside individual pages; they are served from /page/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = path.join(here, '..'), src = path.join(app, '..', 'sonvora'), out = path.join(app, 'public');
const demo = process.env.DEMO === '1';
const skip = (p) => /\.test\.js$|example-data\.js$|\.md$|\.html$|\.py$|__pycache__/.test(p);

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(src)) {
  if (/\.(css|js|txt|xml)$/.test(f) && f !== 'build.js') fs.copyFileSync(path.join(src, f), path.join(out, f));
}
for (const dir of ['brand', 'fonts', 'media', 'vendor', 'pulse', 'studio']) {
  if (fs.existsSync(path.join(src, dir))) fs.cpSync(path.join(src, dir), path.join(out, dir), { recursive: true, filter: (p) => !skip(p) });
}
fs.copyFileSync(path.join(app, '..', 'tokens', 'tokens.css'), path.join(out, 'tokens.css'));
fs.cpSync(path.join(app, 'page-scripts'), path.join(out, 'page'), { recursive: true });
// The Next.js pages live at clean addresses (/discover, /studio), so the crawler files name those.
const sitemap = path.join(out, 'sitemap.xml');
if (fs.existsSync(sitemap)) fs.writeFileSync(sitemap, fs.readFileSync(sitemap, 'utf8').replace(/\.html</g, '<'));
const robots = path.join(out, 'robots.txt');
if (fs.existsSync(robots)) fs.writeFileSync(robots, fs.readFileSync(robots, 'utf8').replace('Disallow: /studio/', 'Disallow: /studio').replace('Disallow: /start.html', 'Disallow: /start'));
if (demo) fs.copyFileSync(path.join(src, 'demo', 'demo.js'), path.join(out, 'demo.js'));
console.log('synced sonvora/ into public/' + (demo ? ' (with demo songs)' : ''));
