import { useEffect, useRef } from "react";
import { digits, intl, initials, goodImage, CAT, SHARE_URL } from "./util.js";
import { useApp } from "./store.jsx";

const I = {
  back: <path d="M15 5l-7 7 7 7" />,
  chev: <path d="M9 5l7 7-7 7" />,
  plus: <path d="M12 4v16M4 12h16" />,
  x: <path d="M5 5l14 14M19 5L5 19" />,
  search: (<><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>),
  home: <path d="M3 11l9-7 9 7M5 10v10h14V10" />,
  calendar: (<><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4M12 13v3l2 1" /></>),
  user: (<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></>),
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" />,
  chat: <path d="M4 20l1.3-4A8 8 0 1112 20a8 8 0 01-3.8-1z" />,
  copy: (<><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" /></>),
  heart: <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />,
  star: <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26" />,
  camera: (<><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>),
  pin: (<><path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>),
  edit: <path d="M4 20h4L19 9l-4-4L4 16z" />,
  lock: (<><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></>),
  moon: <path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z" />,
  info: (<><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.01" /></>),
  doc: (<><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></>),
  coin: (<><circle cx="12" cy="12" r="9" /><path d="M9 8v8M15 8v8M8 11h8M8 14h8" /></>),
  list: (<><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M8 9h8M8 13h8M8 17h5" /></>),
  store: (<><path d="M4 9l1.5-5h13L20 9" /><path d="M4 9a2.7 2.7 0 005.3 0 2.7 2.7 0 005.4 0A2.7 2.7 0 0020 9v11H4z" /><path d="M10 20v-5h4v5" /></>),
  whatsapp: (<><path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1112 20.5a8.5 8.5 0 01-4.1-1z" /><path d="M9 8.5c0 3.3 2.7 6.5 6.2 7l1.2-1.4-2.1-1-.9.8c-.9-.4-1.9-1.4-2.3-2.3l.8-.9-1-2.1z" /></>),
  share: (<><circle cx="6" cy="12" r="2.4" /><circle cx="18" cy="6" r="2.4" /><circle cx="18" cy="18" r="2.4" /><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6" /></>),
  mail: (<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 7l8.5 6 8.5-6" /></>),
  clip: <path d="M20 11.5l-8.2 8.2a5 5 0 01-7-7l8.6-8.6a3.4 3.4 0 014.8 4.8l-8.6 8.6a1.7 1.7 0 01-2.4-2.4l7.9-7.9" />,
  image: (<><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5" /></>),
  bag: (<><path d="M5 8h14l-1 12H6z" /><path d="M9 8V6.5a3 3 0 016 0V8" /></>),
  truck: (<><path d="M3 6.5h11V16H3z" /><path d="M14 9.5h4l3 3.5v3h-7z" /><circle cx="7" cy="17.5" r="1.9" /><circle cx="17" cy="17.5" r="1.9" /></>),
  home2: <path d="M4 11l8-7 8 7v9H4z" />,
  status: (<><circle cx="12" cy="12" r="8.5" strokeDasharray="4 2.6" /><circle cx="12" cy="12" r="3.2" /></>),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  book: (<><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z" /><path d="M4 19V5M8 7h7M8 10h5" /></>),
  ball: (<><circle cx="12" cy="12" r="9" /><path d="M12 8l3.5 2.5-1.3 4H9.8l-1.3-4zM12 8V3M15.5 10.5l5-1.6M14.2 14.5l3 4M9.8 14.5l-3 4M8.5 10.5l-5-1.6" /></>),
  dumbbell: <path d="M6 7v10M3 9.5v5M18 7v10M21 9.5v5M6 12h12" />,
  headphones: (<><path d="M4 16v-4a8 8 0 0116 0v4" /><rect x="3" y="14" width="4" height="6" rx="1.5" /><rect x="17" y="14" width="4" height="6" rx="1.5" /></>),
  laptop: (<><rect x="5" y="5" width="14" height="10" rx="1.5" /><path d="M2 19h20" /></>),
  burger: (<><path d="M4 11a8 8 0 0116 0z" /><path d="M3 14h18M5 17h14a3 3 0 01-3 3H8a3 3 0 01-3-3z" /></>),
  bell: (<><path d="M6 17V11a6 6 0 0112 0v6l1.5 2h-15z" /><path d="M10 21a2 2 0 004 0" /></>),
  msg: <path d="M4 5h16v11H9l-5 4z" />,
  send: <path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" />,
  logout: (<><path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" /></>),
  trash: (<><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></>),
};
export function Icon({ name, className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {I[name]}
    </svg>
  );
}

const CAT_ICONS = {
  phones: (<><rect x="15" y="5" width="18" height="38" rx="3.5" /><path d="M21 9h6M24 37h.01" /></>),
  fashion: <path d="M17 7L5 13l4 9 6-2v22h18V20l6 2 4-9-12-6c-1 4-4 6-7 6s-6-2-7-6z" />,
  food: (<><path d="M5 24h38c0 10-8 17-19 17S5 34 5 24z" /><path d="M16 18c0-3 3-3 3-7M25 18c0-3 3-3 3-7M33 18c0-3 3-3 3-7" /></>),
  furniture: (<><path d="M11 22v-6a4 4 0 014-4h18a4 4 0 014 4v6" /><path d="M5 25a4 4 0 018 0v4h22v-4a4 4 0 018 0v11H5z" /><path d="M12 36v5M36 36v5" /></>),
  electronics: (<><rect x="5" y="9" width="38" height="25" rx="3" /><path d="M17 41h14M24 34v7" /></>),
  lifestyle: (<><path d="M8 9h32L24 27z" /><path d="M24 27v13M16 40h16M31 4l-7 11" /></>),
};
export function CatIcon({ id }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      {CAT_ICONS[id]}
    </svg>
  );
}

/* One star, filled from 0 to 1. */
function Star({ fill }) {
  return (
    <span className="star" style={{ "--cut": `${(1 - Math.max(0, Math.min(1, fill))) * 100}%` }}>
      <Icon name="star" className="off" />
      <Icon name="star" className="on" />
    </span>
  );
}
export function Stars({ value, label }) {
  const v = Number(value) || 0;
  return (
    <span className="stars" role="img" aria-label={label || `${v.toFixed(1)} out of 5 stars`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Star key={i} fill={v - i} />
      ))}
    </span>
  );
}
export function StarPicker({ value, onChange }) {
  const labels = ["Poor", "Fair", "Good", "Very good", "Excellent"];
  return (
    <div className="picker" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}, ${labels[n - 1]}`}
          className={"pick" + (n <= value ? " on" : "")}
          onClick={() => onChange(n)}
        >
          <Icon name="star" />
        </button>
      ))}
      <span className="pick-label">{value ? labels[value - 1] : "Tap a star"}</span>
    </div>
  );
}

export function Avatar({ src, name, size = 60, className = "" }) {
  const img = goodImage(src);
  return (
    <span className={"av " + className} style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}>
      {img ? <img src={img} alt="" /> : initials(name)}
    </span>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function BackButton({ onClick }) {
  return (
    <button className="back" onClick={onClick}>
      <Icon name="back" />
      Back
    </button>
  );
}

export function CopyNumber({ phone }) {
  const { toast } = useApp();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(phone);
      toast("Number copied");
    } catch (e) {
      toast("Select the number and copy it");
    }
  };
  return (
    <button className="btn" onClick={copy}>
      <Icon name="copy" />
      Copy
    </button>
  );
}
export function CallButtons({ phone, chatVid }) {
  const app = useApp();
  const v = chatVid ? app.vendors.find((x) => x.id === chatVid) : null;
  const canChat = !!v && !app.isMine(v);
  const openChat = () => {
    if (!app.me.id || app.me.canWrite === false) return app.toast("Chat needs contributor access to Swft");
    app.nav.go({ name: "chat", peer: { id: v.ownerId || "shop-" + v.id, name: v.name }, role: "buyer" });
  };
  return (
    <div className="contact">
      <button type="button" className="cbtn" onClick={() => app.openSheet("call", { phone, name: v ? v.name : "" })}>
        <Icon name="phone" />
        <span>Call</span>
      </button>
      {canChat && (
        <button type="button" className="cbtn" onClick={openChat}>
          <Icon name="msg" />
          <span>Chat</span>
        </button>
      )}
      <a className="cbtn wa-ico" href={"https://wa.me/" + intl(phone)} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" title="WhatsApp">
        <Icon name="whatsapp" />
      </a>
    </div>
  );
}

/* Bottom sheet / dialog shell. */
export function Sheet({ title, onClose, children, center }) {
  const ref = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const first = ref.current && ref.current.querySelector("input:not([type=file]),textarea,button.go");
    if (first) first.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      if (prev && prev.focus) prev.focus();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={"scrim" + (center ? " center" : "")} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="sheet-h">
          <h2>{title}</h2>
          <button className="x" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function GoogleG() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="brand-ico">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z" />
    </svg>
  );
}
export function AppleLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="brand-ico apple">
      <path fill="currentColor" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
    </svg>
  );
}

/* Share a shop: the phone's share sheet when there is one, otherwise copy the details and link. */
export async function shareShop(v, toast) {
  const cat = CAT[v.category];
  const base = typeof window !== "undefined" && window.claude ? SHARE_URL : String(window.location.href).split("#")[0];
  const url = base + "#shop-" + v.id;
  const text = `${v.name}${cat ? " · " + cat.label : ""}${v.location ? " · " + v.location : ""} on Swft. Call ${v.phone}`;
  if (navigator.share) {
    try { await navigator.share({ title: v.name, text, url }); return; } catch (e) { if (e && e.name === "AbortError") return; }
  }
  try {
    await navigator.clipboard.writeText(text + "\n" + url);
    toast("Shop details and link copied");
  } catch (e) {
    toast("Could not copy. Link: " + url);
  }
}
export function ShareButton({ v, className = "" }) {
  const app = useApp();
  return (
    <button type="button" className={"share-btn " + className} onClick={(e) => { e.stopPropagation(); app.openSheet("share", { v }); }} aria-label={"Share " + v.name} title="Share">
      <Icon name="share" />
    </button>
  );
}

/* Verified original vendor seal. */
export function VerifiedBadge({ size = 18 }) {
  return (
    <svg className="vseal" width={size} height={size} viewBox="0 0 24 24" role="img" aria-label="Verified original vendor">
      <title>Verified original vendor</title>
      <path fill="#1d9bf0" d="M12 1.8l2.6 1.9 3.2-.2 1.1 3 2.8 1.7-.9 3.1.9 3.1-2.8 1.7-1.1 3-3.2-.2L12 22.2l-2.6-1.9-3.2.2-1.1-3L2.3 15.8l.9-3.1-.9-3.1 2.8-1.7 1.1-3 3.2.2z" />
      <path d="M8 12.3l2.8 2.8L16.3 9.5" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* Small tags under a shop name: nearby, waybill, hostel delivery. */
export function ShopTags({ v, tier }) {
  const d = v.delivery || {};
  const near = tier === 1 || tier === 2;
  if (!near && !d.waybill && !d.hostel) return null;
  return (
    <span className="tags">
      {near && <span className={"tag-pill near" + (tier === 1 ? " strong" : "")}><Icon name="pin" />{tier === 1 ? "Near you" : "In your city"}</span>}
      {d.waybill && <span className="tag-pill way"><Icon name="truck" />Waybill</span>}
      {d.hostel && <span className="tag-pill"><Icon name="home2" />Hostel delivery</span>}
    </span>
  );
}
