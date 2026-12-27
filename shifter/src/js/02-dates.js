// dates and times (Philippine time, whole minutes)
const dn = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8)) / 864e5,
  iso = (n) => new Date(n * 864e5).toISOString().slice(0, 10),
  add = (d, n) => iso(dn(d) + n),
  dow = (d) => (((dn(d) + 4) % 7) + 7) % 7,
  nowM = () => Date.now() / 6e4 + 480,
  today = () => iso(Math.floor(nowM() / 1440)),
  sunday = (d) => add(d, -dow(d));
const T = (m) => {
    m = ((m % 1440) + 1440) % 1440;
    const h = Math.floor(m / 60);
    return (h % 12 || 12) + ':' + p2(m % 60) + ' ' + (h < 12 ? 'AM' : 'PM');
  },
  tS = (m) => T(m).replace(':00', '').replace(' AM', 'a').replace(' PM', 'p'),
  rng = (c) => T(c.s) + ' – ' + T(c.e),
  hm = (t) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(t || '');
    return m ? +m[1] * 60 + +m[2] : null;
  },
  t24 = (m) => p2(Math.floor(m / 60)) + ':' + p2(m % 60);
const fd = (d) => MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8),
  fD = (d) => DAY[dow(d)] + ', ' + fd(d),
  week = () => Array.from({ length: 7 }, (_, i) => add(U.wk, i)),
  ago = (t) => {
    const m = Math.round((Date.now() - t) / 6e4);
    return m < 1
      ? 'just now'
      : m < 60
        ? m + ' min ago'
        : m < 1440
          ? Math.round(m / 60) + ' h ago'
          : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };
