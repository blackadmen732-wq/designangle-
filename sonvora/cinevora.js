/* CINEVORA inside SONVORA: one place for the handoff, the moments it is offered, and how they are counted.

   When it is offered: only once someone has shown they are making something, after they download a song
   or after they choose and hear a part of it. Never while music is playing, never in the way of a
   download, never as a pop-up. Browsing and listening stay clean.

   The handoff: before CINEVORA launches, the link goes to cinevora.html carrying the song and the part, so
   the early-access sign-up remembers where the person came from. Once config.js has cinevora.url, the same
   link opens CINEVORA with a reference CINEVORA must check with SONVORA before it trusts anything
   (docs: sonvora/CINEVORA-HANDOFF.md). The link never carries the recording or a claim of permission.

   Counting: each moment seen, each click and each sign-up is one row in CINEVORA's own funnel. It is not
   an artist's PULSE event and never touches how songs are ranked. Nothing here identifies the person. */
(function () {
  var cfg = function () { return (window.SONVORA || {}).cinevora || {}; };
  var launched = function () { var u = cfg().url; return !!(u && /^https:\/\//.test(u)); };
  var api = (window.SONVORA || {}).supabaseUrl || '';
  var mmss = function (s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // the funnel: seen once per place per tab, clicks every time; failures are silent
  function count(stage, place, track) {
    try {
      if (stage === 'seen') { var k = 'sonvora.cine.' + place + '.' + (track || ''); if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); }
      if (!api) return;
      fetch(api + '/functions/v1/listen', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cinevora', stage: stage, place: place, track: track || null }) }).catch(function () {});
    } catch (e) {}
  }

  // where "Create with this song" goes. opts: { from, to, licence, place }
  function handoff(song, opts) {
    opts = opts || {};
    var p = new URLSearchParams();
    p.set('source', 'sonvora');
    if (song && song.id) p.set('track', song.id);
    if (opts.from != null && opts.to != null) { p.set('start', String(Math.round(opts.from))); p.set('end', String(Math.round(opts.to))); }
    if (opts.licence && /^LIC-[A-Z0-9-]{4,40}$/.test(opts.licence)) p.set('licence', opts.licence);
    if (opts.place) p.set('place', opts.place);
    if (launched()) { var u = new URL(cfg().url); p.forEach(function (v, k) { u.searchParams.set(k, v); }); return u.href; }
    return 'cinevora.html?' + p.toString();
  }

  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // CINEVORA makes AI-generated video, so it is offered only for songs whose artist allows that use
  function allowed(song) { return !window.SVRights || window.SVRights.permits(song, ['ai_visuals']); }

  // after a download: the person has their music and is about to make something
  function afterDownload(host, song, opts) {
    opts = opts || {};
    if (!allowed(song)) return null;
    var box = el('section', 'cine-moment'); box.setAttribute('aria-labelledby', 'cm-h');
    box.append(el('p', 'eyebrow', 'CINEVORA'));
    var h = el('h3', 'cine-moment-h', "You've found your sound. Now create."); h.id = 'cm-h'; box.append(h);
    box.append(el('p', 'cine-moment-p', launched() ? 'Open a new project with this song already on the timeline.' : 'Turn this song into a video. CINEVORA is not open yet; get early access and it will be waiting for you.'));
    if (opts.from != null && opts.to != null) {
      var sel = el('p', 'cine-moment-sel'); sel.append(el('span', null, 'Your part'), el('b', null, mmss(opts.from) + ' – ' + mmss(opts.to))); box.append(sel);
    }
    var row = el('div', 'cine-moment-actions');
    var go = el('a', 'btn', launched() ? 'Create with this song' : 'Get early access'); go.href = handoff(song, { from: opts.from, to: opts.to, licence: opts.licence, place: 'download' });
    if (launched()) go.rel = 'noopener';
    go.addEventListener('click', function () { count('click', 'download', song.id); });
    var more = el('a', 'link', 'Keep discovering music'); more.href = 'discover.html';
    row.append(go, more); box.append(row);
    host.append(box);
    count('seen', 'download', song.id);
    return box;
  }

  // after choosing and hearing a part: one quiet line, never a card
  function afterHighlight(host, song, from, to) {
    if (!allowed(song)) return null;
    var a = host.querySelector('.cine-line');
    if (!a) { a = el('a', 'cine-line'); a.append(el('span', 'cine-line-k', 'CINEVORA'), el('span', null, 'Bring this moment to life')); host.append(a);
      a.addEventListener('click', function () { count('click', 'highlight', song.id); }); }
    a.href = handoff(song, { from: from, to: to, place: 'highlight' });
    if (launched()) a.rel = 'noopener';
    a.hidden = false;
    count('seen', 'highlight', song.id);
    return a;
  }

  window.SVCine = { launched: launched, handoff: handoff, count: count, afterDownload: afterDownload, afterHighlight: afterHighlight, allowed: allowed, mmss: mmss };
})();
