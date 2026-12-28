// start
function seed() {
  // the employee list, and the week and tasks from the sample pictures
  const D = window.SHIFTER_SEED,
    S = (c, k, v) => {
      if (!db[c][k]) db[c][k] = { v, u: 1 };
    };
  D.people.forEach((r) =>
    S(
      'people',
      r[0],
      Object.assign({ eid: r[0], name: r[1], full: r[2], coach: r[3], site: r[4], lob: r[5] }, r[6].length ? { rd: r[6] } : {}),
    ),
  );
  S('meta', 'roster', { file: D.file, at: D.at, n: D.people.length });
  D.types.forEach((t, i) => S('types', 't' + i, { name: t[0], s: t[1], e: t[2], c: PAL[i] }));
  S('tasks', 'att', { name: 'Attendance', daily: 1, days: [1, 2, 3, 4, 5], ord: 1 });
  S('tasks', 'esc', { name: 'Escalations', s: 1320, len: 12, days: [1, 2, 3, 4, 5], ord: 2 });
  S('tasks', 'req', { name: 'Request GC', s: 1320, len: 12, days: [1, 2, 3, 4, 5], ord: 3 });
  const id = {};
  D.team.forEach((t, i) => {
    id[t.nick] = t.id;
    S('roles', t.id, Object.assign({ role: 'Workforce', nick: t.nick, rd: t.rd, ord: i }, t.access ? { access: t.access } : {}));
    t.week.forEach((c, j) => S('shifts', t.id + '|' + add('2026-12-27', j), c));
  });
  D.att.forEach((n, i) => S('assign', 'att|' + add('2026-12-28', i) + '|d', { p: id[n] }));
  ['esc', 'req'].forEach((k) =>
    D[k].forEach((r, h) =>
      r.split(' ').forEach((n, j) => S('assign', k + '|' + add('2026-12-28', j) + '|' + h, n === 'X' ? { x: 1 } : { p: id[n] })),
    ),
  );
}
async function boot() {
  try {
    await kv('readonly', (s) => s.get('x'));
  } catch (e) {
    mem = {};
  }
  for (const g of Object.keys(GROUP)) {
    const o = await kv('readonly', (s) => s.get(g));
    if (o)
      GROUP[g].forEach((c) => {
        db[c] = o[c] || {};
      });
  }
  const m = await kv('readonly', (s) => s.get('me'));
  if (m) {
    if (m.by) me = Object.assign(me, m);
    else me.old = { notes: m.notes || {}, shiftAlarm: m.shiftAlarm || 0, taskAlarm: m.taskAlarm || 0 };
  }
  if (!Object.keys(db.people).length) {
    seed();
    save(Object.keys(GROUP));
  }
  applyReset();
  await Owner.check();
  if (!Sync.portal) migrate();
  await Promise.race([Sync.start(), new Promise((r) => setTimeout(r, 6000))]);
  if (Sync.st === 'none') migrate();
  if (Owner.ok) openOwner();
  else {
    resume();
    render();
  }
  setInterval(tick, 5000);
  setInterval(() => {
    if (me.who && (U.tab === 'home' || U.tab === 'main') && !Sync.typing() && !$('ov')) render();
  }, 60000);
  if (Sync.portal) {
    const again = () => {
      if (document.hidden) return;
      if (Sync.tok) {
        Sync.run();
        return;
      }
      // not connected yet: notice by itself when an admin connects
      const was = Sync.st;
      Sync.start().then(() => {
        if (Sync.st !== was && me.who && !Sync.typing()) {
          render();
          reSheet();
        }
      });
    };
    setInterval(again, 25000);
    const cs = () => {
      if (!document.hidden && me.csats && (get('meta', 'roster') || {}).src === 'csats') Csats.pull().catch(() => {});
    };
    setTimeout(cs, 4000);
    setInterval(cs, 12e4);
    setInterval(() => {
      if (Sync.next || Date.now() - (Sync.looked || 0) > 6e4) {
        Sync.looked = Date.now();
        Sync.update();
      }
    }, 5000);
    document.addEventListener('visibilitychange', again);
  }
}
window.__S = {
  get my() {
    return my;
  },
  setPw,
  Book,
  makeXlsx,
  schedCells,
  taskCells,
  U,
  db,
  get,
  Sync,
  tasksFor,
  schedPic,
  taskPic,
  myPic,
  fonts,
  me,
  tick,
  A,
};
boot()
  .catch((e) => {
    $('main').textContent = 'Shifter could not start: ' + e.message;
  })
  .finally(() => window.shifterReady && shifterReady());
