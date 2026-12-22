import { useEffect, useMemo, useState } from "react";
import { STATUS_MS, ago } from "./util.js";
import { useApp } from "./store.jsx";
import { Empty, Icon, Sheet } from "./ui.jsx";

/* Everything the bell and the message badge need, built from live data. */
export function useNotifications() {
  const app = useApp();
  const { db, me, myShop, vendors, follows, threads, chatRead, notifRead, account } = app;
  const base = notifRead || (account && account.createdAt) || 0;
  const [reviews, setReviews] = useState([]);
  const [posts, setPosts] = useState({});
  const followed = useMemo(() => vendors.filter((v) => follows.includes(v.id) && (!myShop || v.id !== myShop.id)), [vendors, follows, myShop]);
  const fkey = followed.map((v) => v.id).join("|");
  const mid = myShop ? myShop.id : null;

  useEffect(() => {
    if (!db || !mid) { setReviews([]); return undefined; }
    return db.collection(`vendors/${mid}/reviews`).orderBy("createdAt", "desc").limit(20).onSnapshot(
      (s) => setReviews(s.docs.map((d) => ({ ...d.data(), id: d.id }))),
      () => {}
    );
  }, [db, mid]);
  useEffect(() => {
    if (!db || !followed.length) { setPosts({}); return undefined; }
    const un = followed.map((v) =>
      db.collection(`vendors/${v.id}/products`).orderBy("createdAt", "desc").limit(3).onSnapshot(
        (s) => setPosts((m) => ({ ...m, [v.id]: s.docs.map((d) => ({ ...d.data(), id: d.id })) })),
        () => {}
      )
    );
    return () => un.forEach((f) => f && f());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, fkey]);

  const items = [];
  threads.forEach((t) => {
    if (t.lastFrom === me.id) return;
    const isNew = t.lastAt > (chatRead[t.cid] || 0);
    if (isNew) items.push({ key: "c" + t.cid, type: "chat", at: t.lastAt, title: t.name || "New message", text: t.lastText, isNew, go: { name: "chat", cid: t.cid, peer: { id: t.peerId, name: t.name }, role: t.role || "shop" } });
  });
  reviews.forEach((r) => {
    if (r.id === me.id) return;
    items.push({ key: "r" + r.id, type: "review", at: r.createdAt, title: "New review", text: `${r.name || "Someone"} rated your shop ${r.rating} out of 5`, isNew: r.createdAt > base, go: { name: "vendor", vid: mid } });
  });
  followed.forEach((v) => {
    (posts[v.id] || []).forEach((p) => {
      if (Date.now() - p.createdAt > STATUS_MS) return;
      items.push({ key: "p" + p.id, type: "post", at: p.createdAt, title: v.name, text: `posted ${p.name}`, isNew: p.createdAt > base, go: { name: "status" } });
    });
  });
  items.sort((a, b) => b.at - a.at);
  const chatUnread = threads.filter((t) => t.lastFrom !== me.id && t.lastAt > (chatRead[t.cid] || 0)).length;
  return { items, count: items.filter((i) => i.isNew).length, chatUnread };
}

const TYPE_ICON = { chat: "msg", review: "star", post: "status" };

export function BellSheet() {
  const app = useApp();
  const { items } = useNotifications();
  const close = () => { app.markNotifsRead(); app.closeSheet(); };
  return (
    <Sheet title="Notifications" onClose={close}>
      {items.length ? (
        <ul className="nt-list">
          {items.slice(0, 40).map((n) => (
            <li key={n.key}>
              <button className={"nt" + (n.isNew ? " new" : "")} onClick={() => { close(); app.nav.go(n.go); }}>
                <span className="nt-ico"><Icon name={TYPE_ICON[n.type]} /></span>
                <span className="nt-t"><b>{n.title}</b><span>{n.text}</span><small>{ago(n.at)}</small></span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="You are all caught up">New messages, reviews and posts from shops you follow show up here.</Empty>
      )}
    </Sheet>
  );
}

export function TopBar() {
  const app = useApp();
  const { count, chatUnread } = useNotifications();
  return (
    <div className="topbar">
      <button className="tb" onClick={() => app.nav.go({ name: "inbox" })} aria-label={chatUnread ? `Messages, ${chatUnread} unread` : "Messages"}>
        <Icon name="msg" />
        {chatUnread > 0 && <span className="tb-n">{chatUnread > 9 ? "9+" : chatUnread}</span>}
      </button>
      <button className={"tb bell" + (count ? " ringing" : "")} onClick={() => app.openSheet("bell")} aria-label={count ? `Notifications, ${count} new` : "Notifications"}>
        <Icon name="bell" />
        {count > 0 && <span className="tb-n">{count > 9 ? "9+" : count}</span>}
      </button>
    </div>
  );
}
