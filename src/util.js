// Shared constants and helpers for Swft.

export const COUNTRY = "234"; // Nigeria. Numbers starting with 0 become +234 for WhatsApp.
export const PHOTO_PREFIX = "data:image/jpeg;base64,";
export const MAX_PICS = 3; // pictures per product
export const MAX_PRODUCTS = 10; // live products per shop
export const REVIEWS_SHOWN = 5; // newest reviews shown on a shop page
export const POST_COST = 100; // naira of post credit taken for each product post
export const DEMO_TOPUP = true; // true: credit is added without a real payment
export const MAX_DOC_CHARS = 200000; // keeps every document under the 256 KiB store limit

export const CATS = [
  { id: "phones", label: "Phones" },
  { id: "fashion", label: "Fashion" },
  { id: "food", label: "Food" },
  { id: "furniture", label: "Furniture" },
  { id: "electronics", label: "Electronics" },
  { id: "lifestyle", label: "Lifestyle" },
];
export const CAT = Object.fromEntries(CATS.map((c) => [c.id, c]));

export const KW = {
  phones: "phone mobile smartphone iphone samsung tecno infinix itel android gadget charger airpod earphone earpod powerbank screen sim handset",
  fashion: "fashion cloth clothe clothing wear shirt tshirt dress shoe sneaker bag ankara fabric tailor jean trouser cap watch jewelry jewellery",
  food: "food meal rice chop restaurant cook cooking snack drink bakery cake jollof soup eat catering pastry",
  furniture: "furniture sofa chair table bed couch wardrobe cabinet mattress shelf",
  electronics: "electronic electronics tv television fridge freezer generator speaker laptop gadget appliance fan cooker microwave",
  lifestyle: "lifestyle beauty cocktail lounge salon spa gym event hair makeup perfume",
};

export const digits = (s) => String(s || "").replace(/\D/g, "");
export const validPhone = (p) => digits(p).length >= 7 && /^[+\d\s()-]+$/.test(String(p || ""));
export function intl(p) {
  const raw = String(p || "").trim();
  const d = digits(raw);
  if (raw.startsWith("+")) return d;
  if (d.startsWith("0")) return COUNTRY + d.slice(1);
  return d;
}
export const initials = (n) =>
  String(n || "?").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join("") || "?";
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;
export const money = (n) => "₦" + Math.round(Number(n) || 0).toLocaleString("en-US");
const pad2 = (n) => (n < 10 ? "0" : "") + n;
export function localInput(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
export function fmtWhen(ts) {
  try {
    return new Date(ts).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  } catch (e) {
    return "";
  }
}
export function fmtDay(ts) {
  try {
    return new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  } catch (e) {
    return "";
  }
}
export const goodPhotos = (arr) =>
  (Array.isArray(arr) ? arr : []).filter((p) => typeof p === "string" && p.startsWith(PHOTO_PREFIX)).slice(0, MAX_PICS);
export const goodImage = (s) => (typeof s === "string" && s.startsWith(PHOTO_PREFIX) ? s : "");
export const compact = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

/* ---------- search ---------- */
const stem = (w) => {
  w = w.toLowerCase().replace(/[^a-z0-9]/g, "");
  return w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w;
};
export function matches(v, q) {
  const hay = [v.name, v.location, v.city, v.park, v.about, v.sells, CAT[v.category] && CAT[v.category].label, v.phone, v.verified ? "verified original" : "", v.delivery && v.delivery.waybill ? "waybill park driver" : "", v.delivery && v.delivery.hostel ? "hostel delivery" : ""].join(" ").toLowerCase();
  const kws = (KW[v.category] || "").split(" ");
  return q.split(/\s+/).map(stem).filter(Boolean).every((t) => {
    if (hay.includes(t)) return true;
    if (t.length < 3) return false;
    return kws.some((k) => k.startsWith(t) || t.startsWith(k));
  });
}
// Better rated shops first, then newest.
export function sortVendors(list) {
  return list.slice().sort((a, b) => {
    const ra = a.ratingCount ? a.ratingAvg : -1;
    const rb = b.ratingCount ? b.ratingAvg : -1;
    if (rb !== ra) return rb - ra;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

/* ---------- images ---------- */
export function shrinkImage(file, max = 420, q = 0.62) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * r));
      c.height = Math.max(1, Math.round(img.height * r));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", q));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("bad image"));
    };
    img.src = url;
  });
}

/* ---------- password hashing (PBKDF2) ---------- */
export const hasCrypto = () => !!(window.crypto && crypto.subtle && window.TextEncoder);
export function b64e(buf) {
  const a = new Uint8Array(buf);
  let t = "";
  for (let i = 0; i < a.length; i++) t += String.fromCharCode(a[i]);
  return btoa(t);
}
export function b64d(str) {
  const t = atob(str);
  const a = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i);
  return a;
}
export async function hashPw(pw, salt, iter) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
  return b64e(await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, k, 256));
}

export const TERMS = [
  ["Using Swft", "Swft lets vendors show their shop and products and lets buyers find them. You are responsible for everything you post under your name and number."],
  ["What you can post", "Only items and services you own or are allowed to sell. No stolen goods, fake items sold as original, weapons, illegal drugs, adult content, or anything that breaks the law."],
  ["Be accurate and be yourself", "Your shop name, phone number, location and pictures must be real and belong to you. Do not use another person’s number or photos."],
  ["Your shop page is public", "Your shop name, pictures, about text, products, number and the reviews you receive are shown to everyone who opens Swft so buyers can reach you by call or WhatsApp."],
  ["Reviews and likes", "Reviews must be honest and based on your own experience with a vendor. Do not review your own shop, post abuse, or post fake reviews. Reviews that break these terms can be removed by the page owner."],
  ["Deals are between you and the buyer", "Swft does not handle payments, delivery or refunds, and does not guarantee any vendor or product. Meet in a safe public place, check the item before you pay, and never send money to someone you have not verified."],
  ["Products and post credit", "A shop can have up to 10 live products. Each product post costs ₦100 of post credit, taken when the post goes live. Credit already used on a live post is not refunded. If a post fails to go live, the credit is returned."],
  ["Removing posts", "You can remove your own products at any time from your shop or profile. Posts that break these terms can be removed by the page owner."],
  ["Profile password", "A profile password locks editing your shop and removing your products on this page. It cannot be recovered if you forget it, so choose one you will remember."],
  ["Changes", "These terms may be updated. Using Swft after an update means you accept it."],
];

export const STATUS_MS = 24 * 3600 * 1000;
export function ago(ts) {
  const m = Math.max(0, Math.round((Date.now() - Number(ts || 0)) / 60000));
  if (m < 1) return "Just now";
  if (m < 60) return m + " min ago";
  const h = Math.round(m / 60);
  return h < 24 ? h + (h === 1 ? " hour ago" : " hours ago") : "Yesterday";
}

/* Every picture of products posted in the last 24 hours, oldest first, one status frame each. */
export function framesFor(products) {
  const cut = Date.now() - STATUS_MS;
  return (products || [])
    .filter((p) => Number(p.createdAt) > cut)
    .sort((a, b) => a.createdAt - b.createdAt)
    .flatMap((p) => {
      const pics = goodPhotos(p.photos);
      return (pics.length ? pics : [null]).map((src, i) => ({ key: p.id + ":" + i, pid: p.id, src, name: p.name, price: p.price, desc: p.desc, at: p.createdAt }));
    });
}

export const SHARE_URL = "https://claude.ai/artifact/NaHPvDPyW3L444JydDSzt1";

/* ---------- verified, nearby and delivery ---------- */
export const CITIES = ["Lagos", "Abuja", "Ibadan", "Ile-Ife", "Abeokuta", "Port Harcourt", "Enugu", "Nsukka", "Benin City", "Warri", "Owerri", "Calabar", "Kano", "Kaduna", "Jos", "Ilorin", "Akure", "Other"];
export const DELIVERY = [
  { id: "pickup", label: "Pickup" },
  { id: "hostel", label: "Hostel / area delivery" },
  { id: "waybill", label: "Waybill (park driver)" },
];
export const isVerified = (v) => !!v && v.verified === true;
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
/* 1 = same area, 2 = same city, 3 = farther or unknown. No GPS: nearness comes from the city and area people type. */
export function nearTier(v, me) {
  if (!me || !me.city) return 3;
  const sameCity = norm(v.city) === norm(me.city) || (!v.city && norm(v.location).includes(norm(me.city)));
  if (!sameCity) return 3;
  const a = norm(me.area), l = norm(v.location);
  if (a && l && (l.includes(a) || a.includes(l))) return 1;
  return 2;
}
export const NEAR_LABEL = { 1: "Near you", 2: "In your city" };
export function sortNear(list, me) {
  return list.map((v, i) => ({ v, i, t: nearTier(v, me) })).sort((a, b) => a.t - b.t || a.i - b.i).map((x) => x.v);
}

/* ---------- chat pictures ---------- */
export function thumbFrom(src, max = 160, q = 0.6) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const r = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * r));
        c.height = Math.max(1, Math.round(img.height * r));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", q));
      } catch (e) { resolve(""); }
    };
    img.onerror = () => resolve("");
    img.src = src;
  });
}
/* A picture for a chat message: keeps the document well under the store limit. */
export async function chatImage(file) {
  let d = await shrinkImage(file, 900, 0.62);
  if (d.length > 140000) d = await shrinkImage(file, 640, 0.5);
  if (d.length > 140000) throw new Error("too big");
  return d;
}
export const productCard = async (p, v) => {
  const pic = goodPhotos(p.photos)[0];
  return {
    id: p.id, vid: v.id, shop: v.name, name: String(p.name || "").slice(0, 80),
    price: p.price != null && p.price !== "" ? Number(p.price) : null,
    photo: pic ? await thumbFrom(pic) : "",
  };
};
