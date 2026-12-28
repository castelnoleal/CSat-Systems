// sheets
function sheet(f) {
  sheetFn = f;
  const o = $('ov') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'ov', className: 'ov' })),
    y = o.querySelector('.sheet>div') ? o.querySelector('.sheet>div').scrollTop : 0,
    had = !!y || o.dataset.on,
    [t, sub, h, ft, big] = f();
  o.dataset.on = 1;
  o.innerHTML =
    '<section class="sheet' +
    (big ? ' big' : '') +
    '" role="dialog" aria-modal="true" aria-label="' +
    t +
    '"' +
    (had ? ' style="animation:none"' : '') +
    '><header><div class="sp"><h2>' +
    t +
    '</h2>' +
    (sub ? '<p class="mut sm">' + sub + '</p>' : '') +
    '</div>' +
    ib('close', 'x', 'Close') +
    '</header><div>' +
    h +
    '</div>' +
    (ft ? '<footer>' + ft + '</footer>' : '') +
    '</section>';
  o.querySelector('.sheet>div').scrollTop = y;
}
const reSheet = () => {
    if (sheetFn && $('ov')) sheet(sheetFn);
  },
  closeSheet = () => {
    sheetFn = null;
    if (ask.no) {
      ask.no();
      ask.no = null;
    }
    const o = $('ov');
    if (o) {
      o.id = '';
      o.classList.add('bye');
      setTimeout(() => o.remove(), 210);
    }
  };
let tt;
function toast(t, b, f) {
  const e = $('toast');
  e.innerHTML = '<span>' + esc(t) + '</span>' + (b ? '<button>' + b + '</button>' : '');
  if (b)
    e.lastChild.onclick = () => {
      e.classList.remove('on');
      f();
    };
  e.classList.add('on');
  clearTimeout(tt);
  tt = setTimeout(() => e.classList.remove('on'), b ? 5000 : 2800);
}
function ask(title, label, v, ok, go, area) {
  sheet(() => [
    esc(title),
    '',
    area
      ? '<textarea class="in" id="ask" aria-label="' + esc(label) + '" placeholder="' + esc(label) + '">' + esc(v) + '</textarea>'
      : '<input class="in" id="ask" aria-label="' + esc(label) + '" placeholder="' + esc(label) + '" value="' + esc(v) + '">',
    '<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="ask-ok">' + ok + '</button>',
  ]);
  ask.go = go;
  $('ask').focus();
}
function confirm2(title, text, ok, go) {
  $('toast').classList.remove('on');
  sheet(() => [
    esc(title),
    '',
    '<p>' + esc(text) + '</p>',
    '<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="ask-ok">' + ok + '</button>',
  ]);
  ask.go = go;
}
// public policy pages, linked from sign-in and Settings
const policyLinks = () =>
  '<nav class="pol" aria-label="Privacy and terms">' +
  [
    ['privacy-policy', 'Privacy policy'],
    ['terms', 'Terms of service'],
    ['delete-data', 'Delete my data'],
  ]
    .map((x) => '<a href="https://castelmei.com/Shifter/' + x[0] + '" target="_blank" rel="noopener">' + x[1] + '</a>')
    .join('') +
  '</nav>';
function settings() {
  const s = Sync.state(),
    ad = U.view === 'admin' && isAdmin(),
    p = person(me.who);
  return [
    'Settings',
    '',
    '<div class="sec" style="margin-top:0">Look and sound</div><div class="card"><div class="sw"><span><b>Theme</b></span><div class="seg">' +
      [
        ['light', 'Light'],
        ['dark', 'Dark'],
      ]
        .map(
          (x) =>
            '<button data-a="theme" data-v="' +
            x[0] +
            '"' +
            (my.theme === x[0] ? ' class="on" aria-pressed="true"' : '') +
            '>' +
            x[1] +
            '</button>',
        )
        .join('') +
      '</div></div><label class="sw"><span><b>Click sounds</b></span><input type="checkbox" data-c="sound"' +
      (my.sound ? ' checked' : '') +
      '></label></div>' +
      '<div class="sec">Your account</div><div class="card"><b>' +
      esc(p.name) +
      '</b><p class="mut sm" style="margin:2px 0 12px">EID ' +
      esc(p.eid) +
      '</p><div class="row"><button class="btn s" data-a="pw-go">' +
      (get('auth', me.who) ? 'Change password' : 'Choose your own password') +
      '</button><button class="btn s d" data-a="out">Sign out</button></div></div>' +
      (ad && isUltra()
        ? '<div class="sec">Passwords</div><div class="card"><p class="sm" style="margin:0 0 12px">Help someone who can’t sign in.</p><button class="btn s" data-a="ctl">Reset passwords</button></div>'
        : '') +
      (!ad
        ? ''
        : '<div class="sec" >Shifts and colours</div>' +
          types()
            .map(
              (t) =>
                '<div class="res"><input type="color" value="' +
                t.c +
                '" data-c="tcol" data-v="' +
                t.id +
                '" aria-label="Colour" style="width:44px;height:38px;border:0;background:none;padding:0"><div><b style="font-size:15px;white-space:nowrap">' +
                rng(t) +
                '</b><small>' +
                esc(t.name || 'No name') +
                '</small></div><button class="btn s" data-a="t-name" data-v="' +
                t.id +
                '">Name</button><button class="ib" data-a="t-del" data-v="' +
                t.id +
                '" aria-label="Delete ' +
                rng(t) +
                '">' +
                I('x') +
                '</button></div>',
            )
            .join('') +
          '<div class="sec">Tasks</div>' +
          tasks()
            .map(
              (t) =>
                '<div class="card" style="padding:12px 14px"><div class="row n"><input class="in" value="' +
                esc(t.name) +
                '" data-c="kname" data-v="' +
                t.id +
                '" aria-label="Task name"><button class="btn s d" data-a="k-del" data-v="' +
                t.id +
                '">Delete</button></div>' +
                (t.daily
                  ? '<p class="mut sm" style="margin:8px 2px">Once a day</p>'
                  : '<div class="row n" style="margin:9px 0"><label class="l sp">Starts<input class="in" type="time" value="' +
                    t24(t.s) +
                    '" data-c="ks" data-v="' +
                    t.id +
                    '"></label><label class="l sp">Hours<input class="in" type="number" min="1" max="24" value="' +
                    t.len +
                    '" data-c="kl" data-v="' +
                    t.id +
                    '"></label></div>') +
                '<div class="days" style="margin:0">' +
                DOW.map(
                  (n, i) =>
                    '<button data-a="k-day" data-v="' +
                    t.id +
                    '|' +
                    i +
                    '"' +
                    (t.days.includes(i) ? ' class="on"' : '') +
                    ' style="min-height:42px;font-size:14px">' +
                    n +
                    '</button>',
                ).join('') +
                '</div></div>',
            )
            .join('') +
          '<div class="row"><button class="btn s" data-a="k-add">Add hourly task</button><button class="btn s" data-a="k-addd">Add daily task</button></div>') +
      '<div class="sec">Privacy and terms</div><div class="card">' +
      policyLinks() +
      '</div>' +
      (Sync.portal
        ? '<p class="mut sm" style="margin:4px 2px 0">Version ' +
          String(Sync.portal.ver).replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d).*/, '$1-$2-$3 $4:$5') +
          '. Updates by itself.</p>'
        : '') +
      (!ad || !isUltra()
        ? ''
        : '<div class="sec">Shared data</div><div class="card"><b>' +
          s[0] +
          '</b><p class="mut sm" style="margin:3px 0 0">' +
          s[1] +
          '</p>' +
          (Sync.portal
            ? '<div class="row n" style="margin-top:11px"><input class="in" type="password" id="tok" placeholder="GitHub token" autocomplete="off" aria-label="GitHub token"><button class="btn p" data-a="tok">Connect</button></div>' +
              (me.csats ? '' : '<button class="btn f" style="margin-top:10px" data-a="cs-link">Connect with my CSatS.html file</button>')
            : '') +
          '</div>'),
    '',
  ];
}
