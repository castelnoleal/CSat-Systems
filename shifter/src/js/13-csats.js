// CSatS: both apps share one employee roster, and the latest uploaded roster file wins in both. Nothing else is shared.
// Shifter writes to csats-data only after someone uploads a roster file here, and only roster records plus the "last uploaded" stamp.
// The CSatS key is taken from the CSatS portal file that an ultra admin picks, and stays on that device (me.csats).
const Csats = {
  busy: false,
  async open(u8, key) {
    const k = await crypto.subtle.importKey(
      'raw',
      Uint8Array.from(atob(key), (c) => c.charCodeAt(0)),
      'AES-GCM',
      false,
      ['decrypt'],
    );
    let d = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u8.slice(1, 13) }, k, u8.slice(13));
    if (u8[0] === 1) d = await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return JSON.parse(new TextDecoder().decode(d));
  },
  token(o) {
    if (typeof o === 'string') return /^(github_pat_|ghp_)/.test(o) ? o : '';
    if (o && typeof o === 'object')
      for (const v of Object.values(o)) {
        const t = this.token(v);
        if (t) return t;
      }
    return '';
  },
  async link(file) {
    const t = await file.text(),
      root = Sync.portal.base.replace(/shifter\/$/, 'orbit/'),
      r = await fetch(root + 'config.enc?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw Error(r.status === 404 ? 'CSatS has no shared database yet.' : 'GitHub answered ' + r.status);
    const cfg = new Uint8Array(await r.arrayBuffer());
    let key = '',
      conf = null;
    for (const m of new Set(t.match(/[A-Za-z0-9+\/]{43}=/g) || []))
      try {
        conf = await this.open(cfg, m);
        key = m;
        break;
      } catch (e) {}
    if (!key) throw Error('That is not your current CSatS portal file.');
    if (!Sync.tok) {
      const tok = this.token(conf);
      if (!tok) throw Error('CSatS is not connected to GitHub yet. Paste the token above first.');
      await Sync.connect(tok);
    }
    me.csats = { key, sha: {}, rows: {} };
    const n = await this.pull(true);
    saveMe();
    return n;
  },
  async read(sha) {
    const x = await Sync.api('/git/blobs/' + sha);
    if (!x.ok) throw Error('GitHub answered ' + x.status);
    return atob((await x.json()).content.replace(/\s/g, '')).trim();
  },
  async record(sha) {
    const t = await this.read(sha);
    return this.open(
      Uint8Array.from(atob(t), (c) => c.charCodeAt(0)),
      me.csats.key,
    );
  },
  async some(files, f) {
    for (let i = 0; i < files.length; i += 6) await Promise.all(files.slice(i, i + 6).map(f));
  },
  async pull(first) {
    if (!me.csats || !Sync.tok || this.busy) return null;
    this.busy = true;
    try {
      const c = me.csats,
        r = await Sync.api('/git/trees/csats-data?recursive=1', { headers: c.etag && !first ? { 'If-None-Match': c.etag } : {} });
      if (r.status !== 304) {
        if (!r.ok) throw Error('GitHub answered ' + r.status);
        const etag = r.headers.get('etag') || '',
          files = (await r.json()).tree.filter(
            (f) => /^data\/(roster-\d+|meta-0|settings-0)\.txt$/.test(f.path) && c.sha[f.path] !== f.sha,
          ); // only what changed
        if (first && !files.some((f) => f.path.includes('roster-'))) throw Error('CSatS has no roster yet.');
        await this.some(files, async (f) => {
          const o = await this.record(f.sha);
          if (f.path.includes('roster-')) c.rows[f.path] = this.people(o);
          else if (f.path.includes('meta-')) c.up = Date.parse((o.rosterUpdated || {}).v) || 0;
          else {
            const a = ((o.s || {}).asOf || {}).roster || {};
            c.as = { at: Date.parse(a.at) || 0, file: a.file || '' };
          }
          c.sha[f.path] = f.sha;
        });
        c.etag = etag;
        saveMe();
      }
      const out = first ? null : get('meta', 'rosterOut');
      if (out) {
        const newer = this.last() > out.at; // CSatS got a newer file in the meantime: that one wins
        if (!newer) await this.push(out);
        put([['meta', 'rosterOut', null]]);
      } else if (r.status === 304) return null;
      const p = this.plan();
      if (!first) this.apply(p);
      return p;
    } finally {
      this.busy = false;
    }
  },
  last() {
    const c = me.csats || {};
    return Math.max(c.up || 0, (c.as || {}).at || 0);
  },
  async now(done) {
    toast('Updating CSatS…');
    try {
      me.csats.etag = '';
      const newer = get('meta', 'rosterOut') && this.last() > get('meta', 'rosterOut').at,
        p = await this.pull();
      if (get('meta', 'rosterOut')) toast('CSatS is busy. It gets the roster in a few minutes.');
      else
        toast(
          newer
            ? 'CSatS has a newer roster, so that one is used'
            : done || (p && p.ch.length ? p.ch.length + ' people updated' : 'Already up to date'),
        );
      render();
    } catch (e) {
      toast('Saved here, but CSatS was not updated: ' + e.message + '. Shifter tries again by itself.');
    }
  },
  async seal(o) {
    const k = await crypto.subtle.importKey(
        'raw',
        Uint8Array.from(atob(me.csats.key), (c) => c.charCodeAt(0)),
        'AES-GCM',
        false,
        ['encrypt'],
      ),
      z = await new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(),
      iv = crypto.getRandomValues(new Uint8Array(12)),
      c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, z)),
      b = new Uint8Array(13 + c.length);
    b[0] = 1;
    b.set(iv, 1);
    b.set(c, 13);
    let s = '';
    for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
    return btoa(s);
  },
  // One commit, made the same way CSatS makes its own. It starts from the newest data and is refused if someone saved in between, then tries again.
  async push(out) {
    const api = async (p, method, body) => {
        const r = await Sync.api(p, method ? { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
        if (!r.ok && r.status !== 422) throw Error('GitHub answered ' + r.status);
        return r.ok ? r.json() : null;
      },
      fnv = (s) => {
        let h = 2166136261;
        for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
        return h >>> 0;
      },
      STOP = 'CSatS stores its roster differently now, so nothing was written';
    for (let n = 0; n < 6; n++) {
      const head = (await api('/git/ref/heads/csats-data')).object.sha,
        base = (await api('/git/commits/' + head)).tree.sha,
        files = (await api('/git/trees/' + base + '?recursive=1')).tree,
        sha = (id) => (files.find((f) => f.path === 'data/' + id + '.txt') || {}).sha,
        ros = files.filter((f) => /^data\/roster-\d+\.txt$/.test(f.path)),
        man = JSON.parse(await this.read((files.find((f) => f.path === 'data/manifest.json') || {}).sha)),
        data = {},
        was = {};
      await this.some(ros, async (f) => {
        const id = f.path.slice(5, -4);
        data[id] = await this.record(f.sha);
        was[id] = JSON.stringify(data[id]);
      });
      // make sure the layout is the one we know before changing anything
      const all = Object.entries(data).flatMap(([id, o]) => Object.entries(o).map(([k, v]) => [id, k, v])),
        size = [32, 16, 64, 8, 128].find((m) => all.every(([id, k]) => id === 'roster-' + (fnv(k) % m))),
        key = [(s) => s.toLowerCase(), (s) => s.toUpperCase(), (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')]
          .map((f) => (s) => f(String(s).trim()))
          .find((f) => all.every(([, k, v]) => v && v.eid && f(v.eid) === k));
      if (!man.v || !all.length || !size || !key) throw Error(STOP);
      let order = Math.max(0, ...all.map((x) => +x[2]._o || 0));
      const at = (id) => {
        const k = key(id),
          b = 'roster-' + (fnv(k) % size);
        return [(data[b] = data[b] || {}), k];
      };
      out.rows.forEach(([id, name, tl, location, lob, group, email, department, wave, role]) => {
        const [o, k] = at(id),
          v = { name, tl, location, lob, group, email, department, wave, role };
        Object.keys(v).forEach((x) => v[x] || delete v[x]); // an empty cell never wipes what CSatS has
        o[k] = o[k] ? Object.assign({}, o[k], v) : Object.assign({ eid: id, group: 'Production', _o: ++order }, v);
      });
      out.off.forEach((id) => {
        const [o, k] = at(id);
        if (o[k] && o[k].group !== 'Offboarded') o[k] = Object.assign({}, o[k], { group: 'Offboarded' });
      });
      if (Object.values(data).reduce((a, o) => a + Object.keys(o).length, 0) < all.length) throw Error(STOP); // never fewer people than before
      const iso = new Date(out.at).toISOString(),
        write = Object.keys(data).filter((id) => Object.keys(data[id]).length && JSON.stringify(data[id]) !== was[id]);
      if (sha('meta-0')) {
        const o = await this.record(sha('meta-0'));
        if (o.rosterUpdated) {
          o.rosterUpdated = Object.assign({}, o.rosterUpdated, { v: iso });
          data['meta-0'] = o;
          write.push('meta-0');
        }
      }
      if (sha('settings-0')) {
        const o = await this.record(sha('settings-0'));
        if (o.s) {
          o.s.asOf = Object.assign({}, o.s.asOf, { roster: { at: iso, by: out.by, file: out.file } });
          data['settings-0'] = o;
          write.push('settings-0');
        }
      }
      if (!write.length) return;
      const tree = await Promise.all(
        write.map(async (id) => ({ path: 'data/' + id + '.txt', mode: '100644', type: 'blob', content: await this.seal(data[id]) })),
      );
      write.forEach((id) => (man.v[id] = (man.v[id] || 0) + 1));
      tree.push({ path: 'data/manifest.json', mode: '100644', type: 'blob', content: JSON.stringify(man) });
      const t = await api('/git/trees', 'POST', { base_tree: base, tree }),
        c = t && (await api('/git/commits', 'POST', { message: 'sync ' + new Date().toISOString(), tree: t.sha, parents: [head] }));
      if (c && (await api('/git/refs/heads/csats-data', 'PATCH', { sha: c.sha, force: false }))) {
        write.filter((id) => id.startsWith('roster-')).forEach((id) => (me.csats.rows['data/' + id + '.txt'] = this.people(data[id])));
        saveMe();
        return;
      }
      await new Promise((r) => setTimeout(r, 400 + Math.random() * 900));
    }
    throw Error('too many people are saving at once');
  },
  people(o) {
    const out = [];
    (function walk(v, d) {
      if (!v || typeof v !== 'object' || d > 4) return;
      if (v.eid && v.name) {
        out.push({
          eid: String(v.eid).trim(),
          name: String(v.name).trim(),
          coach: v.tl || v.coach || '',
          site: v.location || '',
          lob: v.lob || '',
          mail: v.email || '',
          dept: v.department || '',
          wave: v.wave || '',
          job: v.role || '',
          group: /^(production|leave|training)$/i.test(v.group || '') ? v.group : '',
          off: /offboard/i.test(v.group || '') || v.deleted === true,
        });
        return;
      }
      Object.values(v).forEach((x) => walk(x, d + 1));
    })(o, 0);
    return out;
  },
  plan() {
    // people missing from CSatS stay; people CSatS marks as offboarded leave, unless they have a role or a schedule here
    const ch = [];
    let nw = 0,
      up = 0,
      gone = 0,
      n = 0;
    const used = new Set(list('shifts').map((x) => x[0].slice(0, x[0].lastIndexOf('|')))),
      low2 = {};
    list('people').forEach(([id]) => {
      low2[low(id)] = id;
    });
    Object.values(me.csats.rows)
      .flat()
      .forEach((v) => {
        if (!/\d/.test(v.eid) || /^tmp/i.test(v.eid)) return;
        const id = low2[low(v.eid)] || v.eid,
          w = get('people', id),
          r = role(id);
        if (v.off) {
          if (w && !r.role && !r.access && !used.has(id)) {
            ch.push(['people', id, null], ['meta', 'off:' + low(v.eid), { at: Csats.last() || Date.now() }]);
            gone++;
          }
          return;
        }
        n++;
        const x = Object.assign({}, w, { eid: w ? w.eid || v.eid : v.eid, name: v.name });
        ['coach', 'site', 'lob', 'mail', 'dept', 'wave', 'job', 'group'].forEach((k) => {
          if (v[k]) x[k] = String(v[k]);
        });
        const diff = (l) => l.some((k) => (w[k] || '') !== (x[k] || ''));
        if (!w || diff(['name', 'coach', 'site', 'lob', 'mail', 'dept', 'wave', 'job', 'group'])) {
          ch.push(['people', id, x]);
          if (!w) nw++;
          else if (diff(['name', 'coach', 'site', 'lob'])) up++;
        }
      });
    return { ch, nw, up, gone, n };
  },
  apply(p) {
    const m = get('meta', 'roster') || {};
    if (!p.ch.length && m.src === 'csats') return;
    put(
      p.ch.concat([
        ['meta', 'roster', { src: 'csats', file: ((me.csats || {}).as || {}).file || 'CSatS', at: Csats.last() || Date.now(), n: p.n }],
      ]),
    );
    if (me.who && !Sync.typing()) render();
  },
};
