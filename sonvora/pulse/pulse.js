/*
 * SONVORA PULSE: turns an artist's raw event log into the numbers Artist Studio shows.
 *
 * The rules it enforces (from the tracking strategy):
 *  - A download, a CINEVORA export, a published video and an audio match are
 *    different events and are never added together.
 *  - Downloads and unique creators are counted separately: one creator who
 *    downloads 50 times is 50 downloads and 1 creator.
 *  - A video (platform + video id) counts once, however often it is submitted.
 *    Repeat submissions can only strengthen its evidence.
 *  - View counts arrive as cumulative snapshots. Views in a period are the
 *    growth between snapshots, never the sum of the snapshots.
 *  - Views are views, not people; a profile-link click is a click, not a follower.
 *  - Every placement says how we know about it (EVIDENCE below).
 *
 * Pure functions, no I/O: the same module runs in the browser and in Node tests,
 * and the backend port (FastAPI/PostgreSQL) must pass the same tests.
 *
 * Events (all have `type` and `at`, an ISO time):
 *   download   { trackId, creatorId, licenseId, uses: ['online_video', 'film', ...] }   the uses the licence covers
 *   export     { trackId, creatorId, projectId, licenseId, segment: [startSec, endSec] }   CINEVORA
 *   placement  { trackId, creatorId, platform, videoId, handle, title, category, evidence }
 *   snapshot   { platform, videoId, views, likes, comments, shares }                       cumulative
 *   referral   { target: 'instagram'|'tiktok'|'spotify'|'youtube'|'website' }              a click out from SONVORA
 *   visit      {}                                                                           artist profile page view
 * Visits and clicks carry no visitor identifier, so PULSE counts them and never claims a number of people.
 *   followers  { platform, count }                                                          artist's own connected account, cumulative
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Pulse = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Strongest first. A placement keeps the strongest evidence it has ever had.
  const EVIDENCE = {
    audio_match: { rank: 4, label: 'Audio match', verified: true, note: 'TRACE found this song in the video\'s audio' },
    owner_verified: { rank: 3, label: 'Verified post', verified: true, note: 'The creator\'s connected account confirms they posted it' },
    cinevora: { rank: 2, label: 'CINEVORA export', verified: true, note: 'Exported from CINEVORA with this song\'s licence' },
    reported: { rank: 1, label: 'Reported link', verified: false, note: 'Submitted by the creator, not yet confirmed' },
  };
  const DAY = 86400000;

  const key = (e) => e.platform + ':' + e.videoId;
  const t = (e) => Date.parse(e.at);

  // Latest cumulative value at or before `when`, per video. Views that go down
  // (a platform removing invalid views) are taken as the platform's word.
  function viewsAt(snapshots, when) {
    const out = new Map();
    for (const s of snapshots) {
      if (t(s) > when) continue;
      const k = key(s), prev = out.get(k);
      if (!prev || t(s) >= prev.at) out.set(k, { at: t(s), views: s.views, likes: s.likes || 0, comments: s.comments || 0, shares: s.shares || 0 });
    }
    return out;
  }

  function placementsOf(events) {
    const byVideo = new Map();
    for (const e of events) {
      if (e.type !== 'placement') continue;
      const k = key(e), have = byVideo.get(k);
      if (!have) { byVideo.set(k, { ...e, firstAt: t(e), submissions: 1 }); continue; }
      have.submissions++;
      if (EVIDENCE[e.evidence].rank > EVIDENCE[have.evidence].rank) have.evidence = e.evidence;
    }
    return [...byVideo.values()];
  }

  /**
   * summarize(events, { from, to, tracks })
   *   from, to   ms timestamps; the period shown
   *   tracks     { [trackId]: { title } }
   */
  function summarize(events, { from, to, tracks = {} }) {
    const inRange = (e) => { const x = t(e); return x > from && x <= to; };
    const byType = (type) => events.filter((e) => e.type === type);
    const snapshots = byType('snapshot');

    // --- who is using my music
    const downloads = byType('download').filter(inRange);
    const exports = byType('export').filter(inRange);
    const allPlacements = placementsOf(events.filter((e) => t(e) <= to));
    const newPlacements = allPlacements.filter((p) => p.firstAt > from);
    const users = new Set([...exports.map((e) => e.creatorId), ...newPlacements.map((p) => p.creatorId)]);

    // --- exposure: views gained in the period, per video
    const end = viewsAt(snapshots, to), start = viewsAt(snapshots, from);
    const gained = (p) => {
      const k = key(p), a = end.get(k), b = start.get(k);
      return a ? Math.max(0, a.views - (b ? b.views : 0)) : 0;
    };
    const total = (p) => (end.get(key(p)) || { views: 0 }).views;
    const placements = allPlacements.map((p) => ({
      ...p, viewsGained: gained(p), viewsTotal: total(p),
      likes: (end.get(key(p)) || {}).likes || 0,
      evidenceLabel: EVIDENCE[p.evidence].label, verified: EVIDENCE[p.evidence].verified,
    }));

    const sum = (arr, f) => arr.reduce((n, x) => n + f(x), 0);
    const views = sum(placements, (p) => p.viewsGained);
    const verifiedViews = sum(placements.filter((p) => p.verified), (p) => p.viewsGained);

    // daily growth: difference of day-end cumulative totals, so nothing is double counted
    const days = [];
    for (let d = from; d < to; d += DAY) {
      const a = viewsAt(snapshots, Math.min(d + DAY, to)), b = viewsAt(snapshots, d);
      let n = 0;
      for (const p of allPlacements) { const k = key(p); if (a.has(k)) n += Math.max(0, a.get(k).views - (b.has(k) ? b.get(k).views : 0)); }
      days.push({ day: new Date(d + DAY).toISOString().slice(0, 10), views: n });
    }

    const group = (f) => {
      const m = new Map();
      for (const p of placements) {
        const g = f(p); if (!m.has(g)) m.set(g, { key: g, videos: 0, views: 0, creators: new Set() });
        const r = m.get(g); r.views += p.viewsGained;
        if (p.firstAt > from) r.videos++;
        if (p.viewsGained > 0 || p.firstAt > from) r.creators.add(p.creatorId);
      }
      return [...m.values()].map((r) => ({ ...r, creators: r.creators.size })).sort((a, b) => b.views - a.views);
    };
    const platforms = group((p) => p.platform);
    const songs = group((p) => p.trackId).map((r) => {
      const dl = downloads.filter((e) => e.trackId === r.key);
      return { ...r, title: (tracks[r.key] || {}).title || r.key, downloads: dl.length, downloaders: new Set(dl.map((e) => e.creatorId)).size };
    });
    const total_ = newPlacements.length || 1;
    const categories = group((p) => p.category)
      .map((r) => ({ key: r.key, videos: r.videos, share: r.videos / total_ }))
      .filter((r) => r.videos > 0).sort((a, b) => b.videos - a.videos);

    // creators, ranked by the exposure they brought in the period
    const creators = new Map();
    for (const p of placements) {
      if (!(p.viewsGained > 0 || p.firstAt > from)) continue;
      const c = creators.get(p.creatorId) || { creatorId: p.creatorId, handle: p.handle, platforms: new Set(), videos: 0, views: 0 };
      c.platforms.add(p.platform); c.videos++; c.views += p.viewsGained; creators.set(p.creatorId, c);
    }
    const repeat = new Map();
    for (const p of allPlacements) repeat.set(p.creatorId, (repeat.get(p.creatorId) || 0) + 1);

    // --- growth as an artist
    const referrals = byType('referral').filter(inRange);
    const byTarget = {};
    for (const r of referrals) {
      byTarget[r.target] = byTarget[r.target] || { clicks: 0 };
      byTarget[r.target].clicks++;
    }
    const visits = byType('visit').filter(inRange);
    const followers = {};
    for (const f of byType('followers')) {
      const x = t(f), r = followers[f.platform] || (followers[f.platform] = {});
      if (x <= from && (!r.startAt || x > r.startAt)) { r.startAt = x; r.start = f.count; }
      if (x <= to && (!r.endAt || x > r.endAt)) { r.endAt = x; r.end = f.count; }
    }

    // --- the part of a song creators pick most (CINEVORA exports carry the segment)
    const sections = {};
    for (const e of exports) {
      if (!e.segment) continue;
      const cov = sections[e.trackId] || (sections[e.trackId] = []);
      for (let s = Math.floor(e.segment[0]); s < Math.ceil(e.segment[1]); s++) cov[s] = (cov[s] || 0) + 1;
    }
    const hotSections = Object.entries(sections).map(([trackId, cov]) => {
      let peak = 0, at = 0;
      cov.forEach((n, s) => { if (n > peak) { peak = n; at = s; } });
      let a = at, b = at;
      while (a > 0 && (cov[a - 1] || 0) >= peak * 0.8) a--;
      while ((cov[b + 1] || 0) >= peak * 0.8) b++;
      return { trackId, title: (tracks[trackId] || {}).title || trackId, start: a, end: b + 1, projects: peak };
    });

    return {
      using: {
        creators: users.size,
        videos: newPlacements.length,
        downloads: downloads.length,
        // a browser that blocks storage sends no creator code: those downloads count, but not as creators
        downloaders: new Set(downloads.map((e) => e.creatorId).filter(Boolean)).size,
        exports: exports.length,
        repeatCreators: [...repeat.values()].filter((n) => n > 1).length,
      },
      exposure: { views, verifiedViews, reportedViews: views - verifiedViews, days, platforms },
      growth: {
        profileVisits: visits.length,
        clicks: referrals.length,
        byTarget: Object.fromEntries(Object.entries(byTarget).map(([k, v]) => [k, { clicks: v.clicks }])),
        followers: Object.fromEntries(Object.entries(followers).map(([k, v]) => [k, { start: v.start ?? null, end: v.end ?? null, change: v.start != null && v.end != null ? v.end - v.start : null }])),
      },
      // what creators licensed the music for, from the uses each download covers. One download can
      // cover several uses, so these are shares of downloads and do not add up to 100%.
      licensedFor: (() => {
        const withUses = downloads.filter((e) => Array.isArray(e.uses) && e.uses.length), c = {};
        for (const e of withUses) for (const u of new Set(e.uses)) c[u] = (c[u] || 0) + 1;
        return { downloads: withUses.length, uses: Object.entries(c).map(([key, n]) => ({ key, downloads: n, share: n / withUses.length })).sort((a, b) => b.downloads - a.downloads || (a.key < b.key ? -1 : 1)) };
      })(),
      songs, categories, hotSections,
      creators: [...creators.values()].map((c) => ({ ...c, platforms: [...c.platforms] })).sort((a, b) => b.views - a.views),
      placements: placements.filter((p) => p.viewsGained > 0 || p.firstAt > from).sort((a, b) => b.firstAt - a.firstAt),
    };
  }

  return { summarize, EVIDENCE, DAY };
});
