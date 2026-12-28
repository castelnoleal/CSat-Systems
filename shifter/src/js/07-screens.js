// screens
const U = {
  view: 'admin',
  tab: 'sched',
  wk: sunday(today()),
  q: '',
  role: '',
  task: 'esc',
  day: today(),
  brush: '',
  kind: 'Late',
  emp: '',
};
let sheetFn = null;
const wide = () => innerWidth >= 900;
const ATABS = [
    ['main', 'Home', 'home', 1],
    ['sched', 'Schedule', 'cal', 4],
    ['tasks', 'Tasks', 'task', 3],
    ['req', 'Requests', 'bell', 2],
    ['ppl', 'People', 'ppl', 6],
  ],
  ETABS = [
    ['home', 'Today', 'home', 1],
    ['week', 'My week', 'cal', 4],
    ['notes', 'Notes', 'note', 3],
    ['call', 'Message', 'chat', 2],
  ];
const newMsgs = () => list('msgs').filter((x) => x[1].st === 'new').length,
  replies = () => list('msgs').filter((x) => x[1].from === me.who && x[1].rat > (my.seen || 0)).length;
let lastV = '';
function look() {
  const t = me.who ? my.theme : me.theme;
  document.documentElement.dataset.theme = t === 'dark' ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = t === 'dark' ? '#15191e' : '#e9edf1';
}
function motion(cls) {
  const m = $('main');
  m.className = '';
  m.querySelectorAll('.tile,.card,.who,.res,.now,.dy,.tk,.kinds button,.days,table.g tbody tr').forEach((e, i) => {
    e.classList.add('nx');
    e.style.setProperty('--i', Math.min(i, 13));
  });
  void m.offsetWidth;
  m.className = cls;
  clearTimeout(motion.t);
  motion.t = setTimeout(() => {
    m.className = '';
  }, 950);
}
function render() {
  const inn = !!me.who;
  $('view').hidden = $('tabs').hidden = $('top').hidden = !inn;
  look();
  if (!inn) {
    if (lastV !== 'in') {
      lastV = 'in';
      login();
    }
    return;
  }
  const boss = isAdmin();
  if (!boss) U.view = 'emp';
  const ad = U.view === 'admin',
    tabs = ad ? ATABS : ETABS;
  const ctl = ad && U.tab === 'ctl' && isUltra();
  if (!ctl && !tabs.some((t) => t[0] === U.tab)) U.tab = tabs[0][0];
  $('view').hidden = !boss;
  $('view').innerHTML =
    '<div class="seg"><button data-a="view" data-v="admin"' +
    (ad ? ' class="on" aria-pressed="true"' : '') +
    '>Admin</button><button data-a="view" data-v="emp"' +
    (ad ? '' : ' class="on" aria-pressed="true"') +
    '>Workforce mode</button></div>';
  const N = $('tabs');
  if (N.dataset.k !== U.view) {
    N.dataset.k = U.view;
    N.innerHTML = tabs
      .map((t) => '<button data-a="tab" data-v="' + t[0] + '" class="n' + t[3] + '">' + I(t[2]) + '<span>' + t[1] + '</span></button>')
      .join('');
  }
  tabs.forEach((t, i) => {
    const b = N.children[i],
      on = U.tab === t[0] || (ctl && t[0] === 'main'),
      n = t[0] === 'req' ? newMsgs() : t[0] === 'call' ? replies() : 0,
      d = b.querySelector('.bdg');
    b.classList.toggle('on', on);
    on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    if (d && +d.textContent !== n) d.remove();
    if (n && !b.querySelector('.bdg')) b.insertAdjacentHTML('beforeend', '<span class="bdg">' + n + '</span>');
  });
  const S = { main: hub, ctl: control, sched, tasks: taskTab, req, ppl, home, week: myWeek, notes, call }[U.tab];
  const [t, sub, html, btns] = S();
  $('top').innerHTML =
    '<div class="sp"><h1>' +
    t +
    '</h1>' +
    (sub ? '<p>' + sub + '</p>' : '') +
    '</div>' +
    ib('sync', 'sync', 'Refresh') +
    (btns || ib('more', 'more', 'Settings'));
  const f = document.activeElement && document.activeElement.id,
    sel = f && document.activeElement.selectionStart;
  $('main').innerHTML = html;
  const v = U.view + U.tab + (U.tab === 'tasks' ? U.task : '');
  if (v !== lastV) motion('enter');
  else if (U.slide) motion(U.slide);
  lastV = v;
  U.slide = '';
  if (f && $(f) && $(f) !== document.activeElement) {
    $(f).focus({ preventScroll: true });
    try {
      $(f).setSelectionRange(sel, sel);
    } catch (e) {}
  }
  document.title = (ad && newMsgs() ? '(' + newMsgs() + ') ' : '') + 'AttendEase Shifter';
}
// ---- admin: home, where you choose what to do
function hub() {
  const p = person(me.who),
    all = team(),
    n = nowM(),
    on = all.filter((x) => {
      const s = nextShift(x.id);
      return s && s.on;
    }),
    w = week(),
    open = all.filter((x) => w.every((d) => !cell(x.id, d))).length,
    t = today(),
    ev = nowM() % 1440 < 720 ? add(t, -1) : t,
    att = tasks().find((x) => x.daily && runs(x, ev)),
    a = att && at(att, ev),
    gaps = tasks()
      .filter((x) => !x.daily && runs(x, ev))
      .reduce((k, x) => k + hours(x).filter((h) => !at(x, ev, h)).length, 0),
    r = newMsgs(),
    s = nextShift(me.who),
    hr = (n % 1440) / 60;
  const tile = (act, v, c, ic, name, line, b) =>
    '<button class="tile n' +
    c +
    '" data-a="' +
    act +
    '" data-v="' +
    v +
    '">' +
    I(ic) +
    (b ? '<i class="bdg" style="font-style:normal">' + b + '</i>' : '') +
    '<b>' +
    name +
    '</b><span>' +
    line +
    '</span></button>';
  return [
    (hr < 12 ? 'Good morning, ' : hr < 18 ? 'Good afternoon, ' : 'Good evening, ') + esc(p.nick),
    fD(t),
    offNote(1) +
      '<p class="hm" style="margin-bottom:14px">' +
      (on.length ? '<b>' + on.length + ' on shift now:</b> ' + esc(on.map((x) => x.nick).join(', ')) : 'No one is on shift right now.') +
      '</p><div class="tiles">' +
      tile(
        'go',
        'sched',
        4,
        'cal',
        'Schedule',
        open ? open + ' of ' + all.length + ' still need shifts' : all.length + ' people, all set',
      ) +
      tile(
        'go',
        'tasks',
        3,
        'task',
        'Tasks',
        gaps ? gaps + ' hours open tonight' : a && a.p ? 'Attendance: ' + esc(person(a.p).nick) : 'Assign who does what',
      ) +
      tile('go', 'req', 2, 'bell', 'Requests', r ? r + ' waiting for you' : 'Nothing new', r) +
      tile('go', 'ppl', 6, 'ppl', 'People', 'Roles and roster') +
      tile(
        'view',
        'emp',
        1,
        'home',
        'My schedule',
        s ? (s.on ? 'On shift until ' + T(s.c.e) : (s.d === t ? 'Today' : DOW[dow(s.d)]) + ', ' + T(s.c.s)) : 'Workforce mode',
      ) +
      tile('export', '', 5, 'out', 'Save or share', 'Picture, Excel or CSV') +
      '</div>',
  ];
}
const ib = (a, i, l) => '<button class="ib" data-a="' + a + '" aria-label="' + l + '" title="' + l + '">' + I(i) + '</button>',
  wkBar = () =>
    '<div class="wk">' +
    ib('wk-', 'l', 'Previous week') +
    '<b>' +
    fd(U.wk) +
    ' – ' +
    fd(add(U.wk, 6)) +
    '</b>' +
    ib('wk+', 'r', 'Next week') +
    '</div>',
  search = (ph) =>
    '<div class="search">' +
    I('find') +
    '<input class="in" id="q" type="search" placeholder="' +
    ph +
    '" value="' +
    esc(U.q) +
    '" autocomplete="off"></div>';
// shown wherever people rely on messages while this device is not sharing data
const offNote = (ad) => {
  if (Sync.st === 'live') return '';
  const none = Sync.st === 'none' || !Sync.portal,
    t = !Sync.portal
      ? 'This is a preview. Nothing here reaches other devices.'
      : none
        ? ad
          ? 'Shifter isn’t connected yet, so messages and changes from other devices can’t reach you.' +
            (isUltra() ? '' : ' Ask an ultra admin to connect it.')
          : 'Shifter isn’t connected yet, so messages can’t reach your admin. They go out by themselves once it is.'
        : Sync.st === 'local'
          ? 'Connecting to the shared data…'
          : Sync.err && !/^No connection/.test(Sync.err)
            ? 'Not syncing: ' + esc(Sync.err)
            : 'No connection right now. ' +
              (ad ? 'New messages show when you’re back online.' : 'Messages go out when you’re back online.');
  return (
    '<div class="off"><span>' +
    t +
    '</span>' +
    (ad && (none || (Sync.st === 'err' && !/^No connection/.test(Sync.err))) && Sync.portal && isUltra()
      ? '<button class="btn s" data-a="more">Connect</button>'
      : '') +
    '</div>'
  );
};
const adBtns = () => ib('export', 'out', 'Save as picture or CSV') + ib('more', 'more', 'Settings');

// ---- admin: schedule
function sched() {
  const all = team(),
    rs = Array.from(new Set(all.map((p) => p.role).filter(Boolean))),
    q = low(U.q),
    l = all.filter((p) => (!U.role || p.role === U.role) && (!q || low(p.name + ' ' + p.nick + ' ' + p.id).includes(q))),
    w = week(),
    t = today(),
    more = q ? findP(q, new Set(all.map((p) => p.id))) : [];
  let h =
    wkBar() +
    search('Search a name or EID to add') +
    (rs.length > 1
      ? '<div class="row" style="margin-bottom:12px"><div class="seg">' +
        ['']
          .concat(rs)
          .map(
            (r) =>
              '<button data-a="role" data-v="' +
              esc(r) +
              '"' +
              (U.role === r ? ' class="on"' : '') +
              '>' +
              (r ? esc(r) : 'Everyone') +
              '</button>',
          )
          .join('') +
        '</div></div>'
      : '');
  if (wide())
    h += l.length
      ? '<div style="overflow-x:auto"><table class="g"><thead><tr><th></th>' +
        w.map((d) => '<th' + (d === t ? ' class="td"' : '') + '>' + DOW[dow(d)] + ' ' + +d.slice(8) + '</th>').join('') +
        '</tr></thead><tbody>' +
        l
          .map(
            (p) =>
              '<tr><td><button class="nm" data-a="edit" data-v="' +
              esc(p.id) +
              '">' +
              esc(p.name) +
              '<small>' +
              esc(p.role || 'No role') +
              '</small></button></td>' +
              w
                .map((d) => {
                  const c = cell(p.id, d);
                  return (
                    '<td><button data-a="edit" data-v="' +
                    esc(p.id) +
                    '" data-d="' +
                    d +
                    '"' +
                    ' class="' +
                    (c ? 'c ' : '') +
                    (fresh.has('shifts|' + p.id + '|' + d) ? 'pop' : '') +
                    '"' +
                    (c ? ' style="background:' + color(c) + '"' : '') +
                    ' aria-label="' +
                    esc(p.name + ' ' + fd(d)) +
                    '">' +
                    (work(c) ? T(c.s) + ' –<br>' + T(c.e) : c ? esc(txt(c)) : '+') +
                    '</button></td>'
                  );
                })
                .join('') +
              '</tr>',
          )
          .join('') +
        '</tbody></table></div>'
      : '';
  else
    h += l
      .map(
        (p) =>
          '<button class="who" data-a="edit" data-v="' +
          esc(p.id) +
          '"><div><b>' +
          esc(p.name) +
          '</b><span class="mut sm">' +
          esc(p.role) +
          '</span></div><div class="strip">' +
          w
            .map((d) => {
              const c = cell(p.id, d);
              return (
                '<span' +
                ' class="' +
                (d === t ? 't ' : '') +
                (fresh.has('shifts|' + p.id + '|' + d) ? 'pop' : '') +
                '"' +
                (c ? ' style="background:' + color(c) + ';color:#14212e"' : '') +
                '><small>' +
                DOW[dow(d)] +
                '</small>' +
                (work(c) ? tS(c.s) : c ? (c.k === 'A' ? 'A' : esc(txt(c))) : '–') +
                '</span>'
              );
            })
            .join('') +
          '</div></button>',
      )
      .join('');
  if (more.length) h += '<div class="sec">From the employee list</div>' + more.map(resRow).join('');
  if (!l.length && !more.length)
    h += '<div class="empty">' + (q ? 'No one matches “' + esc(U.q) + '”.' : 'Search a name or EID to add someone.') + '</div>';
  return ['Schedule', '', h, adBtns()];
}
const resRow = (p) =>
  '<button class="res" data-a="' +
  (U.tab === 'ppl' ? 'person' : 'edit') +
  '" data-v="' +
  esc(p.id) +
  '"><div><b>' +
  esc(p.name) +
  '</b><small>' +
  esc([p.eid || 'EID needed', p.coach, p.site].filter(Boolean).join(' · ')) +
  '</small></div>' +
  (badge(p) ? '<span class="pill u">' + ACCESS[p.access] + '</span>' : '') +
  (p.role ? '<span class="pill">' + esc(p.role) + '</span>' : U.tab === 'ppl' ? '' : '<span class="pill g">Add</span>') +
  '</button>';
let ed = null;
function openEdit(pid, d) {
  const p = person(pid),
    w = week();
  ed = { pid, days: new Set(d ? [d] : w.every((x) => !cell(pid, x)) ? w.filter((x) => !p.rd.includes(dow(x))) : []) };
  sheet(editor);
}
function editor() {
  const p = person(ed.pid),
    w = week(),
    n = ed.days.size;
  const h =
    '<div class="wk" style="margin-bottom:8px">' +
    ib('wk-', 'l', 'Previous week') +
    '<b>' +
    fd(U.wk) +
    ' – ' +
    fd(add(U.wk, 6)) +
    '</b>' +
    ib('wk+', 'r', 'Next week') +
    '</div><div class="days pk">' +
    w
      .map((d) => {
        const c = cell(p.id, d);
        return (
          '<button data-a="ed-day" data-v="' +
          d +
          '" class="' +
          (ed.days.has(d) ? 'on ' : '') +
          (c ? 'f ' : '') +
          (fresh.has('shifts|' + p.id + '|' + d) ? 'pop' : '') +
          '" aria-pressed="' +
          ed.days.has(d) +
          '" style="' +
          (c ? 'background:' + color(c) : '') +
          '"><small>' +
          DOW[dow(d)] +
          '</small>' +
          +d.slice(8) +
          '<em>' +
          (work(c) ? tS(c.s) : c ? (c.k === 'A' ? 'A' : txt(c)) : '–') +
          '</em></button>'
        );
      })
      .join('') +
    '</div><div class="row" style="margin-bottom:14px"><button class="btn s" data-a="ed-wd">Workdays</button><button class="btn s" data-a="ed-all">All days</button><button class="btn s" data-a="ed-last">Copy last week</button></div>' +
    '<div class="sec" style="margin-top:0">' +
    (n ? 'Tap a shift for ' + (n === 1 ? fD(Array.from(ed.days)[0]) : n + ' days') : 'Choose days above, then tap a shift') +
    '</div><div class="sh"' +
    (n ? '' : ' style="opacity:.5"') +
    '>' +
    types()
      .map(
        (t) =>
          '<button data-a="ed-set" data-v="' +
          t.id +
          '" style="background:' +
          t.c +
          '">' +
          (t.name ? esc(t.name) + '<small>' + rng(t) + '</small>' : rng(t)) +
          '</button>',
      )
      .join('') +
    '</div><div class="codes"' +
    (n ? '' : ' style="opacity:.5"') +
    '>' +
    ['OFF', 'VL', 'SL', 'NY']
      .map((k) => '<button data-a="ed-code" data-v="' + k + '" style="background:' + CODE[k][1] + '">' + CODE[k][0] + '</button>')
      .join('') +
    '</div>' +
    '<div class="sec">Another time</div><div class="row n"><input class="in" type="time" id="ts" value="09:00" aria-label="Start"><input class="in" type="time" id="te" value="18:30" aria-label="End"><button class="btn p" data-a="ed-time">Set</button></div>';
  return [
    esc(p.name),
    esc([p.role, p.eid].filter(Boolean).join(' · ')),
    h,
    '<button class="btn" data-a="ed-clear"' +
      (n ? '' : ' disabled') +
      '>Clear days</button><button class="btn p" data-a="close">Done</button>',
  ];
}

// ---- admin: tasks
function taskTab() {
  const L = tasks(),
    t = L.find((x) => x.id === U.task) || L[0];
  if (!t) return ['Tasks', '', '<div class="empty">No tasks. Add one in Settings.</div>', adBtns()];
  U.task = t.id;
  if (!week().includes(U.day)) U.day = week()[1];
  const w = week(),
    ps = team(),
    d = U.day,
    free = (p) => {
      if (wide()) return true;
      return t.daily ? w.some((x) => !badSlot(t, x, 0, p.id)) : hours(t).some((h) => !badSlot(t, d, h, p.id));
    };
  if (U.brush && !['x', 'clear'].includes(U.brush) && !ps.some((p) => p.id === U.brush)) U.brush = '';
  let h =
    '<div class="seg w" style="margin-bottom:12px">' +
    L.map(
      (x) => '<button data-a="task" data-v="' + x.id + '"' + (x.id === t.id ? ' class="on"' : '') + '>' + esc(x.name) + '</button>',
    ).join('') +
    '</div>' +
    wkBar();
  if (!t.daily && !wide())
    h +=
      '<div class="days">' +
      w
        .map(
          (x) =>
            '<button data-a="day" data-v="' +
            x +
            '"' +
            (x === d ? ' class="on"' : '') +
            '><small>' +
            DOW[dow(x)] +
            '</small>' +
            +x.slice(8) +
            '</button>',
        )
        .join('') +
      '</div>';
  h +=
    '<div class="br">' +
    ps
      .slice()
      .sort((a, b) => free(b) - free(a) || byOrd(a, b))
      .map(
        (p) =>
          '<button data-a="brush" data-v="' +
          esc(p.id) +
          '" class="' +
          (U.brush === p.id ? 'on ' : '') +
          (free(p) ? '' : 'aw') +
          '">' +
          esc(p.nick) +
          '</button>',
      )
      .join('') +
    (t.daily ? '' : '<button data-a="brush" data-v="x" class="x' + (U.brush === 'x' ? ' on' : '') + '">X</button>') +
    '<button data-a="brush" data-v="clear"' +
    (U.brush === 'clear' ? ' class="on"' : '') +
    '>Clear</button></div><p class="mut sm" style="margin:0 2px 10px">' +
    (U.brush
      ? 'Now tap ' + (wide() ? 'or drag ' : '') + 'the ' + (t.daily ? 'days' : 'hours') + ' to fill.'
      : t.daily
        ? 'Pick who takes the team’s attendance, then tap a day.'
        : 'Pick a name, then tap the hours.') +
    '</p>';
  const sl = (x, i, big) => {
    const a = at(t, x, i),
      b = a && a.p && badSlot(t, x, i, a.p),
      n = !a ? '' : a.x ? 'X' : esc(person(a.p).nick),
      k = ' data-a="slot" data-v="' + ak(t, x, i) + '"';
    const pp = fresh.has('assign|' + ak(t, x, i)) ? 'pop ' : '';
    return big
      ? '<td><button' +
          k +
          ' class="' +
          pp +
          (a ? (a.x ? 'x' : b ? 'bad' : 'c') : '') +
          '"' +
          (b ? ' title="Outside their shift"' : '') +
          '>' +
          (n || '–') +
          '</button></td>'
      : '<button' +
          k +
          ' class="' +
          (a && a.x ? 'x' : '') +
          '"><span class="h">' +
          (t.daily ? DOW[dow(x)] + ' ' + +x.slice(8) : T(t.s + i * 60)) +
          '</span><b>' +
          (n
            ? '<span class="' + pp + '" style="display:inline-block' + (a.x ? ';opacity:.7' : '') + '">' + n + '</span>'
            : '<i>Not set</i>') +
          '</b>' +
          (b ? '<span class="bad">Off shift</span>' : '') +
          '</button>';
  };
  if (t.daily)
    h +=
      '<div class="tk nar">' +
      w
        .filter((x) => runs(t, x))
        .map((x) => sl(x, 0))
        .join('') +
      '</div>';
  else if (wide()) {
    const c = w.filter((x) => runs(t, x));
    h +=
      '<table class="g k"><thead><tr><th></th>' +
      c.map((x) => '<th' + (x === today() ? ' class="td"' : '') + '>' + DAY[dow(x)] + ' ' + +x.slice(8) + '</th>').join('') +
      '</tr></thead><tbody>' +
      hours(t)
        .map((i) => '<tr><th>' + T(t.s + i * 60) + '</th>' + c.map((x) => sl(x, i, 1)).join('') + '</tr>')
        .join('') +
      '</tbody></table>';
  } else
    h += runs(t, d)
      ? '<div class="tk">' +
        hours(t)
          .map((i) => sl(d, i))
          .join('') +
        '</div>'
      : '<div class="empty">' + esc(t.name) + ' does not run on ' + DAY[dow(d)] + 's.</div>';
  return ['Tasks', '', h, adBtns()];
}
const slotCh = (k) => {
  const b = U.brush,
    was = get('assign', k),
    v = b === 'clear' ? null : b === 'x' ? { x: 1 } : { p: b };
  return JSON.stringify(was) === JSON.stringify(v) ? null : ['assign', k, v];
};
function fillSlots(ks) {
  const c = ks.map(slotCh).filter(Boolean);
  if (!c.length) return;
  put(
    c,
    (U.brush === 'x' ? 'X' : U.brush === 'clear' ? 'Cleared' : person(U.brush).nick) +
      ', ' +
      c.length +
      (get('tasks', U.task).daily ? ' day' : ' hour') +
      (c.length > 1 ? 's' : ''),
  );
  render();
}

// ---- admin: requests
const KIND = { Late: 'r', Absent: 'r', Sick: 'r', 'Leaving early': 'r', Question: '' };
function msgCard(id, m, ad) {
  return (
    '<div class="card msg' +
    (ad && m.st === 'new' ? ' new' : '') +
    '"><div class="row"><b>' +
    esc(ad ? person(m.from).name : m.type) +
    '</b>' +
    (ad
      ? '<span class="pill ' + (KIND[m.type] || 'g') + '">' + esc(m.type) + '</span>'
      : '<span class="pill ' +
        (m.st !== 'new' ? '' : Sync.sent(m) ? 'g' : 'r') +
        '">' +
        (m.st !== 'new' ? 'Seen by admin' : Sync.sent(m) ? 'Sent' : 'Not sent yet') +
        '</span>') +
    '<span class="sp"></span><span class="mut sm">' +
    ago(m.at) +
    '</span></div><p>' +
    (m.date ? '<b>' + fD(m.date) + (m.time ? ', ' + T(hm(m.time)) : '') + '</b>' : '') +
    (m.date && m.text ? '<br>' : '') +
    esc(m.text || '') +
    '</p>' +
    (m.reply ? '<div class="rep"><b>' + (ad ? 'You replied' : 'Admin') + '</b><br>' + esc(m.reply) + '</div>' : '') +
    (ad
      ? '<div class="row" style="margin-top:11px">' +
        (m.st === 'new' ? '<button class="btn s p" data-a="m-ok" data-v="' + id + '">Got it</button>' : '') +
        '<button class="btn s" data-a="m-rep" data-v="' +
        id +
        '">Reply</button>' +
        ((m.type === 'Absent' || m.type === 'Sick') && m.date && work(cell(m.from, m.date))
          ? '<button class="btn s" data-a="m-mark" data-v="' +
            id +
            '">Mark ' +
            (m.type === 'Sick' ? 'SL' : 'Absent') +
            ' on schedule</button>'
          : '') +
        (isUltra() ? '<button class="btn s d" data-a="m-del" data-v="' + id + '">Delete</button>' : '') +
        '</div>'
      : '') +
    '</div>'
  );
}
function req() {
  const l = list('msgs').sort((a, b) => (b[1].st === 'new') - (a[1].st === 'new') || b[1].at - a[1].at),
    n = newMsgs();
  return [
    'Requests',
    n ? n + ' new' : 'Nothing new',
    '<div class="nar">' +
      offNote(1) +
      (l.length
        ? l
            .slice(0, 80)
            .map((x) => msgCard(x[0], x[1], 1))
            .join('')
        : '<div class="empty">Late, absent and other messages from employees show here.</div>') +
      (isUltra() && l.length ? '<button class="btn s d" data-a="m-wipe" style="margin-top:8px">Delete all history</button>' : '') +
      '</div>',
    '',
  ];
}

// ---- admin: passwords, opened from Settings. Resetting everyone and the team code are only in the owner's admin version
function control() {
  const q = low(U.q),
    own = list('auth').map((x) => x[0]),
    base = q
      ? findP(q, new Set())
      : list('roles')
          .filter((x) => (x[1].role || x[1].access) && get('people', x[0]))
          .map((x) => person(x[0]))
          .concat(own.filter((id) => !(role(id).role || role(id).access) && get('people', id)).map(person))
          .sort(byOrd),
    row = (p) =>
      '<div class="res"><div><b>' +
      esc(p.name) +
      '</b><small>' +
      esc(p.eid || 'EID needed') +
      ' · ' +
      (get('auth', p.id) ? 'Own password' : 'Starting password') +
      '</small></div>' +
      (get('auth', p.id) && canReset(p.id) ? '<button class="btn s" data-a="ct-one" data-v="' + esc(p.id) + '">Reset</button>' : '') +
      '</div>';
  return [
    'Passwords',
    own.length
      ? own.length + (own.length === 1 ? ' person uses' : ' people use') + ' their own password'
      : 'Everyone uses the starting password',
    '<div class="nar">' +
      offNote(1) +
      '<div class="card"><b>Starting password: ' +
      esc(SHIFTER_SEED.first) +
      '</b><p class="sm" style="margin:3px 0 12px">Everyone signs in with their EID and this password until they choose their own in Settings.</p>' +
      (live && live.owner
        ? '<button class="btn s d" data-a="ct-all"' + (own.some(canReset) ? '' : ' disabled') + '>Reset everyone</button>'
        : '') +
      '</div>' +
      (live && live.owner && Sync.portal.team
        ? '<div class="card"><b>Team code: ' +
          esc(Sync.portal.team) +
          '</b><p class="sm" style="margin:3px 0 12px">The public version asks for this once on each device. Give it only to your team.</p><button class="btn s" data-a="ct-copy">Copy code</button></div>'
        : '') +
      '<div class="sec">Someone can’t sign in?</div>' +
      search('Search all employees') +
      base.map(row).join('') +
      (base.length ? '' : '<div class="empty">No one matches “' + esc(U.q) + '”.</div>') +
      '</div>',
  ];
}

// ---- admin: people
function ppl() {
  const q = low(U.q),
    l = list('roles')
      .filter((x) => (x[1].role || x[1].access) && get('people', x[0]))
      .map((x) => person(x[0]))
      .filter((p) => !q || low(p.name + ' ' + p.nick + ' ' + p.id).includes(q))
      .sort(byOrd),
    more = q ? findP(q, new Set(l.map((p) => p.id))) : [],
    m = get('meta', 'roster') || {};
  return [
    'People',
    '',
    '<div class="nar">' +
      search('Search all employees') +
      l.map(resRow).join('') +
      (more.length ? '<div class="sec">Everyone else</div>' + more.map(resRow).join('') : '') +
      (q && !l.length && !more.length ? '<div class="empty">No one matches “' + esc(U.q) + '”.</div>' : '') +
      '<div class="card" style="margin-top:18px"><b>Employee list</b><p class="mut sm" style="margin:3px 0 12px">' +
      list('people').length +
      ' people' +
      (m.file ? ' · ' + esc(m.file) : '') +
      (m.at ? ' · updated ' + new Date(m.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '') +
      '</p>' +
      (m.src === 'csats'
        ? '<p class="sm" style="margin-bottom:10px">Shared with CSatS. Upload a roster in either app and the latest file is used in both.</p>'
        : '') +
      '<div class="row"><button class="btn p" data-a="roster">Upload new roster</button><button class="btn" data-a="ro-x">Export Excel</button></div>' +
      (isAdmin() && Sync.portal && (Sync.tok || isUltra())
        ? '<div class="row" style="margin-top:10px">' +
          (me.csats
            ? '<button class="btn s" data-a="cs-now">Check CSatS now</button>' +
              (isUltra() ? '<button class="btn s d" data-a="cs-off">Stop sharing</button>' : '')
            : '<button class="btn s" data-a="cs-link">' +
              (m.src === 'csats' ? 'Link this device to CSatS' : 'Share roster with CSatS') +
              '</button>') +
          '</div>'
        : '') +
      '</div></div>',
    '',
  ];
}
let pe = null;
function personSheet() {
  const p = person(pe),
    rs = Array.from(new Set(['Workforce'].concat(roles())));
  return [
    esc(p.name),
    esc([p.coach, p.site, p.lob].filter(Boolean).join(' · ')),
    '<div style="display:grid;gap:14px"><div><div class="sec" style="margin-top:4px">Role</div><div class="row">' +
      rs
        .map(
          (r) => '<button class="btn s' + (p.role === r ? ' p' : '') + '" data-a="p-role" data-v="' + esc(r) + '">' + esc(r) + '</button>',
        )
        .join('') +
      '<button class="btn s" data-a="p-new">New role…</button></div></div>' +
      (isUltra() && !role(pe).quiet
        ? '<div><div class="sec" style="margin-top:0">Access</div>' +
          (pe === me.who
            ? '<p class="mut sm">You are an ' + ACCESS[p.access] + '. Another ultra admin can change this.</p>'
            : '<div class="seg w">' +
              [
                ['', 'Employee'],
                ['admin', 'Admin'],
                ['ultra', 'Ultra admin'],
              ]
                .map(
                  (a) =>
                    '<button data-a="p-acc" data-v="' + a[0] + '"' + (p.access === a[0] ? ' class="on"' : '') + '>' + a[1] + '</button>',
                )
                .join('') +
              '</div>') +
          '</div>'
        : '') +
      '<div class="row n"><label class="l sp">Short name<input class="in" id="pn" value="' +
      esc(p.nick) +
      '"></label><label class="l sp">EID<input class="in" id="pi" inputmode="numeric" value="' +
      esc(p.eid || '') +
      '"' +
      (p.eid ? ' disabled' : ' placeholder="Needed to sign in"') +
      '></label></div><div><div class="sec" style="margin-top:0">Rest days</div><div class="days">' +
      DOW.map(
        (n, i) =>
          '<button data-a="p-rd" data-v="' +
          i +
          '"' +
          (p.rd.includes(i) ? ' class="on"' : '') +
          ' style="min-height:46px;font-size:14px">' +
          n +
          '</button>',
      ).join('') +
      '</div></div>' +
      (canReset(pe) ? '<button class="btn s" style="justify-self:start" data-a="p-reset">Reset password</button>' : '') +
      '</div>',
    (p.role || badge(p) ? '<button class="btn d" data-a="p-out">Take off the list</button>' : '') +
      '<button class="btn p" data-a="p-save">Done</button>',
  ];
}
const canReset = (id) => (id !== me.who || (live && live.owner)) && person(id).eid && (isUltra() || (!role(id).access && isAdmin()));
const setRole = (id, o, l) =>
  put([['roles', id, Object.assign({}, role(id), role(id).ord == null ? { ord: list('roles').length } : {}, o)]], l);

// ---- employee
const pic = (t) =>
    '<div class="tx">' + t.map((x) => '<div><b>' + esc(x.name) + '</b><span>' + esc(x.when) + '</span></div>').join('') + '</div>',
  until = (m) => {
    m = Math.max(1, Math.round(m));
    return m < 60
      ? m + ' min'
      : m < 1440
        ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '')
        : Math.round(m / 1440) + ' day' + (m >= 2160 ? 's' : '');
  };
function dayRow(d) {
  const c = cell(me.who, d),
    k = tasksFor(me.who, d);
  return (
    '<div class="dy' +
    (d === today() ? ' t' : '') +
    '"><div class="d"><small>' +
    DOW[dow(d)] +
    '</small>' +
    +d.slice(8) +
    '</div><div style="min-width:0"><span class="s" style="background:' +
    (color(c) || '#eef2f6') +
    '">' +
    (c ? (work(c) ? rng(c) : CODE[c.k] ? (c.k === 'OFF' ? 'Day off' : CODE[c.k][2]) : esc(c.k)) : 'No schedule yet') +
    '</span>' +
    k.map((x) => '<div class="k"><b>' + esc(x.name) + '</b> · ' + esc(x.when) + '</div>').join('') +
    '</div></div>'
  );
}
function home() {
  const p = person(me.who),
    n = nextShift(p.id),
    t = today(),
    c0 = cell(p.id, t),
    nw = nowM();
  let h = '<div class="nar">';
  if (n && (n.on || n.d === t)) {
    const k = tasksFor(p.id, n.d);
    h +=
      '<div class="now" style="background:' +
      color(n.c) +
      '"><b>' +
      (n.on ? 'On shift now, ends in ' + until(n.b - nw) : 'Today, starts in ' + until(n.a - nw)) +
      '</b><h2>' +
      rng(n.c) +
      '</h2><span class="sm">' +
      T(n.c.s - 780) +
      ' – ' +
      T(n.c.e - 780) +
      ' EST</span>' +
      (k.length ? pic(k) : '<div class="tx">No assigned task for this shift.</div>') +
      '</div>';
  } else
    h +=
      '<div class="now" style="background:' +
      (color(c0) || '#e6ecf2') +
      '"><b>Today</b><h2>' +
      (c0 && !work(c0) ? (c0.k === 'OFF' ? 'Day off' : (CODE[c0.k] || CODE.HOL)[2]) : work(c0) ? 'Shift finished' : 'No schedule yet') +
      '</h2>' +
      (n ? '<span>Next shift in ' + until(n.a - nw) + '</span>' : '') +
      '</div>';
  h += '<button class="btn f" data-a="late" style="margin-bottom:4px">I’ll be late or absent</button><div class="sec">Coming up</div>';
  for (let i = 1; i < 6; i++) h += dayRow(add(t, i));
  const al = list2(my.notes)
    .filter((x) => x[1].alarm && !x[1].done && x[1].alarm > Date.now())
    .sort((a, b) => a[1].alarm - b[1].alarm)[0];
  if (al)
    h +=
      '<div class="sec">Next alarm</div><div class="card">' + esc(al[1].text) + '<div class="mut sm">' + when(al[1].alarm) + '</div></div>';
  return ['Hi, ' + esc(p.nick), fD(t), h + '</div>'];
}
const list2 = (o) => Object.keys(o).map((k) => [k, o[k]]),
  when = (t) =>
    new Date(t).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
function myWeek() {
  return [
    'My week',
    '',
    '<div class="nar">' +
      wkBar() +
      week().map(dayRow).join('') +
      '<div class="row n" style="margin-top:14px"><button class="btn p sp" data-a="my-png">Save as image</button><button class="btn sp" data-a="my-xls">Excel</button><button class="btn sp" data-a="my-csv">CSV</button></div><button class="btn f" style="margin-top:9px" data-a="my-ics">Add to my phone’s calendar</button></div>',
  ];
}
function notes() {
  const l = list2(my.notes).sort((a, b) => !!a[1].done - !!b[1].done || b[1].at - a[1].at),
    sel = (id, v, o) =>
      '<select class="in" style="width:auto;min-width:148px" data-c="' +
      id +
      '" aria-label="' +
      id +
      '">' +
      o.map((x) => '<option value="' + x[0] + '"' + (+v === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('') +
      '</select>';
  return [
    'Notes and alarms',
    'Only you can see these',
    '<div class="nar"><div class="card"><textarea class="in" id="nt" placeholder="Write a note" aria-label="Note"></textarea><div class="row n" style="margin-top:10px"><input class="in sp" type="datetime-local" id="na" style="min-width:0" aria-label="Alarm (optional)"><button class="btn p" data-a="n-add">Add</button></div><p class="mut sm" style="margin-top:7px">Set a date and time if you want an alarm.</p></div>' +
      l
        .map(
          ([k, n]) =>
            '<div class="card nt"><input type="checkbox" data-c="ndone" data-v="' +
            k +
            '"' +
            (n.done ? ' checked' : '') +
            ' aria-label="Done"><div class="sp" style="min-width:0"><p' +
            (n.done ? ' class="done"' : '') +
            '>' +
            esc(n.text) +
            '</p>' +
            (n.alarm ? '<span class="mut sm">' + (n.alarm > Date.now() ? 'Alarm ' : 'Rang ') + when(n.alarm) + '</span>' : '') +
            '</div><button class="btn s d" data-a="n-del" data-v="' +
            k +
            '">Delete</button></div>',
        )
        .join('') +
      '<div class="card"><div class="sw"><span><b>Shift alarm</b></span>' +
      sel('shiftAlarm', my.shiftAlarm, [
        [0, 'Off'],
        [15, '15 min before'],
        [30, '30 min before'],
        [60, '1 hour before'],
        [120, '2 hours before'],
      ]) +
      '</div><div class="sw"><span><b>Task alarm</b></span>' +
      sel('taskAlarm', my.taskAlarm, [
        [0, 'Off'],
        [5, '5 min before'],
        [10, '10 min before'],
        [15, '15 min before'],
      ]) +
      '</div><p class="mut sm">Alarms ring while Shifter is open. For alarms when it is closed, use My week → Add to my phone’s calendar.</p></div></div>',
  ];
}
function call() {
  if (replies()) {
    my.seen = Date.now();
    saveMe();
    setTimeout(render);
  }
  const l = list('msgs')
      .filter((x) => x[1].from === me.who)
      .sort((a, b) => b[1].at - a[1].at),
    n = nextShift(me.who),
    d = U.md || (n ? n.d : today()),
    q = U.kind === 'Question';
  return [
    'Message admin',
    '',
    '<div class="nar">' +
      offNote(0) +
      '<div class="kinds">' +
      Object.keys(KIND)
        .map((k) => '<button data-a="kind" data-v="' + k + '"' + (U.kind === k ? ' class="on"' : '') + '>' + k + '</button>')
        .join('') +
      '</div>' +
      (q
        ? ''
        : '<div class="row n" style="margin-bottom:10px"><label class="l sp">Shift date<input class="in" type="date" id="md" value="' +
          d +
          '"></label>' +
          (U.kind === 'Late' || U.kind === 'Leaving early'
            ? '<label class="l sp">' +
              (U.kind === 'Late' ? 'I’ll arrive by' : 'I’ll leave at') +
              '<input class="in" type="time" id="mt"></label>'
            : '') +
          '</div>') +
      '<textarea class="in" id="mx" placeholder="' +
      (q ? 'Your message' : 'Reason (optional)') +
      '" aria-label="Message"></textarea><button class="btn p f" style="margin:10px 0 6px" data-a="send">Send to admin</button>' +
      (l.length
        ? '<div class="sec">Your messages</div>' +
          l
            .slice(0, 20)
            .map((x) => msgCard(x[0], x[1], 0))
            .join('')
        : '') +
      '</div>',
  ];
}
