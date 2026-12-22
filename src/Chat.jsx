import { useEffect, useRef, useState } from "react";
import { ago, chatImage, money } from "./util.js";
import { useApp } from "./store.jsx";
import { Avatar, BackButton, Empty, Icon } from "./ui.jsx";

const hhmm = (ts) => {
  try { return new Date(ts).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; }
};

export function InboxScreen() {
  const app = useApp();
  const open = (t) => app.nav.go({ name: "chat", cid: t.cid, peer: { id: t.peerId, name: t.name }, role: t.role || "shop" });
  return (
    <>
      <BackButton onClick={app.nav.back} />
      <div className="ttl"><h2>Messages</h2></div>
      {app.threads.length ? (
        <ul className="st-list">
          {app.threads.map((t) => {
            const shop = app.vendors.find((v) => v.id === t.peerId);
            const unread = t.lastFrom !== app.me.id && t.lastAt > (app.chatRead[t.cid] || 0);
            return (
              <li className="st-row" key={t.cid}>
                <button className="st-main" onClick={() => open(t)}>
                  <Avatar src={shop && shop.avatar} name={t.name} size={46} />
                  <span className="st-t">
                    <b>{t.name}</b>
                    <small className={unread ? "unread" : ""}>{t.lastFrom === app.me.id ? "You: " : ""}{t.lastText}</small>
                  </span>
                  <span className="st-side">{ago(t.lastAt)}{unread && <i className="dot-new" aria-label="Unread" />}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="No messages yet">Open a shop and tap Message to ask about a product.</Empty>
      )}
    </>
  );
}

const dayLabel = (ts) => {
  const d = new Date(ts), n = new Date();
  const same = (a, b) => a.toDateString() === b.toDateString();
  if (same(d, n)) return "Today";
  const y = new Date(n); y.setDate(n.getDate() - 1);
  if (same(d, y)) return "Yesterday";
  try { return d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" }); } catch (e) { return ""; }
};

// Sample shops have no owner, so they answer automatically to show how chat feels.
const autoReply = (t, name, product) => {
  const s = t.toLowerCase();
  if (product) return `Yes, the ${product.name} is available. You can come and check it before you pay, or I can arrange delivery. When would you like it?`;
  if (/^(hi|hello|hey|good (morning|afternoon|evening))\b/.test(s)) return `Hello! Welcome to ${name}. How can I help you today?`;
  if (/price|how much|cost/.test(s)) return "The price is on the product page. Tell me which item you like and I can give you the best price.";
  if (/available|in stock|still have/.test(s)) return "Yes, it is available. You can come and check it before you pay.";
  if (/deliver|ship/.test(s)) return "We can arrange delivery within the city. Send your area and I will confirm the cost.";
  if (/where|location|address/.test(s)) return "You can see our location on the shop page. Call us and we will guide you.";
  return "Thanks for your message! This is a sample shop, so this reply is automatic. Real shops answer for themselves.";
};

export function ChatScreen({ view }) {
  const app = useApp();
  const { db, me } = app;
  const thread = app.threads.find((t) => t.cid === view.cid);
  const peer = view.peer || (thread ? { id: thread.peerId, name: thread.name } : null);
  const role = (thread && thread.role) || view.role || "buyer";
  const cid = view.cid || (peer && me.id ? [me.id, peer.id].sort().join("__") : null);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState(() => view.product ? `Hi, I want to buy ${view.product.name}${view.product.price != null ? " (" + money(view.product.price) + ")" : ""}. Is it available?` : "");
  const [product, setProduct] = useState(view.product || null);
  const [image, setImage] = useState("");
  const [menu, setMenu] = useState(false);
  const galRef = useRef(null);
  const camRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [typing, setTyping] = useState(false);
  const [err, setErr] = useState("");
  const end = useRef(null);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!db || !cid) return undefined;
    return db.collection(`chats/${cid}/messages`).orderBy("at", "desc").limit(100).onSnapshot(
      (s) => setMsgs(s.docs.map((d) => ({ ...d.data(), id: d.id })).reverse()),
      () => {}
    );
  }, [db, cid]);
  const lastAt = msgs.length ? msgs[msgs.length - 1].at : 0;
  useEffect(() => {
    if (cid) app.markChatRead(cid, Math.max(Date.now(), lastAt));
    if (end.current && end.current.scrollIntoView) end.current.scrollIntoView({ block: "end" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cid, lastAt, typing]);

  if (!peer || !cid) return (<><BackButton onClick={app.nav.back} /><Empty title="Conversation not found">Go back and try again.</Empty></>);
  const sample = String(peer.id).startsWith("shop-");
  const shop = app.vendors.find((v) => v.ownerId === peer.id || v.id === peer.id || (sample && "shop-" + v.id === peer.id));

  const pickImage = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    setMenu(false);
    if (!f) return;
    try { setImage(await chatImage(f)); setErr(""); } catch (x) { setErr("That picture could not be used. Try another one."); }
  };

  const reply = async (t, prod) => {
    const at = Date.now();
    const lastText = autoReply(t, peer.name, prod);
    try {
      await db.collection(`chats/${cid}/messages`).add({ from: peer.id, text: lastText, at });
      await db.doc(`inbox/${me.id}/threads/${cid}`).set({ cid, peerId: peer.id, name: peer.name, role, lastText: lastText.slice(0, 80), lastAt: at, lastFrom: peer.id });
    } catch (e) { /* ignore */ }
    setTyping(false);
  };

  const send = async (e) => {
    e.preventDefault();
    const t = text.trim();
    if ((!t && !image && !product) || busy) return;
    if (app.me.canWrite === false) return setErr("Chat needs contributor access to Swft.");
    setBusy(true);
    setErr("");
    try {
      const prod = product;
      await app.sendMessage({ peer, role, text: t, image, product: prod });
      setText("");
      setImage("");
      setProduct(null);
      if (sample) {
        setTyping(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => reply(t, prod), 1500);
      }
    } catch (x) {
      setErr("That message did not send. Try again.");
    }
    setBusy(false);
  };

  const rows = [];
  let day = "";
  msgs.forEach((m, i) => {
    const d = dayLabel(m.at);
    if (d !== day) { rows.push({ sep: d, key: "d" + m.at }); day = d; }
    const answered = msgs.slice(i + 1).some((x) => x.from !== me.id);
    rows.push({ m, answered, key: m.id });
  });

  return (
    <div className="chat wa">
      <header className="wa-head">
        <button className="wa-back" onClick={app.nav.back} aria-label="Back"><Icon name="back" /></button>
        <button className="wa-who" onClick={() => shop && app.nav.go({ name: "vendor", vid: shop.id })} disabled={!shop}>
          <Avatar src={shop && shop.avatar} name={peer.name} size={40} />
          <span><b>{peer.name}</b><small>{typing ? "typing…" : sample ? "sample shop · replies automatically" : "Swft chat"}</small></span>
        </button>
        {shop && shop.phone && <button className="wa-call" onClick={() => app.openSheet("call", { phone: shop.phone, name: shop.name })} aria-label={"Call " + peer.name}><Icon name="phone" /></button>}
      </header>
      <ol className="wa-body" aria-live="polite">
        <li className="wa-note">{app.shared ? "Messages in Swft are stored in the shared page data, so the page owner can see them. Do not send passwords or card details." : "Messages are stored in this browser. Do not send passwords or card details."}</li>
        {rows.length === 0 && <li className="chat-empty">Say hello to {peer.name}.</li>}
        {rows.map((r) => r.sep ? (
          <li key={r.key} className="wa-day"><span>{r.sep}</span></li>
        ) : (
          <li key={r.key} className={"bubble" + (r.m.from === me.id ? " mine" : "")}>
            {r.m.product && (
              <button type="button" className="pcard" onClick={() => shop && app.nav.go({ name: "vendor", vid: shop.id })}>
                {r.m.product.photo ? <img src={r.m.product.photo} alt="" /> : <span className="pc-ph"><Icon name="bag" /></span>}
                <span><b>{r.m.product.name}</b>{r.m.product.price != null && <em>{money(r.m.product.price)}</em>}<small>{r.m.product.shop || peer.name}</small></span>
              </button>
            )}
            {r.m.image && (
              <button type="button" className="msg-img-btn" onClick={() => app.openSheet("photo", { src: r.m.image })} aria-label="View picture full size">
                <img className="msg-img" src={r.m.image} alt="Picture sent in chat" />
              </button>
            )}
            {r.m.text ? <span>{r.m.text}</span> : null}
            <small>{hhmm(r.m.at)}{r.m.from === me.id && <i className={"ticks" + (r.answered ? " read" : "")} aria-label={r.answered ? "Read" : "Sent"}>✓✓</i>}</small>
          </li>
        ))}
        {typing && <li className="bubble typing" aria-label="typing"><i /><i /><i /></li>}
        <li ref={end} aria-hidden="true" />
      </ol>
      <form className="wa-bar" onSubmit={send}>
        {err && <p className="err" role="alert">{err}</p>}
        {(product || image) && (
          <div className="pending">
            {product && (
              <div className="pcard pend">
                {product.photo ? <img src={product.photo} alt="" /> : <span className="pc-ph"><Icon name="bag" /></span>}
                <span><b>{product.name}</b>{product.price != null && <em>{money(product.price)}</em>}<small>Sent with your message</small></span>
                <button type="button" className="pend-x" onClick={() => setProduct(null)} aria-label="Remove product"><Icon name="x" /></button>
              </div>
            )}
            {image && (
              <div className="img-pend">
                <img src={image} alt="Picture to send" />
                <button type="button" className="pend-x" onClick={() => setImage("")} aria-label="Remove picture"><Icon name="x" /></button>
              </div>
            )}
          </div>
        )}
        {menu && (
          <div className="attach-menu" role="menu">
            <button type="button" role="menuitem" onClick={() => galRef.current && galRef.current.click()}><Icon name="image" />Gallery or files</button>
            <button type="button" role="menuitem" onClick={() => camRef.current && camRef.current.click()}><Icon name="camera" />Take a photo</button>
          </div>
        )}
        <input ref={galRef} type="file" accept="image/*" hidden onChange={pickImage} />
        <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={pickImage} />
        <div className="comp-row">
          <button type="button" className="attach" onClick={() => setMenu((m) => !m)} aria-label="Attach a picture" aria-expanded={menu}><Icon name="clip" /></button>
          <input className="in" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Type a message" aria-label="Message" autoComplete="off" />
          <button className="send" type="submit" disabled={busy || (!text.trim() && !image && !product)} aria-label="Send"><Icon name="send" /></button>
        </div>
      </form>
    </div>
  );
}
