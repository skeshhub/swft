// Data layer. One React context holds shops, the viewer's private data
// (password, post credit, scheduled products) and every action. Inside Claude
// it talks to the shared `db` capability; anywhere else it uses a local store.
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { createLocalDb } from "./localdb.js";
import * as U from "./util.js";

const { MAX_PRODUCTS, POST_COST } = U;
const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const LOCAL_KEY = "billpost-local-v5";
const SEED = [
  { id: "seed-dayo", name: "Dayo Gadgets", location: "Opposite school gate", phone: "07012345678", createdAt: 1790000003000 },
  { id: "seed-tolu", name: "Tolu Gadgets", location: "Rex Lodge", phone: "0705552222", createdAt: 1790000002000 },
  { id: "seed-kola", name: "Kola Gadgets", location: "Beach road", phone: "08112855600", createdAt: 1790000001000 },
];

const claudeUse = (n) =>
  window.claude && window.claude.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);

function readTheme() {
  try {
    return localStorage.getItem("billpost-theme") || "system";
  } catch (e) {
    return "system";
  }
}
function lsGet(k) {
  try { return localStorage.getItem(k); } catch (e) { return null; }
}
function lsSet(k, v) {
  try { localStorage.setItem(k, v); } catch (e) { /* ignore */ }
}
function lsJson(k, d) {
  try { return JSON.parse(lsGet(k) || "") || d; } catch (e) { return d; }
}
const okVendor = (v) => v && v.name && v.phone && U.CAT[v.category];

/* ---------- actions (plain functions over a ref to the latest state) ---------- */
function makeActions(S, h) {
  const db = () => S.current.db;
  const me = () => S.current.me;
  const vref = (id) => db().doc("vendors/" + id);
  const sub = (vid, c) => db().collection(`vendors/${vid}/${c}`);
  const privRef = () => db().doc(`data/users/${me().id}/profile`);
  const txCol = () => db().doc(`data/users/${me().id}/wallet`).collection("tx");
  const schedCol = () => privRef().collection("scheduled");
  const busy = {};
  const posted = {};
  let chain = Promise.resolve();
  const serial = (fn) => {
    const r = chain.then(() => fn());
    chain = r.catch(() => {});
    return r;
  };

  const myShop = () => {
    const { vendors } = S.current;
    const id = me().id;
    if (!id) return null;
    return vendors.find((v) => v.id === id && v.ownerId === id) || vendors.find((v) => v.ownerId === id) || null;
  };

  async function syncShop(vid) {
    const snap = await sub(vid, "products").get();
    const names = snap.docs.map((d) => d.data().name).filter(Boolean);
    await vref(vid).update({ productCount: snap.size, sells: names.join(", ").slice(0, 160) });
  }
  async function syncRating(vid) {
    const snap = await sub(vid, "reviews").limit(1000).get();
    const rs = snap.docs.map((d) => Number(d.data().rating) || 0).filter((r) => r >= 1 && r <= 5);
    const avg = rs.length ? Math.round((rs.reduce((a, b) => a + b, 0) / rs.length) * 10) / 10 : 0;
    await vref(vid).update({ ratingAvg: avg, ratingCount: rs.length });
  }

  async function saveShop(data) {
    const s = myShop();
    const clean = U.compact(data);
    if (s) {
      await vref(s.id).update(clean);
      return s.id;
    }
    const id = me().id;
    await vref(id).set({ ...clean, ownerId: id, createdAt: Date.now(), productCount: 0, ratingAvg: 0, ratingCount: 0, sells: "" });
    return id;
  }
  async function deleteShop() {
    const s = myShop();
    if (!s) return;
    for (const c of ["products", "reviews", "likes"]) {
      const snap = await sub(s.id, c).limit(1000).get();
      await Promise.all(snap.docs.map((d) => sub(s.id, c).doc(d.id).delete()));
    }
    await vref(s.id).delete();
  }

  /* ----- post credit ----- */
  async function balanceNow() {
    const snap = await txCol().orderBy("at", "desc").limit(1000).get();
    return snap.docs.reduce((n, d) => n + (Number(d.data().amount) || 0), 0);
  }
  const addTx = (amount, note, type) => txCol().add({ type, amount, note, at: Date.now() });
  const topup = (amount, note) => addTx(amount, note || "Top up", "topup");

  async function addProductRaw(vid, rec) {
    const cur = await sub(vid, "products").get();
    if (cur.size >= MAX_PRODUCTS) throw { code: "limit" };
    await sub(vid, "products").add(rec);
    syncShop(vid).catch(() => {});
  }
  const chargeThenPost = (vid, rec) =>
    serial(async () => {
      if (!me().id) throw { code: "no_id" };
      const bal = await balanceNow();
      if (bal < POST_COST) throw { code: "no_credit" };
      const cur = await sub(vid, "products").get();
      if (cur.size >= MAX_PRODUCTS) throw { code: "limit" };
      await addTx(-POST_COST, "Post: " + String(rec.name).slice(0, 40), "post");
      try {
        await addProductRaw(vid, rec);
      } catch (err) {
        await addTx(POST_COST, "Refund: post did not go through", "refund");
        throw err;
      }
    });

  async function removeProduct(vid, pid, likeIds) {
    await sub(vid, "products").doc(pid).delete();
    await Promise.all((likeIds || []).filter((id) => id.startsWith(pid + "_")).map((id) => sub(vid, "likes").doc(id).delete()));
    await syncShop(vid).catch(() => {});
  }

  /* ----- scheduled products ----- */
  const scheduleProduct = (rec, at) => schedCol().add({ ...rec, at, status: "pending" });
  const cancelScheduled = (id) => schedCol().doc(id).delete();
  function publishSched(d, manual) {
    if (busy[d.id] || posted[d.id]) return;
    busy[d.id] = true;
    const ref = schedCol().doc(d.id);
    ref
      .acquire({ holder: h.tabId, ttlMs: 30000 })
      .then(async (r) => {
        if (!r || !r.acquired) return;
        const shop = myShop();
        if (!shop) throw { code: "no_shop" };
        const rec = { name: d.name, price: d.price == null ? null : d.price, desc: d.desc || "", photos: U.goodPhotos(d.photos), ownerId: me().id, createdAt: Date.now() };
        await chargeThenPost(shop.id, rec);
        posted[d.id] = true;
        await ref.delete();
        h.toast("Your scheduled product is live: " + d.name);
      })
      .catch((err) => {
        const code = err && err.code;
        const st = code === "no_credit" ? "needs_credit" : code === "limit" ? "limit" : code === "no_shop" ? "no_shop" : null;
        if (st) {
          if (d.status !== st) ref.update({ status: st }).catch(() => {});
          if (manual) h.toast(st === "needs_credit" ? "Add credit to publish this product" : st === "limit" ? "Your shop already has 10 products. Remove one first." : "Create your shop first");
        } else if (manual) h.toast("That post did not go through. Try again.");
      })
      .then(() => {
        delete busy[d.id];
      });
  }
  function runDue() {
    if (!me().id) return;
    const now = Date.now();
    const bal = S.current.wallet.balance;
    for (const d of S.current.scheduled) {
      if (!(d.at <= now) || busy[d.id] || posted[d.id]) continue;
      if (d.status === "limit" || d.status === "no_shop") continue;
      if (d.status === "needs_credit" && bal < POST_COST) continue;
      publishSched(d, false);
    }
  }

  /* ----- likes and reviews ----- */
  async function toggleLike(vid, pid, liked) {
    if (!me().id) return;
    const ref = sub(vid, "likes").doc(pid + "_" + me().id);
    if (liked) await ref.delete();
    else await ref.set({ productId: pid, at: Date.now() });
  }
  async function submitReview(vid, r) {
    await sub(vid, "reviews").doc(me().id).set({ rating: r.rating, text: r.text, name: r.name, createdAt: Date.now() });
    await syncRating(vid).catch(() => {});
  }
  async function deleteReview(vid, rid) {
    await sub(vid, "reviews").doc(rid).delete();
    await syncRating(vid).catch(() => {});
  }

  /* ----- follows (private to the viewer) ----- */
  const followCol = () => db().doc(`data/users/${me().id}/social`).collection("follows");
  async function toggleFollow(vid, on) {
    if (on) await followCol().doc(vid).delete();
    else await followCol().doc(vid).set({ at: Date.now() });
  }

  /* ----- account (sign up / sign in) ----- */
  const acctRef = () => db().doc(`data/users/${me().id}/account`);
  async function createAccount(a) {
    const rec = { name: a.name.trim(), phone: a.phone.trim(), email: (a.email || "").trim().toLowerCase(), provider: a.provider || "email", createdAt: Date.now() };
    if (a.password) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iter = 150000;
      rec.pw = { salt: U.b64e(salt), hash: await U.hashPw(a.password, salt, iter), iter };
    }
    await acctRef().set(rec);
    h.setSignedIn(true);
  }
  async function signIn({ email, password }) {
    const acc = S.current.account;
    if (!acc) throw { code: "no_account" };
    if (acc.email !== String(email || "").trim().toLowerCase()) throw { code: "bad" };
    if (!acc.pw) throw { code: "provider" };
    const ok = (await U.hashPw(password, U.b64d(acc.pw.salt), acc.pw.iter)) === acc.pw.hash;
    if (!ok) throw { code: "bad" };
    h.setSignedIn(true);
  }
  function providerSignIn(provider) {
    const acc = S.current.account;
    if (!acc) return "new";
    if (acc.provider === provider) { h.setSignedIn(true); return "ok"; }
    return "use_email";
  }

  /* ----- chat ----- */
  async function sendMessage({ peer, role, text, image, product }) {
    const my = me().id;
    if (!my || !peer || !peer.id) throw { code: "bad_peer" };
    const acc = S.current.account;
    const shop = myShop();
    const myName = role === "shop" && shop ? shop.name : (acc && acc.name) || "Customer";
    const cid = [my, peer.id].sort().join("__");
    const at = Date.now();
    const body = String(text || "").slice(0, 500);
    const lastText = (body || (product ? "Product: " + product.name : image ? "Photo" : "")).slice(0, 80);
    const msg = { from: my, text: body, at };
    if (image) msg.image = image;
    if (product) msg.product = product;
    await db().collection(`chats/${cid}/messages`).add(msg);
    await Promise.all([
      db().doc(`inbox/${my}/threads/${cid}`).set({ cid, peerId: peer.id, name: peer.name, role, lastText, lastAt: at, lastFrom: my }),
      db().doc(`inbox/${peer.id}/threads/${cid}`).set({ cid, peerId: my, name: myName, role: role === "buyer" ? "shop" : "buyer", lastText, lastAt: at, lastFrom: my }),
    ]);
    return cid;
  }

  /* ----- verification ----- */
  const requestVerify = (vid) => vref(vid).update({ verifyStatus: "pending", verifyAt: Date.now() });
  const setVerified = (vid, on) =>
    vref(vid).update(on ? { verified: true, verifyStatus: "approved", verifiedAt: Date.now() } : { verified: false, verifyStatus: "rejected" });

  /* ----- password lock ----- */
  async function setPw(pw) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iter = 150000;
    const hash = await U.hashPw(pw, salt, iter);
    await privRef().set({ ...S.current.priv, pw: { salt: U.b64e(salt), hash, iter } });
    h.setUnlocked(true);
  }
  async function removePw() {
    const { pw, ...rest } = S.current.priv;
    await privRef().set(rest);
    h.setUnlocked(false);
  }
  async function checkPw(pw) {
    const p = S.current.priv.pw;
    return (await U.hashPw(pw, U.b64d(p.salt), p.iter)) === p.hash;
  }

  return { findMyShop: myShop, saveShop, deleteShop, topup, chargeThenPost, removeProduct, scheduleProduct, cancelScheduled, publishSched, runDue, toggleLike, submitReview, deleteReview, setPw, removePw, checkPw, syncShop, toggleFollow, requestVerify, setVerified, createAccount, signIn, providerSignIn, sendMessage };
}

/* ---------- provider ---------- */
export function AppProvider({ children }) {
  const [db, setDb] = useState(null);
  const [shared, setShared] = useState(false);
  const [me, setMe] = useState({ id: null, canWrite: null, canEdit: false });
  const [vendors, setVendors] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [priv, setPriv] = useState({});
  const [wallet, setWallet] = useState({ ready: false, balance: 0, txns: [] });
  const [scheduled, setScheduled] = useState([]);
  const [follows, setFollows] = useState([]);
  const [account, setAccount] = useState(null);
  const [accountReady, setAccountReady] = useState(false);
  const [area, setAreaState] = useState(() => { try { return JSON.parse(lsGet("swft-area") || "null"); } catch (e) { return null; } });
  const setArea = (a) => { setAreaState(a); try { if (a) lsSet("swft-area", JSON.stringify(a)); else lsSet("swft-area", ""); } catch (e) { /* ignore */ } };
  const [signedIn, setSignedInState] = useState(false);
  const [threads, setThreads] = useState([]);
  const [chatRead, setChatRead] = useState(() => lsJson("swft-chat-read", {}));
  const [notifRead, setNotifRead] = useState(() => Number(lsGet("swft-notif-read")) || 0);
  const [unlocked, setUnlocked] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [sheet, setSheet] = useState(null);
  const [theme, setThemeState] = useState(readTheme);
  const [stack, setStack] = useState([{ name: "home" }]);
  const TABS = ["home", "schedule", "status", "profile"];
  const uidRef = useRef(null);
  const nav = {
    view: stack[stack.length - 1],
    canBack: stack.length > 1,
    go: (v, replace) =>
      TABS.includes(v.name)
        ? setStack([v])
        : setStack((s) => (replace && s.length ? [...s.slice(0, -1), v] : [...s, v])),
    back: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)),
    tab: (name) => setStack([{ name }]),
  };

  const S = useRef({});
  uidRef.current = me.id;
  S.current = { db, me, vendors, priv, wallet, scheduled, unlocked, account };
  const toastTimer = useRef(0);
  const toast = (msg) => {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(""), 2800);
  };
  const A = useRef(null);
  if (!A.current) A.current = makeActions(S, { toast, setUnlocked, setSignedIn: (v) => { lsSet("swft-in:" + (S.current.me.id || ""), v ? "1" : "0"); setSignedInState(v); }, tabId: "t" + Math.random().toString(36).slice(2, 10) });

  useEffect(() => {
    const r = document.documentElement;
    if (theme === "light" || theme === "dark") r.setAttribute("data-theme", theme);
    else r.removeAttribute("data-theme");
    try {
      localStorage.setItem("billpost-theme", theme);
    } catch (e) {
      /* ignore */
    }
  }, [theme]);

  // Connect to the shared store (inside Claude) or the local one.
  useEffect(() => {
    let dead = false;
    const un = [];
    (async () => {
      const [rdb, user] = await Promise.all([claudeUse("db"), claudeUse("user")]);
      let id = null;
      let cw = null;
      let ce = false;
      if (user) {
        try { id = await user.id(); } catch (e) { /* ignore */ }
        try { cw = await user.can("data.write"); } catch (e) { /* ignore */ }
        try { ce = !!(await user.canEdit()); } catch (e) { /* ignore */ }
      }
      let store = rdb;
      const isShared = !!rdb;
      if (!store) {
        store = createLocalDb(LOCAL_KEY);
        id = "local-me";
        cw = true;
        ce = true;
        const first = await store.collection("vendors").limit(1).get();
        if (first.empty) for (const s of SEED) await store.doc("vendors/" + s.id).set({ ...s, category: "phones", ownerId: null, productCount: 0, ratingAvg: 0, ratingCount: 0, sells: "" });
      }
      if (dead) return;
      setShared(isShared);
      if (id) setSignedInState(lsGet("swft-in:" + id) === "1");
      else setAccountReady(true);
      setMe({ id, canWrite: id ? cw : false, canEdit: ce });
      setDb(store);
      un.push(
        store.collection("vendors").orderBy("createdAt", "desc").limit(300).onSnapshot(
          (snap) => { setVendors(snap.docs.map((d) => ({ ...d.data(), id: d.id })).filter(okVendor)); setLoaded(true); },
          () => setLoaded(true)
        )
      );
      if (id) {
        const pref = store.doc(`data/users/${id}/profile`);
        un.push(
          store.doc(`data/users/${id}/account`).onSnapshot(
            (s) => { setAccount(s.exists ? s.data() : null); setAccountReady(true); },
            () => setAccountReady(true)
          )
        );
        un.push(
          store.doc(`inbox/${id}`).collection("threads").orderBy("lastAt", "desc").limit(100).onSnapshot(
            (snap) => setThreads(snap.docs.map((d) => ({ ...d.data(), id: d.id }))),
            () => {}
          )
        );
        un.push(pref.onSnapshot((s) => setPriv(s.exists ? s.data() : {}), () => {}));
        un.push(
          store.doc(`data/users/${id}/wallet`).collection("tx").orderBy("at", "desc").limit(1000).onSnapshot(
            (snap) => {
              const txns = snap.docs.map((d) => d.data() || {});
              setWallet({ ready: true, balance: txns.reduce((n, t) => n + (Number(t.amount) || 0), 0), txns });
            },
            () => {}
          )
        );
        un.push(
          store.doc(`data/users/${id}/social`).collection("follows").limit(500).onSnapshot(
            (snap) => setFollows(snap.docs.map((d) => d.id)),
            () => {}
          )
        );
        un.push(
          pref.collection("scheduled").orderBy("at", "asc").limit(100).onSnapshot(
            (snap) => setScheduled(snap.docs.map((d) => ({ ...d.data(), id: d.id }))),
            () => {}
          )
        );
      }
    })();
    return () => { dead = true; un.forEach((f) => f && f()); };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setAccountReady(true), 6000);
    return () => clearTimeout(t);
  }, []);

  // Publish scheduled products when their time comes.
  useEffect(() => {
    A.current.runDue();
  }, [scheduled, wallet.ready, wallet.balance, vendors.length]);
  useEffect(() => {
    const t = setInterval(() => A.current.runDue(), 20000);
    return () => clearInterval(t);
  }, []);

  const myShop = A.current.findMyShop();
  const value = {
    db, shared, me, vendors: U.sortVendors(vendors), loaded, priv, wallet, scheduled, unlocked, theme, setTheme: setThemeState,
    area, setArea, account, accountReady, signedIn, threads, chatRead, notifRead,
    signOut: () => { lsSet("swft-in:" + (me.id || ""), "0"); setSignedInState(false); setStack([{ name: "home" }]); },
    markChatRead: (cid, ts) => setChatRead((m) => { const n = { ...m, [cid]: ts || Date.now() }; lsSet("swft-chat-read", JSON.stringify(n)); return n; }),
    markNotifsRead: () => { const t = Date.now(); lsSet("swft-notif-read", String(t)); setNotifRead(t); },
    myShop, follows, isFollowing: (id) => follows.includes(id), toast, toastMsg, sheet, nav, go: nav.go,
    openSheet: (type, props) => setSheet({ type, props: props || {} }),
    closeSheet: () => setSheet(null),
    // Run `cb` straight away, or after the viewer enters their password when one is set.
    guard: (cb) => {
      if (!S.current.priv.pw || S.current.unlocked) return cb();
      setSheet({ type: "unlock", props: { cb } });
    },
    unlock: () => setUnlocked(true),
    isMine: (v) => !!(me.id && v && v.ownerId === me.id),
    ...A.current,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/* ---------- live data for one shop ---------- */
export function useVendorData(vid) {
  const { db } = useApp();
  const [d, setD] = useState({ products: [], likes: [], reviews: [], ready: false });
  useEffect(() => {
    if (!db || !vid) return undefined;
    setD({ products: [], likes: [], reviews: [], ready: false });
    const un = [];
    un.push(
      db.collection(`vendors/${vid}/products`).orderBy("createdAt", "desc").limit(MAX_PRODUCTS + 5).onSnapshot(
        (s) => setD((p) => ({ ...p, ready: true, products: s.docs.map((x) => ({ ...x.data(), id: x.id })) })),
        () => setD((p) => ({ ...p, ready: true }))
      )
    );
    un.push(
      db.collection(`vendors/${vid}/likes`).limit(1000).onSnapshot(
        (s) => setD((p) => ({ ...p, likes: s.docs.map((x) => ({ id: x.id, productId: (x.data() || {}).productId })) })),
        () => {}
      )
    );
    un.push(
      db.collection(`vendors/${vid}/reviews`).orderBy("createdAt", "desc").limit(300).onSnapshot(
        (s) => setD((p) => ({ ...p, reviews: s.docs.map((x) => ({ ...x.data(), id: x.id })) })),
        () => {}
      )
    );
    return () => un.forEach((f) => f && f());
  }, [db, vid]);
  return d;
}
