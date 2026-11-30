/*
 * The opt-in layouts: three page structures that are not the showcase
 * recoloured. A site picks one with `layout` in its content.js:
 *
 *   editorial   long-form and text-led: a masthead, a big headline, chapters
 *               with a contents column and margin notes, a price ledger, the
 *               form at the end. No arch, no marquee, no carousel.
 *   product     one product: the picture and a buy panel on the first screen,
 *               finishes, details, a specification table with a drawing, the
 *               enquiry form.
 *   booking     services with their durations and prices, and a booking
 *               REQUEST in four steps (service, day and time, details,
 *               review) on the first screen. It never says a time is booked.
 *
 * Why a separate module: the default, atelier and still layouts are drawn by
 * build.js and template/site.css, and live client sites depend on them
 * byte for byte. Nothing in this folder is loaded by those layouts, so adding
 * or changing a layout here cannot move an existing site.
 *
 * What these layouts share, and the default does not: type from the seven
 * roles in tokens/tokens.css (tokens/roles.css), colour from one brand colour
 * through tools/palette.js at build time (theme.accent), no animation library
 * (CSS and a few lines of script), and a page that is complete with scripts
 * off.
 *
 * Each layout file (editorial.js, product.js, booking.js) gives:
 *   sections   { name: render(site, ctx) }, in the order a page gets them
 *   required   the sections a business must keep (its lead form), by kind
 *   validate   (site, where, sections, dir) throws a message that names the fix
 *   render     (site, sections, ctx) the <header>, <main> and <footer>
 *   css, js    the files in css/ and js/ this layout adds to the base
 */
'use strict';
const fs = require('fs');
const path = require('path');
const palette = require('../../tools/palette.js');

const HERE = __dirname;
const LAYOUTS = {
  editorial: require('./editorial.js'),
  product: require('./product.js'),
  booking: require('./booking.js')
};
const NAMES = Object.keys(LAYOUTS);

/* ---- small helpers, shared by the three layouts --------------------------- */

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ext = (href) => (/^https?:/.test(href || '') ? ' target="_blank" rel="noopener"' : '');
const arrow = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M3 9h12M10 4l5 5-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const digits = (t) => String(t || '').replace(/[^0-9+]/g, '');

// A phone number becomes a tel: link, an email a mailto: link, anything else text.
function contactLine(line) {
  const t = String(line).trim();
  if (/^[+(]?[0-9][0-9().\-\s]{6,}$/.test(t) && digits(t).length >= 7)
    return `<a data-live="phone" href="tel:${esc(digits(t))}">${esc(t)}</a>`;
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t)) return `<a href="mailto:${esc(t)}">${esc(t)}</a>`;
  return esc(t);
}

function img(src, alt, o = {}) {
  const focus = o.focus && /^[\d.]+% [\d.]+%$/.test(o.focus) ? ` style="object-position:${o.focus}"` : '';
  const size = o.w && o.h ? ` width="${o.w}" height="${o.h}"` : '';
  return `<img src="img/${esc(src)}" alt="${esc(alt || '')}"${size}${o.eager ? ' fetchpriority="high"' : ' loading="lazy"'}${o.cls ? ` class="${o.cls}"` : ''}${o.id ? ` id="${o.id}"` : ''}${focus} decoding="async">`;
}

/* An original diagram kept as an SVG file in the site's img/ folder, written
   into the page so it takes the page's colours (currentColor and the colour
   roles). Its words are part of the page, so a reader can find them. */
function inlineSvg(dir, file, label) {
  const p = path.join(dir, 'img', file);
  let svg = fs.readFileSync(p, 'utf8').replace(/<\?xml[^>]*>\s*/, '').trim();
  svg = svg.replace(/<svg\b/, `<svg role="img" aria-label="${esc(label || '')}" focusable="false"`);
  return svg;
}

/* The colour roles, from one brand colour. tools/palette.js measures every
   text role against every ground it can sit on, so a theme cannot ship a
   colour that fails 4.5:1. */
const ROLE_KEYS = ['ground', 'surface', 'surface-2', 'line', 'line-strong', 'ink', 'ink-quiet', 'ink-faint',
  'accent', 'on-accent', 'accent-text', 'focus', 'accent-soft', 'on-accent-soft', 'good', 'warn', 'bad'];
function colours(theme) {
  const p = palette.build(theme.accent);
  const scheme = theme.scheme === 'dark' ? p.dark : p.light;
  const failed = p.table.filter((t) => !t.pass);
  if (failed.length) throw new Error(`tools/palette.js could not make ${theme.accent} readable: ${failed.length} pair(s) fail. This is a bug in palette.js.`);
  return { roles: scheme, brand: p.brand, ramp: p.accent, scheme: theme.scheme === 'dark' ? 'dark' : 'light' };
}

function rootStyle(site) {
  const t = site.theme || {};
  const c = colours(t);
  const vars = ROLE_KEYS.map((k) => `--${k}:${c.roles[k]}`);
  vars.push(`--brand:${c.brand}`, `--accent-200:${c.ramp[200]}`, `--accent-100:${c.ramp[100]}`);
  const text = t.text || t.body || 'system-ui, -apple-system, "Segoe UI", sans-serif';
  vars.push(`--font-display:${t.display || text}`, `--font-text:${text}`, `--font-ui:${t.ui || text}`);
  if (t.displayWeight) vars.push(`--weight-display:${t.displayWeight}`);
  return { css: `:root{color-scheme:${c.scheme};${vars.join(';')}}`, colours: c };
}

function jsonLd(site, L) {
  const s = site.seo || {};
  if (!s.type) return '';
  const data = { '@context': 'https://schema.org', '@type': s.type, name: site.name };
  for (const k of ['url', 'telephone', 'priceRange', 'description']) if (s[k]) data[k] = s[k];
  if (s.address) data.address = Object.assign({ '@type': 'PostalAddress' }, s.address);
  // The booking layout's hours are structured already: the search listing
  // reads the same hours the time picker offers.
  const hours = s.openingHours || (L.openingHours && site.book && L.openingHours(site.book.hours));
  if (hours && hours.length) data.openingHours = hours;
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

/* The lead form the editorial and product layouts end with. It asks for what
   makes a lead usable (DESIGN.md 9): a name and a phone number always, the
   address when somebody drives there, then what they need. The fields are
   fixed here, so no content.js can make the phone number optional. */
function leadForm(site, block, opts = {}) {
  const f = block.form || {};
  const choices = opts.choices || f.choices || [];
  return `<form id="reqForm" class="lead" novalidate data-lead
        data-confirm="${esc(f.confirm || 'Thanks, {name}. We have your request and will call you back.')}"
        data-note="${esc(f.note || '')}"
        data-name-error="${esc(f.nameError || 'Add your name so we know who to ask for.')}"
        data-phone-error="${esc(f.phoneError || 'Add a phone number so we can call you back.')}"
        data-address-error="${esc(f.addressError || 'Add the address so we know where to come.')}"
        data-failed="${esc(f.failed || 'That did not send, so we do not have your request. Please call us instead:')}"
        data-sending="${esc(f.sending || 'Sending your request…')}"
        data-callfallback="${esc(f.callFallback || (site.seo && site.seo.telephone) || '')}">
    ${f.title ? `<h3 class="lead-title">${esc(f.title)}</h3>` : ''}
    <fieldset>
      <legend>${esc(f.contactLegend || 'How we reach you')}</legend>
      <div class="fields">
        <label class="field full" for="bk-name">${esc(f.nameLabel || 'Name')}
          <input id="bk-name" name="name" type="text" autocomplete="name" required>
        </label>
        <label class="field" for="bk-phone">${esc(f.phoneLabel || 'Phone')}
          <input id="bk-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" required>
        </label>
        <label class="field" for="bk-email">${esc(f.emailLabel || 'Email')} <span class="opt">optional</span>
          <input id="bk-email" name="email" type="email" autocomplete="email">
        </label>
      </div>
    </fieldset>
    ${f.serviceArea ? `<fieldset>
      <legend>${esc(f.whereLegend || 'Where we come to')}</legend>
      <div class="fields">
        <label class="field full" for="bk-address">${esc(f.addressLabel || 'Street address')}
          <input id="bk-address" name="address" type="text" autocomplete="street-address" required>
        </label>
        <label class="field" for="bk-city">${esc(f.cityLabel || 'Town or city')} <span class="opt">optional</span>
          <input id="bk-city" name="city" type="text" autocomplete="address-level2">
        </label>
        <label class="field" for="bk-zip">${esc(f.zipLabel || 'ZIP code')} <span class="opt">optional</span>
          <input id="bk-zip" name="zip" type="text" inputmode="numeric" autocomplete="postal-code" maxlength="10">
        </label>
      </div>
    </fieldset>` : ''}
    <fieldset>
      <legend>${esc(f.jobLegend || 'What you need')}</legend>
      <div class="fields">
        ${choices.length ? `<label class="field${opts.date === false ? ' full' : ''}" for="bk-choice">${esc(f.choiceLabel || 'What it is about')}
          <select id="bk-choice" name="choice">${choices.map((x) => `<option${x === f.defaultChoice ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>
        </label>` : ''}
        ${opts.date === false ? '' : `<label class="field" for="bk-date">${esc(f.dateLabel || 'A day that suits you')} <span class="opt">optional</span>
          <input id="bk-date" name="date" type="date">
        </label>`}
        ${(f.times || []).length ? `<label class="field" for="bk-time">${esc(f.timeLabel || 'Time of day')}
          <select id="bk-time" name="time">${f.times.map((x) => `<option${x === f.defaultTime ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>
        </label>` : ''}
        <label class="field full" for="bk-notes">${esc(f.notesLabel || 'Anything we should know')} <span class="opt">optional</span>
          <textarea id="bk-notes" name="notes" rows="3"${f.notesPlaceholder ? ` placeholder="${esc(f.notesPlaceholder)}"` : ''}></textarea>
        </label>
      </div>
    </fieldset>
    <div class="lead-send">
      <button class="btn" type="submit">${esc(f.button || 'Send request')}</button>
      <p class="lead-fine">${esc(f.fine || 'This sends a request. We call you back to arrange it.')}</p>
    </div>
    <div class="msg" id="bk-msg" role="status" aria-live="polite" hidden></div>
  </form>`;
}

/* ---- the page ------------------------------------------------------------- */

function page(site, sections, layout, dir) {
  const L = LAYOUTS[layout];
  const seo = site.seo || {};
  const { css, colours: col } = rootStyle(site);
  const ctx = { esc, ext, arrow, img, contactLine, inlineSvg: (f, label) => inlineSvg(dir, f, label), leadForm, digits, dir };
  const body = L.render(site, sections, ctx);
  const ogImage = L.ogImage && L.ogImage(site);
  const t = site.theme || {};
  return `<!doctype html>
<html lang="${esc(site.lang || 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(seo.title || site.name)}</title>
<meta name="description" content="${esc(seo.description || '')}">
<meta property="og:title" content="${esc(seo.title || site.name)}">
<meta property="og:description" content="${esc(seo.description || '')}">
${ogImage ? `<meta property="og:image" content="img/${esc(ogImage)}">\n` : ''}<meta name="theme-color" content="${esc(col.roles.ground)}">
${t.fontsUrl ? `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${esc(t.fontsUrl)}">
` : ''}<link rel="stylesheet" href="site.css">
<style>${css}</style>
${jsonLd(site, L)}
</head>
<body class="page layout-${esc(layout)}${site.preview ? ' has-preview' : ''}">
<a class="skip" href="#main">Skip to the content</a>
${site.preview ? `<div class="preview-bar"><div class="wrap"><b>Preview</b> <span>${esc(site.preview)}</span></div></div>\n` : ''}<div class="notice-bar" id="noticeBar" hidden><div class="wrap"><span></span></div></div>
${body}
${site.track ? `<script>window.DA_TRACK={endpoint:"${esc(site.track.endpoint)}",siteId:"${esc(site.track.siteId)}"};</script>
<script src="track.js" defer></script>
` : ''}<script src="site.js" defer></script>
</body>
</html>
`;
}

/* ---- checks before anything is written ------------------------------------- */

function where(name) { return `sites/${name}/content.js`; }

function validate(site, name, sections, layout, dir) {
  const w = where(name);
  const L = LAYOUTS[layout];
  if (!site.name) throw new Error(`${w}: no \`name\`. The ${layout} layout puts it in the header and the title.`);
  const t = site.theme || {};
  if (!t.accent || !/^#?[0-9a-f]{3}([0-9a-f]{3})?$/i.test(String(t.accent)))
    throw new Error(`${w}: the ${layout} layout builds its colours from one brand colour.\n`
      + `  Set theme.accent to a hex colour, e.g. theme: { accent: '#2f6f5e' }.\n`
      + `  (tools/palette.js makes every other colour from it and measures the contrast.)`);
  const unused = ['bg', 'ink', 'muted', 'line', 'soft', 'tint', 'tag'].filter((k) => t[k] !== undefined);
  if (unused.length)
    console.warn(`  note: ${w} sets theme.${unused.join(', theme.')}, which the ${layout} layout does not use:`
      + ` its colours come from theme.accent through tools/palette.js.`);
  if (t.scheme !== undefined && !['light', 'dark'].includes(t.scheme))
    throw new Error(`${w}: theme.scheme is "${t.scheme}". It is 'light' (the default) or 'dark'.`);
  L.validate(site, w, sections, dir);
  // Every picture a page names must be there, with words for people who
  // cannot see it. (With no folder, as in tools/test-sections.js, the words
  // are checked and the files are not.)
  for (const p of L.images(site, sections)) {
    if (!p.alt || !String(p.alt).trim())
      throw new Error(`${w}: the picture "${p.img}" has no \`alt\`. Say what it shows, in a sentence.`);
    if (dir && !fs.existsSync(path.join(dir, 'img', p.img)))
      throw new Error(`sites/${name}/img is missing: ${p.img}`);
  }
}

/* ---- the build ------------------------------------------------------------- */

function build(site, name, sections, layout, paths) {
  const dir = path.join(paths.SITES, name);
  validate(site, name, sections, layout, dir);
  const L = LAYOUTS[layout];
  const out = path.join(paths.DIST, name);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'index.html'), page(site, sections, layout, dir));
  /* One stylesheet, starting with the shared tokens (tools/tokens.js checks
     that every built site's does), then the type roles, the base, the layout. */
  const css = [path.join(paths.ROOT, 'tokens', 'tokens.css'), path.join(paths.ROOT, 'tokens', 'roles.css'),
    path.join(HERE, 'css', 'base.css'), ...L.css.map((f) => path.join(HERE, 'css', f))];
  fs.writeFileSync(path.join(out, 'site.css'), css.map((f) => fs.readFileSync(f, 'utf8')).join('\n'));
  const js = [path.join(HERE, 'js', 'base.js'), ...L.js.map((f) => path.join(HERE, 'js', f))];
  fs.writeFileSync(path.join(out, 'site.js'), js.map((f) => fs.readFileSync(f, 'utf8')).join('\n'));
  if (site.track) fs.copyFileSync(path.join(paths.TEMPLATE, 'track.js'), path.join(out, 'track.js'));
  if (fs.existsSync(path.join(dir, 'img'))) {
    fs.cpSync(path.join(dir, 'img'), path.join(out, 'img'), { recursive: true });
    const og = L.ogImage && L.ogImage(site);
    if (og && path.extname(og) === '.webp') fs.copyFileSync(path.join(dir, 'img', og), path.join(out, 'og.webp'));
  }
  console.log(`Built dist/${name}/  (${site.name})  layout ${layout}: ${sections.join(' → ')}`);
}

module.exports = { LAYOUTS, NAMES, build, validate, page, esc, colours };
