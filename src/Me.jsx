import { useEffect, useState } from "react";
import { CAT, MAX_PRODUCTS, POST_COST, TERMS, fmtDay, fmtWhen, goodPhotos, money, plural } from "./util.js";
import { useApp, useVendorData } from "./store.jsx";
import { Avatar, Empty, Icon } from "./ui.jsx";

function Row({ icon, label, meta, onClick, expanded }) {
  return (
    <button className="row" onClick={onClick} aria-expanded={expanded}>
      <Icon name={icon} className="ri" />
      <span className="rl">{label}{meta !== undefined && meta !== "" && <span className="rm2"> {meta}</span>}</span>
      <Icon name="chev" className="chev" />
    </button>
  );
}

function MiniProduct({ p, likes, onRemove }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return undefined;
    const t = setTimeout(() => setSure(false), 3500);
    return () => clearTimeout(t);
  }, [sure]);
  const pic = goodPhotos(p.photos)[0];
  return (
    <li className="mini">
      <span className="mini-img">{pic ? <img src={pic} alt="" /> : null}</span>
      <span className="mini-t">
        <b>{p.name}</b>
        <small>{p.price != null && p.price !== "" ? money(p.price) + " · " : ""}{plural(likes, "like")}</small>
      </span>
      <button className={"rm" + (sure ? " sure" : "")} onClick={() => (sure ? onRemove() : setSure(true))}>{sure ? "Tap again" : "Remove"}</button>
    </li>
  );
}

export function ProfileScreen() {
  const app = useApp();
  const shop = app.myShop;
  const data = useVendorData(shop ? shop.id : null);
  const [open, setOpen] = useState({ posts: true, tx: false, about: false, terms: false });
  const toggle = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const ids = new Set(data.products.map((p) => p.id));
  const likeTotal = data.likes.filter((l) => ids.has(l.productId)).length;
  const n = data.reviews.length;
  const avg = n ? data.reviews.reduce((a, r) => a + (Number(r.rating) || 0), 0) / n : 0;
  const left = Math.floor(app.wallet.balance / POST_COST);
  const hasPw = !!app.priv.pw;
  const likesFor = (pid) => data.likes.filter((l) => l.productId === pid).length;
  const first = shop && shop.createdAt ? fmtDay(shop.createdAt) : "";

  return (
    <>
      <section className="pf-head">
        {shop ? (
          <button className="pf-av" onClick={() => app.nav.go({ name: "vendor", vid: shop.id })} aria-label="Open my shop page">
            <Avatar src={shop.avatar} name={shop.name} size={104} />
          </button>
        ) : (
          <Avatar name={(app.account && app.account.name) || "ME"} size={104} />
        )}
        <h2 className="pf-name">{shop ? shop.name : (app.account && app.account.name) || "Your name"}</h2>
        <p className="pf-sub">{shop ? [CAT[shop.category] && CAT[shop.category].label, shop.location].filter(Boolean).join(" · ") : "You have not opened a shop yet"}</p>
        {first && <p className="pf-since">Selling since {first}</p>}
        {!shop && <button className="btn call" onClick={() => app.openSheet("shop", { first: true })}><Icon name="store" />Create your shop</button>}
      </section>

      {shop && (
        <div className="stats">
          <div className="stat"><b>{data.products.length}</b><span>Products</span></div>
          <div className="stat"><b>{likeTotal}</b><span>Likes</span></div>
          <div className="stat"><b>{n ? avg.toFixed(1) : "–"}</b><span>{n ? plural(n, "review") : "No reviews"}</span></div>
        </div>
      )}

      <div className="wallet">
        <div>
          <small>Post credit</small>
          <b>{money(app.wallet.balance)}</b>
          <span>{money(POST_COST)} per post &middot; {plural(left, "post")} left</span>
        </div>
        <button className="btn" onClick={() => app.openSheet("topup")}>Add credit</button>
      </div>

      <div className="menu">
        {shop && <Row icon="store" label="My shop page" meta="" onClick={() => app.nav.go({ name: "vendor", vid: shop.id })} />}
        <Row icon="list" label="My products" meta={shop ? `${data.products.length} of ${MAX_PRODUCTS}` : ""} expanded={open.posts} onClick={() => toggle("posts")} />
        {open.posts && (
          <div className="panel">
            {!shop ? <p>Create your shop to start posting products.</p> : data.products.length ? (
              <ul className="minis">
                {data.products.map((p) => (
                  <MiniProduct key={p.id} p={p} likes={likesFor(p.id)} onRemove={() => app.guard(() => app.removeProduct(shop.id, p.id, data.likes.map((l) => l.id)).then(() => app.toast("Product removed"), () => app.toast("Could not remove that product")))} />
                ))}
              </ul>
            ) : <p>No products yet. Tap + to add your first one.</p>}
          </div>
        )}
        <Row icon="coin" label="Credit history" expanded={open.tx} onClick={() => toggle("tx")} />
        {open.tx && (
          <div className="panel">
            {app.wallet.txns.length ? app.wallet.txns.slice(0, 30).map((t, i) => {
              const a = Number(t.amount) || 0;
              return (
                <div className="tx" key={i}>
                  <div><b>{String(t.note || (a > 0 ? "Top up" : "Post")).slice(0, 60)}</b><small>{fmtWhen(t.at)}</small></div>
                  <span className={"amt" + (a > 0 ? " plus" : "")}>{a > 0 ? "+" : "-"}{money(Math.abs(a))}</span>
                </div>
              );
            }) : <p>No credit activity yet. Add credit to start posting.</p>}
          </div>
        )}
        <Row icon="pin" label="My area (NearBuy)" meta={app.area && app.area.city ? app.area.city : "Not set"} onClick={() => app.openSheet("area")} />
        {shop && <Row icon="check" label="Get verified" meta={shop.verified ? "Verified" : shop.verifyStatus === "pending" ? "Under review" : ""} onClick={() => app.openSheet("verify")} />}
        {shop && <Row icon="edit" label="Edit shop" onClick={() => app.guard(() => app.openSheet("shop", {}))} />}
        <Row icon="lock" label={hasPw ? "Change password" : "Add password"} meta={hasPw ? "On" : "Off"} onClick={() => app.openSheet("pw")} />
        <div>
          <div className="row static"><Icon name="moon" className="ri" /><span className="rl">Appearance</span></div>
          <div className="seg" role="group" aria-label="Appearance">
            {[["system", "System"], ["light", "Light"], ["dark", "Dark"]].map(([k, l]) => (
              <button key={k} type="button" aria-pressed={app.theme === k} onClick={() => app.setTheme(k)}>{l}</button>
            ))}
          </div>
        </div>
        <Row icon="info" label="About Swft" expanded={open.about} onClick={() => toggle("about")} />
        {open.about && (
          <div className="panel">
            <h4>Find original vendors</h4>
            <p>Swft is a simple platform where vendors open a shop and post their products, and people find original vendors. Pick a category or search, open a vendor to see their products and reviews, then call or WhatsApp them directly.</p>
            <h4>Simple for every vendor</h4>
            <p>Anyone with access can open a shop with a name, a number, a profile picture and a background picture, then post up to {MAX_PRODUCTS} products with up to three pictures each. Each product post uses a small amount of post credit. There are no middlemen.</p>
          </div>
        )}
        <Row icon="doc" label="Terms and conditions" expanded={open.terms} onClick={() => toggle("terms")} />
        {open.terms && (
          <div className="panel">
            {TERMS.map((t, i) => (<div key={t[0]}><h4>{i + 1}. {t[0]}</h4><p>{t[1]}</p></div>))}
            <p className="stamp">Last updated 21 November 2026</p>
          </div>
        )}
      </div>
      <button type="button" className="ghost logout" onClick={() => { app.signOut(); app.toast("Logged out"); }}><Icon name="logout" />Log out{app.account ? <small> · {app.account.email || app.account.name}</small> : null}</button>
      <p className="ver">Swft &middot; Version 8</p>
    </>
  );
}

const STATUS = {
  needs_credit: "Waiting for credit. Add credit, then it goes live.",
  limit: `Your shop has ${MAX_PRODUCTS} products. Remove one, then post this.`,
  no_shop: "Create your shop first.",
};

export function ScheduleScreen() {
  const app = useApp();
  const newOne = () => {
    if (!app.myShop) return app.openSheet("shop", { first: true, then: () => app.openSheet("product", { mode: "later" }) });
    app.openSheet("product", { mode: "later" });
  };
  return (
    <>
      <div className="ttl"><h2>Scheduled</h2></div>
      <button className="go" id="newsched" onClick={newOne}>New scheduled product</button>
      <p className="note">Scheduled products go live when Swft is open at that time. If it is closed, the product goes live the next time you open it. Each one costs {money(POST_COST)} when it goes live.</p>
      {app.scheduled.length ? app.scheduled.map((d) => {
        const pic = goodPhotos(d.photos)[0];
        const due = d.at <= Date.now();
        return (
          <article className="bill" key={d.id}>
            <div className="head">
              <span className="mini-img lg">{pic ? <img src={pic} alt="" /> : null}</span>
              <div className="who">
                <h3>{d.name}</h3>
                {d.price != null && d.price !== "" && <p className="where">{money(d.price)}</p>}
              </div>
            </div>
            <p className={"status" + (STATUS[d.status] ? " wait" : "")}>{STATUS[d.status] || (due ? "Going live now" : "Goes live " + fmtWhen(d.at))}</p>
            <div className="reach">
              <button className="btn call" onClick={() => app.publishSched(d, true)}>Post now</button>
              <button className="btn" onClick={() => app.cancelScheduled(d.id).then(() => app.toast("Scheduled post cancelled"))}>Cancel</button>
            </div>
          </article>
        );
      }) : <Empty title="Nothing scheduled">Plan a product for later and it goes live on its own.</Empty>}
    </>
  );
}
