// sign in: EID and password. Everyone starts with the starting password (SHIFTER_SEED.first, kept encrypted) and chooses their own at the first sign-in
const b64 = (u) => btoa(String.fromCharCode(...u)),
  hash = async (pw, salt) => {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    return b64(
      new Uint8Array(
        await crypto.subtle.deriveBits(
          { name: 'PBKDF2', hash: 'SHA-256', salt: Uint8Array.from(atob(salt), (c) => c.charCodeAt(0)), iterations: 200000 },
          k,
          256,
        ),
      ),
    );
  };
const checkPw = async (id, pw) => {
    const r = get('auth', id);
    return r ? (await hash(pw, r.s)) === r.h : pw === SHIFTER_SEED.first;
  },
  setPw = async (id, pw) => {
    const s = b64(crypto.getRandomValues(new Uint8Array(16)));
    put([['auth', id, { s, h: await hash(pw, s) }]]);
  },
  stamp = (id) => (db.auth[id] ? db.auth[id].u : 0);
const pwBad = (id, a, b) =>
  a.length < 6
    ? 'Use at least 6 characters.'
    : low(a) === low(id) || /^(.)\1*$/.test(a) || '01234567890'.includes(a)
      ? 'That one is too easy to guess.'
      : a !== b
        ? 'The two passwords don’t match.'
        : '';
let step = null,
  tries = 0,
  waitT = 0;
const field = (id, l, t, x) => {
  const pw = t === 'password';
  return (
    '<div class="l' +
    (pw ? ' pw' : '') +
    '"><label for="' +
    id +
    '">' +
    l +
    '</label><input class="in" id="' +
    id +
    '" type="' +
    t +
    '" ' +
    (pw ? 'autocapitalize="none" autocorrect="off" spellcheck="false" ' : '') +
    (x || '') +
    ' required>' +
    (pw
      ? '<button type="button" class="eye" data-a="eye" data-v="' +
        id +
        '" aria-label="Show ' +
        l.toLowerCase() +
        '" aria-pressed="false">Show</button>'
      : '') +
    '</div>'
  );
};
const MODE = { emp: ['Workforce', 'See your own schedule and tasks.'], admin: ['Admin', 'Manage schedules, tasks and people.'] },
  setMode = (v) => {
    me.mode = v;
    $('lg').dataset.mode = v;
    $('lm').textContent = MODE[v][1];
    $('le').textContent = '';
    document.querySelectorAll('#lg .seg button').forEach((b) => {
      b.classList.toggle('on', b.dataset.v === v);
      b.setAttribute('aria-pressed', b.dataset.v === v);
    });
    document.querySelector('#lf [type=submit]').textContent = 'Sign in as ' + MODE[v][0];
  };
function login() {
  $('main').innerHTML =
    '<div class="login" id="lg" data-mode="' +
    (me.mode || 'emp') +
    '"><form id="lf" novalidate>' +
    (step
      ? '<div><h1>Hi, ' +
        esc(person(step).nick) +
        '</h1><p style="margin-top:4px">Choose your own password to finish.</p></div>' +
        field('l1', 'New password', 'password', 'autocomplete="new-password"') +
        field('l2', 'Type it again', 'password', 'autocomplete="new-password"')
      : '<div><h1><img src="/*ICON64*/" alt="" width="44" height="44" style="vertical-align:-10px;margin-right:9px">Shifter</h1><p style="margin-top:4px" id="lm"></p></div><div class="seg w" role="group" aria-label="Sign in as">' +
        Object.keys(MODE)
          .map((k) => '<button type="button" data-a="l-mode" data-v="' + k + '">' + MODE[k][0] + '</button>')
          .join('') +
        '</div>' +
        field(
          'li',
          'EID',
          'text',
          'autocomplete="username" autocapitalize="characters" spellcheck="false" value="' + esc(me.last || '') + '"',
        ) +
        field('lp', 'Password', 'password', 'autocomplete="current-password"') +
        '<label class="sw" style="min-height:0"><input type="checkbox" id="lk"' +
        (wide() ? '' : ' checked') +
        '><span>Keep me signed in on this device</span></label>') +
    '<p class="er" id="le" role="alert"></p><button class="btn p f" type="submit">' +
    (step ? 'Save and open Shifter' : 'Sign in') +
    '</button>' +
    (step
      ? '<button class="btn s" type="button" data-a="l-back" style="justify-self:center">Back</button>'
      : '<p class="sm">First time, or forgot your password? Ask an admin for the starting password.</p>') +
    policyLinks() +
    '</form></div>';
  if (!step) setMode(me.mode || 'emp');
  if (wide()) $(step ? 'l1' : me.last ? 'lp' : 'li').focus();
}
const lerr = (t) => {
  $('le').textContent = t;
  const g = $('lg');
  g.classList.remove('bad');
  void g.offsetWidth;
  g.classList.add('bad');
  snd('no');
};
async function submitLogin() {
  const b = document.querySelector('#lf [type=submit]');
  if (b.disabled) return;
  if (step) {
    const e = pwBad(step, $('l1').value, $('l2').value);
    if (e) {
      lerr(e);
      return;
    }
    b.disabled = true;
    const id = step;
    await setPw(id, $('l1').value);
    step = null;
    enter(id, login.keep);
    return;
  }
  const v = low($('li').value).replace(/\s/g, ''),
    pw = $('lp').value;
  if (!v || !pw) {
    lerr('Enter your EID and password.');
    return;
  }
  if (Date.now() < waitT) {
    lerr('Too many tries. Wait ' + Math.ceil((waitT - Date.now()) / 1000) + ' seconds.');
    return;
  }
  b.disabled = true;
  b.textContent = 'Checking…';
  try {
    if (Sync.portal && Sync.st !== 'none') {
      if (Sync.tok) await Promise.race([Sync.settled(), new Promise((r) => setTimeout(r, 7000))]);
      else await Sync.start();
      if (Sync.st !== 'live' && Sync.st !== 'none' && !me.synced) {
        lerr('Connect to the internet for the first sign-in on this device.');
        return;
      }
    }
    const hit = list('people').find((x) => low(x[1].eid) === v),
      ok = (await checkPw(hit ? hit[0] : '-', pw)) && hit;
    if (!ok) {
      if (++tries >= 5) {
        waitT = Date.now() + 3e4;
        tries = 0;
      }
      lerr('That EID and password don’t match. Tap Show to check what you typed.');
      return;
    }
    tries = 0;
    if (me.mode === 'admin' && !role(hit[0]).access) {
      lerr('This account doesn’t have admin access. Choose Workforce to sign in.');
      return;
    }
    login.keep = $('lk').checked;
    me.last = hit[1].eid;
    if (!get('auth', hit[0])) {
      step = hit[0];
      snd('flip');
      login();
      return;
    }
    enter(hit[0], login.keep);
  } catch (e) {
    lerr('Sign-in did not work: ' + e.message);
  } finally {
    if (b.isConnected) {
      b.disabled = false;
      b.textContent = 'Sign in as ' + MODE[me.mode][0];
    }
  }
}
function open(id) {
  me.who = id;
  if (!me.by[id]) {
    me.by[id] = Object.assign(blank(), { theme: me.theme || 'light' }, me.old || {});
    delete me.old;
  }
  my = me.by[id];
  U.view = isAdmin() ? my.view || 'admin' : 'emp';
  U.tab = '';
  U.q = U.role = U.brush = '';
  U.wk = sunday(today());
}
function enter(id, keep) {
  const s = { id, u: stamp(id) };
  me.sess = keep ? s : null;
  try {
    sessionStorage.setItem('shifter', JSON.stringify(s));
  } catch (e) {}
  live = s;
  snd('ok');
  $('lg').classList.add('ok');
  setTimeout(() => {
    open(id);
    if (isAdmin()) U.view = my.view = me.mode === 'admin' ? 'admin' : 'emp';
    saveMe();
    render();
    scrollTo(0, 0);
  }, 430);
}
let live = null;
function resume() {
  let s = me.sess;
  if (!s)
    try {
      s = JSON.parse(sessionStorage.getItem('shifter'));
    } catch (e) {}
  if (s && get('people', s.id) && get('auth', s.id) && stamp(s.id) === s.u) {
    live = s;
    open(s.id);
  } else me.who = '';
}
function signOut(why) {
  me.who = '';
  me.sess = live = null;
  my = blank();
  step = null;
  try {
    sessionStorage.removeItem('shifter');
  } catch (e) {}
  saveMe();
  closeSheet();
  document.querySelectorAll('.ring .btn.p').forEach((b) => b.click());
  $('toast').classList.remove('on');
  $('tabs').dataset.k = '';
  lastV = '';
  render();
  if (why) toast(why);
}
const still = () => {
  if (live && (!get('people', live.id) || stamp(live.id) !== live.u)) signOut('Your password was changed. Please sign in again.');
};
function changePw() {
  sheet(() => [
    'Change password',
    '',
    '<div style="display:grid;gap:13px">' +
      field('c0', 'Current password', 'password', 'autocomplete="current-password"') +
      field('c1', 'New password', 'password', 'autocomplete="new-password"') +
      field('c2', 'Type it again', 'password', 'autocomplete="new-password"') +
      '<p id="ce" role="alert" style="color:var(--red);font-weight:600"></p></div>',
    '<button class="btn" data-a="close">Cancel</button><button class="btn p" data-a="pw-save">Save</button>',
  ]);
  $('c0').focus();
}
async function savePw(b) {
  const no = (t) => {
      $('ce').textContent = t;
      snd('no');
    },
    id = me.who,
    a = $('c0').value,
    n = $('c1').value,
    m = $('c2').value;
  b.disabled = true;
  try {
    if (!(await checkPw(id, a))) {
      no('Your current password is not right.');
      return;
    }
    const e = pwBad(id, n, m);
    if (e) {
      no(e);
      return;
    }
    await setPw(id, n);
    live.u = stamp(id);
    if (me.sess) me.sess = live;
    try {
      sessionStorage.setItem('shifter', JSON.stringify(live));
    } catch (x) {}
    saveMe();
    closeSheet();
    toast('Password changed');
  } finally {
    b.disabled = false;
  }
}
function migrate() {
  // one time: SHIFTER_SEED.owners get ultra admin access; quiet ones have no badge
  if (get('meta', 'v2')) return;
  const ch = [['meta', 'v2', { at: Date.now() }]];
  list('people').forEach(([id, p]) => {
    if (p.name === SHIFTER_SEED.gone) ch.push(['people', id, null], ['roles', id, null]);
  });
  SHIFTER_SEED.owners.forEach(([id, q]) => {
    const w = role(id);
    ch.push([
      'roles',
      id,
      Object.assign(
        {},
        w,
        { access: 'ultra' },
        q ? { quiet: 1 } : {},
        q || w.nick !== SHIFTER_SEED.alias[0] ? {} : { nick: SHIFTER_SEED.alias[1], ord: 0 },
      ),
    ]);
  });
  put(ch);
}
