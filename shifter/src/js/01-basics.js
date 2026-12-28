const $ = (id) => document.getElementById(id),
  esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
  low = (s) =>
    String(s == null ? '' : s)
      .trim()
      .toLowerCase(),
  p2 = (n) => String(n).padStart(2, '0'),
  uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const I = (n) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true">' +
  {
    cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    task: '<path d="M4 7l2 2 3-4M4 16l2 2 3-4M13 7h7M13 16h7"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4"/>',
    ppl: '<circle cx="9" cy="8" r="3.500"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2 .8 3 2.600 3 5.500"/>',
    home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
    note: '<path d="M6 3h9l4 4v14H6zM9 11h7M9 15h5"/>',
    chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>',
    find: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l5 5"/>',
    out: '<path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2"/>',
    sync: '<path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 3.500v4.500H15"/>',
    more: '<path d="M5 7h14M5 12h14M5 17h14"/>',
    l: '<path d="M14 6l-6 6 6 6"/>',
    r: '<path d="M10 6l6 6-6 6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
  }[n] +
  '</svg>';
