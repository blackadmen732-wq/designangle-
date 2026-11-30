/*
 * layout: 'editorial'. A page that argues in words: a masthead, a headline
 * set large, a standfirst, then chapters with a contents column on the left
 * and notes in the margin on the right, a price ledger, questions, and the
 * form at the end. For a business whose case is its knowledge (a workshop, a
 * practice, a studio that has to explain what it does).
 *
 * What it does not have: the dot and wordmark, the pill nav, an eyebrow over
 * every heading, the two-tone headline, the arch, the marquee, the sideways
 * showcase. Chapters are numbered instead of eyebrowed.
 *
 *   hero:     { headline, standfirst, byline, updated, note }
 *   chapters: { id, navLabel, label, items: [{ id, title, body: [...] }] }
 *             body: strings are paragraphs; { note }, { quote } and
 *             { figure: { svg | img, alt, caption } } sit between them
 *   ledger:   { id, navLabel, title, text, items: [{ title, meta, text }], note }
 *   faq:      { id, navLabel, title, items: [{ q, a }] }
 *   contact:  { id, navLabel, title, text, hours, blocks, form }   (a business must keep it)
 */
'use strict';

const BLOCK_KEYS = ['note', 'quote', 'figure'];

function words(site) {
  let n = 0;
  const count = (s) => { n += String(s).split(/\s+/).filter(Boolean).length; };
  const h = site.hero || {};
  [h.headline, h.standfirst].forEach((s) => s && count(s));
  for (const c of (site.chapters && site.chapters.items) || []) {
    count(c.title);
    for (const b of c.body || []) {
      if (typeof b === 'string') count(b);
      else if (b.note) count(b.note);
      else if (b.quote) count(b.quote);
      else if (b.figure && b.figure.caption) count(b.figure.caption);
    }
  }
  return n;
}

function figure(f, ctx) {
  const art = f.svg ? ctx.inlineSvg(f.svg, f.alt) : ctx.img(f.img, f.alt);
  return `<figure class="ed-figure">${art}${f.caption ? `<figcaption>${ctx.esc(f.caption)}</figcaption>` : ''}</figure>`;
}

function chaptersSection(site, ctx) {
  const { esc } = ctx;
  const ch = site.chapters;
  return ch.items.map((c, i) => {
    let first = true;
    const body = c.body.map((b) => {
      if (typeof b === 'string') {
        const p = `<p${first ? ' class="ed-first"' : ''}>${esc(b)}</p>`;
        first = false;
        return p;
      }
      if (b.note) return `<aside class="ed-note"><p>${esc(b.note)}</p></aside>`;
      if (b.quote) return `<blockquote class="ed-quote"><p>${esc(b.quote)}</p></blockquote>`;
      return figure(b.figure, ctx);
    }).join('\n        ');
    return `
      <section class="ed-chapter" id="${esc(c.id)}" aria-labelledby="${esc(c.id)}-h">
        <h2 id="${esc(c.id)}-h" class="ed-h"><span class="ed-num" aria-hidden="true">${i + 1}</span>${esc(c.title)}</h2>
        ${body}
      </section>`;
  }).join('\n');
}

function ledgerSection(site, ctx) {
  const { esc } = ctx;
  const l = site.ledger;
  return `
      <section class="ed-part ed-ledger" id="${esc(l.id)}" aria-labelledby="${esc(l.id)}-h">
        <h2 id="${esc(l.id)}-h" class="ed-h">${esc(l.title)}</h2>
        ${l.text ? `<p class="ed-lede">${esc(l.text)}</p>` : ''}
        <dl class="ed-prices">
          ${l.items.map((it) => `<div class="ed-price"><dt>${esc(it.title)}</dt><dd class="ed-cost">${esc(it.meta)}</dd>${it.text ? `<dd class="ed-what">${esc(it.text)}</dd>` : ''}</div>`).join('\n          ')}
        </dl>
        ${l.note ? `<p class="ed-small">${esc(l.note)}</p>` : ''}
      </section>`;
}

function faqSection(site, ctx) {
  const { esc } = ctx;
  const f = site.faq;
  return `
      <section class="ed-part ed-faq" id="${esc(f.id)}" aria-labelledby="${esc(f.id)}-h">
        <h2 id="${esc(f.id)}-h" class="ed-h">${esc(f.title)}</h2>
        ${f.items.map((q) => `<details class="ed-q"><summary>${esc(q.q)}</summary><p>${esc(q.a)}</p></details>`).join('\n        ')}
      </section>`;
}

function contactSection(site, ctx) {
  const { esc, contactLine, leadForm } = ctx;
  const c = site.contact;
  return `
      <section class="ed-part ed-contact" id="${esc(c.id)}" aria-labelledby="${esc(c.id)}-h">
        <h2 id="${esc(c.id)}-h" class="ed-h">${esc(c.title)}</h2>
        ${c.text ? `<p class="ed-lede">${esc(c.text)}</p>` : ''}
        ${leadForm(site, c)}
        <div class="ed-where">
          ${(c.hours || []).length ? `<div><h3 class="ed-label">${esc(c.hoursTitle || 'Hours')}</h3>
            <table class="ed-hours" data-live="hours">${c.hours.map((h) => `<tr><td>${esc(h[0])}</td><td>${esc(h[1])}</td></tr>`).join('')}</table></div>` : ''}
          ${(c.blocks || []).map((b) => `<div><h3 class="ed-label">${esc(b.title)}</h3><address>${b.lines.map(contactLine).join('<br>')}</address></div>`).join('\n          ')}
        </div>
      </section>`;
}

const sections = { chapters: chaptersSection, ledger: ledgerSection, faq: faqSection, contact: contactSection };

function render(site, list, ctx) {
  const { esc, ext } = ctx;
  const h = site.hero;
  const min = Math.max(1, Math.round(words(site) / 230));
  const nav = list.map((s) => site[s]).filter((b) => b && b.id).map((b) => ({ label: b.navLabel || b.title, href: '#' + b.id }));
  const cta = site.cta || (site.contact && site.contact.id ? { label: site.contact.navLabel || 'Contact', href: '#' + site.contact.id } : null);
  // The contents: each chapter by its own title, then the other parts.
  const toc = [];
  for (const s of list) {
    if (s === 'chapters') site.chapters.items.forEach((c, i) => toc.push({ href: '#' + c.id, label: c.title, num: i + 1 }));
    else if (site[s] && site[s].id) toc.push({ href: '#' + site[s].id, label: site[s].navLabel || site[s].title });
  }
  const meta = [
    h.byline ? ['Written by', h.byline] : null,
    ['Reading time', `${min} minute${min === 1 ? '' : 's'}`],
    h.updated ? ['Updated', h.updated] : null
  ].filter(Boolean);

  return `<header class="ed-top" id="top">
  <div class="wrap ed-top-in">
    <a class="ed-mast" href="#top"><span class="ed-mast-name">${esc(site.short || site.name)}</span>${site.tagline ? `<span class="ed-mast-sub">${esc(site.tagline)}</span>` : ''}</a>
    <nav class="ed-nav" aria-label="Main">
      ${nav.filter((n) => !cta || n.href !== cta.href).map((n) => `<a href="${esc(n.href)}">${esc(n.label)}</a>`).join('\n      ')}
    </nav>
    ${cta ? `<a class="btn small ed-cta" href="${esc(cta.href)}"${ext(cta.href)}>${esc(cta.label)}</a>` : ''}
  </div>
  <div class="ed-progress" aria-hidden="true"><i id="readBar"></i></div>
</header>

<main id="main">
  <article class="ed">
    <div class="wrap ed-open">
      <h1 class="ed-headline">${esc(h.headline)}</h1>
      ${h.standfirst ? `<p class="ed-standfirst">${esc(h.standfirst)}</p>` : ''}
      <dl class="ed-meta">
        ${meta.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('\n        ')}
      </dl>
      ${h.note ? `<p class="ed-invented">${esc(h.note)}</p>` : ''}
    </div>
    <div class="wrap ed-grid">
      <nav class="ed-toc" aria-label="${esc((site.chapters && site.chapters.label) || 'Contents')}">
        <details class="ed-toc-box" open>
          <summary class="ed-label">${esc((site.chapters && site.chapters.label) || 'Contents')}</summary>
          <ol>
            ${toc.map((t) => `<li><a href="${esc(t.href)}"${t.num ? ` data-num="${t.num}"` : ''}>${esc(t.label)}</a></li>`).join('\n            ')}
          </ol>
        </details>
      </nav>
      <div class="ed-flow">
${list.map((s) => sections[s](site, ctx)).join('\n')}
      </div>
    </div>
  </article>
</main>

<footer class="ed-foot">
  <div class="wrap ed-foot-in">
    <p class="ed-foot-name">${esc(site.name)}</p>
    ${site.footer && site.footer.left ? `<p>${esc(site.footer.left)}</p>` : ''}
    ${site.footer && site.footer.right ? `<p>${esc(site.footer.right)}</p>` : ''}
  </div>
</footer>`;
}

function validate(site, w, list) {
  const h = site.hero;
  if (!h || !h.headline) throw new Error(`${w}: the editorial layout opens on a headline. Add hero: { headline: '...', standfirst: '...' }.`);
  if (list.includes('chapters')) {
    const ch = site.chapters;
    if (!Array.isArray(ch.items) || !ch.items.length)
      throw new Error(`${w}: \`chapters.items\` is empty. Each chapter is { id, title, body: ['A paragraph.', ...] }.`);
    const ids = new Set();
    ch.items.forEach((c, i) => {
      const at = `chapters.items[${i}]`;
      if (!c.id || !/^[a-z][a-z0-9-]*$/.test(c.id)) throw new Error(`${w}: ${at} needs an \`id\` in lower case, like 'tuning': it is the chapter's link.`);
      if (ids.has(c.id)) throw new Error(`${w}: two chapters have the id "${c.id}". Each needs its own.`);
      ids.add(c.id);
      if (!c.title) throw new Error(`${w}: ${at} ("${c.id}") has no \`title\`.`);
      if (!Array.isArray(c.body) || !c.body.some((b) => typeof b === 'string'))
        throw new Error(`${w}: ${at} ("${c.id}") needs a \`body\` with at least one paragraph (a string).`);
      c.body.forEach((b, k) => {
        if (typeof b === 'string') return;
        const keys = b && typeof b === 'object' ? Object.keys(b) : [];
        if (keys.length !== 1 || !BLOCK_KEYS.includes(keys[0]))
          throw new Error(`${w}: ${at}.body[${k}] is not a paragraph or one of { note }, { quote }, { figure }.\n  Got: ${JSON.stringify(b).slice(0, 80)}`);
        if (b.figure && !(b.figure.svg || b.figure.img)) throw new Error(`${w}: ${at}.body[${k}] is a figure with no \`svg\` or \`img\` file.`);
      });
    });
  }
  if (list.includes('ledger') && !(site.ledger.items || []).every((it) => it.title && it.meta))
    throw new Error(`${w}: every \`ledger.items\` row needs a \`title\` and a \`meta\` (the price, as the client gave it).`);
  if (list.includes('faq') && !(site.faq.items || []).every((it) => it.q && it.a))
    throw new Error(`${w}: every \`faq.items\` entry needs a \`q\` and an \`a\`.`);
  if (list.includes('contact') && !(site.contact.form))
    throw new Error(`${w}: the contact section carries the form, and it has no \`form\` block.`);
}

function images(site, list) {
  const out = [];
  if (list.includes('chapters'))
    for (const c of site.chapters.items) for (const b of c.body) if (b && b.figure) out.push({ img: b.figure.svg || b.figure.img, alt: b.figure.alt });
  return out;
}

module.exports = {
  sections,
  defaults: ['chapters', 'ledger', 'faq', 'contact'],
  required: { business: ['contact'] },
  validate, render, images,
  css: ['editorial.css'],
  js: ['editorial.js']
};
