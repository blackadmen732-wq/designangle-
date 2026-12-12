// SONVORA on a phone: the bar's menu, and the bar's button after the hero. phone.css shows these only
// below 720px; on a desktop this file changes nothing anyone can see.
(() => {
  const cfg = window.SONVORA || {};
  const bar = document.querySelector('header.bar');
  const nav = bar && bar.querySelector('.bar-links');

  // ---- light or dark, on the music pages: a switch in the bar, remembered on this device. The page's
  // <head> applies the choice before anything draws, so a light page never flashes dark.
  if (nav && document.body.classList.contains('dark')) {
    const root = document.documentElement, KEY = 'sonvora.theme';
    const sw = document.createElement('button');
    sw.type = 'button'; sw.className = 'theme-btn';
    const sun = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
    const moon = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
    const show = () => {
      const light = root.dataset.theme === 'light';
      sw.innerHTML = light ? moon : sun;
      sw.setAttribute('aria-label', light ? 'Switch to dark' : 'Switch to light');
      sw.title = light ? 'Dark' : 'Light';
    };
    sw.addEventListener('click', () => {
      if (root.dataset.theme === 'light') delete root.dataset.theme; else root.dataset.theme = 'light';
      try { localStorage.setItem(KEY, root.dataset.theme === 'light' ? 'light' : 'dark'); } catch {}
      show(); dispatchEvent(new Event('sonvora-theme'));
    });
    show(); nav.appendChild(sw);
  }

  // ---- the menu: every link the bar holds (some are hidden on a phone), full screen
  if (nav && nav.querySelector('.hide-phone')) {
    const icon = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'menu-btn'; btn.setAttribute('aria-label', 'Menu'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'menu');
    btn.innerHTML = icon('<path d="M4 8.5h16M4 15.5h16"/>');
    nav.appendChild(btn);

    const menu = document.createElement('div');
    menu.className = 'menu'; menu.id = 'menu'; menu.hidden = true;
    menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-modal', 'true'); menu.setAttribute('aria-label', 'Menu');
    const brand = bar.querySelector('.brand');
    menu.innerHTML = `<div class="menu-top"><a class="brand" href="${brand ? brand.getAttribute('href') : './'}"><img src="brand/lockup.svg" alt="SONVORA" width="150" height="25"></a>`
      + `<button type="button" class="menu-close" aria-label="Close menu">${icon('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>`
      + '<ul class="menu-links"></ul><div class="menu-foot"></div>';
    document.body.appendChild(menu);
    const list = menu.querySelector('.menu-links'), foot = menu.querySelector('.menu-foot'), close = menu.querySelector('.menu-close');

    // built when it opens, so it follows the bar as it is now (a link the page has shown or hidden since)
    const fill = () => {
      list.textContent = ''; foot.textContent = '';
      const seen = new Set();
      nav.querySelectorAll('a').forEach((a) => {
        if (a.hidden || a.classList.contains('bar-cta')) return;
        const href = a.getAttribute('href');
        if (seen.has(href)) return; seen.add(href);
        const li = document.createElement('li'), link = document.createElement('a');
        link.href = href; link.textContent = a.textContent.trim();
        li.appendChild(link); list.appendChild(li);
      });
      if (!seen.has('legal.html')) {
        const li = document.createElement('li'), link = document.createElement('a');
        link.href = 'legal.html'; link.textContent = 'Terms and policies';
        li.appendChild(link); list.appendChild(li);
      }
      // the one thing an artist does next: the bar's own button on the home page, else the same place
      const go = document.createElement('a');
      const cta = nav.querySelector('.bar-cta');
      go.className = 'btn btn-wide';
      if (cta) { go.href = cta.getAttribute('href'); go.textContent = cta.id === 'bar-cta' && cfg.signInOpen ? 'Upload your music' : cta.textContent.trim(); }
      else if (cfg.signInOpen) { go.href = 'start.html?next=upload'; go.textContent = 'Upload your music'; }
      else { go.href = './#join'; go.textContent = 'Get early access'; }
      foot.appendChild(go);
      if (cfg.signInOpen) {
        const s = document.createElement('a'); s.className = 'menu-quiet'; s.href = 'start.html'; s.textContent = 'Artists: sign in';
        foot.appendChild(s);
      }
    };

    let opener = null;
    const open = () => {
      fill(); opener = document.activeElement;
      menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); document.body.classList.add('menu-open');
      close.focus();
    };
    const shut = (back = true) => {
      if (menu.hidden) return;
      menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); document.body.classList.remove('menu-open');
      if (back && opener && opener.focus) opener.focus();
    };
    btn.addEventListener('click', open);
    close.addEventListener('click', () => shut());
    // following a link closes the menu; a link to this page's own section then scrolls there
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) shut(false); });
    document.addEventListener('keydown', (e) => {
      if (menu.hidden) return;
      if (e.key === 'Escape') { shut(); return; }
      if (e.key !== 'Tab') return;
      const f = [...menu.querySelectorAll('a, button')];
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    // turning a phone sideways past the menu's width closes it, so the page is never left locked
    matchMedia('(min-width: 720px)').addEventListener('change', (m) => { if (m.matches) shut(false); });
  }

  // ---- on the music pages, on a phone: a small floating bar, as in an app (phone width only, music.css).
  // It gives way to the player while a song is loaded.
  if (document.body.classList.contains('dark')) {
    const home = /\/(index\.html)?$/.test(location.pathname);
    const ic = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const f = document.createElement('nav'); f.className = 'float-nav'; f.setAttribute('aria-label', 'Quick');
    const disc = /\/discover(\.html)?$/.test(location.pathname);
    const items = [
      [home ? '#top' : './', 'Home', ic('<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>'), () => home],
      ['discover.html', 'Discover', ic('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>'), () => disc && location.hash !== '#library'],
      ['discover.html#library', 'Library', ic('<path d="M5 4v16M10 4v16M15 4.5l4.5 15"/>'), () => disc && location.hash === '#library'],
      [home ? '#travel' : './#travel', 'For artists', ic('<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'), () => false],
    ];
    const links = [];
    for (const [href, label, svg, cur] of items) {
      const a = document.createElement('a'); a.href = href; a.setAttribute('aria-label', label); a.innerHTML = svg;
      f.append(a); links.push([a, cur]);
    }
    // the dot follows the page (and, on Discover, the Library tab)
    const mark = () => links.forEach(([a, cur]) => cur() ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    mark(); addEventListener('hashchange', mark);
    // on Discover the tabs change the address without a hashchange: follow their clicks too
    if (disc) document.addEventListener('click', (e) => { if (e.target.closest('.disc-tabs a, .float-nav a')) setTimeout(mark, 0); });
    document.body.append(f); document.body.classList.add('has-float');
  }

  // ---- the bar's button comes back once the hero's own button has scrolled out of view
  const heroCta = document.getElementById('primary-cta');
  if (heroCta && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      document.body.classList.toggle('past-hero', !e.isIntersecting && e.boundingClientRect.top < 0);
    }).observe(heroCta);
  }
})();
