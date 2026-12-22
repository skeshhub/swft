import { useEffect, useState } from "react";
import { AppProvider, useApp } from "./store.jsx";
import { Icon } from "./ui.jsx";
import { CategoryScreen, HomeScreen, SearchScreen } from "./Home.jsx";
import { VendorScreen } from "./Vendor.jsx";
import { ProfileScreen, ScheduleScreen } from "./Me.jsx";
import { StatusScreen } from "./Status.jsx";
import { Splash } from "./Splash.jsx";
import { AuthScreen } from "./Auth.jsx";
import { ChatScreen, InboxScreen } from "./Chat.jsx";
import { TopBar } from "./Notify.jsx";
import { SheetHost } from "./Sheets.jsx";

function Shell() {
  const app = useApp();
  const { nav } = app;
  const view = nav.view;
  const tab = view.name === "schedule" || view.name === "profile" || view.name === "status" ? view.name : "home";

  useEffect(() => {
    const m = /^#shop-([A-Za-z0-9_-]+)$/.exec(window.location.hash || "");
    if (m && app.vendors.some((v) => v.id === m[1])) {
      nav.go({ name: "vendor", vid: m[1] });
      try { window.history.replaceState(null, "", window.location.pathname + window.location.search); } catch (e) { /* ignore */ }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app.vendors.length]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view.name, view.vid, view.cat]);

  const plus = () => {
    if (!app.myShop) return app.openSheet("shop", { first: true, then: (id) => id && app.openSheet("product", {}) });
    app.openSheet("product", {});
  };

  let screen;
  switch (view.name) {
    case "cat": screen = <CategoryScreen view={view} nav={nav} />; break;
    case "search": screen = <SearchScreen key={view.q} view={view} nav={nav} />; break;
    case "vendor": screen = <VendorScreen key={view.vid} view={view} nav={nav} />; break;
    case "schedule": screen = <ScheduleScreen />; break;
    case "inbox": screen = <InboxScreen />; break;
    case "chat": screen = <ChatScreen key={view.cid || (view.peer && view.peer.id)} view={view} />; break;
    case "status": screen = <StatusScreen />; break;
    case "profile": screen = <ProfileScreen />; break;
    default: screen = <HomeScreen nav={nav} />;
  }

  return (
    <>
      <main className="col"><TopBar />{screen}</main>
      {view.name !== "chat" && <div className="bar">
        <div className="bar-in">
          <button className="plus" onClick={plus} aria-label="Add a product"><Icon name="plus" /></button>
          <nav className="nav" aria-label="Swft">
            <button onClick={() => nav.tab("home")} aria-current={tab === "home" ? "page" : undefined}><Icon name="home" />Market</button>
            <button onClick={() => nav.tab("schedule")} aria-current={tab === "schedule" ? "page" : undefined}><Icon name="calendar" />Schedule</button>
            <button onClick={() => nav.tab("status")} aria-current={tab === "status" ? "page" : undefined}><Icon name="status" />Status</button>
            <button onClick={() => nav.tab("profile")} aria-current={tab === "profile" ? "page" : undefined}><Icon name="user" />Profile</button>
          </nav>
        </div>
      </div>}
      <SheetHost />
      {app.toastMsg && <div className="toast" role="status">{app.toastMsg}</div>}
    </>
  );
}

function Gate() {
  const app = useApp();
  const [minDone, setMinDone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMinDone(true), 2400);
    return () => clearTimeout(t);
  }, []);
  const ready = app.accountReady;
  if (!ready || !minDone) return <Splash onSkip={() => ready && setMinDone(true)} />;
  if (app.me.id && !app.signedIn) return <AuthScreen />;
  return <Shell />;
}

export default function App() {
  return (
    <AppProvider>
      <Gate />
    </AppProvider>
  );
}
