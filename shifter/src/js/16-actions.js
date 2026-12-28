// actions
const A = {
  view: (v) => {
    if (v === 'admin' && !isAdmin()) return;
    U.view = v;
    U.tab = '';
    U.q = '';
    if (v === 'emp') U.wk = sunday(today());
    my.view = v;
    saveMe();
    closeSheet();
    render();
    scrollTo(0, 0);
  },
  go: (v) => A.tab(v),
  theme: (v) => {
    my.theme = me.theme = v;
    saveMe();
    const f = () => {
      look();
      reSheet();
    };
    document.startViewTransition ? document.startViewTransition(f) : f();
  },
  out: () => signOut(),
  'pw-go': changePw,
  tab: (v) => {
    U.tab = v;
    U.q = '';
    render();
    scrollTo(0, 0);
  },
  'wk-': () => {
    U.wk = add(U.wk, -7);
    U.slide = 'back';
    keepDays(-7);
    render();
    reSheet();
  },
  'wk+': () => {
    U.wk = add(U.wk, 7);
    U.slide = 'fwd';
    keepDays(7);
    render();
    reSheet();
  },
  close: closeSheet,
  more: () => sheet(settings),
  role: (v) => {
    U.role = v;
    render();
  },
  edit: (v, b) => openEdit(v, b.dataset.d),
  'ed-day': (v) => {
    ed.days.has(v) ? ed.days.delete(v) : ed.days.add(v);
    reSheet();
  },
  'ed-wd': () => {
    const p = person(ed.pid);
    ed.days = new Set(week().filter((d) => !p.rd.includes(dow(d))));
    reSheet();
  },
  'ed-all': () => {
    ed.days = new Set(week());
    reSheet();
  },
  'ed-set': (v) => {
    const t = get('types', v);
    if (need()) edit({ s: t.s, e: t.e });
  },
  'ed-code': (v) => {
    if (need()) edit({ k: v });
  },
  'ed-clear': () => edit(null),
  'ed-time': () => {
    const s = hm($('ts').value),
      e = hm($('te').value);
    if (!need()) return;
    if (s == null || e == null || s === e) {
      toast('Enter a start and an end time.');
      return;
    }
    edit({ s, e });
  },
  'ed-last': () => {
    const ch = week()
      .map((d) => [d, cell(ed.pid, add(d, -7))])
      .filter((x) => x[1] && (work(x[1]) || x[1].k === 'OFF'))
      .map((x) => ['shifts', ed.pid + '|' + x[0], Object.assign({}, x[1])]);
    if (!ch.length) {
      toast('Last week is empty.');
      return;
    }
    put(ch, 'Copied last week');
    render();
    reSheet();
  },
  task: (v) => {
    U.task = v;
    render();
  },
  day: (v) => {
    U.day = v;
    render();
  },
  brush: (v) => {
    U.brush = U.brush === v ? '' : v;
    const x = document.querySelector('.br'),
      s = x && x.scrollLeft;
    render();
    const y = document.querySelector('.br');
    if (y) y.scrollLeft = s;
  },
  slot: (v) => {
    if (!U.brush) {
      toast('Pick a name first.');
      return;
    }
    const x = document.querySelector('.br'),
      s = x.scrollLeft;
    fillSlots([v]);
    document.querySelector('.br').scrollLeft = s;
  },
  'm-ok': (v) => {
    put([['msgs', v, Object.assign({}, get('msgs', v), { st: 'ok' })]]);
    render();
  },
  'm-rep': (v) =>
    ask(
      'Reply to ' + person(get('msgs', v).from).nick,
      'Your reply',
      '',
      'Send',
      (t) => {
        if (!t) return;
        put([['msgs', v, Object.assign({}, get('msgs', v), { st: 'ok', reply: t, rat: Date.now() })]]);
        render();
        toast('Reply sent');
      },
      1,
    ),
  'm-del': (v) => {
    const m = get('msgs', v);
    if (!m || !isUltra()) return;
    confirm2(
      'Delete this message for good?',
      person(m.from).name +
        ', ' +
        m.type +
        (m.date ? ', ' + fd(m.date) : '') +
        '. It disappears from every device, including the employee’s, and can’t be brought back.',
      'Delete for good',
      () => eraseMsgs([v]),
    );
  },
  'm-wipe': () => {
    const l = list('msgs').map((x) => x[0]);
    if (!l.length || !isUltra()) return;
    confirm2(
      'Delete all history?',
      (l.length === 1 ? '1 message' : 'All ' + l.length + ' messages') +
        ' and replies' +
        (newMsgs() ? ', including ' + newMsgs() + ' you haven’t answered,' : '') +
        ' disappear from every device and can’t be brought back.',
      'Delete all for good',
      () => eraseMsgs(l),
    );
  },
  'm-mark': (v) => {
    const m = get('msgs', v);
    put(
      [
        ['shifts', m.from + '|' + m.date, { k: m.type === 'Sick' ? 'SL' : 'A' }],
        ['msgs', v, Object.assign({}, m, { st: 'ok' })],
      ],
      'Marked on the schedule',
    );
    render();
  },
  person: (v) => {
    pe = v;
    sheet(personSheet);
  },
  roster: () => $('file').click(),
  'p-role': (v) => {
    setRole(pe, { role: role(pe).role === v ? '' : v });
    reSheet();
    render();
  },
  'p-new': () => {
    const id = pe;
    ask('New role', 'Role name', '', 'Add', (t) => {
      if (t) setRole(id, { role: t });
      pe = id;
      sheet(personSheet);
      render();
      return true;
    });
  },
  'p-acc': (v) => {
    if (!isUltra() || pe === me.who || role(pe).quiet) return;
    setRole(pe, { access: v }, person(pe).nick + ' is now ' + (v === 'ultra' ? 'an ultra admin' : v ? 'an admin' : 'an employee'));
    reSheet();
    render();
  },
  'p-rd': (v) => {
    const p = person(pe),
      i = +v;
    setRole(pe, { rd: (p.rd.includes(i) ? p.rd.filter((x) => x !== i) : p.rd.concat(i)).sort() });
    reSheet();
  },
  'p-out': () => {
    setRole(
      pe,
      isUltra() && pe !== me.who && !role(pe).quiet ? { role: '', access: '' } : { role: '' },
      person(pe).nick + ' is off the list',
    );
    closeSheet();
    render();
  },
  'p-reset': () => A['ct-one'](pe),
  'p-save': () => {
    const n = $('pn').value.trim(),
      p = person(pe),
      id = $('pi').value.trim();
    if (!p.eid && id) {
      const t = get('people', id);
      put([
        ['people', id, t || Object.assign({}, get('people', pe), { eid: id })],
        ['roles', id, Object.assign({}, role(id), role(pe), { nick: n })],
        ['people', pe, null],
        ['roles', pe, null],
      ]);
      toast(t ? 'Linked to ' + t.name : 'EID saved');
    } else if (n && n !== p.nick) setRole(pe, { nick: n });
    closeSheet();
    render();
  },
  late: () => {
    U.kind = 'Late';
    U.tab = 'call';
    render();
    scrollTo(0, 0);
  },
  kind: (v) => {
    keepMsg();
    U.kind = v;
    render();
    $('mx').value = U.mx || '';
  },
  send: () => {
    const x = $('mx').value.trim(),
      d = $('md') ? $('md').value : '',
      t = $('mt') ? $('mt').value : '';
    if (U.kind === 'Question' && !x) {
      toast('Write your message first.');
      return;
    }
    if (U.kind !== 'Question' && !d) {
      toast('Choose the date.');
      return;
    }
    const m = { from: me.who, type: U.kind, text: x, at: Date.now(), st: 'new' };
    if (d) m.date = d;
    if (t) m.time = t;
    put([['msgs', uid(), m]]);
    U.mx = '';
    U.md = '';
    askNote();
    render();
    // say "sent" only once it really left this device
    if (!Sync.tok) {
      toast('Not sent yet. Shifter isn’t connected, so tell your admin another way for now.');
      return;
    }
    toast('Sending…');
    const end = Date.now() + 15000;
    (async () => {
      while (!Sync.sent(m) && Date.now() < end && Sync.st !== 'err') {
        await Sync.settled();
        await new Promise((r) => setTimeout(r, 150));
      }
      toast(Sync.sent(m) ? 'Sent to admin' : 'Not sent yet. It goes out by itself when you’re back online.');
      if (!Sync.typing()) render();
    })();
  },
  sync: async (v, b) => {
    if (b.classList.contains('spin')) return;
    b.classList.add('spin');
    const t = await Sync.refresh();
    b.classList.remove('spin');
    if (!Sync.typing()) render();
    toast(t);
  },
  'n-add': () => {
    const t = $('nt').value.trim(),
      a = $('na').value ? new Date($('na').value).getTime() : 0;
    if (!t) {
      toast('Write a note first.');
      return;
    }
    if (a && a < Date.now()) {
      toast('Choose a time that hasn’t passed.');
      return;
    }
    my.notes[uid()] = Object.assign({ text: t, at: Date.now() }, a ? { alarm: a } : {});
    saveMe();
    if (a) askNote();
    $('nt').value = '';
    render();
    toast(a ? 'Alarm set' : 'Note added');
  },
  'n-del': (v) => {
    const n = my.notes[v];
    delete my.notes[v];
    saveMe();
    render();
    toast('Note deleted', 'Undo', () => {
      my.notes[v] = n;
      saveMe();
      render();
    });
  },
  export: () => {
    ex = U.tab === 'tasks' ? 'tasks' : 'sched';
    openExport();
  },
  ex: (v) => {
    ex = v;
    openExport();
  },
  'ex-png': async () =>
    dl(fileName(ex === 'sched' ? 'Schedule' : 'Workloads', 'png'), exB || (await png((ex === 'sched' ? schedPic : taskPic)()))),
  'ex-csv': () => dl(fileName(ex === 'sched' ? 'Schedule' : 'Workloads', 'csv'), csv(ex === 'sched' ? schedCsv() : taskCsv())),
  'ex-copy': async () => {
    try {
      if (!exB) throw 0;
      await Promise.race([
        navigator.clipboard.write([new ClipboardItem({ 'image/png': exB })]),
        new Promise((_, n) => setTimeout(n, 5000)),
      ]);
      toast('Picture copied');
    } catch (e) {
      toast('Copying is blocked here. Use Save picture.');
    }
  },
  'my-png': async () => {
    await fonts();
    dl(fileName('Schedule', 'png', person(me.who).name), await png(myPic()));
  },
  'my-csv': () => dl(fileName('Schedule', 'csv', person(me.who).name), csv(myCsv())),
  'my-ics': () => dl(fileName('Schedule', 'ics', person(me.who).name), myIcs()),
  'my-xls': () => saveXlsx(fileName('Schedule', 'xlsx', person(me.who).name), [['Schedule', schedCells([person(me.who)])]]),
  'ex-xls': () =>
    saveXlsx(fileName('Schedule', 'xlsx'), [
      ['Schedule', schedCells(shown())],
      ['Workloads', taskCells()],
    ]),
  'ro-x': async (v, b) => {
    if (!isAdmin() || b.disabled) return;
    b.disabled = true;
    toast('Preparing the roster…');
    try {
      const x = await Book.build();
      await dl(x.name, new Blob([x.data], { type: XLSX }));
    } catch (e) {
      toast('Could not export the roster: ' + e.message);
    }
    b.disabled = false;
  },
  // ---- admin control
  own: () => openOwner(),
  ctl: () => {
    if (!isUltra()) return;
    closeSheet();
    U.view = 'admin';
    A.tab('ctl');
  },
  'ct-one': (v) => {
    const n = person(v).name;
    if (!canReset(v)) return;
    confirm2('Reset ' + n + '’s password?', 'They sign in with ' + SHIFTER_SEED.first + ' again, on any device.', 'Reset', () =>
      resetPw([v], n),
    );
  },
  'ct-all': () => {
    const l = list('auth')
      .map((x) => x[0])
      .filter(canReset);
    if (!live || !live.owner || !l.length) return;
    confirm2(
      'Reset everyone’s password?',
      l.length + (l.length === 1 ? ' person goes' : ' people go') + ' back to ' + SHIFTER_SEED.first + ' and must sign in again.',
      'Reset all',
      () => resetPw(l, 'Everyone'),
    );
  },
  'ct-copy': async () => {
    try {
      await navigator.clipboard.writeText(Sync.portal.team);
      toast('Team code copied');
    } catch (e) {
      toast(Sync.portal.team);
    }
  },
  't-name': (v) =>
    ask('Name this shift', 'For example Openers', get('types', v).name, 'Save', (t) => {
      put([['types', v, Object.assign({}, get('types', v), { name: t })]]);
      sheet(settings);
      render();
      return true;
    }),
  't-del': (v) => {
    put([['types', v, null]], 'Shift removed. Existing schedules keep their times.');
    reSheet();
    render();
  },
  'k-day': (v) => {
    const [id, i] = v.split('|'),
      t = get('tasks', id);
    put([['tasks', id, Object.assign({}, t, { days: t.days.includes(+i) ? t.days.filter((x) => x !== +i) : t.days.concat(+i) })]]);
    reSheet();
    render();
  },
  'k-del': (v) => {
    put([['tasks', v, null]], 'Task removed');
    reSheet();
    render();
  },
  'k-add': () => addTask(false),
  'k-addd': () => addTask(true),
  'cs-link': () => $('cfile').click(),
  'cs-now': () => Csats.now(''),
  'cs-off': () => {
    delete me.csats;
    saveMe();
    const m = get('meta', 'roster');
    put([
      ['meta', 'roster', Object.assign({}, m, { src: '' })],
      ['meta', 'rosterOut', null],
    ]);
    render();
    toast('Shifter now keeps its own list');
  },
  'pw-save': (v, b) => savePw(b),
  'l-mode': setMode,
  eye: (v, b) => {
    const i = $(v),
      a = i.type === 'password',
      c = i.selectionStart;
    i.type = a ? 'text' : 'password';
    b.textContent = a ? 'Hide' : 'Show';
    b.setAttribute('aria-pressed', a);
    b.setAttribute('aria-label', (a ? 'Hide' : 'Show') + ' password');
    if (document.activeElement === i)
      try {
        i.setSelectionRange(c, c);
      } catch (e) {}
  },
  tok: async (v, b) => {
    const t = $('tok').value.trim();
    if (!t) {
      toast('Paste the token first.');
      return;
    }
    b.disabled = true;
    b.textContent = 'Checking…';
    try {
      await Sync.connect(t);
      toast('Connected for everyone');
    } catch (e) {
      toast(e.message);
    }
    reSheet();
    render();
  },
  'ask-ok': () => {
    const v = $('ask') ? $('ask').value.trim() : true,
      g = ask.go;
    const keep = g;
    ask.no = null;
    sheetFn = null;
    const was = $('ov');
    if (was) was.remove();
    keep(v);
  },
};
const addTask = (daily) => {
    put([
      [
        'tasks',
        uid(),
        Object.assign({ name: 'New task', days: [1, 2, 3, 4, 5], ord: Date.now() }, daily ? { daily: 1 } : { s: 1320, len: 12 }),
      ],
    ]);
    reSheet();
    render();
  },
  need = () => ed.days.size > 0 || (toast('Choose the days first.'), false),
  edit = (v) => {
    setShift(ed.pid, Array.from(ed.days).sort(), v);
    if (v && ed.days.size > 1) ed.days = new Set();
    render();
    reSheet();
  },
  keepDays = (n) => {
    if (ed) ed.days = new Set(Array.from(ed.days).map((d) => add(d, n)));
    U.day = add(U.day, n);
  },
  keepMsg = () => {
    if ($('mx')) U.mx = $('mx').value;
    if ($('md')) U.md = $('md').value;
  };
let touched = Date.now();
['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach((k) =>
  document.addEventListener(
    k,
    () => {
      touched = Date.now();
    },
    { passive: true },
  ),
);
let pd = null,
  skip = 0;
const slotAt = (e) => {
  const x = document.elementFromPoint(e.clientX, e.clientY);
  return x && x.closest && x.closest('table.k [data-a=slot]');
};
document.addEventListener('pointerdown', (e) => {
  if (!U.brush || e.pointerType === 'touch' || e.button) return;
  const b = slotAt(e);
  if (b) {
    e.preventDefault();
    pd = new Set([b.dataset.v]);
    b.classList.add('pt');
  }
});
document.addEventListener('pointermove', (e) => {
  const b = pd && slotAt(e);
  if (b && !pd.has(b.dataset.v)) {
    pd.add(b.dataset.v);
    b.classList.add('pt');
  }
});
document.addEventListener('pointerup', () => {
  if (pd) {
    const l = Array.from(pd);
    pd = null;
    skip = Date.now();
    snd('stick');
    fillSlots(l);
  }
});
document.addEventListener('click', (e) => {
  if (Date.now() - skip < 40 && e.target.closest('table.k')) return;
  if (e.target.id === 'ov') {
    closeSheet();
    return;
  }
  const b = e.target.closest('[data-a]');
  if (b && !b.disabled && A[b.dataset.a]) {
    if (!['l-mode', 'eye', 'own'].includes(b.dataset.a) && !me.who) return;
    snd(SND[b.dataset.a] || 'tap');
    A[b.dataset.a](b.dataset.v, b);
  }
});
document.addEventListener('mousedown', (e) => {
  if (e.target.closest('.eye')) e.preventDefault();
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'lf') submitLogin();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeSheet();
  if (e.key === 'Enter' && e.target.id === 'ask' && e.target.tagName === 'INPUT') A['ask-ok']();
});
let qt;
document.addEventListener('input', (e) => {
  if (e.target.id === 'q') {
    U.q = e.target.value;
    clearTimeout(qt);
    qt = setTimeout(render, 130);
  }
});
document.addEventListener('change', (e) => {
  const t = e.target,
    c = t.dataset.c,
    v = t.dataset.v;
  if (!c) return;
  snd('tap');
  if (c === 'sound') {
    my.sound = t.checked ? 1 : 0;
    saveMe();
    snd('stick');
  } else if (c === 'ndone') {
    my.notes[v].done = t.checked;
    saveMe();
    render();
  } else if (c === 'shiftAlarm' || c === 'taskAlarm') {
    my[c] = +t.value;
    saveMe();
    askNote();
    beep();
    toast(+t.value ? 'Alarm on' : 'Alarm off');
  } else if (c === 'plain') {
    U.plain = !t.checked;
    openExport();
  } else if (c === 'tcol') {
    put([['types', v, Object.assign({}, get('types', v), { c: t.value })]]);
    render();
  } else if (c === 'kname' && t.value.trim()) {
    put([['tasks', v, Object.assign({}, get('tasks', v), { name: t.value.trim() })]]);
    render();
  } else if (c === 'ks' && hm(t.value) != null) {
    put([['tasks', v, Object.assign({}, get('tasks', v), { s: hm(t.value) })]]);
    render();
  } else if (c === 'kl') {
    put([['tasks', v, Object.assign({}, get('tasks', v), { len: Math.max(1, Math.min(24, +t.value || 1)) })]]);
    render();
  }
});
$('cfile').onchange = async () => {
  const f = $('cfile').files[0];
  $('cfile').value = '';
  if (!f || !(isUltra() || (isAdmin() && Sync.tok))) return;
  toast('Reading CSatS…');
  try {
    const p = await Csats.link(f);
    closeSheet();
    render();
    confirm2(
      'Share the roster with CSatS?',
      p.n +
        ' people in CSatS' +
        (Csats.last()
          ? ', last uploaded ' + new Date(Csats.last()).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
          : '') +
        ': ' +
        p.nw +
        ' new here, ' +
        p.up +
        ' with changes, ' +
        p.gone +
        ' offboarded. People who are only in Shifter stay. Roles, schedules and passwords are not touched. If you have a newer roster file, upload it after this and both apps get it.',
      'Share',
      () => {
        Csats.apply(p);
        render();
        toast('Roster shared with CSatS');
      },
    );
    ask.no = () => {
      delete me.csats;
      saveMe();
    };
  } catch (e) {
    delete me.csats;
    saveMe();
    toast('Not linked: ' + e.message);
  }
};
$('file').onchange = () => {
  const f = $('file').files[0];
  $('file').value = '';
  if (f) uploadRoster(f);
};
let wd = wide();
addEventListener('resize', () => {
  if (wd !== wide()) {
    wd = wide();
    render();
  }
});
document.addEventListener(
  'pointerdown',
  () => {
    if (ac && ac.state === 'suspended') ac.resume();
  },
  { passive: true },
);
