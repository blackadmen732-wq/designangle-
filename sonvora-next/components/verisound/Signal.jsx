'use client';
import { useEffect, useRef } from 'react';

// The hero's moving picture: a spectrogram that scrolls left with a waveform drawn over it. It is drawn
// from a made-up signal (a few drifting harmonic stacks and some noise), not from any recording or
// analysis, and says so in its label. It stops when off screen and stays still under reduced motion.
export default function Signal({ height = 360, label = 'Illustration of a spectrogram and waveform, drawn from a synthetic signal' }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bins = 96;
    let cols = 0, w = 0, h = 0, dpr = 1, raf = 0, visible = true, t = 0;
    let img, data, colW = 3;
    // a small fixed palette: near-black through deep blue to white
    const ramp = (v) => {
      v = Math.max(0, Math.min(1, v));
      const r = v < 0.6 ? 8 + v * 40 : 32 + (v - 0.6) * 555;
      const g = v < 0.6 ? 10 + v * 95 : 67 + (v - 0.6) * 470;
      const b = v < 0.6 ? 14 + v * 330 : 212 + (v - 0.6) * 107;
      return [Math.min(255, r), Math.min(255, g), Math.min(255, b)];
    };
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const column = (x) => {
      // three voices whose fundamentals wander slowly, each with falling harmonics
      const out = new Float32Array(bins);
      const f = [14 + 6 * Math.sin(x / 47), 22 + 8 * Math.sin(x / 71 + 1.7), 9 + 3 * Math.sin(x / 29 + 4)];
      const amp = [0.55 + 0.35 * Math.sin(x / 23), 0.45 + 0.4 * Math.sin(x / 37 + 2), 0.35 + 0.3 * Math.sin(x / 13 + 1)];
      for (let i = 0; i < bins; i++) out[i] = 0.06 + 0.1 * rnd() * (1 - i / bins);
      f.forEach((f0, v) => {
        for (let k = 1; k * f0 < bins; k++) {
          const c = k * f0, a = Math.max(0, amp[v]) / (k * 0.9);
          for (let i = Math.max(0, Math.floor(c - 3)); i < Math.min(bins, c + 3); i++) out[i] += a * Math.exp(-((i - c) ** 2) / 1.6);
        }
      });
      if (Math.sin(x / 9) > 0.93) for (let i = 0; i < bins; i++) out[i] += 0.35 * rnd(); // a percussive hit
      return out;
    };
    let history = [];
    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      colW = w < 600 ? 2 : 3;
      cols = Math.ceil(w / colW) + 1;
      while (history.length < cols) history.push(column(t++));
      history = history.slice(-cols);
    };
    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const specH = h * 0.78, bh = specH / bins;
      for (let c = 0; c < history.length; c++) {
        const col = history[c];
        const fade = Math.min(1, c / (history.length * 0.35)); // older columns fade into the ground
        for (let i = 0; i < bins; i++) {
          const v = Math.min(1, col[i]) * fade;
          if (v < 0.09) continue;
          const [r, g, b] = ramp(v);
          ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
          ctx.fillRect(c * colW, specH - (i + 1) * bh, colW + 0.5, bh + 0.5);
        }
      }
      // waveform across the bottom, its envelope following the loudness of each column
      const mid = specH + (h - specH) / 2, amp = (h - specH) * 0.42;
      ctx.beginPath();
      for (let c = 0; c < history.length; c++) {
        const col = history[c];
        let e = 0; for (let i = 0; i < 24; i++) e += col[i];
        e = Math.min(1, e / 6);
        const x = c * colW, y = mid + Math.sin((c + t) * 1.9) * amp * e * Math.sin((c + t) * 0.31);
        c ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.strokeStyle = 'rgba(122, 162, 255, 0.9)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
    };
    let last = 0;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (!visible || now - last < 33) return; // about 30 columns a second is enough
      last = now;
      history.push(column(t++));
      if (history.length > cols) history.shift();
      draw();
    };
    size(); draw();
    const ro = new ResizeObserver(() => { size(); draw(); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(canvas);
    if (!still) raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, []);
  return <canvas ref={ref} className="vs-signal" style={{ height }} role="img" aria-label={label} />;
}
