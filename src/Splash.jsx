import { CatIcon, Icon } from "./ui.jsx";

// Faded line doodles scattered over the green: food, fashion, books, electronics, sport.
const DOODLES = [
  { k: "cat", id: "food", x: 6, y: 8, s: 74, r: -12 },
  { k: "ico", id: "book", x: 70, y: 6, s: 64, r: 10 },
  { k: "cat", id: "fashion", x: 40, y: 15, s: 70, r: 8 },
  { k: "ico", id: "headphones", x: 80, y: 24, s: 62, r: -8 },
  { k: "ico", id: "ball", x: 8, y: 30, s: 66, r: 14 },
  { k: "cat", id: "electronics", x: 62, y: 38, s: 76, r: -6 },
  { k: "ico", id: "dumbbell", x: 26, y: 40, s: 64, r: -18 },
  { k: "ico", id: "burger", x: 4, y: 58, s: 66, r: 12 },
  { k: "cat", id: "phones", x: 78, y: 56, s: 70, r: 14 },
  { k: "ico", id: "laptop", x: 36, y: 62, s: 70, r: -10 },
  { k: "ico", id: "book", x: 62, y: 72, s: 60, r: -14 },
  { k: "cat", id: "lifestyle", x: 10, y: 80, s: 66, r: 6 },
  { k: "ico", id: "ball", x: 44, y: 84, s: 58, r: 20 },
  { k: "cat", id: "fashion", x: 80, y: 84, s: 62, r: -8 },
];

export function Splash({ onSkip }) {
  return (
    <div className="splash" role="img" aria-label="Swft" onClick={onSkip}>
      <div className="doodles" aria-hidden="true">
        {DOODLES.map((d, i) => (
          <span key={i} className="doodle" style={{ left: d.x + "%", top: d.y + "%", width: d.s, height: d.s, "--r": d.r + "deg", animationDelay: -(i * 0.7) + "s" }}>
            {d.k === "cat" ? <CatIcon id={d.id} /> : <Icon name={d.id} />}
          </span>
        ))}
      </div>
      <div className="splash-mid">
        <h1 className="splash-mark">Swft</h1>
        <p className="splash-tag">Find original vendors near you</p>
      </div>
    </div>
  );
}
