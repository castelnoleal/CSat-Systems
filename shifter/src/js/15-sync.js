// shared data: encrypted files on the CSat-Systems repository, one commit per change
const Sync = {
  portal: window.SHIFTER_PORTAL || null,
  dirty: new Set(),
  tok: '',
  head: '',
  etag: '',
  st: 'local',
  err: '',
  busy: false,
  t: null,
  key: null,
  state() {
    return !this.portal
      ? ['This device only', 'Shared data works when Shifter is opened through its portal file.']
      : this.st === 'live'
        ? ['Live', 'Everyone using the portal sees the same schedule. Paste a new token here only to replace the current one.']
        : this.st === 'none'
          ? [
              'Not connected yet',
              'Choose your CSatS.html file, or paste the CSat-Systems token. Do it once and every portal connects by itself.',
            ]
          : this.st === 'local'
            ? ['Connecting…', 'Getting the shared data. This can take a moment on a slow connection.']
            : ['Not syncing', this.err || 'Trying again…'];
  },
  async k() {
    return (
      this.key ||
      (this.key = await crypto.subtle.importKey(
        'raw',
        Uint8Array.from(atob(this.portal.key), (c) => c.charCodeAt(0)),
        'AES-GCM',
        false,
        ['encrypt', 'decrypt'],
      ))
    );
  },
  async enc(o) {
    // some random filler keeps every file large enough to be seen as binary (see file())
    const pad = b64(crypto.getRandomValues(new Uint8Array(1500))),
      z = new Uint8Array(
        await new Response(
          new Blob([JSON.stringify(Object.assign({ pad }, o))]).stream().pipeThrough(new CompressionStream('gzip')),
        ).arrayBuffer(),
      ),
      iv = crypto.getRandomValues(new Uint8Array(12)),
      c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await this.k(), z)),
      b = new Uint8Array(12 + c.length);
    b.set(iv);
    b.set(c, 12);
    let s = '';
    for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
    return btoa(s);
  },
  async dec(x) {
    const b = typeof x === 'string' ? Uint8Array.from(atob(x.replace(/\s/g, '')), (c) => c.charCodeAt(0)) : new Uint8Array(x),
      z = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, await this.k(), b.subarray(12));
    return JSON.parse(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  },
  // no request may wait forever: a stalled one would keep every later sync waiting too
  async get(url, o, ms) {
    const c = new AbortController(),
      t = setTimeout(() => c.abort(), ms || 25000);
    try {
      const r = await fetch(url, Object.assign({ cache: 'no-store', signal: c.signal }, o)),
        b = [204, 304].includes(r.status) ? null : await r.arrayBuffer();
      return new Response(b, { status: r.status, headers: r.headers });
    } finally {
      clearTimeout(t);
    }
  },
  // the notice on screen follows the real state, also when it changes a while after opening
  shown: '',
  tell() {
    const now = this.st + this.err,
      tk = $('tok');
    if (now === this.shown || !me.who || this.typing() || (tk && tk.value)) return;
    this.shown = now;
    render();
    if (sheetFn === settings) reSheet();
  },
  api(p, o, tok) {
    o = o || {};
    return this.get(
      this.portal.api + '/repos/' + this.portal.repo + p,
      Object.assign({ cache: 'no-store' }, o, {
        headers: Object.assign({ Authorization: 'Bearer ' + (tok || this.tok), Accept: 'application/vnd.github+json' }, o.headers),
      }),
      o.method ? 90000 : 25000,
    );
  },
  // GitHub's contents service re-encodes very small files it takes for text, which breaks encrypted ones. The blob service returns exact bytes.
  async file(p, ref) {
    const r = await this.api('/contents/' + p + '?ref=' + ref);
    if (r.status === 404) return null;
    if (!r.ok) throw Error('GitHub answered ' + r.status);
    const j = await r.json();
    try {
      return { sha: j.sha, data: await this.dec(j.content) };
    } catch (e) {
      const b = await this.api('/git/blobs/' + j.sha);
      if (!b.ok) throw Error('GitHub answered ' + b.status);
      try {
        return { sha: j.sha, data: await this.dec((await b.json()).content) };
      } catch (x) {
        throw Error('The shared file ' + p + ' can’t be opened with this version’s key.');
      }
    }
  },
  async write(p, ref, o, sha, msg, tok) {
    return this.api(
      '/contents/' + p,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, branch: ref, content: await this.enc(o), sha }),
      },
      tok,
    );
  },
  merge(g, o) {
    let ch = false,
      mine = false;
    GROUP[g].forEach((c) => {
      const R = (o && o[c]) || {},
        L = db[c];
      Object.keys(R).forEach((k) => {
        if (c === 'msgs' && L[k] && !L[k].v !== !R[k].v) {
          // a deleted message stays deleted, even if another device changed it later
          if (L[k].v) {
            L[k] = R[k];
            ch = true;
          } else if (R[k].u >= L[k].u) L[k] = { v: null, u: R[k].u + 1 };
          return;
        }
        if (!L[k] || R[k].u > L[k].u) {
          const was = L[k];
          L[k] = R[k];
          ch = true;
          if (c === 'msgs') this.news(k, was && was.v, R[k].v);
        }
      });
      Object.keys(L).forEach((k) => {
        if (L[k].u > 1 && (!R[k] || L[k].u > R[k].u)) mine = true;
      });
    });
    return [ch, mine || !o];
  },
  news(k, was, m) {
    if (!m || this.first || !me.who) return;
    if (isAdmin() && m.from !== me.who && !was && m.st === 'new') {
      const p = person(m.from);
      beep();
      toast(p.nick + ': ' + m.type, 'Open', () => {
        U.view = 'admin';
        U.tab = 'req';
        closeSheet();
        render();
      });
      sysNote(p.name + ': ' + m.type, m.text || (m.date ? fD(m.date) : ''));
    }
    if (m.from === me.who && m.reply && (!was || !was.reply)) {
      beep();
      toast('Admin replied', 'Open', () => {
        U.view = 'emp';
        U.tab = 'call';
        render();
      });
      sysNote('Admin replied', m.reply);
    }
  },
  async start() {
    if (!this.portal) return;
    this.first = true;
    try {
      const r = await this.get(this.portal.base + 'config.enc?t=' + Date.now());
      if (r.ok) {
        const j = await this.dec(await r.arrayBuffer());
        this.tok = j.token;
      } else if (r.status !== 404) throw Error('GitHub answered ' + r.status);
    } catch (e) {
      this.st = 'err';
      this.err = 'No connection. Trying again.';
      this.tell();
      return;
    }
    if (!this.tok) {
      this.st = 'none';
      this.tell();
      return;
    }
    await this.run(true);
    this.first = false;
  },
  async sealBytes(u8) {
    const iv = crypto.getRandomValues(new Uint8Array(12)),
      c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await this.k(), u8)),
      b = new Uint8Array(12 + c.length);
    b.set(iv);
    b.set(c, 12);
    let s = '';
    for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
    return btoa(s);
  },
  async openBytes(buf) {
    const b = new Uint8Array(buf);
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, await this.k(), b.subarray(12)));
  },
  // replace the data branch's past with one fresh commit of what is there now, so deleted messages are not in older versions
  async squash() {
    const ask = async (p, method, body) => {
      const r = await this.api(p, method ? { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
      if (!r.ok) throw Error('GitHub answered ' + r.status);
      return r.json();
    };
    for (let i = 0; i < 6; i++) {
      const head = (await ask('/git/ref/heads/shifter-data')).object.sha,
        tree = (await ask('/git/commits/' + head)).tree.sha,
        c = await ask('/git/commits', 'POST', { message: 'Shifter data', tree, parents: [] });
      if ((await ask('/git/ref/heads/shifter-data')).object.sha !== head) continue; // someone just saved: start from theirs
      await ask('/git/refs/heads/shifter-data', 'PATCH', { sha: c.sha, force: true });
      this.etag = '';
      return;
    }
    throw Error('GitHub is busy');
  },
  sent(m) {
    return !!this.portal && m.at <= (me.sentTo || 0);
  },
  // the refresh button: connect if needed, fetch everything, and load a new version if there is one
  async refresh() {
    if (!this.portal) return 'Refreshed';
    if (!this.tok) await this.start();
    else {
      this.etag = '';
      await this.settled();
    }
    try {
      const r = await fetch(this.portal.base + 'version.txt?t=' + Date.now(), { cache: 'no-store' }),
        v = r.ok ? (await r.text()).trim() : '';
      if (/^\d{14}$/.test(v) && v > this.portal.ver && !this.typing() && !(this.dirty.size && this.st === 'live')) {
        setTimeout(() => location.reload(), 700);
        return 'Updating Shifter…';
      }
    } catch (e) {}
    if (me.csats && (get('meta', 'roster') || {}).src === 'csats') await Csats.pull().catch(() => {});
    return this.st === 'live'
      ? 'Up to date'
      : this.st === 'none'
        ? 'Not connected yet, so only this device was refreshed'
        : this.err || 'No connection';
  },
  async settled() {
    if (this.busy) {
      while (this.busy) await new Promise((r) => setTimeout(r, 120));
    } else await this.run(true);
  },
  // a new version on GitHub: reload by itself once nobody is in the middle of something
  async update() {
    if (!this.portal || !this.portal.ver || document.hidden) return;
    if (!this.next) {
      try {
        const r = await fetch(this.portal.base + 'version.txt?t=' + Date.now(), { cache: 'no-store' }),
          v = r.ok ? (await r.text()).trim() : '';
        if (!/^\d{14}$/.test(v) || v === this.portal.ver) return;
        this.next = v;
      } catch (e) {
        return;
      }
    }
    let was = '';
    try {
      was = sessionStorage.getItem('shifter-upd') || '';
    } catch (e) {
      return;
    }
    if (
      (was.split('|')[0] === this.next && Date.now() - was.split('|')[1] < 6e5) ||
      Date.now() - touched < 15000 ||
      this.typing() ||
      this.busy ||
      (this.dirty.size && this.st === 'live') ||
      $('ov') ||
      document.querySelector('.ring') ||
      [...document.querySelectorAll('main textarea, main input[type=password]')].some((x) => x.value)
    )
      return;
    sessionStorage.setItem('shifter-upd', this.next + '|' + Date.now());
    toast('Updating Shifter…');
    setTimeout(() => location.reload(), 900);
  },
  soon() {
    if (!this.tok) return;
    clearTimeout(this.t);
    this.t = setTimeout(() => this.run(true), 900);
  },
  async run(force) {
    if (!this.tok || this.busy) {
      if (this.busy) this.again = true;
      return;
    }
    this.busy = true;
    let ch = false;
    const t0 = Date.now();
    try {
      const D = 'shifter-data',
        r = await this.api('/commits/' + D, {
          headers: Object.assign({ Accept: 'application/vnd.github.sha' }, this.etag ? { 'If-None-Match': this.etag } : {}),
        }),
        moved = r.status !== 304;
      if (moved) {
        if (!r.ok) throw Error(r.status === 401 ? 'The token expired or was removed. Paste a new one.' : 'GitHub answered ' + r.status);
        this.etag = r.headers.get('etag') || '';
      }
      const head = moved ? await r.text() : this.head;
      if (head !== this.head || this.dirty.size)
        for (const g of Object.keys(GROUP)) {
          if (head === this.head && !this.dirty.has(g)) continue;
          for (let i = 0; i < 5; i++) {
            this.dirty.delete(g);
            const f = await this.file('data/' + g + '.enc', D),
              [c, mine] = this.merge(g, f && f.data);
            if (c) {
              ch = true;
              save([g]);
            }
            if (!mine) break;
            const o = {};
            GROUP[g].forEach((x) => {
              o[x] = db[x];
            });
            const w = await this.write('data/' + g + '.enc', D, o, f ? f.sha : undefined, 'Shifter: ' + g);
            if (w.ok) {
              this.etag = '';
              break;
            }
            this.dirty.add(g);
            if (w.status !== 409 && w.status !== 422)
              throw Error(
                w.status === 403 || w.status === 404
                  ? 'The token can read but not write. It needs Contents: Read and write.'
                  : 'GitHub answered ' + w.status,
              );
            await new Promise((z) => setTimeout(z, 300 + Math.random() * 900 * (i + 1)));
          }
        }
      this.head = head;
      this.st = 'live';
      this.err = '';
      if (!me.synced) {
        me.synced = 1;
        saveMe();
      }
      if (!this.dirty.has('msgs')) {
        // everything written before this round is now with the admins
        const wait = list('msgs').some((x) => !this.sent(x[1]));
        me.sentTo = t0;
        if (wait) {
          ch = true;
          saveMe();
        }
      }
      applyReset();
      if (me.srcUp) {
        // the roster workbook itself, for the Excel export on other devices
        const b = await kv('readonly', (s) => s.get('book'));
        if (b && b.buf) {
          const p = '/contents/data/roster-file.enc',
            l = await this.api('/contents/data?ref=' + D),
            sha = l.ok ? ((await l.json()).find((x) => x.name === 'roster-file.enc') || {}).sha : undefined,
            w = await this.api(p, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ message: 'Shifter: roster file', branch: D, content: await this.sealBytes(b.buf), sha }),
            });
          if (!w.ok) throw Error('GitHub answered ' + w.status);
          this.etag = '';
        }
        delete me.srcUp;
        saveMe();
      }
      if (me.purge && !this.dirty.size) {
        await this.squash();
        delete me.purge;
        saveMe();
      }
      migrate();
      still();
    } catch (e) {
      this.st = 'err';
      this.err = /fetch|network|abort/i.test(e.message || e.name)
        ? 'No connection. Changes are kept here and sent when you are back online.'
        : e.message || 'Something went wrong (' + e.name + ')';
      this.head = this.etag = '';
    }
    this.busy = false;
    this.tell();
    if (ch && me.who && !this.typing()) {
      render();
      reSheet();
    }
    if (this.again) {
      this.again = false;
      this.soon();
    }
  },
  typing() {
    const a = document.activeElement;
    if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.id !== 'q') return true;
    return [...document.querySelectorAll('main textarea')].some((x) => x.value); // half-written text is never thrown away
  },
  async connect(tok) {
    const r = await this.api('', {}, tok);
    if (!r.ok) throw Error(r.status === 401 ? 'That token is not valid.' : 'That token cannot open CSat-Systems.');
    const c = await this.api('/contents/shifter/config.enc?ref=main', {}, tok),
      sha = c.ok ? (await c.json()).sha : undefined,
      w = await this.write('shifter/config.enc', 'main', { token: tok }, sha, 'Shifter: shared data settings', tok);
    if (!w.ok) throw Error('The token can read but not write. It needs Contents: Read and write.');
    this.tok = tok;
    this.etag = this.head = '';
    this.first = true;
    await this.run(true);
    this.first = false;
    if (this.st !== 'live') throw Error(this.err);
  },
};
