/*
 * layout: 'booking'. For a business people book: the first screen is the
 * services, with the durations and prices the client gave, and a booking
 * REQUEST in four steps: service, day and time, details, review. The times
 * offered come from the opening hours and the length of the service, so a
 * two-hour groom is never offered at five to closing. They are opening
 * hours, not a live diary, and the page says so: the last step sends a
 * request, and the business calls to confirm. Nothing on the page says a
 * time is booked, and the build refuses content that would.
 *
 *   book:     { title, text, note, services: [{ name, minutes, price, text }],
 *               servicesNote, hours: { mon: '09:00-17:30', ..., sun: null },
 *               step: 30, days: 14, from: 1, clock: '24h' | '12h',
 *               form: { extraLabel, extraShort, extraPlaceholder, notesLabel, notesPlaceholder, note } }
 *   how:      { id, navLabel, title, items: [{ title, text }] }
 *   policies: { id, navLabel, title, items: [{ title, text }] }
 *   visit:    { id, navLabel, title, text, address: [...], mapHref, phone, email }
 *   faq:      { id, navLabel, title, items: [{ q, a }] }
 *
 * The lead rule (a name and a phone number) is in the markup and the script,
 * not in content.js, so no site can turn it off.
 */
'use strict';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_NAMES = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
const SCHEMA_DAYS = { mon: 'Mo', tue: 'Tu', wed: 'We', thu: 'Th', fri: 'Fr', sat: 'Sa', sun: 'Su' };
const HOURS_RE = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/;
const STEPS = ['Service', 'Day and time', 'Your details', 'Review'];
// Words that would tell somebody a time is theirs. The page sends a request.
const CLAIMS = /\b(you(?:'|’)?re booked|you are booked|is booked|booking (?:is )?confirmed|confirmed|reserved for you|see you on)\b/i;

const mins = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const span = (v) => { const [a, b] = v.split('-'); return [mins(a), mins(b)]; };
function duration(m) {
  const h = Math.floor(m / 60), r = m % 60;
  return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`;
}
/* The clock the client's customers read: '24h' (the default) or '12h'. The
   same choice reaches the time picker, so the page never mixes the two. */
function clock(hhmm, kind) {
  const [h, m] = hhmm.split(':').map(Number);
  if (kind !== '12h') return `${h}:${String(m).padStart(2, '0')}`;
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/* The hours as people read them: days with the same hours run together. */
function hoursRows(hours, kind) {
  const rows = [];
  for (const d of DAYS) {
    const v = hours[d] ? hours[d].split('-').map((t) => clock(t, kind)).join(' – ') : 'Closed';
    const last = rows[rows.length - 1];
    if (last && last.v === v) last.days.push(d); else rows.push({ days: [d], v });
  }
  const name = (days) => days.length === 1 ? DAY_NAMES[days[0]]
    : days.length === 2 ? `${DAY_NAMES[days[0]]} and ${DAY_NAMES[days[1]]}`
      : `${DAY_NAMES[days[0]]} to ${DAY_NAMES[days[days.length - 1]]}`;
  return rows.map((r) => [name(r.days), r.v, r.days]);
}

function openingHours(hours) {
  return DAYS.filter((d) => hours[d]).map((d) => `${SCHEMA_DAYS[d]} ${hours[d]}`);
}

function flow(site, ctx) {
  const { esc, contactLine } = ctx;
  const b = site.book, f = b.form || {};
  const tel = (site.seo && site.seo.telephone) || '';
  const config = {
    short: site.short || site.name, phone: tel, lang: site.lang || 'en',
    services: b.services.map((s) => ({ name: s.name, minutes: s.minutes, price: s.price, length: duration(s.minutes) })),
    hours: b.hours, step: b.step || 30, days: b.days || 14, from: b.from === undefined ? 1 : b.from, clock: b.clock === '12h' ? '12h' : '24h',
    note: f.note || '', failed: f.failed || 'That did not send, so we do not have your request. Please call us instead:'
  };
  const actions = (back, next) => `<div class="bk-actions"${back ? '' : ' hidden data-js'}>${back ? '<button class="btn quiet" type="button" data-back>Back</button>' : ''}${next}</div>`;
  return `<div class="bk-card" id="book">
        <ol class="bk-steps" id="bk-steps">
          ${STEPS.map((s, i) => `<li${i === 0 ? ' aria-current="step"' : ''}><span class="bk-n" aria-hidden="true">${i + 1}</span><span class="bk-sl">${esc(s)}</span></li>`).join('\n          ')}
        </ol>
        <form id="reqForm" class="bk-form" novalidate data-book>
          <input type="hidden" id="bk-choice" name="choice" value="">
          <section class="bk-step" data-step="1" aria-labelledby="bk-h1">
            <h2 class="bk-step-title" id="bk-h1" tabindex="-1"><span class="vh">Step 1 of 4: </span>${esc(f.serviceTitle || 'Choose a service')}</h2>
            <fieldset>
              <legend class="vh">Services</legend>
              <div class="bk-svcs">
                ${b.services.map((s, i) => `<label class="bk-svc"><input type="radio" name="service" value="${i}"><span class="bk-svc-main"><span class="bk-svc-name">${esc(s.name)}</span>${s.text ? `<span class="bk-svc-text">${esc(s.text)}</span>` : ''}</span><span class="bk-svc-meta"><span class="bk-cost">${esc(s.price)}</span><span class="bk-dur">${duration(s.minutes)}</span></span></label>`).join('\n                ')}
              </div>
            </fieldset>
            ${b.servicesNote ? `<p class="bk-note">${esc(b.servicesNote)}</p>` : ''}
            <p class="bk-err" role="alert" hidden></p>
            ${actions(false, '<button class="btn" type="button" data-next>Continue</button>')}
            <noscript><p class="bk-noscript">Asking for a time here needs JavaScript. ${tel ? `Call us on <a href="tel:${esc(ctx.digits(tel))}">${esc(tel)}</a> instead.` : 'Call us instead.'}</p></noscript>
          </section>
          <section class="bk-step" data-step="2" aria-labelledby="bk-h2" hidden>
            <h2 class="bk-step-title" id="bk-h2" tabindex="-1"><span class="vh">Step 2 of 4: </span>Pick a day and a time</h2>
            <p class="bk-chosen" data-chosen></p>
            <fieldset class="bk-daybox">
              <legend class="bk-legend">Day</legend>
              <div class="bk-days" id="bk-days"></div>
            </fieldset>
            <fieldset class="bk-timebox">
              <legend class="bk-legend">Time <span id="bk-dayname"></span></legend>
              <div class="bk-times" id="bk-times"><p class="bk-empty">Pick a day to see its times.</p></div>
            </fieldset>
            <p class="bk-note">${esc(f.hoursNote || 'These are our opening hours, not a live diary. We call you to confirm the time, or to offer the nearest one free.')}</p>
            <p class="bk-err" role="alert" hidden></p>
            ${actions(true, '<button class="btn" type="button" data-next>Continue</button>')}
          </section>
          <section class="bk-step" data-step="3" aria-labelledby="bk-h3" hidden>
            <h2 class="bk-step-title" id="bk-h3" tabindex="-1"><span class="vh">Step 3 of 4: </span>Your details</h2>
            <div class="fields">
              <label class="field full" for="bk-name">${esc(f.nameLabel || 'Your name')}
                <input id="bk-name" name="name" type="text" autocomplete="name" required>
              </label>
              <label class="field" for="bk-phone">${esc(f.phoneLabel || 'Phone')}
                <input id="bk-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" required>
              </label>
              <label class="field" for="bk-email">${esc(f.emailLabel || 'Email')} <span class="opt">optional</span>
                <input id="bk-email" name="email" type="email" autocomplete="email">
              </label>
              ${f.extraLabel ? `<label class="field full" for="bk-extra">${esc(f.extraLabel)} <span class="opt">optional</span>
                <input id="bk-extra" name="extra" type="text"${f.extraShort ? ` data-short="${esc(f.extraShort)}"` : ''}${f.extraPlaceholder ? ` placeholder="${esc(f.extraPlaceholder)}"` : ''}>
              </label>` : ''}
              <label class="field full" for="bk-notes">${esc(f.notesLabel || 'Anything we should know')} <span class="opt">optional</span>
                <textarea id="bk-notes" name="notes" rows="3"${f.notesPlaceholder ? ` placeholder="${esc(f.notesPlaceholder)}"` : ''}></textarea>
              </label>
            </div>
            <p class="bk-note">We only use these to call you about this request.</p>
            <p class="bk-err" role="alert" hidden></p>
            ${actions(true, '<button class="btn" type="button" data-next>Continue</button>')}
          </section>
          <section class="bk-step" data-step="4" aria-labelledby="bk-h4" hidden>
            <h2 class="bk-step-title" id="bk-h4" tabindex="-1"><span class="vh">Step 4 of 4: </span>Check and send</h2>
            <dl class="bk-review" id="bk-review"></dl>
            <p class="bk-fine">This sends a request, not a booking. ${esc(site.short || site.name)} calls you to confirm the time, and nothing is booked until they do.</p>
            <p class="bk-err" role="alert" hidden></p>
            ${actions(true, '<button class="btn" type="submit">Send request</button>')}
          </section>
          <section class="bk-step bk-done" data-step="5" aria-labelledby="bk-h5" hidden>
            <h2 class="bk-step-title" id="bk-h5" tabindex="-1">Request sent</h2>
            <div class="bk-msg" id="bk-msg" role="status"></div>
            <div class="bk-actions"><button class="btn quiet" type="button" data-restart>Ask about another time</button></div>
          </section>
        </form>
        <script type="application/json" id="bk-config">${JSON.stringify(config).replace(/</g, '\\u003c')}</script>
      </div>`;
}

function hero(site, ctx) {
  const { esc, contactLine } = ctx;
  const b = site.book, v = site.visit || {};
  const tel = (site.seo && site.seo.telephone) || v.phone;
  const rows = hoursRows(b.hours, b.clock);
  return `<section class="bk-hero" aria-labelledby="bk-title">
    <div class="wrap bk-hero-in">
      <div class="bk-intro">
        <h1 class="bk-title" id="bk-title">${esc(b.title)}</h1>
        ${b.text ? `<p class="bk-lede">${esc(b.text)}</p>` : ''}
        <dl class="bk-facts">
          ${(v.address || []).length ? `<div><dt>Where</dt><dd>${v.address.map(esc).join(', ')}</dd></div>` : ''}
          <div><dt>Open</dt><dd>${rows.filter((r) => r[1] !== 'Closed').map((r) => `${esc(r[0])} ${esc(r[1])}`).join('<br>')}</dd></div>
          ${tel ? `<div><dt>Call</dt><dd>${contactLine(tel)}</dd></div>` : ''}
        </dl>
        ${b.note ? `<p class="bk-invented">${esc(b.note)}</p>` : ''}
      </div>
      ${flow(site, ctx)}
    </div>
  </section>`;
}

/* `how` is a sequence, so it is numbered; `policies` are not in any order,
   so they are not. */
function listSection(cls, numbered) {
  return (site, ctx, key) => {
    const { esc } = ctx;
    const s = site[key];
    return `
  <section class="bk-sec ${cls}" id="${esc(s.id)}" aria-labelledby="${esc(s.id)}-h">
    <div class="wrap">
      <h2 id="${esc(s.id)}-h" class="bk-sec-title">${esc(s.title)}</h2>
      ${s.text ? `<p class="bk-sec-lede">${esc(s.text)}</p>` : ''}
      <${numbered ? 'ol' : 'ul'} class="bk-list">
        ${s.items.map((it, i) => `<li>${numbered ? `<span class="bk-list-n" aria-hidden="true">${i + 1}</span>` : ''}<h3>${esc(it.title)}</h3><p>${esc(it.text)}</p></li>`).join('\n        ')}
      </${numbered ? 'ol' : 'ul'}>
    </div>
  </section>`;
  };
}

function visitSection(site, ctx) {
  const { esc, contactLine } = ctx;
  const v = site.visit;
  const tel = v.phone || (site.seo && site.seo.telephone);
  return `
  <section class="bk-sec bk-visit" id="${esc(v.id)}" aria-labelledby="${esc(v.id)}-h">
    <div class="wrap bk-visit-in">
      <div>
        <h2 id="${esc(v.id)}-h" class="bk-sec-title">${esc(v.title)}</h2>
        ${v.text ? `<p class="bk-sec-lede">${esc(v.text)}</p>` : ''}
        <address class="bk-address">${(v.address || []).map(esc).join('<br>')}</address>
        <p class="bk-contact">${[tel, v.email].filter(Boolean).map(contactLine).join('<br>')}</p>
        ${v.mapHref ? `<a class="btn quiet" href="${esc(v.mapHref)}"${ctx.ext(v.mapHref)}>${esc(v.mapLabel || 'Open in a map')}</a>` : ''}
      </div>
      <div>
        <h3 class="bk-hours-title">Opening hours</h3>
        <table class="bk-hours">
          ${hoursRows(site.book.hours, site.book.clock).map((r) => `<tr data-days="${r[2].join(',')}"><th scope="row">${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('\n          ')}
        </table>
      </div>
    </div>
  </section>`;
}

function faqSection(site, ctx) {
  const { esc } = ctx;
  const f = site.faq;
  return `
  <section class="bk-sec bk-faq" id="${esc(f.id)}" aria-labelledby="${esc(f.id)}-h">
    <div class="wrap bk-faq-in">
      <h2 id="${esc(f.id)}-h" class="bk-sec-title">${esc(f.title)}</h2>
      <div>
        ${f.items.map((q) => `<details class="bk-q"><summary>${esc(q.q)}</summary><p>${esc(q.a)}</p></details>`).join('\n        ')}
      </div>
    </div>
  </section>`;
}

const how = listSection('bk-how', true), policies = listSection('bk-policies', false);
const sections = {
  how: (site, ctx) => how(site, ctx, 'how'),
  policies: (site, ctx) => policies(site, ctx, 'policies'),
  visit: visitSection,
  faq: faqSection
};

function render(site, list, ctx) {
  const { esc, ext } = ctx;
  const nav = list.map((s) => site[s]).filter((b) => b && b.id).map((b) => ({ label: b.navLabel || b.title, href: '#' + b.id }));
  const tel = (site.seo && site.seo.telephone) || (site.visit && site.visit.phone);
  const cta = site.cta || { label: 'Book', href: '#book' };
  return `<header class="bk-top" id="top">
  <div class="wrap bk-top-in">
    <a class="bk-mark" href="#top">${esc(site.short || site.name)}${site.tagline ? ` <span class="bk-mark-sub">${esc(site.tagline)}</span>` : ''}</a>
    <p class="bk-status" id="bk-status" hidden></p>
    <nav class="bk-nav" aria-label="Main">
      ${nav.map((n) => `<a href="${esc(n.href)}">${esc(n.label)}</a>`).join('\n      ')}
    </nav>
    <div class="bk-top-act">
      ${tel ? `<a class="bk-tel" data-live="phone" href="tel:${esc(ctx.digits(tel))}">${esc(tel)}</a>` : ''}
      <a class="btn small" href="${esc(cta.href)}"${ext(cta.href)}>${esc(cta.label)}</a>
    </div>
  </div>
</header>

<main id="main">
  ${hero(site, ctx)}
${list.map((s) => sections[s](site, ctx)).join('\n')}
</main>

<footer class="bk-foot">
  <div class="wrap bk-foot-in">
    <p class="bk-foot-name">${esc(site.name)}</p>
    ${site.footer && site.footer.left ? `<p>${esc(site.footer.left)}</p>` : ''}
    ${site.footer && site.footer.right ? `<p>${esc(site.footer.right)}</p>` : ''}
  </div>
</footer>`;
}

function validate(site, w, list) {
  const b = site.book;
  if (!b) throw new Error(`${w}: the booking layout needs a \`book\` block: { title, services, hours }.\n`
    + `  It is the page's first screen and its form, so it cannot be left out.`);
  if (!b.title) throw new Error(`${w}: \`book.title\` is missing: it is the page's headline.`);
  if (!Array.isArray(b.services) || !b.services.length)
    throw new Error(`${w}: \`book.services\` is empty. Each is { name, minutes, price, text }, as the client gave them.`);
  const h = b.hours;
  if (!h || typeof h !== 'object' || Array.isArray(h))
    throw new Error(`${w}: \`book.hours\` is missing. Give each day: { mon: '09:00-17:30', ..., sun: null } (null is closed).`);
  for (const k of Object.keys(h)) if (!DAYS.includes(k))
    throw new Error(`${w}: \`book.hours\` has "${k}", which is not a day. Days: ${DAYS.join(', ')}.`);
  const open = [];
  for (const d of DAYS) {
    const v = h[d];
    if (v === undefined) throw new Error(`${w}: \`book.hours.${d}\` is missing. Write null if the business is closed that day.`);
    if (v === null) continue;
    if (typeof v !== 'string' || !HOURS_RE.test(v))
      throw new Error(`${w}: \`book.hours.${d}\` is "${v}". Write it as 'HH:MM-HH:MM' in 24-hour time, like '09:00-17:30', or null for closed.`);
    const [a, z] = span(v);
    if (z <= a) throw new Error(`${w}: \`book.hours.${d}\` closes (${v.split('-')[1]}) before it opens (${v.split('-')[0]}).`);
    open.push(z - a);
  }
  if (!open.length) throw new Error(`${w}: \`book.hours\` is closed every day, so no time could ever be offered.`);
  const longest = Math.max(...open);
  b.services.forEach((s, i) => {
    const at = `book.services[${i}]${s && s.name ? ` ("${s.name}")` : ''}`;
    if (!s.name) throw new Error(`${w}: ${at} has no \`name\`.`);
    if (!Number.isInteger(s.minutes) || s.minutes < 5 || s.minutes > 720)
      throw new Error(`${w}: ${at} needs \`minutes\`, a whole number of minutes (5 to 720), from the client: it decides which times are offered.`);
    if (s.minutes > longest)
      throw new Error(`${w}: ${at} takes ${duration(s.minutes)}, longer than any day is open (${duration(longest)}), so no time could be offered.`);
    if (typeof s.price !== 'string' || !s.price.trim())
      throw new Error(`${w}: ${at} needs a \`price\` as the client gave it ('$45', 'From $45'), or 'Ask us' if they do not publish one.`);
  });
  const step = b.step === undefined ? 30 : b.step;
  if (![10, 15, 20, 30, 60].includes(step)) throw new Error(`${w}: \`book.step\` is ${step}. Start times go every 10, 15, 20, 30 or 60 minutes.`);
  if (b.clock !== undefined && !['12h', '24h'].includes(b.clock))
    throw new Error(`${w}: \`book.clock\` is "${b.clock}". It is '24h' (the default) or '12h'.`);
  if (b.days !== undefined && !(Number.isInteger(b.days) && b.days >= 1 && b.days <= 60))
    throw new Error(`${w}: \`book.days\` is how many days ahead to offer, 1 to 60.`);
  if (b.from !== undefined && !(Number.isInteger(b.from) && b.from >= 0 && b.from <= 14))
    throw new Error(`${w}: \`book.from\` is the first day offered: 0 is today, 1 tomorrow (up to 14).`);
  // A request is not a booking. Words that say otherwise do not reach the page.
  const f = b.form || {};
  for (const [k, v] of Object.entries(f))
    if (typeof v === 'string' && CLAIMS.test(v))
      throw new Error(`${w}: \`book.form.${k}\` says "${v.match(CLAIMS)[0]}". The booking layout sends a request and the\n`
        + `  business confirms it by phone, so nothing on the page may say a time is booked or confirmed.`);
  for (const s of list) {
    const blk = site[s];
    if ((s === 'how' || s === 'policies') && !(blk.items || []).every((it) => it.title && it.text))
      throw new Error(`${w}: every \`${s}.items\` entry needs a \`title\` and a \`text\`.`);
    if (s === 'faq' && !(blk.items || []).every((it) => it.q && it.a))
      throw new Error(`${w}: every \`faq.items\` entry needs a \`q\` and an \`a\`.`);
  }
}

module.exports = {
  sections,
  defaults: ['how', 'policies', 'visit', 'faq'],
  // The booking flow is the page's first screen and cannot be listed away,
  // so no section is needed to keep the form.
  required: {},
  validate, render,
  images: () => [],
  hoursRows, openingHours, duration,
  css: ['booking.css'],
  js: ['booking.js']
};
