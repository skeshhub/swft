import { useEffect, useRef, useState } from "react";
import { POST_COST, money, fmtWhen } from "./util.js";
import { useApp } from "./store.jsx";
import { CopyNumber, Icon, Sheet } from "./ui.jsx";

const luhn = (n) => {
  let s = 0, alt = false;
  for (let i = n.length - 1; i >= 0; i--) {
    let d = Number(n[i]);
    if (alt) { d *= 2; if (d > 9) d -= 9; }
    s += d; alt = !alt;
  }
  return n.length >= 13 && s % 10 === 0;
};
const brand = (n) => (/^4/.test(n) ? "Visa" : /^(5[1-5]|2[2-7])/.test(n) ? "Mastercard" : /^506|^650/.test(n) ? "Verve" : "Card");
const ref = (p) => p + "-" + Math.random().toString(36).slice(2, 8).toUpperCase();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* A sample checkout: no real money moves and card details are never stored or sent anywhere. */
export function PaySheet() {
  const app = useApp();
  const [amt, setAmt] = useState(1000);
  const [method, setMethod] = useState("card");
  const [card, setCard] = useState({ num: "", exp: "", cvv: "", name: "" });
  const [err, setErr] = useState("");
  const [stage, setStage] = useState("form"); // form | working | done
  const [receipt, setReceipt] = useState(null);
  const bankRef = useRef(ref("SWFT"));
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const okAmt = amt >= POST_COST && amt <= 100000;
  const digitsOnly = card.num.replace(/\D/g, "");
  const setNum = (v) => setCard((c) => ({ ...c, num: v.replace(/\D/g, "").slice(0, 19).replace(/(.{4})/g, "$1 ").trim() }));
  const setExp = (v) => {
    const d = v.replace(/\D/g, "").slice(0, 4);
    setCard((c) => ({ ...c, exp: d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d }));
  };

  const finish = async (note, rec) => {
    try {
      await app.topup(amt, note);
      if (!alive.current) return;
      setReceipt({ ...rec, amount: amt, at: Date.now() });
      setStage("done");
    } catch (x) {
      if (!alive.current) return;
      setStage("form");
      setErr("Your credit could not be saved. Check your connection and try again.");
    }
  };

  const pay = async () => {
    setErr("");
    if (!okAmt) return setErr(`Enter an amount from ${money(POST_COST)} to ${money(100000)}.`);
    if (method === "card") {
      if (!luhn(digitsOnly)) return setErr("That card number is not valid. For this sample, use 4242 4242 4242 4242.");
      const m = /^(\d{2})\/(\d{2})$/.exec(card.exp);
      const now = new Date();
      if (!m || Number(m[1]) < 1 || Number(m[1]) > 12 || 2000 + Number(m[2]) < now.getFullYear() || (2000 + Number(m[2]) === now.getFullYear() && Number(m[1]) < now.getMonth() + 1)) return setErr("Enter a valid expiry date as MM/YY.");
      if (!/^\d{3,4}$/.test(card.cvv)) return setErr("Enter the 3 or 4 digit security code.");
      if (card.name.trim().length < 2) return setErr("Enter the name on the card.");
      setStage("working");
      await wait(2000);
      if (!alive.current) return;
      if (digitsOnly.endsWith("0002")) { setStage("form"); return setErr("Your card was declined. This is the sample declined card. Try 4242 4242 4242 4242."); }
      const last4 = digitsOnly.slice(-4);
      await finish(`Top up · ${brand(digitsOnly)} •••• ${last4}`, { method: `${brand(digitsOnly)} •••• ${last4}`, ref: ref("CARD") });
    } else {
      setStage("working");
      await wait(2600);
      if (!alive.current) return;
      await finish(`Top up · bank transfer ${bankRef.current}`, { method: "Bank transfer", ref: bankRef.current });
    }
  };

  if (stage === "working") {
    return (
      <Sheet title="Payment" onClose={() => {}} center>
        <div className="pay-wait" role="status">
          <span className="spinner" aria-hidden="true" />
          <b>{method === "card" ? "Authorising your card…" : "Confirming your deposit…"}</b>
          <p>Please do not close this screen.</p>
        </div>
      </Sheet>
    );
  }
  if (stage === "done" && receipt) {
    return (
      <Sheet title="Payment successful" onClose={app.closeSheet} center>
        <div className="pay-done">
          <span className="pay-tick"><Icon name="check" /></span>
          <h3>{money(receipt.amount)} added</h3>
          <p>You can now post {Math.floor(receipt.amount / POST_COST)} more products.</p>
        </div>
        <dl className="receipt">
          <div><dt>Method</dt><dd>{receipt.method}</dd></div>
          <div><dt>Reference</dt><dd>{receipt.ref}</dd></div>
          <div><dt>Date</dt><dd>{fmtWhen(receipt.at)}</dd></div>
        </dl>
        <p className="hint-c">Sample payment: no real money was moved.</p>
        <button className="go" onClick={app.closeSheet}>Done</button>
      </Sheet>
    );
  }

  return (
    <Sheet title="Add post credit" onClose={app.closeSheet}>
      <p className="note warn">Sample payment. No real money moves and cards are not charged or saved. Please do not enter a real card number.</p>
      <div className="chips">
        {[500, 1000, 2000, 5000].map((a) => (
          <button key={a} type="button" className="chip" aria-pressed={amt === a} onClick={() => setAmt(a)}>{money(a)}</button>
        ))}
      </div>
      <label className="f" htmlFor="tu-amt">Or enter an amount in naira</label>
      <input className="in" id="tu-amt" type="number" inputMode="numeric" min={POST_COST} step={POST_COST} value={amt || ""} onChange={(e) => setAmt(Math.floor(Number(e.target.value)) || 0)} />
      <p className="count">{okAmt ? `Buys ${Math.floor(amt / POST_COST)} posts at ${money(POST_COST)} each` : `Enter at least ${money(POST_COST)}`}</p>

      <div className="seg two pay-seg" role="group" aria-label="Payment method">
        <button type="button" aria-pressed={method === "card"} onClick={() => { setMethod("card"); setErr(""); }}>Pay with card</button>
        <button type="button" aria-pressed={method === "bank"} onClick={() => { setMethod("bank"); setErr(""); }}>Bank transfer</button>
      </div>

      {method === "card" ? (
        <>
          <label className="f" htmlFor="cd-num">Card number <small>{digitsOnly ? brand(digitsOnly) : ""}</small></label>
          <input className="in mono" id="cd-num" inputMode="numeric" autoComplete="off" placeholder="4242 4242 4242 4242" value={card.num} onChange={(e) => setNum(e.target.value)} />
          <div className="pay-two">
            <div>
              <label className="f" htmlFor="cd-exp">Expiry</label>
              <input className="in mono" id="cd-exp" inputMode="numeric" autoComplete="off" placeholder="MM/YY" value={card.exp} onChange={(e) => setExp(e.target.value)} />
            </div>
            <div>
              <label className="f" htmlFor="cd-cvv">Security code</label>
              <input className="in mono" id="cd-cvv" inputMode="numeric" autoComplete="off" maxLength={4} placeholder="123" value={card.cvv} onChange={(e) => setCard((c) => ({ ...c, cvv: e.target.value.replace(/\D/g, "").slice(0, 4) }))} />
            </div>
          </div>
          <label className="f" htmlFor="cd-name">Name on card</label>
          <input className="in" id="cd-name" autoComplete="off" maxLength={40} placeholder="e.g. Ada Okafor" value={card.name} onChange={(e) => setCard((c) => ({ ...c, name: e.target.value }))} />
          <p className="hint-c">Sample cards: 4242 4242 4242 4242 works, 4000 0000 0000 0002 is declined. Any future date and code.</p>
        </>
      ) : (
        <div className="bank">
          <p>Send exactly <b>{money(amt)}</b> to the account below, then tap the button. Your credit is added when the deposit is confirmed.</p>
          <dl className="receipt">
            <div><dt>Bank</dt><dd>Swft Sample Bank</dd></div>
            <div><dt>Account name</dt><dd>Swft Technologies (Sample)</dd></div>
            <div><dt>Account number</dt><dd className="mono">0123456789</dd></div>
            <div><dt>Reference</dt><dd className="mono">{bankRef.current}</dd></div>
          </dl>
          <div className="call-row"><CopyNumber phone="0123456789" /></div>
        </div>
      )}
      {err && <p className="err" role="alert">{err}</p>}
      <button className="go" onClick={pay}>{method === "card" ? `Pay ${okAmt ? money(amt) : ""}` : "I have sent the money"}</button>
    </Sheet>
  );
}
