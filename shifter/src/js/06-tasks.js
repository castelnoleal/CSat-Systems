// tasks: Attendance (once a day), Escalations and Request GC (by the hour)
const tasks = () =>
    list('tasks')
      .map((x) => Object.assign({ id: x[0] }, x[1]))
      .sort((a, b) => a.ord - b.ord),
  ak = (t, d, h) => t.id + '|' + d + '|' + (t.daily ? 'd' : h),
  at = (t, d, h) => get('assign', ak(t, d, h)),
  slotAbs = (t, d, h) => dn(d) * 1440 + t.s + h * 60,
  runs = (t, d) => t.days.includes(dow(d)),
  hours = (t) => Array.from({ length: t.len }, (_, i) => i);
const badSlot = (t, d, h, p) =>
  t.daily
    ? ![0, 1].some((i) => {
        const c = cell(p, add(d, i));
        return work(c) && (i ? c.s < 720 : c.s >= 720);
      })
    : !onShift(p, slotAbs(t, d, h), slotAbs(t, d, h) + 60);
function myTasks(p, d) {
  const o = [];
  tasks().forEach((t) => {
    if (!runs(t, d)) return;
    if (t.daily) {
      const a = at(t, d);
      if (a && a.p === p) o.push({ t, d, name: t.name, when: 'During your shift', a: null });
      return;
    }
    let s = null;
    hours(t)
      .concat(t.len)
      .forEach((h) => {
        const a = h < t.len ? at(t, d, h) : null,
          mine = a && a.p === p;
        if (mine && s == null) s = h;
        if (!mine && s != null) {
          o.push({ t, d, name: t.name, when: T(t.s + s * 60) + ' – ' + T(t.s + h * 60), a: slotAbs(t, d, s), b: slotAbs(t, d, h) });
          s = null;
        }
      });
  });
  return o.sort((x, y) => (x.a || 0) - (y.a || 0));
}
// tasks shown with a shift: hourly slots that fall inside it, plus Attendance for that evening
function tasksFor(p, d) {
  const c = cell(p, d);
  if (!work(c)) return [];
  const [a, b] = span(d, c),
    o = [];
  [-1, 0].forEach((i) =>
    myTasks(p, add(d, i)).forEach((x) => {
      if (x.a == null ? (c.s < 720 ? i === -1 : i === 0) : x.a < b && x.b > a) o.push(x);
    }),
  );
  return o;
}
