// A small in-browser document store with the same surface as the shared `db`
// capability (doc, collection, orderBy, limit, get, add, set, update, delete,
// onSnapshot). Swft uses it when the page runs outside Claude, so the
// React code has a single data path. Data is kept in localStorage.

export function createLocalDb(storageKey) {
  let docs = {};
  try {
    docs = JSON.parse(localStorage.getItem(storageKey) || "{}") || {};
  } catch (e) {
    docs = {};
  }
  const subs = new Set();
  let timer = 0;
  let dirty = false;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const colOf = (p) => p.slice(0, p.lastIndexOf("/"));
  const idOf = (p) => p.slice(p.lastIndexOf("/") + 1);
  const rid = () => "d" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const flush = () => {
    if (!dirty) return;
    dirty = false;
    clearTimeout(timer);
    try {
      localStorage.setItem(storageKey, JSON.stringify(docs));
    } catch (e) {
      /* storage full or blocked: keep working in memory */
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
  }
  const changed = () => {
    subs.forEach((f) => f());
    dirty = true;
    clearTimeout(timer);
    timer = setTimeout(flush, 250);
  };
  const snapDoc = (p) => ({ id: idOf(p), exists: !!docs[p], data: () => (docs[p] ? clone(docs[p]) : undefined) });

  function query(c, q = {}) {
    const run = () => {
      let ks = Object.keys(docs).filter((p) => colOf(p) === c);
      if (q.f) {
        ks.sort((a, b) => {
          const x = docs[a][q.f];
          const y = docs[b][q.f];
          return (x > y ? 1 : x < y ? -1 : 0) * (q.d === "desc" ? -1 : 1);
        });
      } else ks.sort();
      if (q.n) ks = ks.slice(0, q.n);
      const ds = ks.map(snapDoc);
      return { docs: ds, size: ds.length, empty: !ds.length };
    };
    return {
      orderBy: (f, d) => query(c, { ...q, f, d }),
      limit: (n) => query(c, { ...q, n }),
      get: () => Promise.resolve(run()),
      onSnapshot(cb) {
        const f = () => cb(run());
        subs.add(f);
        Promise.resolve().then(f);
        return () => subs.delete(f);
      },
      doc: (id) => docRef(c + "/" + (id || rid())),
      async add(d) {
        const r = docRef(c + "/" + rid());
        await r.set(d);
        return r;
      },
    };
  }

  function docRef(p) {
    return {
      id: idOf(p),
      path: p,
      get: () => Promise.resolve(snapDoc(p)),
      set(d) {
        docs[p] = clone(d);
        changed();
        return Promise.resolve();
      },
      update(d) {
        if (!docs[p]) return Promise.reject({ code: "invalid_argument" });
        Object.assign(docs[p], clone(d));
        changed();
        return Promise.resolve();
      },
      delete() {
        delete docs[p];
        changed();
        return Promise.resolve();
      },
      acquire: () => Promise.resolve({ acquired: true }),
      onSnapshot(cb) {
        const f = () => cb(snapDoc(p));
        subs.add(f);
        Promise.resolve().then(f);
        return () => subs.delete(f);
      },
      collection: (c) => query(p + "/" + c),
    };
  }

  return { doc: docRef, collection: (c) => query(c) };
}
