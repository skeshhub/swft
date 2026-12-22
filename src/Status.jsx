import { useEffect, useMemo, useState } from "react";
import { ago, framesFor, money } from "./util.js";
import { useApp } from "./store.jsx";
import { Avatar, CallButtons, Empty, Icon } from "./ui.jsx";

const SEEN_KEY = "swft-seen";
const readSeen = () => {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) || "{}") || {}; } catch (e) { return {}; }
};
const writeSeen = (m) => {
  try {
    const keys = Object.keys(m);
    if (keys.length > 600) keys.slice(0, keys.length - 600).forEach((k) => delete m[k]);
    localStorage.setItem(SEEN_KEY, JSON.stringify(m));
  } catch (e) { /* ignore */ }
};

/* Recent products of the given shops, kept live. */
function useRecent(db, ids) {
  const key = ids.join("|");
  const [map, setMap] = useState({});
  useEffect(() => {
    if (!db || !ids.length) { setMap({}); return undefined; }
    const un = ids.map((id) =>
      db.collection(`vendors/${id}/products`).orderBy("createdAt", "desc").limit(10).onSnapshot(
        (s) => setMap((m) => ({ ...m, [id]: s.docs.map((d) => ({ ...d.data(), id: d.id })) })),
        () => {}
      )
    );
    return () => un.forEach((f) => f && f());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, key]);
  return map;
}

function Viewer({ shop, frames, onClose, onSeen, onOpenShop }) {
  const [i, setI] = useState(() => {
    const seen = readSeen();
    const first = frames.findIndex((f) => !seen[f.pid]);
    return first < 0 ? 0 : first;
  });
  const [paused, setPaused] = useState(false);
  const f = frames[i];
  const reduce = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => { if (f) onSeen(f.pid); }, [f && f.pid]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
    };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  });
  const next = () => (i + 1 < frames.length ? setI(i + 1) : onClose());
  const prev = () => setI(Math.max(0, i - 1));
  if (!f) return null;

  return (
    <div className="story" role="dialog" aria-modal="true" aria-label={shop.name + " status"}>
      <div className="story-in">
        <div className="story-bars" aria-hidden="true">
          {frames.map((fr, j) => (
            <span key={fr.key} className={"sb" + (j < i ? " done" : "")}>
              {j === i && <span className={"fill" + (reduce ? " still" : "")} style={{ animationPlayState: paused ? "paused" : "running" }} onAnimationEnd={next} key={fr.key} />}
            </span>
          ))}
        </div>
        <div className="story-top">
          <button className="story-who" onClick={onOpenShop}>
            <Avatar src={shop.avatar} name={shop.name} size={40} />
            <span><b>{shop.name}</b><small>{ago(f.at)}</small></span>
          </button>
          <button className="x story-x" onClick={onClose} aria-label="Close status"><Icon name="x" /></button>
        </div>
        <div className="story-img"
          onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>
          {f.src ? <img src={f.src} alt={f.name} /> : <div className="noimg">{f.name}</div>}
          <button className="story-tap l" onClick={prev} aria-label="Previous" />
          <button className="story-tap r" onClick={next} aria-label="Next" />
        </div>
        <div className="story-cap">
          <h3>{f.name}</h3>
          {f.price != null && f.price !== "" && <p className="price big">{money(f.price)}</p>}
          <div className="reach">
            <button className="btn" onClick={onOpenShop}><Icon name="store" />Visit shop</button>
            <CallButtons phone={shop.phone} chatVid={shop.id} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ shop, frames, seen, onOpen, mine, right }) {
  const unseen = frames.some((f) => !seen[f.pid]);
  const last = frames.length ? frames[frames.length - 1].at : 0;
  const posts = new Set(frames.map((f) => f.pid)).size;
  return (
    <li className="st-row">
      <button className="st-main" onClick={onOpen} disabled={!frames.length}>
        <span className={"ring" + (frames.length ? (unseen ? " new" : " seen") : "")}><Avatar src={shop.avatar} name={shop.name} size={52} /></span>
        <span className="st-t">
          <b>{mine ? "My status" : shop.name}</b>
          <small>{frames.length ? `${posts} ${posts === 1 ? "post" : "posts"} · ${ago(last)}` : "No new posts in 24 hours"}</small>
        </span>
      </button>
      {right}
    </li>
  );
}

export function StatusScreen() {
  const app = useApp();
  const mine = app.myShop;
  const followed = useMemo(() => app.vendors.filter((v) => app.follows.includes(v.id) && (!mine || v.id !== mine.id)), [app.vendors, app.follows, mine]);
  const ids = useMemo(() => [...(mine ? [mine.id] : []), ...followed.map((v) => v.id)], [mine, followed]);
  const recent = useRecent(app.db, ids);
  const [seen, setSeen] = useState(readSeen);
  const [open, setOpen] = useState(null);

  const markSeen = (pid) => setSeen((m) => {
    if (m[pid]) return m;
    const n = { ...m, [pid]: 1 };
    writeSeen(n);
    return n;
  });
  const rows = followed.map((v) => ({ v, frames: framesFor(recent[v.id]) }));
  const live = rows.filter((r) => r.frames.length);
  const fresh = live.filter((r) => r.frames.some((f) => !seen[f.pid])).sort((a, b) => b.frames[b.frames.length - 1].at - a.frames[a.frames.length - 1].at);
  const viewed = live.filter((r) => !fresh.includes(r));
  const quiet = rows.filter((r) => !r.frames.length);
  const myFrames = mine ? framesFor(recent[mine.id]) : [];
  const unfollow = (v) => app.toggleFollow(v.id, true).then(() => app.toast("Unfollowed " + v.name), () => app.toast("Could not update your follow"));
  const openShop = (v) => { setOpen(null); app.nav.go({ name: "vendor", vid: v.id }); };

  return (
    <>
      <div className="ttl"><h2>Status</h2></div>
      <p className="note">New products from shops you follow show up here for 24 hours.</p>

      {mine && (
        <ul className="st-list"><Row mine shop={mine} frames={myFrames} seen={seen} onOpen={() => setOpen({ shop: mine, frames: myFrames })} /></ul>
      )}

      {fresh.length > 0 && (<>
        <div className="sec-h"><h3>Recent updates</h3></div>
        <ul className="st-list">{fresh.map(({ v, frames }) => <Row key={v.id} shop={v} frames={frames} seen={seen} onOpen={() => setOpen({ shop: v, frames })} />)}</ul>
      </>)}
      {viewed.length > 0 && (<>
        <div className="sec-h"><h3>Viewed</h3></div>
        <ul className="st-list">{viewed.map(({ v, frames }) => <Row key={v.id} shop={v} frames={frames} seen={seen} onOpen={() => setOpen({ shop: v, frames })} />)}</ul>
      </>)}

      {followed.length === 0 ? (
        <Empty title="You are not following any shop">Open a shop and tap Follow. When they post a product, it shows up here.</Empty>
      ) : (<>
        {live.length === 0 && <Empty title="No new posts yet">The shops you follow have not posted in the last 24 hours.</Empty>}
        <div className="sec-h"><h3>Following</h3><span>{followed.length}</span></div>
        <ul className="st-list">
          {[...live, ...quiet].map(({ v, frames }) => (
            <li className="st-row" key={v.id}>
              <button className="st-main" onClick={() => app.nav.go({ name: "vendor", vid: v.id })}>
                <Avatar src={v.avatar} name={v.name} size={44} />
                <span className="st-t"><b>{v.name}</b><small>{frames.length ? "Posted today" : "Open shop"}</small></span>
              </button>
              <button className="btn" onClick={() => unfollow(v)}>Unfollow</button>
            </li>
          ))}
        </ul>
      </>)}

      {open && <Viewer shop={open.shop} frames={open.frames} onClose={() => setOpen(null)} onSeen={markSeen} onOpenShop={() => openShop(open.shop)} />}
    </>
  );
}
