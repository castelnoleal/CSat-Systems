// pictures and CSV, in the layout of the sample sheets
const FF = '"Aptos Narrow",Aptos,ShifterPic,"Segoe UI",Arial,sans-serif',
  RH = 20,
  mx = document.createElement('canvas').getContext('2d'),
  tw = (t, b) => {
    mx.font = (b ? '700 ' : '400 ') + '14.3px ' + FF;
    return mx.measureText(t).width;
  };
function paint(W, H, cells) {
  const c = document.createElement('canvas'),
    k = Math.min(3, 15000 / H, 15000 / W);
  c.width = Math.round(W * k);
  c.height = Math.round(H * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, W, H);
  g.textBaseline = 'middle';
  cells.forEach((q) => {
    g.fillStyle = q.bg || '#fff';
    g.fillRect(q.x, q.y, q.w, RH);
  });
  g.fillStyle = '#000';
  cells.forEach((q) => {
    g.fillRect(q.x, q.y + RH - 1, q.w, 1);
    g.fillRect(q.x + q.w - 1, q.y, 1, RH);
    if (!q.x) g.fillRect(0, q.y, 1, RH);
  });
  cells.forEach((q) => {
    if (!q.t) return;
    g.fillStyle = q.fg || '#000';
    g.font = (q.b ? '700 ' : '400 ') + '14.3px ' + FF;
    g.textAlign = q.l ? 'left' : 'center';
    g.fillText(q.t, q.l ? q.x + 3 : q.x + (q.w - 1) / 2, q.y + RH / 2 + 1.6, q.w - 3);
  });
  c.style.width = W + 'px';
  return c;
}
const pT = (c) => (!c ? '' : work(c) ? T(c.s) + ' - ' + T(c.e) : txt(c)),
  hd = (d) => DOW[dow(d)] + ' ' + MON[+d.slice(5, 7) - 1] + ' ' + d.slice(8),
  rdT = (p) => p.rd.map((i) => DOW[i]).join(' - '),
  HOLK = (c) => c && (c.k === 'NY' || c.k === 'HOL');
function schedCells(ps) {
  const w = week(),
    night = (s) => (s + 720) % 1440,
    usual = ps.map((p) => {
      const n = {};
      w.forEach((d) => {
        const c = cell(p.id, d);
        if (work(c)) n[pT(c)] = (n[pT(c)] || 0) + 1;
      });
      const k = Object.keys(n).sort((a, b) => n[b] - n[a]);
      return k.length === 1 || n[k[0]] > n[k[1]] ? k[0] : null;
    }),
    odd = Array.from(
      new Set(
        ps.flatMap((p, i) =>
          w
            .map((d) => cell(p.id, d))
            .filter((c) => work(c) && !c.hl && usual[i] && pT(c) !== usual[i])
            .map((c) => c.s),
        ),
      ),
    ).sort((a, b) => night(a) - night(b));
  const bg = (c, i) =>
      !c
        ? '#fff'
        : U.plain
          ? work(c)
            ? c.hl || !usual[i] || pT(c) === usual[i]
              ? '#fff'
              : c.s === odd[0]
                ? '#C1F0C8'
                : '#DAF2D0'
            : c.k === 'OFF'
              ? '#D0D0D0'
              : c.k === 'VL' || c.k === 'SL'
                ? '#FFFF00'
                : '#fff'
          : color(c),
    hol = (d) => {
      const n = ps.filter((p) => HOLK(cell(p.id, d))).length;
      return n && n * 2 >= ps.length;
    };
  const w1 = Math.ceil(Math.max(142, ...ps.map((p) => tw(p.name) + 8))),
    w2 = 68,
    cw = Math.ceil(Math.max(126, ...ps.flatMap((p) => w.map((d) => tw(pT(cell(p.id, d))) + 6)))),
    C = [],
    K = { b: 1, bg: '#000', fg: '#fff', l: 1 };
  C.push({ x: 0, y: 0, w: w1, t: 'NDR Name', ...K }, { x: w1, y: 0, w: w2, t: 'RD', ...K });
  w.forEach((d, j) =>
    C.push({ x: w1 + w2 + j * cw, y: 0, w: cw, t: hd(d), b: 1, bg: hol(d) ? '#FFFF00' : '#0F9ED5', fg: hol(d) ? '#000' : '#fff' }),
  );
  ps.forEach((p, i) => {
    const y = RH * (i + 1);
    C.push({ x: 0, y, w: w1, t: p.name, l: 1 }, { x: w1, y, w: w2, t: rdT(p), l: 1 });
    w.forEach((d, j) => {
      const c = cell(p.id, d);
      C.push({ x: w1 + w2 + j * cw, y, w: cw, t: pT(c), bg: bg(c, i) });
    });
  });
  return [w1 + w2 + cw * 7, RH * (ps.length + 1), C];
}
const shown = () => team().filter((p) => !U.role || p.role === U.role),
  schedPic = () => paint(...schedCells(shown())),
  taskPic = () => paint(...taskCells());
const tT = (a) => (!a ? '' : a.x ? 'X' : person(a.p).nick);
function taskCells() {
  const L = tasks()
      .map((t) => ({ t, c: week().filter((d) => runs(t, d)) }))
      .filter((x) => x.c.length),
    all = L.flatMap((x) => x.c.flatMap((d) => (x.t.daily ? [tT(at(x.t, d))] : hours(x.t).map((h) => tT(at(x.t, d, h)))))),
    w1 = Math.ceil(Math.max(102, ...L.map((x) => tw(x.t.name, 1) + 12))),
    w = Math.ceil(Math.max(92, ...all.map((s) => tw(s) + 10))),
    C = [],
    K = { b: 1, bg: '#000', fg: '#fff' };
  let y = 0,
    W = w1 + w;
  L.forEach(({ t, c }, n) => {
    if (n) y += RH;
    if (t.daily) {
      C.push({ x: 0, y, w: w1 + w, t: t.name, ...K });
      c.forEach((d, i) => {
        const s = tT(at(t, d));
        C.push(
          { x: 0, y: y + RH * (i + 1), w: w1, t: DAY[dow(d)], ...K },
          { x: w1, y: y + RH * (i + 1), w, t: s, bg: s ? '#fff' : '#000' },
        );
      });
      y += RH * (c.length + 1);
      return;
    }
    W = Math.max(W, w1 + w * c.length);
    C.push({ x: 0, y, w: w1, t: t.name, ...K });
    hours(t).forEach((h) => C.push({ x: 0, y: y + RH * (h + 1), w: w1, t: T(t.s + h * 60), l: 1 }));
    c.forEach((d, j) => {
      const s = hours(t).map((h) => tT(at(t, d, h))),
        dead = !s.some(Boolean);
      C.push({ x: w1 + j * w, y, w, t: DAY[dow(d)], ...K });
      s.forEach((v, h) => C.push({ x: w1 + j * w, y: y + RH * (h + 1), w, t: v, bg: dead ? '#000' : '#fff' }));
    });
    y += RH * (t.len + 1);
  });
  return [W, Math.max(y, RH), C];
}
const csv = (rows) =>
  new Blob(
    [
      '\ufeff' +
        rows
          .map((r) =>
            r
              .map((v) => {
                v = String(v == null ? '' : v);
                if (/^[=+@]/.test(v)) v = "'" + v;
                return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
              })
              .join(','),
          )
          .join('\r\n'),
    ],
    { type: 'text/csv' },
  );
const schedCsv = () =>
    [['NDR Name', 'RD'].concat(week().map(hd))].concat(
      team()
        .filter((p) => !U.role || p.role === U.role)
        .map((p) => [p.name, rdT(p)].concat(week().map((d) => pT(cell(p.id, d))))),
    ),
  taskCsv = () =>
    tasks().flatMap((t) => {
      const c = week().filter((d) => runs(t, d));
      return (
        t.daily
          ? [[t.name]].concat(c.map((d) => [DAY[dow(d)], tT(at(t, d))]))
          : [[t.name].concat(c.map((d) => DAY[dow(d)]))].concat(
              hours(t).map((h) => [T(t.s + h * 60)].concat(c.map((d) => tT(at(t, d, h))))),
            )
      ).concat([[]]);
    });
function myPic() {
  const p = person(me.who),
    w = week(),
    rows = w.map((d) => ({ d, c: cell(p.id, d), k: tasksFor(p.id, d) })),
    hs = rows.map((r) => 96 + r.k.length * 34),
    H = 190 + hs.reduce((a, b) => a + b + 14, 0) + 30,
    c = document.createElement('canvas'),
    F = 'ShifterPic,"Segoe UI",Arial,sans-serif',
    rr = (x, y, a, b, r, f) => {
      g.fillStyle = f;
      g.beginPath();
      g.roundRect(x, y, a, b, r);
      g.fill();
    };
  c.width = 1000;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#f3f6fa';
  g.fillRect(0, 0, 1000, H);
  g.fillStyle = '#0b2440';
  g.fillRect(0, 0, 1000, 160);
  g.fillStyle = '#fff';
  g.font = '700 46px ' + F;
  g.fillText(p.name, 44, 72);
  g.fillStyle = '#a9e6dc';
  g.font = '400 30px ' + F;
  g.fillText(fd(U.wk) + ' – ' + fd(add(U.wk, 6)) + ', ' + add(U.wk, 6).slice(0, 4) + '  ·  Philippine Time', 44, 118);
  let y = 190;
  rows.forEach((r, i) => {
    rr(40, y, 920, hs[i], 22, '#fff');
    g.fillStyle = '#5a6b7d';
    g.font = '400 25px ' + F;
    g.fillText(DAY[dow(r.d)], 66, y + 42);
    g.fillStyle = '#10202f';
    g.font = '700 28px ' + F;
    g.fillText(fd(r.d), 66, y + 74);
    rr(270, y + 20, 660, 56, 14, color(r.c) || '#e6ecf2');
    g.fillStyle = '#122434';
    g.font = '700 31px ' + F;
    g.fillText(r.c ? (work(r.c) ? rng(r.c) : r.c.k === 'OFF' ? 'Day off' : (CODE[r.c.k] || CODE.HOL)[2]) : 'No schedule yet', 292, y + 58);
    g.font = '400 25px ' + F;
    r.k.forEach((k, j) => g.fillText(k.name + '  ·  ' + k.when, 292, y + 108 + j * 34));
    y += hs[i] + 14;
  });
  c.style.width = '500px';
  return c;
}
const myCsv = () =>
  [['Date', 'Day', 'Shift (PHT)', 'Tasks']].concat(
    week().map((d) => {
      const c = cell(me.who, d);
      return [
        d,
        DAY[dow(d)],
        c ? (work(c) ? pT(c) : txt(c)) : '',
        tasksFor(me.who, d)
          .map((k) => k.name + ' ' + k.when)
          .join('; '),
      ];
    }),
  );
function myIcs() {
  const z = (m) => new Date((m - 480) * 6e4).toISOString().replace(/[-:]|\.\d+/g, ''),
    e = (s) => String(s).replace(/([\\;,])/g, '\\$1'),
    L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AttendEase Shifter//EN'],
    ev = (id, a, b, t, n) =>
      L.push(
        'BEGIN:VEVENT',
        'UID:' + id + '@shifter',
        'DTSTAMP:' + z(nowM()),
        'DTSTART:' + z(a),
        'DTEND:' + z(b),
        'SUMMARY:' + e(t),
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        'DESCRIPTION:' + e(t),
        'TRIGGER:-PT' + n + 'M',
        'END:VALARM',
        'END:VEVENT',
      );
  week().forEach((d) => {
    const c = cell(me.who, d);
    if (!work(c)) return;
    const s = span(d, c);
    ev(me.who + d, s[0], s[1], 'Shift ' + rng(c), my.shiftAlarm || 60);
    tasksFor(me.who, d).forEach((k, i) => k.a != null && ev(me.who + d + k.t.id + i, k.a, k.b, k.name, my.taskAlarm || 5));
  });
  return new Blob([L.concat('END:VCALENDAR').join('\r\n')], { type: 'text/calendar' });
}
let host = null;
try {
  if (window.claude && claude.use)
    claude.use('downloads').then(
      (d) => {
        host = d;
      },
      () => {},
    );
} catch (e) {}
async function dl(name, blob) {
  if (host) {
    try {
      await host.save({ filename: name, data: blob });
      toast('Saved');
    } catch (e) {
      toast(e && e.code === 'declined' ? 'Cancelled' : 'Could not save here');
    }
    return;
  }
  // inside an app made with instApped: hand the file straight to Android, which puts it in Downloads and says so
  if (window.CastelApp && CastelApp.saveBase64File) {
    const r = new FileReader();
    r.onload = () => CastelApp.saveBase64File(r.result, name);
    r.onerror = () => toast('Could not save here');
    r.readAsDataURL(blob);
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Saved');
}
const png = (c) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(Error('too large'))), 'image/png')),
  fonts = () => Promise.all(['400', '700'].map((w) => document.fonts.load(w + ' 15px ShifterPic'))).catch(() => {});
// file names follow the source files: What_ePerformax_MM.DD.YYYY
const md = (d) => d.slice(5, 7) + '.' + d.slice(8) + '.' + d.slice(0, 4),
  fileName = (what, ext, who) => what + '_' + (who || 'ePerformax') + '_' + md(U.wk) + '-' + md(add(U.wk, 6)) + '.' + ext;
let ex = 'sched',
  exB = null;
function exportSheet() {
  return [
    'Save or share',
    fd(U.wk) + ' – ' + fd(add(U.wk, 6)),
    '<div class="seg w"><button data-a="ex" data-v="sched"' +
      (ex === 'sched' ? ' class="on"' : '') +
      '>Schedule</button><button data-a="ex" data-v="tasks"' +
      (ex === 'tasks' ? ' class="on"' : '') +
      '>Tasks</button></div><div class="pv" id="pv"></div>' +
      (ex === 'sched'
        ? '<label class="sw"><input type="checkbox" data-c="plain"' +
          (U.plain ? '' : ' checked') +
          '><span>A colour for each schedule</span></label>'
        : '') +
      '<button class="btn f" data-a="ro-x">Export the whole roster (Excel)</button>',
    '<button class="btn p" style="flex-basis:100%" data-a="ex-png">Save picture</button><button class="btn" data-a="ex-xls">Excel</button><button class="btn" data-a="ex-csv">CSV</button><button class="btn" data-a="ex-copy">Copy</button>',
    1,
  ];
}
async function openExport() {
  sheet(exportSheet);
  await fonts();
  const c = (ex === 'sched' ? schedPic : taskPic)();
  if ($('pv')) $('pv').replaceChildren(c);
  exB = null;
  exB = await png(c).catch(() => null);
}
