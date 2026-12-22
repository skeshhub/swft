import { useRef, useState } from "react";
import { CATS, CITIES, DELIVERY, isVerified, digits, MAX_DOC_CHARS, MAX_PICS, MAX_PRODUCTS, POST_COST, goodImage, hasCrypto, initials, localInput, money, shrinkImage, validPhone, fmtWhen } from "./util.js";
import { useApp } from "./store.jsx";
import { CopyNumber, Icon, Sheet, VerifiedBadge } from "./ui.jsx";
import { BellSheet } from "./Notify.jsx";
import { PaySheet } from "./Pay.jsx";
import { ShareSheet } from "./Share.jsx";

function Err({ children }) {
  return children ? <p className="err" role="alert">{children}</p> : null;
}

/* ---------- create / edit shop ---------- */
function ShopSheet({ first, then }) {
  const app = useApp();
  const s = app.myShop;
  const [f, setF] = useState({
    name: s ? s.name : "",
    category: s ? s.category : null,
    phone: s ? s.phone : (app.account && app.account.phone) || "",
    location: s ? s.location || "" : "",
    city: s ? s.city || "" : (app.area && app.area.city) || "",
    delivery: s && s.delivery ? { ...s.delivery } : { pickup: true },
    park: s ? s.park || "" : "",
    driverName: s && s.driver ? s.driver.name || "" : "",
    driverPhone: s && s.driver ? s.driver.phone || "" : "",
    about: s ? s.about || "" : "",
    avatar: s ? goodImage(s.avatar) : "",
    cover: s ? goodImage(s.cover) : "",
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const avRef = useRef(null);
  const cvRef = useRef(null);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const pick = (key, max, q) => async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const d = await shrinkImage(file, max, q);
      setF((p) => ({ ...p, [key]: d }));
      setErr("");
    } catch (x) {
      setErr("That file could not be read as a picture.");
    }
  };

  const save = async () => {
    if (!f.name.trim()) return setErr("Enter your shop name.");
    if (!f.category) return setErr("Choose a category.");
    if (!validPhone(f.phone)) return setErr("Enter a valid phone number, for example 07012345678.");
    if (f.delivery.waybill && f.driverPhone.trim() && !validPhone(f.driverPhone)) return setErr("Enter a valid phone number for the park driver, or leave it empty.");
    if (f.avatar.length + f.cover.length > MAX_DOC_CHARS) return setErr("The two pictures are too large together. Remove one or pick smaller pictures.");
    setErr("");
    setBusy(true);
    try {
      const id = await app.saveShop({
        name: f.name.trim(), category: f.category, phone: f.phone.trim(), location: f.location.trim(), about: f.about.trim(), avatar: f.avatar, cover: f.cover,
        city: f.city, delivery: f.delivery, park: f.delivery.waybill ? f.park.trim() : "",
        driver: f.delivery.waybill ? { name: f.driverName.trim(), phone: f.driverPhone.trim() } : { name: "", phone: "" },
      });
      app.closeSheet();
      app.toast(s ? "Shop saved" : "Your shop is open");
      if (then) then(id);
    } catch (x) {
      setBusy(false);
      setErr(x && x.code === "invalid_argument" ? "Your access lets you browse but not edit. Ask the owner for contributor access." : "That did not save. Check your connection and try again.");
    }
  };

  const del = async () => {
    if (!sure) return setSure(true);
    setBusy(true);
    try {
      await app.deleteShop();
      app.closeSheet();
      app.toast("Shop deleted");
      if (then) then(null);
    } catch (x) {
      setBusy(false);
      setErr("Could not delete the shop. Try again.");
    }
  };

  return (
    <Sheet title={s ? "Edit shop" : "Create your shop"} onClose={app.closeSheet}>
      {first && !s && <p className="note">Open your shop once, then post up to {MAX_PRODUCTS} products. Buyers see this page when they tap your name.</p>}
      {!app.shared && <p className="note warn">Sharing is off in this view, so your shop stays in this browser.</p>}

      <div className="f">Shop background</div>
      <button type="button" className="cover-pick" onClick={() => cvRef.current.click()} aria-label="Choose a background picture">
        {f.cover ? <img src={f.cover} alt="" /> : <span><Icon name="camera" />Add a background picture of your shop</span>}
      </button>
      <input ref={cvRef} type="file" accept="image/*" hidden onChange={pick("cover", 800, 0.55)} />
      {f.cover && <button type="button" className="linkbtn" onClick={() => setF((p) => ({ ...p, cover: "" }))}>Remove background</button>}

      <div className="av-edit">
        <span className="av big" style={{ width: 84, height: 84, fontSize: 28 }}>{f.avatar ? <img src={f.avatar} alt="" /> : initials(f.name || "ME")}</span>
        <div className="av-btns">
          <button type="button" className="btn" onClick={() => avRef.current.click()}><Icon name="camera" />Profile picture</button>
          {f.avatar && <button type="button" className="linkbtn" onClick={() => setF((p) => ({ ...p, avatar: "" }))}>Remove</button>}
        </div>
      </div>
      <input ref={avRef} type="file" accept="image/*" hidden onChange={pick("avatar", 240, 0.72)} />

      <div className="f" id="shop-cat-l">Category</div>
      <div className="chips" role="group" aria-labelledby="shop-cat-l">
        {CATS.map((c) => (
          <button key={c.id} type="button" className="chip" aria-pressed={f.category === c.id} onClick={() => setF((p) => ({ ...p, category: c.id }))}>{c.label}</button>
        ))}
      </div>

      <label className="f" htmlFor="sh-name">Shop name</label>
      <input className="in" id="sh-name" maxLength={60} autoComplete="off" placeholder="e.g. Dayo Gadgets" value={f.name} onChange={set("name")} />
      <label className="f" htmlFor="sh-phone">Phone / WhatsApp number</label>
      <input className="in" id="sh-phone" type="tel" inputMode="tel" maxLength={20} placeholder="07012345678" value={f.phone} onChange={set("phone")} />
      <label className="f" htmlFor="sh-loc">Location <small>(optional)</small></label>
      <input className="in" id="sh-loc" maxLength={80} autoComplete="off" placeholder="e.g. Opposite school gate" value={f.location} onChange={set("location")} />
      <label className="f" htmlFor="sh-city">City</label>
      <select className="in" id="sh-city" value={f.city} onChange={set("city")}>
        <option value="">Choose your city</option>
        {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
      <div className="f" id="sh-del-l">How buyers get it</div>
      <div className="chips" role="group" aria-labelledby="sh-del-l">
        {DELIVERY.map((d) => (
          <button key={d.id} type="button" className="chip" aria-pressed={!!f.delivery[d.id]} onClick={() => setF((p) => ({ ...p, delivery: { ...p.delivery, [d.id]: !p.delivery[d.id] } }))}>{d.label}</button>
        ))}
      </div>
      {f.delivery.waybill && (
        <div className="way-box">
          <label className="f" htmlFor="sh-park">Park / terminal</label>
          <input className="in" id="sh-park" maxLength={60} autoComplete="off" placeholder="e.g. Jibowu Park, Lagos" value={f.park} onChange={set("park")} />
          <label className="f" htmlFor="sh-driver">Park driver <small>(name)</small></label>
          <input className="in" id="sh-driver" maxLength={40} autoComplete="off" placeholder="e.g. Mr Sunday" value={f.driverName} onChange={set("driverName")} />
          <label className="f" htmlFor="sh-driver-phone">Driver number</label>
          <input className="in" id="sh-driver-phone" type="tel" inputMode="tel" maxLength={20} placeholder="08012345678" value={f.driverPhone} onChange={set("driverPhone")} />
        </div>
      )}
      <label className="f" htmlFor="sh-about">About your shop <small>(optional)</small></label>
      <textarea className="in" id="sh-about" maxLength={300} placeholder="What do you sell? Why should buyers trust you?" value={f.about} onChange={set("about")} />

      <Err>{err}</Err>
      <button className="go" onClick={save} disabled={busy}>{busy ? "Saving" : s ? "Save shop" : "Open my shop"}</button>
      {s && <button className="ghost" onClick={del} disabled={busy}>{sure ? "Tap again to delete the shop, its products and reviews" : "Delete shop"}</button>}
    </Sheet>
  );
}

/* ---------- picture from chat ---------- */
function PhotoSheet({ src }) {
  const app = useApp();
  return (
    <Sheet title="Picture" onClose={app.closeSheet} center>
      <div className="lb-main"><img src={src} alt="Picture from chat" /></div>
    </Sheet>
  );
}

/* ---------- NearBuy: set my area ---------- */
function AreaSheet() {
  const app = useApp();
  const [city, setCity] = useState((app.area && app.area.city) || "");
  const [area, setAreaTxt] = useState((app.area && app.area.area) || "");
  const [err, setErr] = useState("");
  const save = () => {
    if (!city) return setErr("Choose your city.");
    app.setArea({ city, area: area.trim() });
    app.closeSheet();
    app.toast("NearBuy area saved");
  };
  return (
    <Sheet title="Your area" onClose={app.closeSheet}>
      <p className="note">NearBuy shows vendors closest to you first. We use the city and area you type. Your location is never tracked.</p>
      <label className="f" htmlFor="ar-city">City</label>
      <select className="in" id="ar-city" value={city} onChange={(e) => setCity(e.target.value)}>
        <option value="">Choose your city</option>
        {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
      <label className="f" htmlFor="ar-area">Area, campus or street <small>(optional)</small></label>
      <input className="in" id="ar-area" maxLength={60} autoComplete="off" placeholder="e.g. Yaba, UNILAG, Bodija" value={area} onChange={(e) => setAreaTxt(e.target.value)} />
      <Err>{err}</Err>
      <button className="go" onClick={save}>Save area</button>
      {app.area && app.area.city && <button className="ghost" onClick={() => { app.setArea(null); app.closeSheet(); }}>Clear area</button>}
    </Sheet>
  );
}

/* ---------- Verified original vendor ---------- */
function VerifySheet() {
  const app = useApp();
  const s = app.myShop;
  const [busy, setBusy] = useState(false);
  if (!s) return <Sheet title="Get verified" onClose={app.closeSheet}><p className="note">Open your shop first, then come back to apply.</p></Sheet>;
  const checks = [
    ["Phone number added", validPhone(s.phone)],
    ["Profile picture added", !!goodImage(s.avatar)],
    ["Shop background added", !!goodImage(s.cover)],
    ["About section (20+ characters)", (s.about || "").length >= 20],
    ["City and location set", !!s.city && !!s.location],
    ["At least 3 products posted", (s.productCount || 0) >= 3],
  ];
  const ready = checks.every((c) => c[1]);
  const status = isVerified(s) ? "approved" : s.verifyStatus;
  const send = async () => {
    setBusy(true);
    try { await app.requestVerify(s.id); app.closeSheet(); app.toast("Sent for review"); } catch (e) { setBusy(false); app.toast("Could not send. Try again."); }
  };
  return (
    <Sheet title="Get verified" onClose={app.closeSheet}>
      <div className="vhero"><VerifiedBadge size={44} /><p>The blue seal tells buyers you are an original vendor, not a reseller or a scammer.</p></div>
      {status === "approved" && <p className="note ok">You are verified. Your seal shows on your shop, in search and in chat.</p>}
      {status === "pending" && <p className="note">Under review. We will show your seal as soon as it is approved.</p>}
      {status === "rejected" && <p className="note warn">Your last request was not approved. Fix the items below and apply again.</p>}
      <ul className="checks">
        {checks.map(([t, ok]) => <li key={t} className={ok ? "ok" : ""}><Icon name={ok ? "check" : "x"} />{t}</li>)}
      </ul>
      {status !== "approved" && status !== "pending" && (
        <button className="go" onClick={send} disabled={!ready || busy}>{ready ? (busy ? "Sending" : "Apply for the seal") : "Finish the checklist first"}</button>
      )}
    </Sheet>
  );
}

/* ---------- add a product (now or scheduled) ---------- */
function ProductSheet({ mode }) {
  const app = useApp();
  const shop = app.myShop;
  const [f, setF] = useState({ name: "", price: "", desc: "", photos: [] });
  const [when, setWhen] = useState(mode === "later" ? "later" : "now");
  const [at, setAt] = useState(() => localInput(Date.now() + 3600000));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef(null);
  const used = (shop ? shop.productCount || 0 : 0) + app.scheduled.length;
  const bal = app.wallet.balance;

  const addPics = async (e) => {
    const all = Array.from(e.target.files || []);
    e.target.value = "";
    const room = MAX_PICS - f.photos.length;
    const take = all.slice(0, room);
    setErr(all.length > take.length ? `You can add up to ${MAX_PICS} pictures. The extra ones were skipped.` : "");
    const out = [];
    try {
      for (const x of take) out.push(await shrinkImage(x));
    } catch (x) {
      setErr("One of those files could not be read as a picture.");
    }
    setF((p) => ({ ...p, photos: [...p.photos, ...out].slice(0, MAX_PICS) }));
  };

  const submit = async () => {
    if (!f.name.trim()) return setErr("Enter the product name.");
    if (!f.photos.length) return setErr("Add at least one picture.");
    if (f.photos.reduce((n, p) => n + p.length, 0) > MAX_DOC_CHARS) return setErr("Those pictures are too large together. Remove one or pick smaller pictures.");
    const rawPrice = String(f.price).trim();
    const price = rawPrice === "" ? null : Math.round(Number(rawPrice));
    if (rawPrice !== "" && !(price >= 0 && price <= 1e9)) return setErr("Enter the price as a number, or leave it empty.");
    let when_ = 0;
    if (when === "later") {
      when_ = new Date(at).getTime();
      if (!when_ || when_ < Date.now() + 30000) return setErr("Pick a date and time in the future.");
      if (used >= MAX_PRODUCTS) return setErr(`Your shop already has ${MAX_PRODUCTS} products, counting scheduled ones. Remove one first.`);
    } else if (shop && (shop.productCount || 0) >= MAX_PRODUCTS) {
      return setErr(`Your shop already has ${MAX_PRODUCTS} products. Remove one first.`);
    }
    setErr("");
    setBusy(true);
    const rec = { name: f.name.trim().slice(0, 80), price, desc: f.desc.trim().slice(0, 300), photos: f.photos.slice(0, MAX_PICS), ownerId: app.me.id };
    try {
      if (when === "later") {
        await app.scheduleProduct(rec, when_);
        app.closeSheet();
        app.toast("Scheduled for " + fmtWhen(when_));
        app.go({ name: "schedule" });
      } else {
        await app.chargeThenPost(shop.id, { ...rec, createdAt: Date.now() });
        app.closeSheet();
        app.toast("Product posted");
        app.go({ name: "vendor", vid: shop.id }, true);
      }
    } catch (x) {
      setBusy(false);
      const c = x && x.code;
      setErr(
        c === "no_credit" ? `You need at least ${money(POST_COST)} in post credit. Add credit, then try again.`
        : c === "limit" ? `Your shop already has ${MAX_PRODUCTS} products. Remove one first.`
        : c === "invalid_argument" ? "Your access lets you browse but not post. Ask the owner for contributor access."
        : c === "quota_exceeded" ? "Swft is full right now. Try again later."
        : "Your post did not go through. Check your connection and try again."
      );
    }
  };

  if (!shop) return null;
  return (
    <Sheet title={when === "later" ? "Schedule a product" : "Add a product"} onClose={app.closeSheet}>
      <p className="note">Posting to <b>{shop.name}</b>. {used} of {MAX_PRODUCTS} products used.</p>
      {!app.shared && <p className="note warn">Sharing is off in this view, so your post stays in this browser.</p>}
      {app.me.canWrite === false && <p className="note warn">You can browse Swft but not post. Ask the owner for contributor access.</p>}

      <label className="f" htmlFor="pd-name">Product name</label>
      <input className="in" id="pd-name" maxLength={80} autoComplete="off" placeholder="e.g. iPhone 13, 128GB" value={f.name} onChange={(e) => setF((p) => ({ ...p, name: e.target.value }))} />
      <label className="f" htmlFor="pd-price">Price in naira <small>(optional)</small></label>
      <input className="in" id="pd-price" type="number" inputMode="numeric" min="0" placeholder="e.g. 450000" value={f.price} onChange={(e) => setF((p) => ({ ...p, price: e.target.value }))} />

      <label className="f" htmlFor="pd-desc">Description <small>(optional)</small></label>
      <textarea className="in" id="pd-desc" maxLength={300} placeholder="Condition, size, colour, what is in the box, delivery…" value={f.desc} onChange={(e) => setF((p) => ({ ...p, desc: e.target.value }))} />
      <p className="hint">{f.desc.length}/300</p>

      <div className="f">Pictures <small>({f.photos.length} of {MAX_PICS})</small></div>
      <div className="shots">
        {f.photos.map((p, i) => (
          <div className="shot" key={i}>
            <img src={p} alt={`Picture ${i + 1}`} />
            <button type="button" aria-label={`Remove picture ${i + 1}`} onClick={() => setF((q) => ({ ...q, photos: q.photos.filter((_, j) => j !== i) }))}>&times;</button>
          </div>
        ))}
        {f.photos.length < MAX_PICS && (
          <button type="button" className="add" id="add-pic" onClick={() => file.current.click()}>
            <span><Icon name="plus" />Add picture</span>
          </button>
        )}
      </div>
      <input ref={file} id="pd-file" type="file" accept="image/*" multiple hidden onChange={addPics} />

      <div className="f" id="when-l">When</div>
      <div className="seg two" role="group" aria-labelledby="when-l">
        <button type="button" aria-pressed={when === "now"} onClick={() => setWhen("now")}>Post now</button>
        <button type="button" aria-pressed={when === "later"} onClick={() => setWhen("later")}>Schedule</button>
      </div>
      {when === "later" && (
        <>
          <label className="f" htmlFor="pd-at">Go live on</label>
          <input className="in" id="pd-at" type="datetime-local" min={localInput(Date.now() + 60000)} value={at} onChange={(e) => setAt(e.target.value)} />
        </>
      )}

      <p className={"note" + (bal < POST_COST ? " warn" : "")}>
        {when === "later" ? `${money(POST_COST)} is taken from your credit when the product goes live.` : `This post costs ${money(POST_COST)}.`} Balance: <b>{money(bal)}</b>.
        {bal < POST_COST && <> <button type="button" className="btn" onClick={() => app.openSheet("topup")}>Add credit</button></>}
      </p>
      <Err>{err}</Err>
      <button className="go" onClick={submit} disabled={busy || app.me.canWrite === false}>
        {busy ? "Posting" : when === "later" ? "Schedule post" : `Post now · ${money(POST_COST)}`}
      </button>
    </Sheet>
  );
}

/* ---------- post credit ---------- */
/* ---------- password ---------- */
function PasswordSheet() {
  const app = useApp();
  const has = !!app.priv.pw;
  const [cur, setCur] = useState("");
  const [n1, setN1] = useState("");
  const [n2, setN2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (remove) => {
    setBusy(true);
    try {
      if (has && !(cur && (await app.checkPw(cur)))) {
        setBusy(false);
        return setErr(cur ? "Your current password is not right." : "Enter your current password.");
      }
      if (remove) {
        await app.removePw();
        app.toast("Password removed");
      } else {
        if (n1.length < 6) { setBusy(false); return setErr("Use at least 6 characters."); }
        if (n1 !== n2) { setBusy(false); return setErr("The two new passwords do not match."); }
        await app.setPw(n1);
        app.toast(has ? "Password changed" : "Password added");
      }
      app.closeSheet();
    } catch (x) {
      setBusy(false);
      setErr("Could not set a password in this browser.");
    }
  };
  if (!hasCrypto()) {
    return (
      <Sheet title="Password" onClose={app.closeSheet}>
        <p className="note">Passwords are not supported in this browser.</p>
      </Sheet>
    );
  }
  const onKey = (e) => e.key === "Enter" && run(false);
  return (
    <Sheet title={has ? "Change password" : "Add password"} onClose={app.closeSheet}>
      <p className="note">This password locks editing your shop and removing your products on Swft. It does not replace {app.shared ? "your Claude sign-in" : "your account password"}, and it cannot be recovered if you forget it.</p>
      {has && (<><label className="f" htmlFor="pw-cur">Current password</label><input className="in" id="pw-cur" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} onKeyDown={onKey} /></>)}
      <label className="f" htmlFor="pw-new">New password <small>(at least 6 characters)</small></label>
      <input className="in" id="pw-new" type="password" autoComplete="new-password" value={n1} onChange={(e) => setN1(e.target.value)} onKeyDown={onKey} />
      <label className="f" htmlFor="pw-new2">Confirm new password</label>
      <input className="in" id="pw-new2" type="password" autoComplete="new-password" value={n2} onChange={(e) => setN2(e.target.value)} onKeyDown={onKey} />
      <Err>{err}</Err>
      <button className="go" onClick={() => run(false)} disabled={busy}>{has ? "Change password" : "Add password"}</button>
      {has && <button className="ghost" onClick={() => run(true)} disabled={busy}>Remove password</button>}
    </Sheet>
  );
}

function UnlockSheet({ cb }) {
  const app = useApp();
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const run = async () => {
    if (!pw) return setErr("Enter your password.");
    try {
      if (!(await app.checkPw(pw))) return setErr("That password is not right.");
      app.unlock();
      app.closeSheet();
      if (cb) cb();
    } catch (x) {
      setErr("Could not check the password in this browser.");
    }
  };
  return (
    <Sheet title="Enter password" onClose={app.closeSheet}>
      <p className="note">Enter your Swft password to continue.</p>
      <label className="f" htmlFor="un-pw">Password</label>
      <input className="in" id="un-pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === "Enter" && run()} />
      <Err>{err}</Err>
      <button className="go" onClick={run}>Unlock</button>
    </Sheet>
  );
}

function CallSheet({ phone, name }) {
  const app = useApp();
  return (
    <Sheet title={name ? "Call " + name : "Call vendor"} onClose={app.closeSheet} center>
      <p className="call-num">{phone}</p>
      <a className="go call-go" href={"tel:" + digits(phone)} onClick={() => setTimeout(app.closeSheet, 400)}>Open phone dialer</a>
      <div className="call-row"><CopyNumber phone={phone} /></div>
      <p className="hint-c">If your phone does not open the dialer, copy the number and dial it yourself.</p>
    </Sheet>
  );
}

export function SheetHost() {
  const { sheet } = useApp();
  if (!sheet) return null;
  const p = sheet.props || {};
  switch (sheet.type) {
    case "shop": return <ShopSheet first={p.first} then={p.then} />;
    case "product": return <ProductSheet mode={p.mode} />;
    case "topup": return <PaySheet />;
    case "pw": return <PasswordSheet />;
    case "unlock": return <UnlockSheet cb={p.cb} />;
    case "share": return <ShareSheet v={p.v} />;
    case "bell": return <BellSheet />;
    case "area": return <AreaSheet />;
    case "photo": return <PhotoSheet src={p.src} />;
    case "verify": return <VerifySheet />;
    case "call": return <CallSheet phone={p.phone} name={p.name} />;
    default: return null;
  }
}
