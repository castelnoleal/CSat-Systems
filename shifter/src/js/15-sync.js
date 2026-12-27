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
    const z = new Uint8Array(
        await new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(),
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
  api(p, o, tok) {
    o = o || {};
    return fetch(
      this.portal.api + '/repos/' + this.portal.repo + p,
      Object.assign({ cache: 'no-store' }, o, {
        headers: Object.assign({ Authorization: 'Bearer ' + (tok || this.tok), Accept: 'application/vnd.github+json' }, o.headers),
      }),
    );
  },
  async file(p, ref) {
    const r = await this.api('/contents/' + p + '?ref=' + ref);
    if (r.status === 404) return null;
    if (!r.ok) throw Error('GitHub answered ' + r.status);
    const j = await r.json();
    return { sha: j.sha, data: await this.dec(j.content) };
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
      const r = await fetch(this.portal.base + 'config.enc?t=' + Date.now(), { cache: 'no-store' });
      if (r.ok) {
        const j = await this.dec(await r.arrayBuffer());
        this.tok = j.token;
      } else if (r.status !== 404) throw Error('GitHub answered ' + r.status);
    } catch (e) {
      this.st = 'err';
      this.err = 'No connection. Trying again.';
      return;
    }
    if (!this.tok) {
      this.st = 'none';
      return;
    }
    await this.run(true);
    this.first = false;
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
      (this.dirty.size && this.tok) ||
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
      migrate();
      still();
    } catch (e) {
      this.st = 'err';
      this.err = /fetch|network/i.test(e.message) ? 'No connection. Changes are kept here and sent when you are back online.' : e.message;
      this.head = this.etag = '';
    }
    this.busy = false;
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
    return a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.id !== 'q';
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
