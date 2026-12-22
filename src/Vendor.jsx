import { useEffect, useState } from "react";
import { productCard, CAT, isVerified, nearTier, NEAR_LABEL, MAX_PRODUCTS, REVIEWS_SHOWN, fmtDay, goodImage, goodPhotos, money, plural } from "./util.js";
import { useApp, useVendorData } from "./store.jsx";
import { Avatar, BackButton, CallButtons, CatIcon, CopyNumber, Empty, Icon, Sheet, ShareButton, ShopTags, StarPicker, Stars, VerifiedBadge } from "./ui.jsx";

/* ---------- products ---------- */
function LikeButton({ liked, count, onClick, big }) {
  return (
    <button className={"like" + (liked ? " on" : "") + (big ? " big" : "")} onClick={onClick} aria-pressed={liked} aria-label={liked ? "Unlike this product" : "Like this product"}>
      <Icon name="heart" />
      <span>{count}</span>
    </button>
  );
}

function ProductCard({ p, count, liked, onOpen, onLike, canRemove, onRemove, onBuy }) {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return undefined;
    const t = setTimeout(() => setSure(false), 3500);
    return () => clearTimeout(t);
  }, [sure]);
  const pics = goodPhotos(p.photos);
  const pic = pics[0];
  return (
    <li className="prod">
      <button className="prod-img" onClick={onOpen} aria-label={`View ${p.name}`}>
        {pic ? <img src={pic} alt={p.name} loading="lazy" /> : <span className="noimg">No picture</span>}
        {pics.length > 1 && <span className="multi">{pics.length} pictures</span>}
      </button>
      <div className="prod-body">
        <h4>{p.name}</h4>
        {p.price != null && p.price !== "" && <p className="price">{money(p.price)}</p>}
        {p.desc ? <p className="prod-desc">{p.desc}</p> : null}
        {onBuy && <button type="button" className="buy" onClick={onBuy}><Icon name="msg" />Chat to buy</button>}
        <div className="prod-act">
          <LikeButton liked={liked} count={count} onClick={onLike} />
          {canRemove && (
            <button className={"rm" + (sure ? " sure" : "")} onClick={() => (sure ? onRemove() : setSure(true))}>
              {sure ? "Tap again to remove" : "Remove"}
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

function Lightbox({ products, index, setIndex, likeInfo, onLike, onClose, onBuy }) {
  const p = products[index];
  const [shot, setShot] = useState(0);
  useEffect(() => setShot(0), [index]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowRight" && index < products.length - 1) setIndex(index + 1);
      if (e.key === "ArrowLeft" && index > 0) setIndex(index - 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [index, products.length, setIndex]);
  if (!p) return null;
  const pics = goodPhotos(p.photos);
  const { count, liked } = likeInfo(p.id);
  return (
    <Sheet title={p.name} onClose={onClose} center>
      <div className="lb-main">
        {pics.length ? <img src={pics[Math.min(shot, pics.length - 1)]} alt={p.name} /> : <span className="noimg">No picture</span>}
      </div>
      {pics.length > 1 && (
        <div className="lb-thumbs">
          {pics.map((s, i) => (
            <button key={i} className={i === shot ? "on" : ""} onClick={() => setShot(i)} aria-label={`Picture ${i + 1}`}>
              <img src={s} alt="" />
            </button>
          ))}
        </div>
      )}
      {p.desc ? <p className="lb-desc">{p.desc}</p> : null}
      {onBuy && <button type="button" className="go buy-go" onClick={() => onBuy(p)}><Icon name="msg" />Chat to buy</button>}
      <div className="lb-row">
        <div>
          {p.price != null && p.price !== "" && <p className="price big">{money(p.price)}</p>}
          <p className="lb-count">{index + 1} of {products.length}</p>
        </div>
        <LikeButton liked={liked} count={count} onClick={() => onLike(p.id, liked)} big />
      </div>
      {products.length > 1 && (
        <div className="lb-nav">
          <button className="btn" disabled={index === 0} onClick={() => setIndex(index - 1)}><Icon name="back" />Previous</button>
          <button className="btn" disabled={index === products.length - 1} onClick={() => setIndex(index + 1)}>Next<Icon name="chev" /></button>
        </div>
      )}
    </Sheet>
  );
}

/* ---------- reviews ---------- */
function Reviews({ vendor, reviews, ready, isOwner, canManage }) {
  const app = useApp();
  const mine = reviews.find((r) => r.id === app.me.id);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [name, setName] = useState(() => {
    try { return localStorage.getItem("swft-reviewer") || ""; } catch (e) { return ""; }
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const mineKey = mine ? mine.createdAt : 0;
  useEffect(() => {
    if (mine) {
      setRating(mine.rating || 0);
      setText(mine.text || "");
      if (mine.name) setName(mine.name);
    }
  }, [mineKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const n = reviews.length;
  const avg = n ? reviews.reduce((a, r) => a + (Number(r.rating) || 0), 0) / n : 0;
  const dist = [5, 4, 3, 2, 1].map((s) => reviews.filter((r) => Number(r.rating) === s).length);
  const shown = reviews.slice(0, REVIEWS_SHOWN);
  const canReview = app.me.id && app.me.canWrite !== false && !isOwner;

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) return setErr("Tap a star to rate this vendor.");
    setErr("");
    setBusy(true);
    const nm = (name.trim() || (app.myShop && app.myShop.name) || "Buyer").slice(0, 40);
    try {
      try { localStorage.setItem("swft-reviewer", nm); } catch (x) { /* ignore */ }
      await app.submitReview(vendor.id, { rating, text: text.trim().slice(0, 300), name: nm });
      app.toast(mine ? "Review updated" : "Thanks for your review");
    } catch (x) {
      setErr("Your review did not go through. Check your connection and try again.");
    }
    setBusy(false);
  };

  return (
    <section className="reviews" id="reviews" aria-labelledby="rv-h">
      <div className="sec-h">
        <h3 id="rv-h">Reviews</h3>
        <span>{n ? plural(n, "review") : ""}</span>
      </div>

      {n > 0 && (
        <div className="rv-sum">
          <div className="rv-big">
            <b>{avg.toFixed(1)}</b>
            <Stars value={avg} />
            <span>{plural(n, "review")}</span>
          </div>
          <ul className="rv-bars" aria-label="Rating breakdown">
            {[5, 4, 3, 2, 1].map((s, i) => (
              <li key={s}>
                <span>{s}</span>
                <span className="rv-bar"><span style={{ width: `${n ? (dist[i] / n) * 100 : 0}%` }} /></span>
                <span className="c">{dist[i]}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {isOwner ? (
        <p className="note">You cannot review your own shop. Buyers will see their reviews here.</p>
      ) : canReview ? (
        <form className="rv-form" onSubmit={submit}>
          <h4>{mine ? "Update your review" : "Rate this vendor"}</h4>
          <StarPicker value={rating} onChange={setRating} />
          <label className="f" htmlFor="rv-name">Your name</label>
          <input className="in" id="rv-name" maxLength={40} autoComplete="off" placeholder="e.g. Ada" value={name} onChange={(e) => setName(e.target.value)} />
          <label className="f" htmlFor="rv-text">Comment <small>(optional)</small></label>
          <textarea className="in" id="rv-text" maxLength={300} placeholder="Was the item original? Was the vendor easy to reach?" value={text} onChange={(e) => setText(e.target.value)} />
          <p className="hint">{text.length}/300</p>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="go" type="submit" disabled={busy}>{busy ? "Posting" : mine ? "Update review" : "Post review"}</button>
        </form>
      ) : (
        <p className="note">Reviews are open to signed-in buyers with contributor access to Swft.</p>
      )}

      {!ready ? null : shown.length ? (
        <ul className="rv-list">
          {shown.map((r) => (
            <li key={r.id} className="rv">
              <div className="rv-top">
                <Avatar name={r.name} size={36} />
                <div>
                  <b>{r.name || "Buyer"}{r.id === app.me.id ? " (you)" : ""}</b>
                  <span className="rv-date">{fmtDay(r.createdAt)}</span>
                </div>
                <Stars value={r.rating} />
              </div>
              {r.text && <p>{r.text}</p>}
              {(r.id === app.me.id || canManage) && (
                <button className="rm" onClick={() => app.deleteReview(vendor.id, r.id).then(() => app.toast("Review removed"))}>
                  Remove review
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No reviews yet">Bought from this vendor? Be the first to leave a rating.</Empty>
      )}
      {n > REVIEWS_SHOWN && <p className="count">Showing the {REVIEWS_SHOWN} newest of {n} reviews</p>}
    </section>
  );
}

/* ---------- shop page ---------- */
export function VendorScreen({ view, nav }) {
  const app = useApp();
  const v = app.vendors.find((x) => x.id === view.vid);
  const data = useVendorData(view.vid);
  const [open, setOpen] = useState(-1);

  if (!v) {
    return (
      <>
        <BackButton onClick={nav.back} />
        {app.loaded ? <Empty title="This shop is not available">It may have been removed by its owner.</Empty> : null}
      </>
    );
  }
  const isOwner = app.isMine(v);
  const canManage = isOwner || app.me.canEdit;
  const canBuy = !isOwner;
  const buy = async (p) => {
    if (!app.me.id || app.me.canWrite === false) return app.toast("Chat needs contributor access to Swft");
    let card;
    try { card = await productCard(p, v); } catch (e) { card = { id: p.id, vid: v.id, shop: v.name, name: p.name, price: p.price != null && p.price !== "" ? Number(p.price) : null, photo: "" }; }
    app.nav.go({ name: "chat", peer: { id: v.ownerId || "shop-" + v.id, name: v.name }, role: "buyer", product: card });
  };
  const cat = CAT[v.category];
  const cover = goodImage(v.cover);
  const { products, likes, reviews } = data;
  const n = reviews.length;
  const avg = n ? reviews.reduce((a, r) => a + (Number(r.rating) || 0), 0) / n : 0;
  const canLike = !!app.me.id && app.me.canWrite !== false;

  const likeInfo = (pid) => ({
    count: likes.filter((l) => l.productId === pid).length,
    liked: !!app.me.id && likes.some((l) => l.id === pid + "_" + app.me.id),
  });
  const onLike = (pid, liked) => {
    if (!canLike) return app.toast("Likes need contributor access to Swft");
    app.toggleLike(v.id, pid, liked).catch(() => app.toast("Could not save your like"));
  };
  const remove = (p) =>
    app.guard(() =>
      app.removeProduct(v.id, p.id, likes.map((l) => l.id)).then(() => {
        app.toast("Product removed");
        setOpen(-1);
      }, () => app.toast("Could not remove that product"))
    );

  return (
    <>
      <BackButton onClick={nav.back} />
      <div className="cover">
        <ShareButton v={v} className="on-cover" />
        {cover ? <img src={cover} alt="" /> : <span className="cover-ph" aria-hidden="true"><CatIcon id={v.category} /></span>}
      </div>
      <header className="shop-head">
        <Avatar src={v.avatar} name={v.name} size={92} className="shop-av" />
        <div className="shop-id">
          <h2>{v.name}{isVerified(v) && <VerifiedBadge size={22} />}</h2>
          <p className="shop-meta">
            {cat && <span className="badge">{cat.label}</span>}
            {(v.location || v.city) && <span className="loc"><Icon name="pin" />{[v.location, v.city].filter(Boolean).join(", ")}</span>}
          </p>
          <ShopTags v={v} tier={nearTier(v, app.area)} />
          <a className="rate-link" href="#reviews" onClick={(e) => { e.preventDefault(); const el = document.getElementById("reviews"); if (el) el.scrollIntoView({ behavior: "smooth" }); }}>
            {n ? (<><Stars value={avg} /><b>{avg.toFixed(1)}</b><span>({n})</span></>) : <span>No reviews yet</span>}
          </a>
        </div>
      </header>

      {!isOwner && (
        <div className="follow-row">
        <button
          className={"follow" + (app.isFollowing(v.id) ? " on" : "")}
          aria-pressed={app.isFollowing(v.id)}
          onClick={() => {
            if (!app.me.id) return app.toast("Sign in to follow shops");
            const on = app.isFollowing(v.id);
            app.toggleFollow(v.id, on).then(() => app.toast(on ? "Unfollowed " + v.name : "Following " + v.name + ". Their new posts show in Status."), () => app.toast("Could not update your follow"));
          }}
        >
          <Icon name={app.isFollowing(v.id) ? "check" : "plus"} />{app.isFollowing(v.id) ? "Following" : "Follow"}
        </button>
        </div>
      )}
      <div className="shop-actions">
        <span className="num">{v.phone}</span>
        <CopyNumber phone={v.phone} />
        <CallButtons phone={v.phone} chatVid={v.id} />
      </div>

      {isOwner && (
        <div className="owner-bar">
          <button className="btn" onClick={() => app.guard(() => app.openSheet("shop", {}))}><Icon name="edit" />Edit shop</button>
          <button className="btn call" onClick={() => app.openSheet("product", {})}><Icon name="plus" />Add product</button>
          <button className="btn" onClick={() => app.openSheet("verify", {})}><Icon name="check" />{isVerified(v) ? "Verified" : v.verifyStatus === "pending" ? "Under review" : "Get verified"}</button>
        </div>
      )}

      {app.me.canEdit && !isOwner && (v.verifyStatus === "pending" || isVerified(v)) && (
        <div className="admin-bar">
          <span><b>Admin</b> {isVerified(v) ? "This shop is verified." : "Verification requested."}</span>
          {isVerified(v) ? (
            <button className="btn" onClick={() => app.setVerified(v.id, false).then(() => app.toast("Seal removed"))}>Remove seal</button>
          ) : (
            <>
              <button className="btn call" onClick={() => app.setVerified(v.id, true).then(() => app.toast("Shop verified"))}>Approve</button>
              <button className="btn" onClick={() => app.setVerified(v.id, false).then(() => app.toast("Request declined"))}>Decline</button>
            </>
          )}
        </div>
      )}

      {(v.delivery && (v.delivery.pickup || v.delivery.hostel || v.delivery.waybill)) && (
        <section className="deliv" aria-labelledby="dl-h">
          <div className="sec-h"><h3 id="dl-h">Delivery</h3></div>
          <ul>
            {v.delivery.pickup && <li><Icon name="pin" /><span><b>Pickup</b>Collect from the shop{v.location ? ": " + v.location : ""}</span></li>}
            {v.delivery.hostel && <li><Icon name="home2" /><span><b>Hostel / area delivery</b>Delivered within {v.city || "the city"}</span></li>}
            {v.delivery.waybill && (
              <li className="way">
                <Icon name="truck" />
                <span>
                  <b>Waybill park driver</b>
                  Sent to any city through {v.park || "the park"}
                  {v.driver && (v.driver.name || v.driver.phone) && <em>Driver: {v.driver.name || "Park driver"}{v.driver.phone ? " · " + v.driver.phone : ""}</em>}
                </span>
                {v.driver && v.driver.phone && <button className="btn" onClick={() => app.openSheet("call", { phone: v.driver.phone, name: v.driver.name || "park driver" })}><Icon name="phone" />Call driver</button>}
              </li>
            )}
          </ul>
        </section>
      )}

      <section className="about" aria-labelledby="ab-h">
        <div className="sec-h"><h3 id="ab-h">About this shop</h3></div>
        {v.about ? <p>{v.about}</p> : <p className="dim">{isOwner ? "Add a short description so buyers know what to expect." : "This vendor has not added a description yet."}</p>}
      </section>

      <section aria-labelledby="pr-h">
        <div className="sec-h">
          <h3 id="pr-h">Products</h3>
          <span>{products.length} of {MAX_PRODUCTS}</span>
        </div>
        {!data.ready ? null : products.length ? (
          <ul className="prods">
            {products.slice(0, MAX_PRODUCTS).map((p, i) => {
              const li = likeInfo(p.id);
              return <ProductCard key={p.id} p={p} count={li.count} liked={li.liked} onOpen={() => setOpen(i)} onLike={() => onLike(p.id, li.liked)} canRemove={canManage} onRemove={() => remove(p)} onBuy={canBuy ? () => buy(p) : null} />;
            })}
          </ul>
        ) : (
          <Empty title="No products yet">{isOwner ? "Tap Add product to post your first one." : "This vendor has not posted products yet. You can still call or WhatsApp."}</Empty>
        )}
      </section>

      <Reviews vendor={v} reviews={reviews} ready={data.ready} isOwner={isOwner} canManage={canManage} />

      {open >= 0 && <Lightbox products={products.slice(0, MAX_PRODUCTS)} index={open} setIndex={setOpen} likeInfo={likeInfo} onLike={onLike} onClose={() => setOpen(-1)} onBuy={canBuy ? buy : null} />}
    </>
  );
}
