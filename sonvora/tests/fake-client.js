/* A stand-in for the Supabase client, for rendering the studio's states in a test browser.
   Test fixture only: never copied into dist/ and never shown to anyone as real data.
   Set window.__SONVORA_SCENARIO = { user, profile, tracks, screening, appeals, events, fail }
   before the page's scripts run; this builds window.__sonvoraTestClient from it. */
(function () {
  var sc = window.__SONVORA_SCENARIO || {};
  var user = sc.user === null ? null : (sc.user || { id: '00000000-0000-4000-8000-0000000000aa', email: 'artist@example.test', user_metadata: {} });
  var db = {
    profiles: sc.profile ? [Object.assign({ id: user && user.id }, sc.profile)] : [],
    tracks: sc.tracks || [],
    appeals: sc.appeals || [],
    pulse_events: sc.events || [],
    trace_events: sc.trace || [],
    collaborations: sc.collabs || [],
    collab_notes: sc.notes || []
  };
  // before 20261208170000_collaborations.sql the table does not exist: a scenario without collabs acts so
  if (!sc.collabs) { sc.fail = sc.fail || {}; sc.fail.collaborations = sc.fail.collaborations || { code: 'PGRST205', message: 'relation does not exist' }; }
  var wait = function (v) { return new Promise(function (r) { setTimeout(function () { r(v); }, sc.delay || 30); }); };
  function query(table) {
    var rows = (db[table] || []).slice(), single = false, maybe = false, op = 'select', patch = null;
    var q = {
      select: function () { return q; }, order: function () { return q; }, limit: function () { return q; }, gte: function () { return q; }, lte: function () { return q; }, lt: function () { return q; },
      eq: function (k, v) { rows = rows.filter(function (r) { return r[k] === v; }); return q; },
      in: function (k, vs) { rows = rows.filter(function (r) { return vs.indexOf(r[k]) >= 0; }); return q; },
      maybeSingle: function () { maybe = true; return q; }, single: function () { single = true; return q; },
      insert: function (row) { op = 'insert'; patch = row; return q; },
      update: function (ch) { op = 'update'; patch = ch; return q; },
      delete: function () { op = 'delete'; return q; },
      then: function (ok, bad) {
        if (sc.fail && sc.fail[table]) return wait({ data: null, error: sc.fail[table] }).then(ok, bad);
        var data;
        if (op === 'insert') { var r = Object.assign({ id: 'SV-' + String(1000 + db[table].length), status: 'submitted', created_at: new Date().toISOString() }, patch); db[table].unshift(r); data = r; }
        else if (op === 'update') { rows.forEach(function (r) { Object.assign(r, patch); }); data = single ? rows[0] : rows; }
        else if (op === 'delete') { db[table] = db[table].filter(function (r) { return rows.indexOf(r) < 0; }); data = null; }
        else data = (single || maybe) ? (rows[0] || null) : rows;
        return wait({ data: data, error: null }).then(ok, bad);
      }
    };
    return q;
  }
  window.__sonvoraTestProviders = sc.providers || { google: true, email: true };
  window.__sonvoraTestClient = {
    auth: {
      getSession: function () { return wait({ data: { session: user ? { user: user, access_token: 'test' } : null } }); },
      getUser: function () { return wait({ data: { user: user } }); },
      onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; },
      signOut: function () { return wait({ error: null }); },
      signInWithOtp: function () { return wait(sc.otpError ? { error: sc.otpError } : { error: null }); },
      verifyOtp: function (o) { return wait(o.token === '123456' ? { data: {}, error: null } : { error: { message: 'Token has expired or is invalid' } }); },
      signInWithOAuth: function () { return wait({ error: { message: 'provider is not enabled' } }); }
    },
    from: query,
    rpc: function (name) {
      if (name === 'my_screening_state') return wait({ data: sc.screening || [], error: null });
      if (sc.rpc && name in sc.rpc) return wait(sc.rpc[name]);
      return wait({ data: null, error: null });
    },
    storage: { from: function () { return { list: function () { return wait({ data: [], error: null }); }, remove: function () { return wait({ data: [], error: null }); }, createSignedUrl: function () { return wait({ data: { signedUrl: 'data:audio/wav;base64,' }, error: null }); } }; } }
  };
})();
