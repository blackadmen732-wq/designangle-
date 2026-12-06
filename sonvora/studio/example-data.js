/*
 * EXAMPLE DATA. A fictional artist, fictional creators and invented numbers,
 * generated from a fixed seed so every visit shows the same thing. It exists so
 * Artist Studio can be designed and tested before any real event is recorded.
 * It is produced as raw events and goes through PULSE like real data would.
 */
(function (root) {
  'use strict';
  let seed = 4821;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const pick = (arr, w) => {
    if (!w) return arr[Math.floor(rnd() * arr.length)];
    let r = rnd() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < arr.length; i++) { r -= w[i]; if (r <= 0) return arr[i]; }
    return arr[arr.length - 1];
  };
  const DAY = 86400000;
  const NOW = Date.UTC(2026, 11, 6, 12);
  const START = NOW - 130 * DAY;
  const iso = (ms) => new Date(ms).toISOString();

  const artist = { name: 'Noah Vale', first: 'Noah', id: 'ART-00821', handle: '@noahvale' };
  const tracks = {
    'SON-04821': { title: 'After the Rain', weight: 5, length: 204, hot: [42, 58] },
    'SON-04822': { title: 'Midnight', weight: 2.4, length: 168, hot: [12, 30] },
    'SON-04823': { title: 'Horizons', weight: 1.8, length: 252, hot: [80, 101] },
    'SON-04824': { title: 'Blue Hour', weight: 1, length: 175, hot: [0, 16] },
  };
  const trackIds = Object.keys(tracks);

  const a = ['visual', 'motion', 'cinematic', 'frame', 'story', 'night', 'pixel', 'wander', 'slow', 'paper', 'north', 'echo', 'lumen', 'drift', 'still', 'grain'];
  const b = ['studio', 'works', 'films', 'cuts', 'diaries', 'reels', 'lab', 'house', 'kai', 'mara', 'theo', 'juno', 'edits', 'world', 'frames', 'tapes'];
  const creators = [];
  const used = new Set();
  while (creators.length < 140) {
    const h = '@' + pick(a) + pick(b) + (rnd() < .3 ? Math.floor(rnd() * 90 + 10) : '');
    if (used.has(h)) continue;
    used.add(h);
    creators.push({ id: 'CR-' + (1000 + creators.length), handle: h, platform: pick(['tiktok', 'instagram', 'youtube'], [5, 3.2, 1.8]), cinevora: rnd() < .35, connected: rnd() < .55 });
  }

  const categories = ['Cinematic', 'Animation', 'Lifestyle', 'Gaming', 'Travel', 'Other'];
  const catW = [38, 24, 16, 12, 7, 3];
  const titles = {
    Cinematic: ['Short film', 'Rain sequence', 'Night drive', 'Trailer cut', 'Moodboard film'],
    Animation: ['Animated short', 'Loop study', 'Anime edit', 'Character reel'],
    Lifestyle: ['Morning routine', 'Studio vlog', 'Cafe day'],
    Gaming: ['Montage', 'Cinematic replay', 'Speedrun edit'],
    Travel: ['Travel montage', 'Coastline', 'City walk'],
    Other: ['Product reel', 'Wedding teaser'],
  };

  const events = [];
  let licence = 9000, vid = 70000;
  const nPlacements = 340;
  for (let i = 0; i < nPlacements; i++) {
    const c = pick(creators, creators.map((x, k) => 1 / (1 + k * 0.04)));   // some creators come back often
    const trackId = pick(trackIds, trackIds.map((k) => tracks[k].weight));
    const t = tracks[trackId];
    // more activity recently: the music is catching on
    const posted = NOW - Math.floor(Math.pow(rnd(), 1.6) * 125 * DAY) - 3600000;
    const dl = posted - Math.floor((1 + rnd() * 6) * DAY);
    const lic = 'LIC-' + (licence++);
    events.push({ type: 'download', at: iso(dl), trackId, creatorId: c.id, licenseId: lic });
    if (rnd() < .25) events.push({ type: 'download', at: iso(dl + 3600000), trackId, creatorId: c.id, licenseId: 'LIC-' + (licence++) });
    const category = pick(categories, catW);
    let evidence = 'reported';
    if (c.cinevora) {
      evidence = 'cinevora';
      const len = 12 + Math.floor(rnd() * 14);
      const centre = rnd() < .7 ? (t.hot[0] + t.hot[1]) / 2 + (rnd() - .5) * 6 : rnd() * (t.length - len);
      const s = Math.max(0, Math.round(centre - len / 2));
      events.push({ type: 'export', at: iso(posted - 7200000), trackId, creatorId: c.id, projectId: 'PRJ-' + vid, licenseId: lic, segment: [s, s + len] });
    }
    if (c.connected) evidence = rnd() < .5 ? 'audio_match' : 'owner_verified';
    const videoId = String(vid++);
    events.push({ type: 'placement', at: iso(posted), trackId, creatorId: c.id, handle: c.handle, platform: c.platform, videoId, category, title: pick(titles[category]), evidence: c.cinevora && !c.connected ? 'cinevora' : evidence });
    if (rnd() < .12) events.push({ type: 'placement', at: iso(posted + DAY), trackId, creatorId: c.id, handle: c.handle, platform: c.platform, videoId, category, title: 'dup', evidence: 'reported' }); // the same link sent twice

    // cumulative views, read every two days by the sync worker
    const reach = Math.round(Math.exp(7.2 + rnd() * 3.4) * (c.platform === 'tiktok' ? 1.25 : c.platform === 'youtube' ? .8 : 1));
    const tau = (1.5 + rnd() * 4) * DAY;
    for (let s = posted + 6 * 3600000; s <= NOW; s += 2 * DAY) {
      const views = Math.round(reach * (1 - Math.exp(-(s - posted) / tau)));
      events.push({ type: 'snapshot', at: iso(s), platform: c.platform, videoId, views, likes: Math.round(views * .061) });
    }
    // some of the people who watched come looking for the artist
    const clicks = Math.round(reach * (.0035 + rnd() * .004));
    for (let k = 0; k < clicks; k++) {
      const at = posted + Math.pow(rnd(), 2) * Math.min(tau * 3, NOW - posted);
      const target = pick(['instagram', 'tiktok', 'spotify', 'youtube'], [c.platform === 'instagram' ? 5 : 2, c.platform === 'tiktok' ? 5 : 2, 2.5, 1]);
      events.push({ type: 'referral', at: iso(at), target, visitor: 'v' + Math.floor(rnd() * clicks * .8) + '-' + i });
      if (rnd() < .55) events.push({ type: 'visit', at: iso(at - 60000), visitor: 'v' + Math.floor(rnd() * clicks) + '-' + i });
    }
  }
  // extra downloads that never became a registered video
  for (let i = 0; i < 620; i++) {
    const c = pick(creators);
    events.push({ type: 'download', at: iso(NOW - Math.floor(Math.pow(rnd(), 1.4) * 125 * DAY)), trackId: pick(trackIds, trackIds.map((k) => tracks[k].weight)), creatorId: c.id, licenseId: 'LIC-' + (licence++) });
  }
  // the artist's own connected accounts: TikTok and Instagram. Spotify is not connected.
  let tk = 3120, ig = 1840;
  for (let d = START; d <= NOW; d += DAY) {
    const recent = 1 + 2.5 * Math.max(0, 1 - (NOW - d) / (90 * DAY));
    tk += Math.round((4 + rnd() * 10) * recent); ig += Math.round((2 + rnd() * 6) * recent);
    events.push({ type: 'followers', at: iso(d), platform: 'tiktok', count: tk });
    events.push({ type: 'followers', at: iso(d), platform: 'instagram', count: ig });
  }
  events.sort((x, y) => (x.at < y.at ? -1 : 1));

  root.EXAMPLE = { artist, tracks, events, now: NOW, connected: { tiktok: true, instagram: true, spotify: false, youtube: false } };
})(typeof self !== 'undefined' ? self : this);
