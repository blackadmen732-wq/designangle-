/* SONVORA Usage Rights: the one list of what an artist can allow, used by the song page, Discover,
   the Studio and CINEVORA's handoff, so the words and the rules never drift apart.
   The download service (supabase/functions/listen) holds the same keys and checks every download.

   - The artist decides each use, per song. Nothing is allowed until they tick it.
   - Protected uses are never licensed through SONVORA, whatever the artist ticks.
   - Credit to the artist and to SONVORA is part of every licence SONVORA issues; the artist accepts
     it and cannot switch it off. It applies to SONVORA licences only, not ones they grant elsewhere.
   - Permissions are filters, never ranking hints: a song that does not allow a use is left out of
     anything offered for that use (Discover's filters, CINEVORA, a future recommender).
   DRAFT TERMS: the wording needs legal review before launch. */
(function () {
  var USES = [
    { key: 'online_video', col: 'allow_online_video', label: 'Social media videos', hint: 'YouTube, Instagram and TikTok.' },
    { key: 'film', col: 'allow_film', label: 'Films and animations', hint: 'Short films, anime edits and cinematic projects.' },
    { key: 'games', col: 'allow_games', label: 'Games', hint: 'Roblox, independent games and other interactive work.' },
    { key: 'monetized', col: 'allow_monetized', label: 'Monetized content', hint: 'Videos that earn money for the person who made them.' },
    { key: 'commercial', col: 'allow_commercial', label: 'Commercial advertising', hint: 'Adverts, brand campaigns and paid client work.' },
    { key: 'ai_assisted', col: 'allow_ai_assisted', label: 'AI-assisted production', hint: 'AI tools that edit, cut or sync the song to picture. The song is not learned from or imitated.' },
    { key: 'ai_visuals', col: 'allow_ai_visuals', label: 'AI-generated visuals', hint: 'Films and animations with AI-generated imagery.' },
    { key: 'modifications', col: 'allow_modifications', label: 'Music modifications', hint: 'Remixes, speed changes and other changes to the audio.' }
  ];
  var PROTECTED = [
    { label: 'AI model training', hint: 'Teaching an AI to make music from this recording.' },
    { label: 'Voice cloning', hint: "Copying or imitating the artist's voice." },
    { label: 'Redistributing the song on its own', hint: 'Re-uploading, selling or sharing the recording by itself.' }
  ];
  // the version of the credit and licence terms an artist accepts per song (tracks.attribution_terms)
  var TERMS = 'sonvora-2026-12-draft';

  function byKey(k) { for (var i = 0; i < USES.length; i++) if (USES[i].key === k) return USES[i]; return null; }
  // the uses a song allows; columns the database does not have yet read as not allowed
  function allowed(song) { return USES.filter(function (u) { return !!(song && song[u.col]); }); }
  // a mandatory filter: true only if the song allows every one of these uses
  function permits(song, keys) { return (keys || []).every(function (k) { var u = byKey(k); return !!(u && song && song[u.col]); }); }
  // the full set is known only once the database has the new columns (20261208140000)
  function complete(row) { return !!row && 'allow_film' in row; }

  // the song's own tag, so a video can be traced to one song even when titles repeat: #SV1001
  function tag(id) { return '#' + String(id || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase(); }
  function handle(v) {
    v = String(v || '').trim(); if (!v) return '';
    v = v.replace(/^https?:\/\/(www\.)?(instagram|tiktok|youtube)\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
    return /^[A-Za-z0-9._-]{1,40}$/.test(v) ? '@' + v : '';
  }
  // SONVORA's own handles come from config.js (cfg.handles); with none set, the name is used plainly
  function ours(platform) { var h = ((window.SONVORA || {}).handles || {})[platform]; return handle(h) || 'SONVORA'; }

  var PLATFORMS = [['instagram', 'Instagram'], ['youtube', 'YouTube'], ['tiktok', 'TikTok']];
  /* the credit to paste, for one platform. s: { id or track, title, artist or artist_name,
     instagram, tiktok, youtube } (a song or a licence). The artist's handle on that platform, else
     their name; never a handle they did not give. */
  function credits(s, platform) {
    var artist = s.artist || s.artist_name || 'the artist';
    var h = platform === 'youtube' ? handle(s.youtube) : platform === 'tiktok' ? handle(s.tiktok) : platform === 'instagram' ? handle(s.instagram) : '';
    if (!h && !platform) h = handle(s.instagram) || handle(s.tiktok) || handle(s.youtube);
    return ['Music: ' + s.title + ' \u2014 ' + (h || artist),
      'Music provided by ' + ours(platform || 'instagram'),
      '#SONVORA ' + tag(s.track || s.id)].join('\n');
  }

  window.SVRights = { USES: USES, PROTECTED: PROTECTED, TERMS: TERMS, PLATFORMS: PLATFORMS, byKey: byKey, allowed: allowed, permits: permits, complete: complete, tag: tag, handle: handle, credits: credits };
})();
