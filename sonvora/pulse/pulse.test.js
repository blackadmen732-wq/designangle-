// node sonvora/pulse/pulse.test.js : the counting rules, each as a case that would catch it breaking.
const assert = require('assert');
const { summarize } = require('./pulse.js');

const D = (n, h = 12) => new Date(Date.UTC(2026, 10, n, h)).toISOString();
const range = { from: Date.UTC(2026, 10, 1), to: Date.UTC(2026, 10, 8) };
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok  ', name); };

test('50 downloads by one creator are 50 downloads and 1 creator', () => {
  const ev = Array.from({ length: 50 }, (_, i) => ({ type: 'download', at: D(2, 1 + (i % 20)), trackId: 'T1', creatorId: 'C1', licenseId: 'L' + i }));
  const s = summarize(ev, range);
  assert.strictEqual(s.using.downloads, 50);
  assert.strictEqual(s.using.downloaders, 1);
});

test('the strategy example: 50 downloads, 3 videos, 1 creator', () => {
  const ev = [
    ...Array.from({ length: 50 }, (_, i) => ({ type: 'download', at: D(2), trackId: 'T1', creatorId: 'C1', licenseId: 'L' + i })),
    ...[1, 2, 3].map((n) => ({ type: 'placement', at: D(3), trackId: 'T1', creatorId: 'C1', platform: 'tiktok', videoId: 'v' + n, evidence: 'reported', category: 'Travel' })),
  ];
  const s = summarize(ev, range);
  assert.deepStrictEqual([s.using.downloads, s.using.downloaders, s.using.videos, s.using.creators], [50, 1, 3, 1]);
});

test('a video submitted twice counts once and keeps the stronger evidence', () => {
  const p = { type: 'placement', trackId: 'T1', creatorId: 'C1', platform: 'tiktok', videoId: 'v1', category: 'Gaming' };
  const s = summarize([{ ...p, at: D(2), evidence: 'reported' }, { ...p, at: D(4), evidence: 'owner_verified' }, { ...p, at: D(5), evidence: 'reported' }], range);
  assert.strictEqual(s.using.videos, 1);
  assert.strictEqual(s.placements[0].evidence, 'owner_verified');
  assert.strictEqual(s.placements[0].submissions, 3);
});

test('the same video id on two platforms is two videos', () => {
  const p = { type: 'placement', at: D(2), trackId: 'T1', creatorId: 'C1', videoId: 'v1', evidence: 'reported', category: 'Gaming' };
  assert.strictEqual(summarize([{ ...p, platform: 'tiktok' }, { ...p, platform: 'youtube' }], range).using.videos, 2);
});

test('views are growth between cumulative snapshots, never their sum', () => {
  const ev = [
    { type: 'placement', at: D(1, 1), trackId: 'T1', creatorId: 'C1', platform: 'tiktok', videoId: 'v1', evidence: 'owner_verified', category: 'Travel' },
    { type: 'snapshot', at: D(1, 2), platform: 'tiktok', videoId: 'v1', views: 1000 },
    { type: 'snapshot', at: D(3), platform: 'tiktok', videoId: 'v1', views: 5000 },
    { type: 'snapshot', at: D(5), platform: 'tiktok', videoId: 'v1', views: 9000 },
  ];
  const s = summarize(ev, { from: Date.UTC(2026, 10, 2), to: range.to });
  assert.strictEqual(s.exposure.views, 8000);                 // 9000 now minus 1000 at the start, not 15000
  assert.strictEqual(s.exposure.days.reduce((n, d) => n + d.views, 0), 8000);
  assert.strictEqual(s.placements[0].viewsTotal, 9000);
});

test('verified and reported views are kept apart', () => {
  const ev = [
    { type: 'placement', at: D(2), trackId: 'T1', creatorId: 'C1', platform: 'tiktok', videoId: 'a', evidence: 'audio_match', category: 'Travel' },
    { type: 'placement', at: D(2), trackId: 'T1', creatorId: 'C2', platform: 'youtube', videoId: 'b', evidence: 'reported', category: 'Travel' },
    { type: 'snapshot', at: D(3), platform: 'tiktok', videoId: 'a', views: 700 },
    { type: 'snapshot', at: D(3), platform: 'youtube', videoId: 'b', views: 300 },
  ];
  const e = summarize(ev, range).exposure;
  assert.deepStrictEqual([e.views, e.verifiedViews, e.reportedViews], [1000, 700, 300]);
});

test('a snapshot for a video nobody registered adds no views', () => {
  const ev = [{ type: 'snapshot', at: D(3), platform: 'tiktok', videoId: 'stranger', views: 1e6 }];
  assert.strictEqual(summarize(ev, range).exposure.views, 0);
});

test('profile clicks are counted as clicks, never as people or followers', () => {
  const ev = [
    ...[1, 2, 3].map(() => ({ type: 'referral', at: D(2), target: 'instagram' })),
    { type: 'referral', at: D(2), target: 'website' },
    { type: 'visit', at: D(2) }, { type: 'visit', at: D(3) },
  ];
  const g = summarize(ev, range).growth;
  assert.deepStrictEqual(g.byTarget.instagram, { clicks: 3 });
  assert.deepStrictEqual(g.byTarget.website, { clicks: 1 });
  assert.strictEqual(g.profileVisits, 2);
  assert.strictEqual('profileVisitors' in g, false);
  assert.deepStrictEqual(g.followers, {});
});

test('follower change needs a reading before and inside the period', () => {
  const ev = [
    { type: 'followers', at: D(1, 0), platform: 'tiktok', count: 1000 },
    { type: 'followers', at: D(6), platform: 'tiktok', count: 1180 },
    { type: 'followers', at: D(6), platform: 'instagram', count: 400 },
  ];
  const f = summarize(ev, range).growth.followers;
  assert.strictEqual(f.tiktok.change, 180);
  assert.strictEqual(f.instagram.change, null);
});

test('events outside the period are left out', () => {
  const ev = [{ type: 'download', at: D(20), trackId: 'T1', creatorId: 'C1' }];
  assert.strictEqual(summarize(ev, range).using.downloads, 0);
});

test('the most-used section is found from CINEVORA export segments', () => {
  const ev = [[40, 60], [42, 58], [44, 58], [0, 15]].map((seg, i) => ({ type: 'export', at: D(2), trackId: 'T1', creatorId: 'C' + i, segment: seg }));
  const h = summarize(ev, { ...range, tracks: { T1: { title: 'Song' } } }).hotSections[0];
  assert.deepStrictEqual([h.start, h.end, h.projects], [44, 58, 3]);
});

console.log(`\n${passed} passed`);

test('downloads without a creator code count as downloads, not as one shared creator', () => {
  const ev = [
    { type: 'download', at: D(2), trackId: 'T', creatorId: null, licenseId: 'L1' },
    { type: 'download', at: D(2), trackId: 'T', creatorId: null, licenseId: 'L2' },
    { type: 'download', at: D(2), trackId: 'T', creatorId: 'a', licenseId: 'L3' },
  ];
  const u = summarize(ev, range).using;
  assert.deepStrictEqual([u.downloads, u.downloaders], [3, 1]);
});

test('what creators licensed it for: shares of downloads, a download counted once per use', () => {
  const ev = [
    { type: 'download', at: D(2), trackId: 'T', creatorId: 'a', licenseId: 'L1', uses: ['online_video', 'ai_visuals'] },
    { type: 'download', at: D(2), trackId: 'T', creatorId: 'b', licenseId: 'L2', uses: ['online_video', 'online_video'] },
    { type: 'download', at: D(2), trackId: 'T', creatorId: 'c', licenseId: 'L3', uses: ['film'] },
    { type: 'download', at: D(2), trackId: 'T', creatorId: 'd', licenseId: 'L4' },
  ];
  const l = summarize(ev, range).licensedFor;
  assert.strictEqual(l.downloads, 3);
  assert.deepStrictEqual(l.uses.map((u) => [u.key, u.downloads]), [['online_video', 2], ['ai_visuals', 1], ['film', 1]]);
  assert.strictEqual(l.uses[0].share, 2 / 3);
});
