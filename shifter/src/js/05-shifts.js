// shifts: every schedule has its own colour
const PAL = [
    '#bfe0ff',
    '#c4efc3',
    '#ffd7a8',
    '#dccbff',
    '#ffc7d6',
    '#aeeae2',
    '#cfd8ff',
    '#f3c6ef',
    '#d5eb9b',
    '#ffcbb8',
    '#bfe9f5',
    '#e6d3b8',
  ],
  CODE = {
    OFF: ['OFF', '#d6dce3', 'Day off'],
    VL: ['VL', '#fff04a', 'Leave'],
    SL: ['SL', '#ffc56b', 'Sick'],
    NY: ['NY', '#ffb9b3', 'New Year'],
    HOL: ['HOL', '#ffb9b3', 'Holiday'],
    A: ['Absent', '#f39a92', 'Absent'],
  };
const types = () =>
    list('types')
      .map((x) => Object.assign({ id: x[0] }, x[1]))
      .sort((a, b) => ((a.s + 720) % 1440) - ((b.s + 720) % 1440)),
  cell = (p, d) => get('shifts', p + '|' + d),
  work = (c) => c && c.s != null,
  typeOf = (c) => types().find((t) => t.s === c.s && t.e === c.e),
  color = (c) => (!c ? '' : work(c) ? (typeOf(c) || { c: PAL[Math.abs(c.s * 7 + c.e) % PAL.length] }).c : (CODE[c.k] || CODE.HOL)[1]),
  txt = (c) => (!c ? '' : work(c) ? rng(c) : CODE[c.k] ? CODE[c.k][0] : c.k);
const span = (d, c) => {
    const a = dn(d) * 1440 + c.s;
    return [a, a + ((c.e - c.s + 1440) % 1440 || 1440)];
  },
  onShift = (p, a, b) => {
    const d = iso(Math.floor(a / 1440));
    return [-1, 0, 1].some((i) => {
      const x = add(d, i),
        c = cell(p, x);
      if (!work(c)) return false;
      const s = span(x, c);
      return s[0] <= a && s[1] >= b;
    });
  };
const nextShift = (p) => {
  const n = nowM(),
    t = today();
  for (let i = -1; i < 21; i++) {
    const d = add(t, i),
      c = cell(p, d);
    if (work(c)) {
      const s = span(d, c);
      if (s[1] > n) return { d, c, a: s[0], b: s[1], on: s[0] <= n };
    }
  }
  return null;
};
const freeColor = () => {
  const u = types().map((t) => t.c);
  return PAL.find((c) => !u.includes(c)) || PAL[u.length % PAL.length];
};
function setShift(pid, ds, v) {
  const ch = ds.map((d) => ['shifts', pid + '|' + d, v ? Object.assign({}, v) : null]),
    p = person(pid),
    w = week();
  if (work(v) && !typeOf(v)) ch.push(['types', uid(), { s: v.s, e: v.e, name: '', c: freeColor() }]);
  if (work(v) && w.every((d) => !cell(pid, d)))
    w.forEach((d) => {
      if (!ds.includes(d) && p.rd.includes(dow(d))) ch.push(['shifts', pid + '|' + d, { k: 'OFF' }]);
    });
  put(ch, p.nick + ': ' + (v ? txt(v) : 'cleared') + ', ' + (ds.length === 1 ? fd(ds[0]) : ds.length + ' days'));
}
