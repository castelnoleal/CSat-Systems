// roster upload
async function readXlsx(file) {
  const z = await SchedZip.loadAsync(file),
    P = new DOMParser(),
    xml = async (n) => (z.file(n) ? P.parseFromString(await z.file(n).async('string'), 'application/xml') : null),
    sst = await xml('xl/sharedStrings.xml'),
    S = sst
      ? [...sst.getElementsByTagName('si')].map((s) =>
          [...s.getElementsByTagName('t')]
            .filter((t) => t.parentNode.nodeName !== 'rPh')
            .map((t) => t.textContent)
            .join(''),
        )
      : [],
    wb = await xml('xl/workbook.xml'),
    rel = await xml('xl/_rels/workbook.xml.rels'),
    tg = {};
  if (!wb) throw Error('this is not an Excel workbook');
  [...rel.getElementsByTagName('Relationship')].forEach((r) => {
    tg[r.getAttribute('Id')] = r.getAttribute('Target');
  });
  const all = [...wb.getElementsByTagName('sheet')].map((s) => [s.getAttribute('name'), tg[s.getAttribute('r:id')]]),
    known = all.filter((s) => /^(production|leave|training|rewave pending|offboard)$/i.test(s[0].trim())),
    out = [];
  for (const [name, t] of known.length ? known : all.filter((s) => !/offboard|template|summary|footprint/i.test(s[0]))) {
    const sh = await xml(t.startsWith('/') ? t.slice(1) : 'xl/' + t);
    if (!sh) continue;
    out.push({
      name,
      rows: [...sh.getElementsByTagName('row')].map((r) => {
        const o = [];
        for (const c of r.children) {
          const col = [...(c.getAttribute('r') || '').replace(/\d/g, '')].reduce((a, x) => a * 26 + x.charCodeAt(0) - 64, 0) - 1,
            v = c.getElementsByTagName('v')[0],
            k = c.getAttribute('t');
          o[col] = k === 's' ? S[+v.textContent] || '' : k === 'inlineStr' ? c.textContent : v ? v.textContent : '';
        }
        return Array.from(o, (x) => (x == null ? '' : String(x).trim()));
      }),
    });
  }
  return out;
}
const csvRows = (t) => {
  const o = [],
    sep = t.includes('\t') ? '\t' : ',';
  let r = [],
    c = '',
    q = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (q) {
      if (x === '"') {
        if (t[i + 1] === '"') {
          c += '"';
          i++;
        } else q = false;
      } else c += x;
    } else if (x === '"') q = true;
    else if (x === sep) {
      r.push(c.trim());
      c = '';
    } else if (x === '\n') {
      r.push(c.trim());
      o.push(r);
      r = [];
      c = '';
    } else if (x !== '\r') c += x;
  }
  if (c || r.length) {
    r.push(c.trim());
    o.push(r);
  }
  return o;
};
function rosterRows(sheets) {
  const out = {},
    H = {
      name: /^(agent ?name|agents?|ndr name|name|full name)$/i,
      id: /^(epx clock ?#?|e?id|emp(loyee)? ?(id|no\.?|number)|clock)$/i,
      full: /^epx ?name$/i,
      coach: /^(tl ?name|coach|direct sup(ervisor)?|supervisor)$/i,
      site: /^(location|site)$/i,
      lob: /^lob$/i,
      rd: /^rest ?days?$|^rd$/i,
      email: /^(ndr )?e-?mail$/i,
      dept: /^department$/i,
      wave: /^(wave|batch)$/i,
      job: /^role$/i,
    },
    extra = {}, // only sent on to CSatS, see 13-csats.js
    off = new Set();
  let skip = 0;
  sheets.forEach((s) => {
    const hi = s.rows.slice(0, 12).findIndex((r) => r.some((c) => H.name.test(c)) && r.some((c) => H.id.test(c)));
    if (hi < 0) return;
    const ix = {};
    Object.keys(H).forEach((k) => {
      ix[k] = s.rows[hi].findIndex((c) => H[k].test(c));
    });
    s.rows.slice(hi + 1).forEach((r) => {
      const g = (k) => (ix[k] < 0 ? '' : r[ix[k]] || ''),
        id = g('id').replace(/\.0$/, ''),
        name = g('name');
      if (!name) return;
      if (!id || !/\d/.test(id)) {
        if (!/^offboard/i.test(s.name || '')) skip++;
        return;
      }
      if (/^offboard/i.test(s.name || '')) {
        off.add(id);
        return;
      }
      if (out[id]) return;
      const rd = Array.from(
          new Set(
            g('rd')
              .split(/[^a-z]+/i)
              .map((x) => DOW.map(low).indexOf(low(x).slice(0, 3)))
              .filter((i) => i >= 0),
          ),
        ),
        v = { eid: id, name, coach: g('coach'), site: g('site'), lob: g('lob') };
      if (g('full')) v.full = g('full');
      if (rd.length) v.rd = rd;
      out[id] = v;
      ['mail', 'dept', 'wave', 'job'].forEach((k) => {
        const x = g(k === 'mail' ? 'email' : k);
        if (x) v[k] = x;
      });
      if (/^(production|leave|training)$/i.test(s.name || '')) v.group = s.name.trim();
      extra[id] = [/^(production|leave|training)$/i.test(s.name || '') ? s.name.trim() : '', g('email'), g('dept'), g('wave'), g('job')];
    });
  });
  return { out, skip, extra, off: Array.from(off).filter((id) => !out[id]) };
}
async function uploadRoster(file) {
  toast('Reading ' + file.name + '…');
  try {
    const { out, skip, extra, off } = rosterRows(
        /\.(csv|txt|tsv)$/i.test(file.name) ? [{ rows: csvRows(await file.text()) }] : await readXlsx(file),
      ),
      ids = Object.keys(out);
    if (ids.length < 1) throw Error('no names with EIDs were found');
    const ch = [],
      shared = (get('meta', 'roster') || {}).src === 'csats';
    let nw = 0,
      up = 0,
      gone = 0,
      kept = 0;
    ids.forEach((id) => {
      const w = get('people', id);
      const same = (o) =>
        o &&
        JSON.stringify(
          Object.keys(o)
            .filter((k) => o[k] !== '')
            .sort()
            .map((k) => [k, o[k]]),
        );
      if (same(w) !== same(out[id])) {
        ch.push(['people', id, out[id]]);
        if (!w) nw++;
        else if (
          ['name', 'coach', 'site', 'lob', 'full'].some((k) => (w[k] || '') !== (out[id][k] || '')) ||
          String(w.rd || '') !== String(out[id].rd || '')
        )
          up++;
      }
    });
    const used = new Set(list('shifts').map((x) => x[0].slice(0, x[0].lastIndexOf('|'))));
    list('people').forEach(([id]) => {
      if (out[id]) return;
      const r = role(id);
      if (r.role || r.access || used.has(id)) kept++;
      else {
        ch.push(['people', id, null]);
        gone++;
      }
    });
    confirm2(
      'Update the employee list?',
      ids.length +
        ' people in ' +
        file.name +
        ': ' +
        nw +
        ' new, ' +
        up +
        ' changed, ' +
        gone +
        ' no longer listed.' +
        (kept ? ' ' + kept + ' missing from the file stay because they have a role or schedule.' : '') +
        (skip ? ' ' + skip + ' rows without an EID were skipped.' : '') +
        ' Roles and schedules are not touched.' +
        (shared ? ' CSatS gets the same roster.' : ''),
      'Update',
      () => {
        const at = Date.now();
        ch.push(['meta', 'roster', Object.assign({ file: file.name, at, n: ids.length }, shared ? { src: 'csats' } : {})]);
        if (shared) {
          const rows = ids.map((id) => [id, out[id].name, out[id].coach, out[id].site, out[id].lob].concat(extra[id]));
          ch.push(['meta', 'rosterOut', { at, by: person(me.who).name, file: file.name, rows, off }]);
        }
        put(ch);
        if (/\.xlsx$/i.test(file.name)) Book.keep(file, at).catch(() => {});
        render();
        if (!shared) toast('Employee list updated');
        else if (!me.csats) toast('Updated here. CSatS gets it when a linked device opens Shifter.');
        else Csats.now('Updated in Shifter and CSatS');
      },
    );
  } catch (e) {
    toast('Could not read that file: ' + e.message);
  }
}
