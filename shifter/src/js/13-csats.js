// CSatS: the employee list comes from the CSatS database. Read only: nothing is ever written to csats-data.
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
  async pull(first) {
    // only roster files that changed are downloaded
    if (!me.csats || !Sync.tok || this.busy) return null;
    this.busy = true;
    try {
      const r = await Sync.api('/git/trees/csats-data?recursive=1', {
        headers: me.csats.etag && !first ? { 'If-None-Match': me.csats.etag } : {},
      });
      if (r.status === 304) return null;
      if (!r.ok) throw Error('GitHub answered ' + r.status);
      const etag = r.headers.get('etag') || '',
        files = (await r.json()).tree.filter((f) => /^data\/roster-\d+\.txt$/.test(f.path) && me.csats.sha[f.path] !== f.sha);
      if (first && !files.length) throw Error('CSatS has no roster yet.');
      for (let i = 0; i < files.length; i += 6)
        await Promise.all(
          files.slice(i, i + 6).map(async (f) => {
            const x = await Sync.api('/git/blobs/' + f.sha);
            if (!x.ok) throw Error('GitHub answered ' + x.status);
            const txt = atob((await x.json()).content.replace(/\s/g, ''));
            me.csats.rows[f.path] = this.people(
              await this.open(
                Uint8Array.from(atob(txt.trim()), (c) => c.charCodeAt(0)),
                me.csats.key,
              ),
            );
            me.csats.sha[f.path] = f.sha;
          }),
        );
      me.csats.etag = etag;
      saveMe();
      const p = this.plan();
      if (!first) this.apply(p);
      return p;
    } finally {
      this.busy = false;
    }
  },
  people(o) {
    const out = [];
    (function walk(v, d) {
      if (!v || typeof v !== 'object' || d > 4) return;
      if (v.eid && v.name) {
        out.push({
          eid: String(v.eid).trim(),
          name: String(v.name).trim(),
          coach: v.coach || v.tl || '',
          site: v.location || '',
          lob: v.lob || '',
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
            ch.push(['people', id, null]);
            gone++;
          }
          return;
        }
        n++;
        const x = Object.assign({}, w, { eid: w ? w.eid || v.eid : v.eid, name: v.name });
        ['coach', 'site', 'lob'].forEach((k) => {
          if (v[k]) x[k] = v[k];
        });
        if (!w || ['name', 'coach', 'site', 'lob'].some((k) => (w[k] || '') !== (x[k] || ''))) {
          ch.push(['people', id, x]);
          w ? up++ : nw++;
        }
      });
    return { ch, nw, up, gone, n };
  },
  apply(p) {
    const m = get('meta', 'roster') || {};
    if (!p.ch.length && m.src === 'csats') return;
    put(p.ch.concat([['meta', 'roster', { src: 'csats', file: 'CSatS', at: Date.now(), n: p.n }]]));
    if (me.who && !Sync.typing()) render();
  },
};
