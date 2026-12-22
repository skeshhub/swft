import { useEffect, useState } from "react";
import { CAT, SHARE_URL, initials, goodImage } from "./util.js";
import { useApp } from "./store.jsx";
import { Icon, Sheet } from "./ui.jsx";

export const shopLink = (v) => {
  const base = typeof window !== "undefined" && window.claude ? SHARE_URL : String(window.location.href).split("#")[0];
  return base + "#shop-" + v.id;
};
export const shopText = (v) => {
  const cat = CAT[v.category];
  return `${v.name}${v.verified ? " ✓ Verified" : ""}${cat ? " · " + cat.label : ""}${v.location ? " · " + v.location : ""} on Swft. Call ${v.phone}`;
};

const wrap = (ctx, text, max) => {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  words.forEach((w) => {
    const t = line ? line + " " + w : w;
    if (ctx.measureText(t).width > max && line) { lines.push(line); line = w; } else line = t;
  });
  if (line) lines.push(line);
  return lines.slice(0, 2);
};

/* A picture of the shop to share or save: drawn on a canvas, so it needs no network. */
async function drawCard(v) {
  const W = 1080, H = 1350;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#34c759"); g.addColorStop(1, "#1f9d45");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#fff"; ctx.font = '400 64px "Archivo Black", Arial, sans-serif'; ctx.textAlign = "center";
  ctx.fillText("Swft", W / 2, 130);
  ctx.beginPath(); ctx.roundRect(90, 190, W - 180, 900, 48); ctx.fillStyle = "#fff"; ctx.fill();
  // avatar
  const cx = W / 2, cy = 380, r = 130;
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  const src = goodImage(v.avatar);
  let drew = false;
  if (src) {
    try {
      const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
      const s = Math.max((r * 2) / im.width, (r * 2) / im.height);
      ctx.drawImage(im, cx - (im.width * s) / 2, cy - (im.height * s) / 2, im.width * s, im.height * s);
      drew = true;
    } catch (e) { /* fall back to initials */ }
  }
  if (!drew) {
    ctx.fillStyle = "#e8f8ed"; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = "#111114"; ctx.font = '400 96px "Archivo Black", Arial, sans-serif'; ctx.textBaseline = "middle";
    ctx.fillText(initials(v.name), cx, cy + 6); ctx.textBaseline = "alphabetic";
  }
  ctx.restore();
  ctx.fillStyle = "#111114"; ctx.font = '400 78px "Archivo Black", Arial, sans-serif';
  let y = 640;
  wrap(ctx, v.name, W - 300).forEach((l) => { ctx.fillText(l, W / 2, y); y += 88; });
  const cat = CAT[v.category];
  ctx.fillStyle = "#6e6e73"; ctx.font = '500 44px Arial, sans-serif';
  const sub = [cat && cat.label, v.location].filter(Boolean).join(" · ");
  if (sub) { ctx.fillText(sub.slice(0, 40), W / 2, y + 10); y += 70; }
  if (v.ratingCount) { ctx.fillStyle = "#e89b00"; ctx.fillText(`★ ${Number(v.ratingAvg).toFixed(1)} (${v.ratingCount})`, W / 2, y + 10); y += 70; }
  ctx.fillStyle = "#178a3a"; ctx.font = '500 62px "Courier New", monospace';
  ctx.fillText(v.phone, W / 2, 985);
  ctx.fillStyle = "#fff"; ctx.font = '700 44px Arial, sans-serif';
  ctx.fillText("Find original vendors on Swft", W / 2, 1220);
  return new Promise((res) => c.toBlob((b) => res(b), "image/png"));
}

const enc = encodeURIComponent;

export function ShareSheet({ v }) {
  const app = useApp();
  const [img, setImg] = useState(null);
  const [file, setFile] = useState(null);
  const url = shopLink(v);
  const text = shopText(v);
  const full = text + "\n" + url;

  useEffect(() => {
    let dead = false, obj = null;
    drawCard(v).then((blob) => {
      if (dead || !blob) return;
      obj = URL.createObjectURL(blob);
      setImg(obj);
      try { setFile(new File([blob], "swft-" + String(v.name).replace(/\W+/g, "-").toLowerCase() + ".png", { type: "image/png" })); } catch (e) { /* no File */ }
    }).catch(() => {});
    return () => { dead = true; if (obj) URL.revokeObjectURL(obj); };
  }, [v.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const copy = async () => {
    try { await navigator.clipboard.writeText(full); app.toast("Link copied"); } catch (e) { app.toast("Could not copy. Link: " + url); }
  };
  const canNative = typeof navigator !== "undefined" && !!navigator.share;
  const canFiles = canNative && file && navigator.canShare && navigator.canShare({ files: [file] });
  const native = async (withFile) => {
    try { await navigator.share(withFile ? { files: [file], title: v.name, text } : { title: v.name, text, url }); } catch (e) { /* closed */ }
  };

  const apps = [
    { k: "wa", label: "WhatsApp", href: "https://wa.me/?text=" + enc(full), icon: <Icon name="whatsapp" />, bg: "#25d366" },
    { k: "tg", label: "Telegram", href: "https://t.me/share/url?url=" + enc(url) + "&text=" + enc(text), icon: <Icon name="send" />, bg: "#2aabee" },
    { k: "fb", label: "Facebook", href: "https://www.facebook.com/sharer/sharer.php?u=" + enc(url), icon: <b>f</b>, bg: "#1877f2" },
    { k: "x", label: "X", href: "https://twitter.com/intent/tweet?text=" + enc(text) + "&url=" + enc(url), icon: <b>X</b>, bg: "#111114" },
    { k: "sms", label: "Messages", href: "sms:?&body=" + enc(full), icon: <Icon name="msg" />, bg: "#34c759" },
    { k: "mail", label: "Email", href: "mailto:?subject=" + enc(v.name + " on Swft") + "&body=" + enc(full), icon: <Icon name="mail" />, bg: "#ff9f0a" },
  ];

  return (
    <Sheet title={"Share " + v.name} onClose={app.closeSheet}>
      <div className="share-prev">{img ? <img src={img} alt={`Share card for ${v.name}`} /> : <span className="noimg">Making picture…</span>}</div>
      <p className="hint-c">Press and hold the picture to save it to your gallery.</p>
      <ul className="share-grid">
        {apps.map((a) => (
          <li key={a.k}>
            <a className="share-app" href={a.href} target="_blank" rel="noopener noreferrer" onClick={() => setTimeout(app.closeSheet, 300)}>
              <span className="share-dot" style={{ background: a.bg }}>{a.icon}</span>
              <span>{a.label}</span>
            </a>
          </li>
        ))}
        <li>
          <button type="button" className="share-app" onClick={copy}>
            <span className="share-dot" style={{ background: "var(--ink)" }}><Icon name="copy" /></span>
            <span>Copy link</span>
          </button>
        </li>
        {canFiles && (
          <li>
            <button type="button" className="share-app" onClick={() => native(true)}>
              <span className="share-dot" style={{ background: "#af52de" }}><Icon name="camera" /></span>
              <span>Picture</span>
            </button>
          </li>
        )}
        {canNative && (
          <li>
            <button type="button" className="share-app" onClick={() => native(false)}>
              <span className="share-dot" style={{ background: "var(--muted)" }}><Icon name="share" /></span>
              <span>More</span>
            </button>
          </li>
        )}
      </ul>
    </Sheet>
  );
}
