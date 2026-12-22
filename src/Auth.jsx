import { useState } from "react";
import { useApp } from "./store.jsx";
import { hasCrypto, validPhone } from "./util.js";
import { AppleLogo, GoogleG } from "./ui.jsx";

const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || "").trim());

export function AuthScreen() {
  const app = useApp();
  const [mode, setMode] = useState(() => (app.account ? "in" : "up"));
  const [f, setF] = useState({ name: "", phone: "", email: "", password: "" });
  const [provider, setProvider] = useState(null); // google | apple while finishing a profile
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const up = mode === "up";

  const switchTo = (m) => { setMode(m); setErr(""); setProvider(null); };

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (!hasCrypto()) return setErr("This browser cannot protect passwords. Try another browser.");
    if (up) {
      if (f.name.trim().length < 2) return setErr("Enter your full name.");
      if (!validPhone(f.phone)) return setErr("Enter a valid phone number, for example 07012345678.");
      if (!provider && !emailOk(f.email)) return setErr("Enter a valid email address.");
      if (provider && f.email && !emailOk(f.email)) return setErr("That email address does not look right.");
      if (!provider && f.password.length < 6) return setErr("Use at least 6 characters for your password.");
    } else {
      if (!emailOk(f.email)) return setErr("Enter the email you signed up with.");
      if (!f.password) return setErr("Enter your password.");
    }
    setBusy(true);
    try {
      if (up) await app.createAccount({ ...f, provider: provider || "email", password: provider ? "" : f.password });
      else await app.signIn({ email: f.email, password: f.password });
    } catch (x) {
      setBusy(false);
      const c = x && x.code;
      setErr(c === "no_account" ? "No account found. Create one instead." : c === "provider" ? "This account uses Google or Apple. Use that button." : c === "bad" ? "That email or password is not right." : "That did not work. Check your connection and try again.");
    }
  };

  const social = (name) => {
    setErr("");
    if (mode === "in") {
      const r = app.providerSignIn(name);
      if (r === "ok") return;
      if (r === "use_email") return setErr("This account uses an email and password. Sign in with those.");
      setMode("up");
    }
    setProvider(name);
  };

  const label = provider ? (provider === "google" ? "Google" : "Apple") : "";

  return (
    <main className="auth">
      <h1 className="auth-mark">Swft</h1>
      <h2 className="auth-h">{provider ? `Finish with ${label}` : up ? "Create your account" : "Welcome back"}</h2>
      <p className="auth-sub">{up ? "Buy, sell and chat with original vendors." : "Sign in to continue to Swft."}</p>

      {provider && <p className="note">Preview only: nothing was checked with {label}. Add your details to finish.</p>}

      <form onSubmit={submit} noValidate>
        {up && (
          <>
            <label className="f" htmlFor="au-name">Full name</label>
            <input className="in" id="au-name" autoComplete="name" maxLength={60} value={f.name} onChange={set("name")} placeholder="e.g. Ada Okafor" />
            <label className="f" htmlFor="au-phone">Phone number</label>
            <input className="in" id="au-phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={f.phone} onChange={set("phone")} placeholder="07012345678" />
          </>
        )}
        {(!provider || up) && (
          <>
            <label className="f" htmlFor="au-email">Email{provider && <small> (optional)</small>}</label>
            <input className="in" id="au-email" type="email" inputMode="email" autoComplete="email" maxLength={80} value={f.email} onChange={set("email")} placeholder="you@example.com" />
          </>
        )}
        {!provider && (
          <>
            <label className="f" htmlFor="au-pw">Password{up && <small> (at least 6 characters)</small>}</label>
            <input className="in" id="au-pw" type="password" autoComplete={up ? "new-password" : "current-password"} value={f.password} onChange={set("password")} />
          </>
        )}
        {err && <p className="err" role="alert">{err}</p>}
        <button className="go" type="submit" disabled={busy}>{busy ? "Please wait" : up ? "Create account" : "Sign in"}</button>
      </form>
      {provider && <button type="button" className="linkbtn auth-back" onClick={() => switchTo(up ? "up" : "in")}>Use email instead</button>}
      <p className="auth-foot">
        {up ? "Already have an account? " : "No account yet? "}
        <button type="button" className="linkbtn inline" onClick={() => switchTo(up ? "in" : "up")}>{up ? "Sign in" : "Sign up"}</button>
      </p>
      {!provider && (
        <div className="auth-bottom">
          <div className="or"><span>or continue with</span></div>
          <div className="social-row">
            <button type="button" className="social" onClick={() => social("google")}><GoogleG />Google</button>
            <button type="button" className="social" onClick={() => social("apple")}><AppleLogo />Apple</button>
          </div>
          <p className="hint-c">Preview only: no real Google or Apple login happens, so we still ask for your name and number.</p>
        </div>
      )}
    </main>
  );
}
