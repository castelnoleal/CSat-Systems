// Excel files. The schedule is written from the same cells as the picture. The roster export starts from the real roster workbook that was
// last uploaded and only changes cells that differ, so sheets, columns, formulas, pivots, filters and styles stay exactly as in the source.
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  xe = (s) =>
    String(s)
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
      .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
  colA = (n) => (n >= 26 ? colA(Math.floor(n / 26) - 1) : '') + String.fromCharCode(65 + (n % 26)),
  colN = (a) => [...a].reduce((n, x) => n * 26 + x.charCodeAt(0) - 64, 0) - 1,
  XHEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
  NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
  zipOut = (z) => z.generateAsync({ type: 'uint8array', compression: 'DEFLATE', mimeType: XLSX });
async function saveXlsx(name, sheets) {
  toast('Preparing…');
  try {
    await dl(name, new Blob([await makeXlsx(sheets)], { type: XLSX }));
  } catch (e) {
    toast('Could not make the Excel file: ' + e.message);
  }
}
async function makeXlsx(sheets) {
  // sheets: [[name, [width, height, cells]]], cells as painted by paint()
  const z = new SchedZip(),
    fonts = [],
    fills = [],
    xfs = [],
    idx = (l, x) => (l.includes(x) ? l.indexOf(x) : l.push(x) - 1),
    argb = (c) => 'FF' + (c.length === 4 ? [...c.slice(1)].map((x) => x + x).join('') : c.slice(1)).toUpperCase(),
    style = (q) => {
      const f = idx(
          fonts,
          '<font>' +
            (q.b ? '<b/>' : '') +
            '<sz val="11"/><color rgb="' +
            argb(q.fg || '#000') +
            '"/><name val="Aptos Narrow"/><family val="2"/></font>',
        ),
        p = idx(
          fills,
          '<fill><patternFill patternType="solid"><fgColor rgb="' +
            argb(q.bg || '#fff') +
            '"/><bgColor indexed="64"/></patternFill></fill>',
        );
      return (
        idx(
          xfs,
          '<xf numFmtId="0" fontId="' +
            (f + 1) +
            '" fillId="' +
            (p + 2) +
            '" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="' +
            (q.l ? 'left' : 'center') +
            '"/></xf>',
        ) + 1
      );
    };
  sheets.forEach(([, [, , C]], n) => {
    const xs = Array.from(new Set(C.flatMap((q) => [q.x, q.x + q.w]))).sort((a, b) => a - b),
      rows = {},
      merge = [];
    C.forEach((q) => {
      const r = Math.round(q.y / RH) + 1,
        a = xs.indexOf(q.x),
        b = xs.indexOf(q.x + q.w) - 1,
        s = style(q);
      rows[r] = rows[r] || {};
      for (let i = a; i <= b; i++)
        rows[r][i] =
          '<c r="' +
          colA(i) +
          r +
          '" s="' +
          s +
          '"' +
          (i === a && q.t ? ' t="inlineStr"><is><t xml:space="preserve">' + xe(q.t) + '</t></is></c>' : '/>');
      if (b > a) merge.push('<mergeCell ref="' + colA(a) + r + ':' + colA(b) + r + '"/>');
    });
    z.file(
      'xl/worksheets/sheet' + (n + 1) + '.xml',
      XHEAD +
        '<worksheet xmlns="' +
        NS +
        '"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"' +
        (n ? '' : ' tabSelected="1"') +
        '/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>' +
        xs
          .slice(1)
          .map((x, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + ((x - xs[i]) / 7).toFixed(2) + '" customWidth="1"/>')
          .join('') +
        '</cols><sheetData>' +
        Object.keys(rows)
          .map(Number)
          .sort((a, b) => a - b)
          .map(
            (r) =>
              '<row r="' +
              r +
              '">' +
              Object.keys(rows[r])
                .map(Number)
                .sort((a, b) => a - b)
                .map((i) => rows[r][i])
                .join('') +
              '</row>',
          )
          .join('') +
        '</sheetData>' +
        (merge.length ? '<mergeCells count="' + merge.length + '">' + merge.join('') + '</mergeCells>' : '') +
        '<pageSetup orientation="' +
        (n ? 'portrait' : 'landscape') +
        '" fitToHeight="0"/></worksheet>',
    );
  });
  const side = (s) => '<' + s + ' style="thin"><color auto="1"/></' + s + '>';
  z.file(
    'xl/styles.xml',
    XHEAD +
      '<styleSheet xmlns="' +
      NS +
      '"><fonts count="' +
      (fonts.length + 1) +
      '"><font><sz val="11"/><name val="Aptos Narrow"/><family val="2"/></font>' +
      fonts.join('') +
      '</fonts><fills count="' +
      (fills.length + 2) +
      '"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
      fills.join('') +
      '</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>' +
      ['left', 'right', 'top', 'bottom'].map(side).join('') +
      '<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' +
      (xfs.length + 1) +
      '"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      xfs.join('') +
      '</cellXfs></styleSheet>',
  );
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    pk = 'http://schemas.openxmlformats.org/package/2006/';
  z.file(
    'xl/workbook.xml',
    XHEAD +
      '<workbook xmlns="' +
      NS +
      '" xmlns:r="' +
      rel +
      '"><sheets>' +
      sheets.map(([n], i) => '<sheet name="' + xe(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') +
      '</sheets></workbook>',
  );
  z.file(
    'xl/_rels/workbook.xml.rels',
    XHEAD +
      '<Relationships xmlns="' +
      pk +
      'relationships">' +
      sheets
        .map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + rel + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>')
        .join('') +
      '<Relationship Id="rId' +
      (sheets.length + 1) +
      '" Type="' +
      rel +
      '/styles" Target="styles.xml"/></Relationships>',
  );
  z.file(
    '_rels/.rels',
    XHEAD +
      '<Relationships xmlns="' +
      pk +
      'relationships"><Relationship Id="rId1" Type="' +
      rel +
      '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  );
  z.file(
    '[Content_Types].xml',
    XHEAD +
      '<Types xmlns="' +
      pk +
      'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' +
      XLSX +
      '.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets
        .map(
          (_, i) =>
            '<Override PartName="/xl/worksheets/sheet' +
            (i + 1) +
            '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
        )
        .join('') +
      '</Types>',
  );
  return zipOut(z);
}

// the roster workbook stays on the device where it was uploaded. Sharing it with other devices (encrypted) is off unless SHIFTER_SEED.book is set
const Book = {
  async keep(file, at) {
    const buf = new Uint8Array(await file.arrayBuffer());
    await kv('readwrite', (s) => s.put({ name: file.name, at, buf }, 'book'));
    if (!SHIFTER_SEED.book) return;
    put([['meta', 'rosterSrc', { name: file.name, at }]]);
    me.srcUp = at; // sent with the next successful sync
    saveMe();
  },
  async source() {
    const m = get('meta', 'rosterSrc'),
      mine = await kv('readonly', (s) => s.get('book')).catch(() => null);
    if (mine && mine.buf && mine.buf.byteLength && (!m || mine.at >= m.at)) return mine;
    if (m && Sync.tok) {
      const r = await Sync.api('/contents/data/roster-file.enc?ref=shifter-data', { headers: { Accept: 'application/vnd.github.raw' } });
      if (!r.ok)
        throw Error(r.status === 404 ? 'the roster file is still being shared, try again in a minute' : 'GitHub answered ' + r.status);
      const b = { name: m.name, at: m.at, buf: await Sync.openBytes(await r.arrayBuffer()) };
      kv('readwrite', (s) => s.put(b, 'book')).catch(() => {});
      return b;
    }
    if (window.SHIFTER_BOOK)
      return { name: SHIFTER_SEED.file, at: 0, buf: Uint8Array.from(atob(window.SHIFTER_BOOK), (c) => c.charCodeAt(0)) };
    if (!Sync.portal || !SHIFTER_SEED.book) throw Error('upload the roster file on this device first, under People');
    const r = await fetch(Sync.portal.base + 'roster.enc', { cache: 'no-cache' });
    if (!r.ok) throw Error('check your connection');
    const b = { name: SHIFTER_SEED.file, at: 0, buf: await Sync.openBytes(await r.arrayBuffer()) };
    if (!mine) kv('readwrite', (s) => s.put(b, 'book')).catch(() => {});
    return b;
  },
  name(n) {
    const d = md(today()),
      b = n.replace(/\.xlsx$/i, '').replace(/\s*\(\d+\)$/, ''),
      x = /\d{1,2}[.\-_]\d{1,2}[.\-_]\d{2,4}/;
    return (x.test(b) ? b.replace(x, d) : b + '_' + d) + '.xlsx';
  },
  async build() {
    const src = await this.source(),
      name = this.name(src.name),
      z = await SchedZip.loadAsync(src.buf),
      P = new DOMParser(),
      raw = (n) => z.file(n).async('string'),
      dom = async (n) => P.parseFromString(await raw(n), 'application/xml'),
      sst = z.file('xl/sharedStrings.xml')
        ? [...(await dom('xl/sharedStrings.xml')).getElementsByTagName('si')].map((s) =>
            [...s.getElementsByTagName('t')]
              .filter((t) => t.parentNode.nodeName !== 'rPh')
              .map((t) => t.textContent)
              .join(''),
          )
        : [],
      rel = {},
      un = document.createElement('textarea'),
      plain = (s) => {
        un.innerHTML = s;
        return un.value;
      };
    [...(await dom('xl/_rels/workbook.xml.rels')).getElementsByTagName('Relationship')].forEach((r) => {
      rel[r.getAttribute('Id')] = r.getAttribute('Target');
    });
    const COL = {
        name: /^(agentname|agents?|ndrname|name)$/,
        eid: /^(epxclock#?|eid|clock)$/,
        coach: /^tlname$/,
        mail: /^ndremail$/,
        dept: /^department$/,
        wave: /^wave$/,
        site: /^location$/,
        lob: /^lob$/,
        job: /^role$/,
        rest: /^restdays$/,
        full: /^epxname$/,
      },
      norm = (s) => low(s).replace(/\s+/g, ''),
      S = [];
    for (const s of (await dom('xl/workbook.xml')).getElementsByTagName('sheet')) {
      const label = s.getAttribute('name').trim();
      if (!/^(production|leave|training|rewave pending|offboard)$/i.test(label)) continue;
      const t = rel[s.getAttribute('r:id')],
        path = t.startsWith('/') ? t.slice(1) : 'xl/' + t,
        xml = await raw(path),
        i = xml.indexOf('<sheetData>') + 11,
        j = xml.indexOf('</sheetData>');
      if (i < 11 || j < 0) continue;
      const rows = (xml.slice(i, j).match(/<row [^>]*?\/>|<row [\s\S]*?<\/row>/g) || []).map((x) => {
        const m = /^<row ([^>]*?)(\/?)>/.exec(x),
          c = [];
        (x.match(/<c [^>]*?\/>|<c [\s\S]*?<\/c>/g) || []).forEach((y) => {
          c[colN(/r="([A-Z]+)/.exec(y)[1])] = y;
        });
        return { n: +/r="(\d+)"/.exec(m[1])[1], at: m[1], c };
      });
      const text = (y) => {
          if (!y) return '';
          const t = (/ t="(\w+)"/.exec(y) || [])[1],
            v = (/<v>([\s\S]*?)<\/v>/.exec(y) || [])[1];
          if (t === 's') return String(sst[+v] || '').trim();
          if (t === 'inlineStr')
            return plain((y.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || []).map((q) => q.replace(/<[^>]+>/g, '')).join('')).trim();
          return v == null ? '' : plain(v).trim();
        },
        hi = rows
          .slice(0, 12)
          .findIndex((r) => r.c.some((y) => COL.eid.test(norm(text(y)))) && r.c.some((y) => COL.name.test(norm(text(y)))));
      if (hi < 0) continue;
      const heads = Array.from(rows[hi].c, (y) => norm(text(y))),
        ix = {};
      Object.keys(COL).forEach((k) => {
        ix[k] = heads.findIndex((h) => COL[k].test(h));
      });
      S.push({ label: low(label), path, xml, i, j, rows, hi, heads, ix, text, dirty: false });
    }
    const act = S.filter((s) => s.label !== 'offboard'),
      off = S.find((s) => s.label === 'offboard'),
      main = act.find((s) => s.label === 'production') || act[0];
    if (!main) throw Error('the source file has no Production sheet');
    const id = (s, r) => low(s.text(r.c[s.ix.eid]).replace(/\.0$/, '')),
      num = (v) => /^[1-9]\d{0,14}$/.test(v),
      make = (st, v, n) =>
        '<c r="A1"' +
        (st == null ? '' : ' s="' + st + '"') +
        (v === '' || v == null
          ? '/>'
          : n
            ? '><v>' + v + '</v></c>'
            : ' t="inlineStr"><is><t xml:space="preserve">' + xe(v) + '</t></is></c>'),
      sty = (y) => (/ s="(\d+)"/.exec(y || '') || [])[1],
      where = {},
      live = {};
    list('people').forEach(([k, p]) => {
      if (p.eid) live[low(p.eid)] = Object.assign({ key: k }, p);
    });
    // 1. cells that differ
    act.forEach((s) =>
      s.rows.slice(s.hi + 1).forEach((r) => {
        const e = id(s, r),
          p = live[e];
        if (!e || where[e]) return;
        where[e] = [s, r];
        if (!p) return;
        ['name', 'coach', 'mail', 'dept', 'wave', 'site', 'lob', 'job'].forEach((k) => {
          const c = s.ix[k],
            v = String(p[k] == null ? '' : p[k]).trim();
          if (c < 0 || !v || s.text(r.c[c]) === v || /<f/.test(r.c[c] || '')) return;
          r.c[c] = make(sty(r.c[c]), v, num(v));
          s.dirty = true;
        });
      }),
    );
    // 2. rows that moved to another sheet, left the company, or are new
    const last = (s) => s.rows.filter((r) => r.c.some((y) => /<v>|<is>/.test(y || ''))).pop(),
      add = (s, v, from) => {
        const l = last(s),
          c = Array.from(s.heads, (h, i) => {
            const st = sty(l && l !== s.rows[s.hi] ? l.c[i] : ''),
              k = Object.keys(s.ix).find((q) => s.ix[q] === i);
            if (from) {
              const o = from[0].heads.indexOf(h),
                y = h && o >= 0 ? from[1].c[o] : '';
              if (y && /<v>|<is>/.test(y))
                return y.replace(/<f[^>]*\/>|<f[\s\S]*?<\/f>/, '').replace(/ s="\d+"/, st == null ? '' : ' s="' + st + '"');
              return make(st, h === 'offboarddate' && v.offAt ? Math.floor((v.offAt + 288e5) / 864e5) + 25569 : '', true);
            }
            if (k === 'rest') return make(st, (v.rd || []).map((d) => DOW[d]).join('-'));
            const t = k ? String(v[k] == null ? '' : v[k]) : '';
            return make(st, t, num(t));
          });
        const n = l.n + 1;
        s.rows = s.rows.filter((r) => r.n <= l.n || r.c.some((y) => /<v>|<is>/.test(y || '')));
        s.rows.push({ n, at: 'r="' + n + '"', c });
        s.dirty = s.moved = true;
      },
      drop = (s, r) => {
        s.gone = (s.gone || new Set()).add(r);
        s.dirty = s.moved = true;
      };
    Object.entries(where).forEach(([e, [s, r]]) => {
      const p = live[e],
        o = get('meta', 'off:' + e);
      if (!p && o && off) {
        add(off, { offAt: o.at }, [s, r]);
        drop(s, r);
      } else if (p && p.group && s.label !== 'rewave pending' && low(p.group) !== s.label) {
        const t = act.find((x) => x.label === low(p.group));
        if (t) {
          add(t, p, [s, r]);
          drop(s, r);
        }
      }
    });
    Object.keys(live).forEach((e) => {
      if (!where[e]) add(act.find((x) => x.label === low(live[e].group || 'production')) || main, live[e]);
    });
    const ch = S.filter((s) => s.dirty);
    if (!ch.length) return { name, data: src.buf, changed: 0 };
    ch.forEach((s) => {
      if (s.gone) {
        // formulas that borrow from a removed row get written out in full first
        const sh = {};
        s.rows.forEach((r) =>
          r.c.forEach((y) => {
            const m = y && /<f ([^>]*t="shared"[^>]*)>([^<]+)<\/f>/.exec(y);
            if (m) sh[/si="(\d+)"/.exec(m[1])[1]] = [m[2], r.n];
          }),
        );
        s.rows.forEach((r) =>
          r.c.forEach((y, i) => {
            const m = y && /<f ([^>]*t="shared"[^>]*?)(\/>|>[^<]*<\/f>)/.exec(y);
            if (!m) return;
            const [f, n] = sh[/si="(\d+)"/.exec(m[1])[1]] || [];
            r.c[i] = y.replace(m[0], f ? '<f>' + f.replace(new RegExp('\\b([A-Z]{1,3})' + n + '\\b', 'g'), '$1' + r.n) + '</f>' : '');
          }),
        );
        let n = 0;
        const keep = s.rows.filter((r) => !s.gone.has(r)),
          gap = s.rows.filter((r) => s.gone.has(r)).map((r) => r.n);
        keep.forEach((r) => {
          n = r.n - gap.filter((g) => g < r.n).length;
          if (n !== r.n)
            r.c = r.c.map((y) =>
              (y || '').replace(
                /<f([^>]*)>([^<]+)<\/f>/,
                (_, a, f) => '<f' + a + '>' + f.replace(new RegExp('\\b([A-Z]{1,3})' + r.n + '\\b', 'g'), '$1' + n) + '</f>',
              ),
            );
          r.n = n;
        });
        s.rows = keep;
      }
      const end = s.rows.reduce((a, r) => Math.max(a, r.n), 1),
        body = s.rows
          .map(
            (r) =>
              '<row ' +
              r.at.replace(/r="\d+"/, 'r="' + r.n + '"') +
              '>' +
              Array.from(r.c, (y, i) => (y ? y.replace(/r="[A-Z]+\d+"/, 'r="' + colA(i) + r.n + '"') : '')).join('') +
              '</row>',
          )
          .join('');
      let xml = s.xml.slice(0, s.i) + body + s.xml.slice(s.j);
      if (s.moved)
        xml = xml
          .replace(/(<dimension ref="[A-Z]+\d+:[A-Z]+)\d+/, '$1' + end)
          .replace(/(<autoFilter ref="[A-Z]+\d+:[A-Z]+)\d+/, '$1' + end);
      s.end = end;
      z.file(s.path, xml);
    });
    if (ch.some((s) => s.moved)) {
      let wb = await raw('xl/workbook.xml');
      ch.filter((s) => s.moved).forEach((s) => {
        wb = wb.replace(new RegExp('(_FilterDatabase"[^>]*>' + s.label + '!\\$[A-Z]+\\$\\d+:\\$[A-Z]+\\$)\\d+', 'i'), '$1' + s.end);
      });
      z.file('xl/workbook.xml', wb);
    }
    if (ch.some((s) => s.gone) && z.file('xl/calcChain.xml')) {
      // Excel rebuilds this list by itself
      z.remove('xl/calcChain.xml');
      z.file('[Content_Types].xml', (await raw('[Content_Types].xml')).replace(/<Override [^>]*calcChain[^>]*\/>/, ''));
      z.file('xl/_rels/workbook.xml.rels', (await raw('xl/_rels/workbook.xml.rels')).replace(/<Relationship [^>]*calcChain[^>]*\/>/, ''));
    }
    for (const f of Object.keys(z.files).filter((n) => /pivotCacheDefinition\d+\.xml$/.test(n))) {
      const x = await raw(f);
      if (!/refreshOnLoad=/.test(x)) z.file(f, x.replace('<pivotCacheDefinition ', '<pivotCacheDefinition refreshOnLoad="1" ')); // the Summary counts again when opened
    }
    return { name, data: await zipOut(z), changed: ch.length };
  },
};
