/*
 * layout: 'product'. One product, and the first screen is the product: a
 * large picture with the other views beside it, and a buy panel with the
 * name, the price, the finishes and the one action. Then the details that
 * make it worth the price, a specification table with a dimension drawing,
 * questions, and the enquiry form (or an outside shop, with buy.href).
 *
 *   product:  { label, name, text, price, priceNote, size: [w, h],
 *               finishes: [{ name, swatch, img, alt }], views: [{ img, alt, label }],
 *               facts: ['...'], buy: { label, href } }
 *   details:  { id, navLabel, title, text, items: [{ img, alt, title, text }] }
 *   specs:    { id, navLabel, title, drawing: { svg, alt, caption }, groups: [{ name, rows: [[k, v]] }] }
 *   faq:      { id, navLabel, title, items: [{ q, a }] }
 *   enquire:  { id, navLabel, title, text, form }   (a business must keep it)
 */
'use strict';
const fs = require('fs');
const path = require('path');

/* A view's small picture: its own `thumb`, else the same file with -s before
   the extension when the site has one (tilde-side-s.webp), else the picture. */
function thumbOf(v, ctx) {
  if (v.thumb) return v.thumb;
  const small = v.img.replace(/(\.[a-z]+)$/i, '-s$1');
  return ctx.dir && fs.existsSync(path.join(ctx.dir, 'img', small)) ? small : v.img;
}

function hero(site, ctx) {
  const { esc, img } = ctx;
  const p = site.product;
  const [w, h] = p.size || [];
  const first = p.finishes[0];
  const views = [{ img: first.img, thumb: first.thumb, alt: first.alt, label: p.finishes.length > 1 ? `Front, in ${first.name}` : 'Front', finish: true }].concat(p.views || []);
  return `<section class="pd-hero" aria-label="${esc(p.name)}">
    <div class="wrap pd-hero-in">
      <div class="pd-media">
        <div class="pd-stage">${img(first.img, first.alt, { eager: true, id: 'stageImg', w, h })}</div>
        ${views.length > 1 ? `<div class="pd-thumbs" role="group" aria-label="Views of ${esc(p.name)}">
          ${views.map((v, i) => `<button class="pd-thumb" type="button" aria-pressed="${i === 0}"${v.finish ? ' data-finish-view' : ''} data-src="img/${esc(v.img)}" data-alt="${esc(v.alt)}" aria-label="${esc(v.label || 'View ' + (i + 1))}">${img(thumbOf(v, ctx), '')}</button>`).join('\n          ')}
        </div>` : ''}
      </div>
      <div class="pd-panel">
        ${p.label ? `<p class="pd-kind">${esc(p.label)}</p>` : ''}
        <h1 class="pd-name">${esc(p.name)}</h1>
        ${p.text ? `<p class="pd-text">${esc(p.text)}</p>` : ''}
        <p class="pd-price"><span class="pd-amount">${esc(p.price)}</span>${p.priceNote ? ` <span class="pd-price-note">${esc(p.priceNote)}</span>` : ''}</p>
        ${p.finishes.length > 1 ? `<fieldset class="pd-finish">
          <legend>${esc(p.finishLabel || 'Finish')}: <span id="finishName">${esc(first.name)}</span></legend>
          <div class="pd-swatches">
            ${p.finishes.map((f, i) => `<label class="pd-swatch" title="${esc(f.name)}"><input type="radio" name="finish" value="${esc(f.name)}"${i === 0 ? ' checked' : ''} data-src="img/${esc(f.img)}" data-thumb="img/${esc(thumbOf(f, ctx))}" data-alt="${esc(f.alt)}"><span class="pd-chip" style="--swatch:${esc(f.swatch)}" aria-hidden="true"></span><span class="vh">${esc(f.name)}</span></label>`).join('\n            ')}
          </div>
        </fieldset>` : ''}
        <a class="btn wide pd-buy" id="buyBtn" href="${esc(p.buy.href)}"${ctx.ext(p.buy.href)}>${esc(p.buy.label)}</a>
        ${(p.facts || []).length ? `<ul class="pd-facts">${p.facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
      </div>
    </div>
  </section>`;
}

function detailsSection(site, ctx) {
  const { esc, img } = ctx;
  const d = site.details;
  return `
  <section class="pd-sec pd-details" id="${esc(d.id)}" aria-labelledby="${esc(d.id)}-h">
    <div class="wrap">
      <div class="pd-head">
        <h2 id="${esc(d.id)}-h" class="pd-title">${esc(d.title)}</h2>
        ${d.text ? `<p class="pd-lede">${esc(d.text)}</p>` : ''}
      </div>
      <div class="pd-detail-grid">
        ${d.items.map((it) => `<figure class="pd-detail">${img(it.img, it.alt, { w: it.w, h: it.h })}<figcaption><h3>${esc(it.title)}</h3><p>${esc(it.text)}</p></figcaption></figure>`).join('\n        ')}
      </div>
    </div>
  </section>`;
}

function specsSection(site, ctx) {
  const { esc } = ctx;
  const s = site.specs;
  return `
  <section class="pd-sec pd-specs" id="${esc(s.id)}" aria-labelledby="${esc(s.id)}-h">
    <div class="wrap">
      <div class="pd-head">
        <h2 id="${esc(s.id)}-h" class="pd-title">${esc(s.title)}</h2>
        ${s.text ? `<p class="pd-lede">${esc(s.text)}</p>` : ''}
      </div>
      <div class="pd-spec-grid">
        ${s.drawing ? `<figure class="pd-drawing">${s.drawing.svg ? ctx.inlineSvg(s.drawing.svg, s.drawing.alt) : ctx.img(s.drawing.img, s.drawing.alt)}${s.drawing.caption ? `<figcaption>${esc(s.drawing.caption)}</figcaption>` : ''}</figure>` : ''}
        <div class="pd-spec-groups">
          ${s.groups.map((g) => `<div class="pd-spec-group">
            <h3>${esc(g.name)}</h3>
            <dl>${g.rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
          </div>`).join('\n          ')}
        </div>
      </div>
    </div>
  </section>`;
}

function faqSection(site, ctx) {
  const { esc } = ctx;
  const f = site.faq;
  return `
  <section class="pd-sec pd-faq" id="${esc(f.id)}" aria-labelledby="${esc(f.id)}-h">
    <div class="wrap pd-faq-in">
      <h2 id="${esc(f.id)}-h" class="pd-title">${esc(f.title)}</h2>
      <div class="pd-qs">
        ${f.items.map((q) => `<details class="pd-q"><summary>${esc(q.q)}</summary><p>${esc(q.a)}</p></details>`).join('\n        ')}
      </div>
    </div>
  </section>`;
}

function enquireSection(site, ctx) {
  const { esc, leadForm } = ctx;
  const e = site.enquire;
  const p = site.product;
  const form = Object.assign({ choiceLabel: p.finishLabel || 'Finish', jobLegend: 'Which one' }, e.form || {});
  return `
  <section class="pd-sec pd-enquire" id="${esc(e.id)}" aria-labelledby="${esc(e.id)}-h">
    <div class="wrap pd-enquire-in">
      <div class="pd-enquire-text">
        <h2 id="${esc(e.id)}-h" class="pd-title">${esc(e.title)}</h2>
        ${e.text ? `<p class="pd-lede">${esc(e.text)}</p>` : ''}
        <p class="pd-enquire-sum"><span>${esc(p.name)}</span> <span class="pd-amount-s">${esc(p.price)}</span></p>
      </div>
      ${leadForm(site, Object.assign({}, e, { form }), { choices: p.finishes.map((f) => f.name), date: false })}
    </div>
  </section>`;
}

const sections = { details: detailsSection, specs: specsSection, faq: faqSection, enquire: enquireSection };

function render(site, list, ctx) {
  const { esc, ext } = ctx;
  const p = site.product;
  const nav = list.map((s) => site[s]).filter((b) => b && b.id && b.id !== (p.buy.href || '').slice(1)).map((b) => ({ label: b.navLabel || b.title, href: '#' + b.id }));
  return `<header class="pd-top" id="top">
  <div class="wrap pd-top-in">
    <a class="pd-mark" href="#top">${esc(site.short || p.name)}</a>
    <nav class="pd-nav" aria-label="Main">
      ${nav.map((n) => `<a href="${esc(n.href)}">${esc(n.label)}</a>`).join('\n      ')}
    </nav>
    <div class="pd-top-buy"><span class="pd-top-price">${esc(p.price)}</span><a class="btn small" href="${esc(p.buy.href)}"${ext(p.buy.href)}>${esc(p.buy.short || p.buy.label)}</a></div>
  </div>
</header>

<main id="main">
  ${hero(site, ctx)}
${list.map((s) => sections[s](site, ctx)).join('\n')}
</main>

<div class="pd-bar" id="buyBar" hidden>
  <div class="pd-bar-in"><span class="pd-bar-name">${esc(p.name)}</span><span class="pd-bar-price">${esc(p.price)}</span><a class="btn small" href="${esc(p.buy.href)}"${ext(p.buy.href)}>${esc(p.buy.short || p.buy.label)}</a></div>
</div>

<footer class="pd-foot">
  <div class="wrap pd-foot-in">
    <p class="pd-foot-name">${esc(site.name)}</p>
    ${site.footer && site.footer.left ? `<p>${esc(site.footer.left)}</p>` : ''}
    ${site.footer && site.footer.right ? `<p>${esc(site.footer.right)}</p>` : ''}
  </div>
</footer>`;
}

function validate(site, w, list) {
  const p = site.product;
  if (!p) throw new Error(`${w}: the product layout needs a \`product\` block: { name, price, finishes: [...], buy: { label, href } }.`);
  for (const k of ['name', 'price']) if (!p[k]) throw new Error(`${w}: \`product.${k}\` is missing.`);
  if (!Array.isArray(p.finishes) || !p.finishes.length)
    throw new Error(`${w}: \`product.finishes\` needs at least one entry: { name, swatch, img, alt }. One finish is fine.`);
  p.finishes.forEach((f, i) => {
    if (!f.name || !f.img) throw new Error(`${w}: product.finishes[${i}] needs a \`name\` and an \`img\`.`);
    if (p.finishes.length > 1 && !/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(f.swatch || ''))
      throw new Error(`${w}: product.finishes[${i}] ("${f.name}") needs a \`swatch\` colour like '#38424d' for its button.`);
  });
  const buy = p.buy;
  if (!buy || !buy.label || !buy.href)
    throw new Error(`${w}: \`product.buy\` needs a \`label\` and an \`href\`: a shop's address, or '#enquire' for the form.`);
  if (buy.href.startsWith('#') && !list.includes(buy.href.slice(1)))
    throw new Error(`${w}: the buy button goes to "${buy.href}", but \`sections\` has no "${buy.href.slice(1)}".\n`
      + `  Add it to \`sections\`, or point product.buy.href at the shop.`);
  if (list.includes('details') && !(site.details.items || []).every((it) => it.img && it.title))
    throw new Error(`${w}: every \`details.items\` entry needs an \`img\` and a \`title\`.`);
  if (list.includes('specs') && !(site.specs.groups || []).every((g) => g.name && Array.isArray(g.rows) && g.rows.every((r) => Array.isArray(r) && r.length === 2)))
    throw new Error(`${w}: \`specs.groups\` is a list of { name, rows: [['Capacity', '0.9 L'], ...] }.`);
  if (list.includes('faq') && !(site.faq.items || []).every((it) => it.q && it.a))
    throw new Error(`${w}: every \`faq.items\` entry needs a \`q\` and an \`a\`.`);
}

function images(site, list) {
  const p = site.product, out = [];
  p.finishes.forEach((f) => { out.push(f); if (f.thumb) out.push({ img: f.thumb, alt: f.alt }); });
  (p.views || []).forEach((v) => { out.push(v); if (v.thumb) out.push({ img: v.thumb, alt: v.alt }); });
  if (list.includes('details')) site.details.items.forEach((it) => out.push(it));
  if (list.includes('specs') && site.specs.drawing) out.push({ img: site.specs.drawing.svg || site.specs.drawing.img, alt: site.specs.drawing.alt });
  return out;
}

module.exports = {
  sections,
  defaults: ['details', 'specs', 'faq', 'enquire'],
  required: { business: ['enquire'] },
  validate, render, images,
  ogImage: (site) => site.product.finishes[0].img,
  css: ['product.css'],
  js: ['product.js']
};
