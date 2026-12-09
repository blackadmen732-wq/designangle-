// Reads what a recording already says about itself, in the browser, so the artist
// checks details instead of typing them. Nothing here is sent anywhere.
(function (root) {
  'use strict';

  const EXT_MIME = { mp3: 'audio/mpeg', wav: 'audio/wav', flac: 'audio/flac', aac: 'audio/aac', m4a: 'audio/mp4', aif: 'audio/aiff', aiff: 'audio/aiff', ogg: 'audio/ogg' };
  const MAX = 50 * 1024 * 1024;

  function ext(name) { const m = /\.([a-z0-9]+)$/i.exec(name); return m ? m[1].toLowerCase() : ''; }
  function mimeOf(file) { return EXT_MIME[ext(file.name)] || (file.type.startsWith('audio/') ? file.type : ''); }

  async function sha256(buf) {
    const d = await crypto.subtle.digest('SHA-256', buf);
    return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  // ID3v2 text frames: title, artist, BPM, key. Enough for most MP3s from a DAW or distributor.
  function id3(buf) {
    const b = new Uint8Array(buf), out = {};
    if (b.length < 10 || b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return out;
    const ver = b[3];
    const syncsafe = (i) => (b[i] << 21) | (b[i + 1] << 14) | (b[i + 2] << 7) | b[i + 3];
    const end = Math.min(b.length, 10 + syncsafe(6));
    const want = { TIT2: 'title', TPE1: 'artist', TBPM: 'bpm', TKEY: 'key', TCON: 'genre' };
    let i = 10;
    while (i + 10 < end) {
      const id = String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
      if (!/^[A-Z0-9]{4}$/.test(id)) break;
      const size = ver === 4 ? syncsafe(i + 4) : (b[i + 4] << 24) | (b[i + 5] << 16) | (b[i + 6] << 8) | b[i + 7];
      if (size <= 0 || i + 10 + size > end) break;
      if (want[id]) {
        const enc = b[i + 10], body = b.subarray(i + 11, i + 10 + size);
        const dec = enc === 1 || enc === 2 ? new TextDecoder(enc === 2 ? 'utf-16be' : 'utf-16') : new TextDecoder(enc === 3 ? 'utf-8' : 'latin1');
        const text = dec.decode(body).replace(/\u0000/g, '').trim();
        if (text) out[want[id]] = text;
      }
      i += 10 + size;
    }
    return out;
  }

  // "02 - After the Rain (Final Master).wav" -> "After the Rain"
  function titleFromName(name) {
    return name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').replace(/^\s*\d{1,3}\s*[-.)]\s*/, '')
      .replace(/\s*[\[(](final|master|mastered|mix|v\d+|wip|demo)[^\])]*[\])]\s*$/i, '').replace(/\s{2,}/g, ' ').trim();
  }

  // Tempo from the energy envelope: onset strength, then autocorrelation over 70-180 BPM.
  // An estimate, and labelled as one wherever it is shown.
  function estimateBpm(audio) {
    const sr = audio.sampleRate, ch = audio.getChannelData(0);
    const hop = 512, n = Math.floor(ch.length / hop);
    if (n < 400) return null;
    const env = new Float32Array(n);
    let prev = 0;
    for (let f = 0; f < n; f++) {
      let e = 0; const s = f * hop;
      for (let k = 0; k < hop; k++) { const v = ch[s + k]; e += v * v; }
      e = Math.sqrt(e / hop);
      env[f] = Math.max(0, e - prev); prev = e;
    }
    const fps = sr / hop, lo = Math.floor(fps * 60 / 180), hi = Math.ceil(fps * 60 / 70);
    let best = 0, bestLag = 0;
    const len = Math.min(n, Math.floor(fps * 90));
    for (let lag = lo; lag <= hi; lag++) {
      let acc = 0;
      for (let f = 0; f + lag < len; f++) acc += env[f] * env[f + lag];
      acc /= (len - lag);
      if (acc > best) { best = acc; bestLag = lag; }
    }
    return bestLag ? Math.round(60 * fps / bestLag) : null;
  }

  // A waveform: the loudest moment in each of 96 slices, scaled so the loudest slice is 100.
  // Only a picture of loudness; no sound can be rebuilt from it.
  function peaksOf(audio, bars) {
    bars = bars || 96;
    const chans = []; for (let c = 0; c < Math.min(audio.numberOfChannels, 2); c++) chans.push(audio.getChannelData(c));
    const n = chans[0].length, step = Math.max(1, Math.floor(n / bars)), out = [];
    for (let b = 0; b < bars; b++) {
      let m = 0; const s = b * step, e = Math.min(n, s + step);
      for (const ch of chans) for (let i = s; i < e; i += 4) { const v = Math.abs(ch[i]); if (v > m) m = v; }
      out.push(m);
    }
    const top = Math.max(...out);
    return top > 0 ? out.map((v) => Math.round((v / top) * 100)) : null;
  }

  async function inspect(file) {
    if (file.size > MAX) throw Object.assign(new Error('too_big'), { code: 'too_big' });
    const mime = mimeOf(file);
    if (!mime) throw Object.assign(new Error('not_audio'), { code: 'not_audio' });
    const buf = await file.arrayBuffer();
    const [hash, tags] = await Promise.all([sha256(buf), Promise.resolve(id3(buf))]);
    const info = { hash, mime, size: file.size, name: file.name, ext: ext(file.name) || mime.split('/')[1], tags,
      title: tags.title || titleFromName(file.name) };
    try {
      const ctx = new (root.AudioContext || root.webkitAudioContext)();
      const audio = await ctx.decodeAudioData(buf.slice(0));
      ctx.close && ctx.close();
      info.duration = Math.round(audio.duration * 100) / 100;
      info.channels = audio.numberOfChannels;
      info.peaks = peaksOf(audio);
      const tagBpm = parseFloat(tags.bpm);
      info.bpm = tagBpm > 30 && tagBpm < 300 ? { value: tagBpm, from: 'file' } : (() => { const v = estimateBpm(audio); return v ? { value: v, from: 'estimate' } : null; })();
    } catch {
      info.undecodable = true;     // the server will still analyse it; the browser just could not
    }
    // the browser resamples while decoding, so the file's own rate comes from its header
    const h = new DataView(buf, 0, Math.min(64, buf.byteLength));
    if (buf.byteLength > 28 && h.getUint32(0) === 0x52494646 && h.getUint32(8) === 0x57415645) info.sampleRate = h.getUint32(24, true);
    if (buf.byteLength > 22 && h.getUint32(0) === 0x664c6143) info.sampleRate = (h.getUint32(18) >>> 12);
    if (tags.key) info.key = tags.key;
    return info;
  }

  root.SonvoraAudio = { inspect, titleFromName, id3, peaksOf, MAX };
})(typeof self !== 'undefined' ? self : this);
