/* One chat's messages in a pretend Firestore, for the tests of long chats, in Node and in Chrome.
   It answers like the real one: first what this phone holds (fromCache), then the server, then
   every change, with limitToLast sliding along. reads counts what the server sent. */
function fakeChatDb({ messages = [], cached = [], online = true, delay = 5 } = {}) {
  const docs = new Map(messages.map(m => [m.id, { ...m }])), cache = new Map();
  cached.forEach(id => cache.set(id, { ...docs.get(id) }));
  const live = new Set();
  const db = { online, delay, reads: 0, queries: [], docs, cache };
  const ms = (t) => (t && t.toMillis ? t.toMillis() : t);
  const stamp = (n) => (n == null ? null : { toMillis: () => n });
  const snapOf = (m, pending) => ({ id: m.id, exists: true, ref: { id: m.id }, metadata: { hasPendingWrites: Boolean(pending) }, data: () => { const { id, ...d } = m; return { ...d, timestamp: stamp(m.timestamp) }; } });
  function pick(from, q) {
    let list = [...from.values()].filter(m => q.where.every(([f, v]) => m[f] === v));
    const order = (a, b) => (a.timestamp == null ? Infinity : a.timestamp) - (b.timestamp == null ? Infinity : b.timestamp) || (a.id < b.id ? -1 : 1);
    if (q.by) list.sort(order);
    if (q.desc) list.reverse();
    const at = (m) => (m.timestamp == null ? Infinity : m.timestamp);
    if (q.at != null) list = list.filter(m => at(m) >= q.at);
    if (q.after != null) list = list.filter(m => (q.desc ? at(m) < q.after : at(m) > q.after));
    if (q.last) list = list.slice(-q.last);
    if (q.limit) list = list.slice(0, q.limit);
    return list;
  }
  const answer = (list, fromCache) => ({ docs: list.map(m => snapOf(m, m._waiting)), size: list.length, metadata: { fromCache } });
  const fromServer = (q) => { const list = pick(docs, q); list.forEach(m => cache.set(m.id, { ...m })); return list; };
  function query(q) {
    return {
      where: (f, _op, v) => query({ ...q, where: [...q.where, [f, v]] }),
      orderBy: (_f, dir) => query({ ...q, by: true, desc: dir === 'desc' }),
      startAt: (v) => query({ ...q, at: ms(v) }), startAfter: (v) => query({ ...q, after: ms(v) }),
      limitToLast: (n) => query({ ...q, last: n }), limit: (n) => query({ ...q, limit: n }),
      get: async ({ source } = {}) => {
        if (source !== 'cache') { await new Promise(r => setTimeout(r, db.delay)); if (!db.online) { if (source === 'server') throw new Error('offline'); return answer(pick(cache, q), true); } const l = fromServer(q); db.reads += l.length; return answer(l, false); }
        return answer(pick(cache, q), true);
      },
      onSnapshot: (_o, cb, fail) => {
        db.queries.push(q);
        const l = { q, cb, fail, on: true, sent: new Map(), served: false };
        live.add(l);
        setTimeout(() => { if (l.on) { const c = pick(cache, q); if (c.length || !db.online) cb(answer(c, true)); } }, 0);
        l.serve = () => setTimeout(() => {
          if (!l.on || !db.online) return;
          const list = fromServer(q);
          list.forEach(m => { const as = JSON.stringify(m); if (l.sent.get(m.id) !== as) { l.sent.set(m.id, as); db.reads++; } });
          l.served = true; cb(answer(list, false));
        }, db.delay);
        l.serve();
        return () => { l.on = false; live.delete(l); };
      }
    };
  }
  const messagesRef = { ...query({ where: [] }), doc: (id) => ({
    id,
    get: async ({ source } = {}) => {
      if (source !== 'cache') { await new Promise(r => setTimeout(r, db.delay)); if (!db.online) throw new Error('offline'); if (docs.has(id)) { db.reads++; cache.set(id, { ...docs.get(id) }); } }
      const m = (source === 'cache' ? cache : docs).get(id);
      if (!m && source === 'cache') throw new Error('not in the cache');
      return m ? snapOf(m) : { exists: false };
    },
    update: async (u) => { Object.assign(docs.get(id), u); db.changed(); }
  }) };
  db.changed = () => live.forEach(l => l.serve());
  db.add = (m) => { docs.set(m.id, { ...m }); db.changed(); };
  db.remove = (id) => { docs.delete(id); cache.delete(id); db.changed(); };
  db.goOnline = (on) => { db.online = on; if (on) db.changed(); };
  db.listeners = () => live.size;
  db.breakListeners = () => [...live].forEach(l => { l.on = false; live.delete(l); l.fail(new Error('permission-denied')); });
  const nothing = () => ({ exists: false, data: () => ({}) });
  db.fbDb = {
    runTransaction: async () => {}, batch: () => ({ update() {}, set() {}, commit: async () => {} }),
    collection: (name) => ({ where: () => db.fbDb.collection('none'), limit: () => db.fbDb.collection('none'), get: async () => ({ docs: [] }), onSnapshot: () => () => {},
      doc: () => ({ get: async () => nothing(), set: async () => {}, update: async () => {}, onSnapshot: () => () => {}, collection: (sub) => (name === 'matches' && sub === 'messages' ? messagesRef : db.fbDb.collection('none')) }) })
  };
  return db;
}
if (typeof module !== 'undefined') module.exports = { fakeChatDb };
