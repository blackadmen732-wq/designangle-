// Shared by the public pages: the bar's one button goes where an artist should go next.
(() => {
  const cfg = window.SONVORA || {};
  document.querySelectorAll('[data-cta]').forEach((a) => {
    if (cfg.signInOpen) { a.textContent = 'Upload your music'; a.href = 'start.html'; }
  });
})();
