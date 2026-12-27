// alarms
let ac = null,
  ringT = null;
const beep = () => {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    [0, 0.22, 0.44].forEach((t) => {
      const o = ac.createOscillator(),
        g = ac.createGain();
      o.frequency.value = 880;
      o.connect(g);
      g.connect(ac.destination);
      g.gain.setValueAtTime(0.0001, ac.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.35, ac.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + t + 0.18);
      o.start(ac.currentTime + t);
      o.stop(ac.currentTime + t + 0.2);
    });
  } catch (e) {}
};
const sysNote = (t, b) => {
    try {
      if (window.Notification && Notification.permission === 'granted') new Notification(t, { body: b });
    } catch (e) {}
  },
  askNote = () => {
    try {
      if (window.Notification && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
    } catch (e) {}
  };
function ring(t, sub, snooze) {
  if (document.querySelector('.ring')) return false;
  const e = document.createElement('div');
  e.className = 'ring';
  e.setAttribute('role', 'alertdialog');
  e.innerHTML =
    I('bell') +
    '<h2>' +
    esc(t) +
    '</h2><p>' +
    esc(sub) +
    '</p><div class="row" style="justify-content:center">' +
    (snooze ? '<button class="btn">Snooze 5 min</button>' : '') +
    '<button class="btn p">Stop</button></div>';
  document.body.append(e);
  const end = () => {
    clearInterval(ringT);
    e.remove();
    render();
  };
  e.querySelector('.btn.p').onclick = end;
  if (snooze)
    e.querySelector('.btn').onclick = () => {
      snooze();
      end();
    };
  beep();
  ringT = setInterval(beep, 1300);
  try {
    navigator.vibrate && navigator.vibrate([400, 200, 400, 200, 400]);
  } catch (x) {}
  sysNote(t, sub);
  return true;
}
function tick() {
  if (!me.who) return;
  const n = Date.now();
  for (const [k, x] of list2(my.notes))
    if (x.alarm && !x.done && !x.rang && x.alarm <= n) {
      if (n - x.alarm > 36e5) {
        x.rang = 1;
        saveMe();
        continue;
      }
      if (
        ring(x.text, when(x.alarm), () => {
          x.alarm = Date.now() + 3e5;
          x.rang = 0;
          saveMe();
        })
      ) {
        x.rang = 1;
        saveMe();
      }
      return;
    }
  if (!me.who) return;
  const m = nowM(),
    one = (key, a, before, t, s) => {
      if (before && m >= a - before && m < a && !my.rang[key] && ring(t, s)) {
        my.rang[key] = n;
        Object.keys(my.rang).forEach((k) => {
          if (n - my.rang[k] > 6e8) delete my.rang[k];
        });
        saveMe();
      }
    },
    t = today();
  [-1, 0, 1].forEach((i) => {
    const d = add(t, i),
      c = cell(me.who, d);
    if (!work(c)) return;
    one('s' + me.who + d, span(d, c)[0], my.shiftAlarm, 'Your shift starts soon', rng(c));
    tasksFor(me.who, d).forEach((k) => k.a != null && one('t' + me.who + k.a + k.t.id, k.a, my.taskAlarm, k.name + ' is next', k.when));
  });
}
