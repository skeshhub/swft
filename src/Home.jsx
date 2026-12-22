import { useEffect, useRef, useState } from "react";
import { CATS, CAT, matches, plural, nearTier, sortNear, isVerified } from "./util.js";
import { useApp } from "./store.jsx";
import { Avatar, BackButton, CallButtons, CatIcon, CopyNumber, Empty, Icon, ShareButton, ShopTags, Stars, VerifiedBadge } from "./ui.jsx";

const BANNERS = [
  { cls: "s1", h: "Post it. Get called.", p: "Open your shop in under a minute. Buyers call or message you directly.", art: [["phones", { right: -14, top: -10, transform: "rotate(14deg)" }], ["electronics", { right: 70, bottom: -34, transform: "rotate(-8deg)" }], ["lifestyle", { right: -30, bottom: 14, transform: "rotate(10deg)" }]] },
  { cls: "s2", h: "Find vendors you can trust", p: "Read reviews and see each vendor's products before you call.", art: [["fashion", { right: -10, top: -16, transform: "rotate(-10deg)" }], ["furniture", { right: 78, bottom: -30, transform: "rotate(6deg)" }], ["food", { right: -26, bottom: 20, transform: "rotate(-14deg)" }]] },
  { cls: "s3", h: "Open to every vendor", p: "Tap + to put your products in front of buyers today.", art: [["food", { right: -12, top: -14, transform: "rotate(12deg)" }], ["phones", { right: 84, bottom: -34, transform: "rotate(-6deg)" }], ["fashion", { right: -28, bottom: 18, transform: "rotate(9deg)" }]] },
];

function Banner() {
  const ref = useRef(null);
  const [i, setI] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return undefined;
    const t = setInterval(() => {
      const n = (Math.round(el.scrollLeft / el.clientWidth) + 1) % BANNERS.length;
      el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
    }, 5000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="banner">
      <div className="slides" ref={ref} tabIndex={0} aria-label="Announcements" onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth) || 0)}>
        {BANNERS.map((b) => (
          <div key={b.h} className={"slide " + b.cls}>
            <div className="art" aria-hidden="true">
              {b.art.map(([c, st]) => (
                <span key={c + st.transform} style={st}>
                  <CatIcon id={c} />
                </span>
              ))}
            </div>
            <h2>{b.h}</h2>
            <p>{b.p}</p>
          </div>
        ))}
      </div>
      <div className="dots" aria-hidden="true">
        {BANNERS.map((b, n) => (
          <span key={b.h} className={"dot" + (n === i ? " on" : "")} />
        ))}
      </div>
    </div>
  );
}

function VideoBanner({ cat, count }) {
  const [broken, setBroken] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      v.pause();
      return;
    }
    const p = v.play();
    if (p && p.catch) p.catch(() => {});
  }, []);
  return (
    <div className="vid">
      {!broken && <video ref={ref} src="banner.mp4" muted loop autoPlay playsInline preload="auto" aria-hidden="true" onError={() => setBroken(true)} />}
      <div className="cap">
        <small>Category</small>
        <h2>{cat.label}</h2>
        <p>{count}</p>
      </div>
    </div>
  );
}

function SearchForm({ q, onSearch, live }) {
  const [v, setV] = useState(q || "");
  return (
    <form
      className="search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(v);
      }}
    >
      <div className="box">
        <Icon name="search" />
        <input
          id="q"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          aria-label="Search vendors"
          placeholder="Search vendors, places, products"
          value={v}
          onChange={(e) => {
            setV(e.target.value);
            if (live) onSearch(e.target.value);
          }}
        />
      </div>
      <button type="submit">Search</button>
    </form>
  );
}

export function VendorRow({ v, nav, showCat, area }) {
  const cat = CAT[v.category];
  const tier = nearTier(v, area);
  const n = v.productCount || 0;
  return (
    <article className="bill">
      <ShareButton v={v} />
      <button className="vrow" onClick={() => nav.go({ name: "vendor", vid: v.id })} aria-label={`Open ${v.name}`}>
        <Avatar src={v.avatar} name={v.name} size={60} />
        <span className="who">
          <h3>{v.name}{isVerified(v) && <VerifiedBadge size={16} />}</h3>
          {(v.location || v.city) && <span className="where">{[v.location, v.city].filter(Boolean).join(", ")}</span>}
          <span className="meta">
            {v.ratingCount ? (
              <>
                <Stars value={v.ratingAvg} />
                <b>{Number(v.ratingAvg).toFixed(1)}</b>
                <span>({v.ratingCount})</span>
              </>
            ) : (
              <span>No reviews yet</span>
            )}
            <span className="sep">&middot;</span>
            <span>{plural(n, "product")}</span>
          </span>
          <ShopTags v={v} tier={tier} />
          {showCat && cat && <span className="badge">{cat.label}</span>}
        </span>
        <Icon name="chev" className="go-chev" />
      </button>
      <div className="reach">
        <span className="num">{v.phone}</span>
        <CopyNumber phone={v.phone} />
        <CallButtons phone={v.phone} chatVid={v.id} />
      </div>
    </article>
  );
}

function AreaChip({ area }) {
  const app = useApp();
  return (
    <button type="button" className="area-chip" onClick={() => app.openSheet("area")}>
      <Icon name="pin" />
      <span>{area && area.city ? [area.area, area.city].filter(Boolean).join(", ") : "Set your area"}</span>
      <em>{area && area.city ? "Change" : "NearBuy"}</em>
    </button>
  );
}

function Filters({ f, setF, hasArea }) {
  const chip = (k, label) => (
    <button type="button" className={"fchip" + (f[k] ? " on" : "")} aria-pressed={!!f[k]} onClick={() => setF({ ...f, [k]: !f[k] })}>{label}</button>
  );
  return (
    <div className="filters" role="group" aria-label="Filters">
      {hasArea && chip("near", "Near me")}
      {chip("ver", "Verified")}
      {chip("way", "Waybill")}
    </div>
  );
}

function applyFilters(rows, f, area) {
  let r = rows;
  if (f.ver) r = r.filter(isVerified);
  if (f.way) r = r.filter((v) => v.delivery && v.delivery.waybill);
  if (f.near) r = sortNear(r, area).filter((v) => nearTier(v, area) < 3);
  return r;
}

function NearBuy({ nav }) {
  const { vendors, area } = useApp();
  if (!area || !area.city) {
    return (
      <section className="nearbuy empty">
        <div><h2>NearBuy</h2><p>Buy from a vendor close to you. Faster pickup, cheaper delivery.</p></div>
        <AreaChip area={area} />
      </section>
    );
  }
  const near = sortNear(vendors, area).filter((v) => nearTier(v, area) < 3).slice(0, 8);
  return (
    <section className="nearbuy">
      <div className="nb-head"><h2>NearBuy</h2><AreaChip area={area} /></div>
      {near.length ? (
        <div className="nb-row">
          {near.map((v) => (
            <button key={v.id} className="nb-card" onClick={() => nav.go({ name: "vendor", vid: v.id })}>
              <Avatar src={v.avatar} name={v.name} size={48} />
              <b>{v.name}{isVerified(v) && <VerifiedBadge size={14} />}</b>
              <span>{nearTier(v, area) === 1 ? "Near you" : "In your city"}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="nb-none">No vendors in {area.city} yet. Check back soon, or open the first shop there.</p>
      )}
    </section>
  );
}

export function HomeScreen({ nav }) {
  const { vendors } = useApp();
  return (
    <>
      <header className="mast">
        <h1 className="mark">Swft</h1>
        <p className="tag">Find vendors near you. Call or WhatsApp in one tap.</p>
      </header>
      <Banner />
      <SearchForm onSearch={(q) => nav.go({ name: "search", q })} />
      <NearBuy nav={nav} />
      <section className="grid" aria-label="Categories">
        {CATS.map((c) => (
          <button key={c.id} className="tile" onClick={() => nav.go({ name: "cat", cat: c.id })}>
            <span className="ico">
              <CatIcon id={c.id} />
            </span>
            <span className="tl">{c.label}</span>
            <span className="ct">{plural(vendors.filter((v) => v.category === c.id).length, "vendor")}</span>
          </button>
        ))}
      </section>
    </>
  );
}

export function CategoryScreen({ view, nav }) {
  const { vendors, area } = useApp();
  const [f, setF] = useState({});
  const all = vendors.filter((v) => v.category === view.cat);
  const rows = applyFilters(all, f, area);
  return (
    <>
      <BackButton onClick={nav.back} />
      <VideoBanner cat={CAT[view.cat]} count={plural(rows.length, "vendor")} />
      <div className="ttl"><h2>Vendors</h2></div>
      <AreaChip area={area} />
      <Filters f={f} setF={setF} hasArea={!!(area && area.city)} />
      {rows.length ? rows.map((v) => <VendorRow key={v.id} v={v} nav={nav} area={area} />) : (
        <Empty title={all.length ? "No vendors match" : "No vendors here yet"}>{all.length ? "Turn off a filter to see more." : "Be the first. Tap the + button to open your shop."}</Empty>
      )}
    </>
  );
}

export function SearchScreen({ view, nav }) {
  const { vendors, area } = useApp();
  const [q, setQ] = useState(view.q || "");
  const [f, setF] = useState({});
  const t = q.trim();
  const rows = applyFilters(t ? vendors.filter((v) => matches(v, t)) : vendors, f, area);
  return (
    <>
      <BackButton onClick={nav.back} />
      <div className="ttl"><h2>Search</h2></div>
      <SearchForm q={q} onSearch={setQ} live />
      <div className="try">
        <span>Try</span>
        {CATS.map((c) => (
          <button key={c.id} type="button" onClick={() => setQ(c.label)}>{c.label}</button>
        ))}
      </div>
      <Filters f={f} setF={setF} hasArea={!!(area && area.city)} />
      <p className="count">{t ? `${plural(rows.length, "vendor")} found` : `All vendors: ${rows.length}`}</p>
      {rows.length ? rows.map((v) => <VendorRow key={v.id} v={v} nav={nav} showCat area={area} />) : (
        <Empty title={`No match for “${t}”`}>Try a shop name, a place, a product, or a category like phones.</Empty>
      )}
    </>
  );
}
