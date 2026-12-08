/* The picture editor for cover art and the profile photo.
   Drop or choose a picture, drag it into place, zoom, and see it at the sizes people will see it
   before anything is uploaded. Nothing leaves the browser until "Use this" is pressed; the result is
   re-drawn on a canvas, so camera data (location included) is not carried over.
   SVCover.open(file, { round, size, noun }) resolves to a Blob, or null when cancelled. */
(function () {
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  async function read(file) {
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) throw 'Please choose a JPG, PNG or WebP picture.';
    if (file.size > 20 * 1024 * 1024) throw 'That picture is over 20 MB. Please choose a smaller one.';
    var bmp; try { bmp = await createImageBitmap(file); } catch (e) { throw 'That picture could not be read. Please try another.'; }
    if (Math.min(bmp.width, bmp.height) < 300) throw 'That picture is too small. Please use one at least 300 pixels on each side.';
    return bmp;
  }

  function open(file, opts) {
    opts = opts || {};
    var noun = opts.noun || 'cover', round = !!opts.round, size = opts.size || 1200;
    return read(file).then(function (bmp) {
      return new Promise(function (done) {
        var W = bmp.width, H = bmp.height, min = Math.min(W, H);
        var d = el('dialog', 'pic-edit' + (round ? ' is-round' : ''));
        d.setAttribute('aria-labelledby', 'pic-edit-h');
        var h = el('h2', 'pic-edit-h', round ? 'Place your photo' : 'Place your cover'); h.id = 'pic-edit-h';
        var tip = el('p', 'hint', 'Drag the picture to move it. Use the slider, or pinch, to zoom.');

        var stage = el('div', 'pic-stage'); stage.tabIndex = 0;
        stage.setAttribute('role', 'img');
        stage.setAttribute('aria-label', 'Picture position. Arrow keys move it, plus and minus zoom.');
        var cv = el('canvas'), grid = el('span', 'pic-grid'); grid.setAttribute('aria-hidden', 'true');
        stage.append(cv, grid);

        var zl = el('label', 'pic-zoom'), zs = el('span', null, 'Zoom'), z = el('input');
        z.type = 'range'; z.min = '1'; z.max = '4'; z.step = '0.01'; z.value = '1';
        zl.append(zs, z);

        // the same crop at the sizes it will really be seen
        var where = round ? [['On your page', 96], ['Next to a song', 40], ['In a credit', 28]]
                          : [['Song page', 120], ['On a shelf', 72], ['In a list', 48], ['In the player', 40]];
        var pv = el('div', 'pic-previews'), minis = [];
        where.forEach(function (w) {
          var f = el('figure', 'pic-mini'), c = el('canvas'); c.style.width = c.style.height = w[1] + 'px';
          f.append(c, el('figcaption', null, w[0])); pv.append(f); minis.push([c, w[1]]);
        });
        var q = el('p', 'pic-quality'); q.setAttribute('aria-live', 'polite');

        var bar = el('div', 'pic-actions');
        var reset = el('button', 'link', 'Start again'); reset.type = 'button';
        var cancel = el('button', 'btn btn-outline', 'Cancel'); cancel.type = 'button';
        var ok = el('button', 'btn', 'Use this ' + noun); ok.type = 'button';
        bar.append(reset, cancel, ok);

        var left = el('div', 'pic-left'); left.append(stage, zl);
        var right = el('div', 'pic-right'); right.append(el('p', 'pic-label', 'How it will look'), pv, q);
        var body = el('div', 'pic-body'); body.append(left, right);
        d.append(h, tip, body, bar);
        document.body.append(d);

        var S = 0, k = 1, ox = 0, oy = 0, dpr = Math.min(2, window.devicePixelRatio || 1);
        function base() { return S / min; }
        function clamp() { ox = Math.min(0, Math.max(S - W * k, ox)); oy = Math.min(0, Math.max(S - H * k, oy)); }
        function fit() { S = stage.clientWidth; k = base() * Number(z.value); }
        function centre() { z.value = '1'; fit(); ox = (S - W * k) / 2; oy = (S - H * k) / 2; clamp(); }
        function crop() { return { sx: -ox / k, sy: -oy / k, side: S / k }; }
        function draw() {
          cv.width = cv.height = Math.round(S * dpr); cv.style.width = cv.style.height = S + 'px';
          var g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
          g.setTransform(dpr, 0, 0, dpr, 0, 0); g.drawImage(bmp, ox, oy, W * k, H * k);
          var c = crop();
          minis.forEach(function (m) {
            var px = Math.round(m[1] * dpr); m[0].width = m[0].height = px;
            var mg = m[0].getContext('2d'); mg.imageSmoothingQuality = 'high'; mg.drawImage(bmp, c.sx, c.sy, c.side, c.side, 0, 0, px, px);
          });
          // honest about sharpness: the number of real pixels inside the square
          var side = Math.round(c.side);
          q.className = 'pic-quality' + (side < 600 ? ' is-soft' : '');
          q.textContent = side >= 1200 ? 'Sharp at every size (' + side + ' pixels square).'
            : side >= 600 ? 'Good (' + side + ' pixels square). A larger original would be sharper on big screens.'
            : 'This may look soft on big screens (' + side + ' pixels square). Zoom out, or use a picture at least 1200 pixels wide.';
        }
        function zoomTo(v) {
          var cx = (S / 2 - ox) / k, cy = (S / 2 - oy) / k;
          z.value = String(Math.min(4, Math.max(1, v))); fit();
          ox = S / 2 - cx * k; oy = S / 2 - cy * k; clamp(); draw();
        }

        // drag with a finger or mouse; two fingers pinch to zoom
        var pts = new Map(), last = null, pinch = null;
        stage.addEventListener('pointerdown', function (e) { stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); stage.classList.add('is-moving'); last = [e.clientX, e.clientY]; pinch = null; });
        stage.addEventListener('pointermove', function (e) {
          if (!pts.has(e.pointerId)) return;
          pts.set(e.pointerId, [e.clientX, e.clientY]);
          if (pts.size === 2) {
            var p = Array.from(pts.values()), dist = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]);
            if (pinch) zoomTo(Number(z.value) * dist / pinch); pinch = dist; return;
          }
          ox += e.clientX - last[0]; oy += e.clientY - last[1]; last = [e.clientX, e.clientY]; clamp(); draw();
        });
        function up(e) { pts.delete(e.pointerId); if (!pts.size) stage.classList.remove('is-moving'); pinch = null; var p = Array.from(pts.values())[0]; if (p) last = p; }
        stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
        stage.addEventListener('wheel', function (e) { e.preventDefault(); zoomTo(Number(z.value) * (e.deltaY < 0 ? 1.06 : 1 / 1.06)); }, { passive: false });
        stage.addEventListener('keydown', function (e) {
          var m = { ArrowLeft: [10, 0], ArrowRight: [-10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key];
          if (m) { e.preventDefault(); ox += m[0]; oy += m[1]; clamp(); draw(); }
          else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomTo(Number(z.value) + .1); }
          else if (e.key === '-') { e.preventDefault(); zoomTo(Number(z.value) - .1); }
        });
        z.addEventListener('input', function () { zoomTo(Number(z.value)); });
        reset.addEventListener('click', function () { centre(); draw(); });

        var settled = false;
        function finish(v) { if (settled) return; settled = true; ro.disconnect(); d.close(); d.remove(); if (bmp.close) bmp.close(); done(v); }
        cancel.addEventListener('click', function () { finish(null); });
        d.addEventListener('cancel', function (e) { e.preventDefault(); finish(null); });
        ok.addEventListener('click', function () {
          ok.disabled = true; ok.textContent = 'Preparing…';
          var c = crop(), out = Math.max(1, Math.min(size, Math.round(c.side))), o = document.createElement('canvas');
          o.width = o.height = out; var g = o.getContext('2d'); g.imageSmoothingQuality = 'high';
          g.drawImage(bmp, c.sx, c.sy, c.side, c.side, 0, 0, out, out);
          o.toBlob(function (b) {
            if (b) return finish(b);
            o.toBlob(function (j) { finish(j || null); }, 'image/jpeg', .88);
          }, 'image/webp', .86);
        });
        var ro = new ResizeObserver(function () { if (settled) return; var keep = Number(z.value), cx = S ? (S / 2 - ox) / k : W / 2, cy = S ? (S / 2 - oy) / k : H / 2; fit(); z.value = String(keep); ox = S / 2 - cx * k; oy = S / 2 - cy * k; clamp(); draw(); }); ro.observe(stage);

        d.showModal(); centre(); draw(); stage.focus();
      });
    });
  }

  // a drop zone: dragging a picture over the box shows where it will land
  function dropZone(zone, onFile) {
    var depth = 0;
    zone.addEventListener('dragenter', function (e) { if (!hasFile(e)) return; e.preventDefault(); depth++; zone.classList.add('is-drop'); });
    zone.addEventListener('dragover', function (e) { if (!hasFile(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
    zone.addEventListener('dragleave', function () { if (--depth <= 0) { depth = 0; zone.classList.remove('is-drop'); } });
    zone.addEventListener('drop', function (e) {
      if (!hasFile(e)) return; e.preventDefault(); depth = 0; zone.classList.remove('is-drop');
      var f = e.dataTransfer.files[0]; if (f) onFile(f);
    });
  }
  function hasFile(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0; }

  window.SVCover = { open: open, dropZone: dropZone };
})();
