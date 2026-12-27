// data. Every record is {v, u}: value and time of the last change, so copies from different phones merge record by record
const GROUP = { people: ['people', 'roles', 'meta'], plan: ['shifts', 'types', 'tasks', 'assign'], msgs: ['msgs'], auth: ['auth'] },
  COLL = {};
Object.keys(GROUP).forEach((g) =>
  GROUP[g].forEach((c) => {
    COLL[c] = g;
  }),
);
const db = {};
Object.keys(COLL).forEach((c) => {
  db[c] = {};
});
const blank = () => ({ notes: {}, shiftAlarm: 0, taskAlarm: 0, rang: {}, seen: 0, sound: 1, theme: 'light' });
let me = { by: {}, who: '' },
  my = blank(),
  fresh = new Set();
const get = (c, k) => {
    const r = db[c][k];
    return r ? r.v : null;
  },
  list = (c) =>
    Object.keys(db[c])
      .filter((k) => db[c][k].v)
      .map((k) => [k, db[c][k].v]);
let undoL = [];
// Deleting messages leaves only a blank marker (a random code), so a phone that was offline can't bring them back.
// Sync.squash then drops the older saved versions that still held them.
function eraseMsgs(ids) {
  if (!isUltra()) return;
  undoL = [];
  me.purge = 1;
  saveMe();
  put(ids.map((id) => ['msgs', id, null]));
  render();
  toast(Sync.tok ? 'Deleted for good' : 'Deleted from this device');
}
function put(changes, label) {
  // [[collection, key, value|null], …]
  const was = changes.map(([c, k]) => [c, k, get(c, k)]);
  let u = Date.now();
  changes.forEach(([c, k, v]) => {
    u = Math.max(u, (db[c][k] ? db[c][k].u : 0) + 1);
    db[c][k] = { v, u };
    Sync.dirty.add(COLL[c]);
    fresh.add(c + '|' + k);
  });
  setTimeout(() => fresh.clear(), 60);
  save(Array.from(new Set(changes.map((x) => COLL[x[0]]))));
  if (label) {
    undoL = was;
    toast(label, 'Undo', () => {
      put(undoL.map((x) => x));
      render();
      reSheet();
      toast('Undone');
    });
  }
  Sync.soon();
}
let mem = null;
const idb = () =>
  new Promise((res, rej) => {
    const r = indexedDB.open('attendease-shifter-app', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
async function kv(mode, f) {
  if (mem)
    return f({
      get: (k) => ({ result: mem[k] }),
      put: (v, k) => {
        mem[k] = JSON.parse(JSON.stringify(v));
      },
    }).result;
  const d = await idb();
  try {
    return await new Promise((res, rej) => {
      const t = d.transaction('kv', mode),
        q = f(t.objectStore('kv'));
      t.oncomplete = () => res(q && q.result);
      t.onerror = t.onabort = () => rej(t.error);
    });
  } finally {
    d.close();
  }
}
const save = (gs) =>
    gs.forEach((g) => {
      const o = {};
      GROUP[g].forEach((c) => {
        o[c] = db[c];
      });
      kv('readwrite', (s) => s.put(o, g)).catch(() => toast('This browser could not save. Try again.'));
    }),
  saveMe = () => kv('readwrite', (s) => s.put(me, 'me')).catch(() => {});
