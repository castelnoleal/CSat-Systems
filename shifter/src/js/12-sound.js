// sound: short paper-like taps made on the spot, no files
let buf = null;
function snd(k) {
  if (me.who ? !my.sound : me.mute) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime,
      noise = (at, d, f, v, f2) => {
        if (!buf) {
          buf = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate);
          const x = buf.getChannelData(0);
          for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
        }
        const n = ac.createBufferSource(),
          b = ac.createBiquadFilter(),
          g = ac.createGain();
        n.buffer = buf;
        b.type = 'bandpass';
        b.Q.value = 0.9;
        b.frequency.setValueAtTime(f, t + at);
        if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + at + d);
        g.gain.setValueAtTime(v, t + at);
        g.gain.exponentialRampToValueAtTime(0.0001, t + at + d);
        n.connect(b);
        b.connect(g);
        g.connect(ac.destination);
        n.start(t + at, Math.random() * 0.1, d + 0.02);
      },
      tone = (at, f, d, v) => {
        const o = ac.createOscillator(),
          g = ac.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f, t + at);
        g.gain.setValueAtTime(v, t + at);
        g.gain.exponentialRampToValueAtTime(0.0001, t + at + d);
        o.connect(g);
        g.connect(ac.destination);
        o.start(t + at);
        o.stop(t + at + d + 0.02);
      };
    if (k === 'flip') noise(0, 0.17, 1300, 0.3, 4200);
    else if (k === 'stick') {
      noise(0, 0.05, 900, 0.4);
      tone(0, 190, 0.08, 0.22);
    } else if (k === 'ok') {
      noise(0, 0.2, 1200, 0.25, 4500);
      tone(0.05, 660, 0.13, 0.1);
      tone(0.15, 990, 0.2, 0.1);
    } else if (k === 'no') {
      tone(0, 190, 0.12, 0.16);
      tone(0.12, 150, 0.16, 0.16);
    } else {
      noise(0, 0.028, 2300, 0.34);
      tone(0, 420, 0.035, 0.07);
    }
    window.__snd = (window.__snd || 0) + 1;
  } catch (e) {}
}
const SND = {
  tab: 'flip',
  go: 'flip',
  view: 'flip',
  'wk-': 'flip',
  'wk+': 'flip',
  edit: 'flip',
  person: 'flip',
  more: 'flip',
  close: 'flip',
  export: 'flip',
  task: 'flip',
  day: 'flip',
  'ed-set': 'stick',
  'ed-code': 'stick',
  'ed-time': 'stick',
  slot: 'stick',
  'n-add': 'stick',
  send: 'ok',
  'm-ok': 'stick',
};
