// people
const role = (id) => get('roles', id) || {},
  person = (id) => {
    const p = get('people', id) || { name: id },
      r = role(id);
    return Object.assign({ id }, p, {
      nick: r.nick || String(p.name).split(' ')[0],
      rd: r.rd || p.rd || [0, 6],
      role: r.role || '',
      access: r.access || '',
      ord: r.ord == null ? 999 : r.ord,
    });
  },
  byOrd = (a, b) => a.ord - b.ord || a.name.localeCompare(b.name);
const isUltra = () => role(me.who).access === 'ultra',
  isAdmin = () => !!role(me.who).access,
  badge = (p) => (role(p.id).quiet ? '' : p.access);
const ACCESS = { ultra: 'Ultra admin', admin: 'Admin' },
  roles = () =>
    Array.from(
      new Set(
        list('roles')
          .map((x) => x[1].role)
          .filter(Boolean),
      ),
    ).sort();
const team = () => {
  const s = new Set(
      list('roles')
        .filter((x) => x[1].role)
        .map((x) => x[0]),
    ),
    w = new Set(week());
  list('shifts').forEach(([k]) => {
    const i = k.lastIndexOf('|');
    if (w.has(k.slice(i + 1))) s.add(k.slice(0, i));
  });
  return Array.from(s)
    .filter((i) => get('people', i))
    .map(person)
    .sort(byOrd);
};
const findP = (q, skip) => {
  q = low(q);
  if (q.length < 2) return [];
  const t = q.split(/\s+/);
  return list('people')
    .filter(([id, p]) => !skip.has(id) && t.every((x) => low(p.name + ' ' + (p.full || '') + ' ' + id).includes(x)))
    .slice(0, 25)
    .map((x) => person(x[0]))
    .sort(byOrd);
};
