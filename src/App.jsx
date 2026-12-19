import { useEffect, useRef, lazy, Suspense } from "react";

// Dev-only emoji lab: the guard is a build-time constant, so the page, its
// fonts and manifest are excluded from production bundles entirely
const EmojiLab = import.meta.env.DEV ? lazy(() => import("./dev/EmojiLab")) : null;
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigationType, useParams } from "react-router-dom";
import { initFCL } from "./services/fcl.service";
import { runSmartSync } from "./services/sync.coordinator";
import { Navbar } from "./components/Navbar";

// Only the landing page ships in the entry bundle. Every other page is
// its own chunk, loaded on demand when visited so startup bandwidth and
// the main thread stay free for IndexedDB seeding and sync.
import { Home } from "./pages/Home";

// Pages export named components; lazy() wants a default
const page = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));

const Plays = page(() => import("./pages/Plays"), "Plays");
const PlayDetail = page(() => import("./pages/PlayDetail"), "PlayDetail");
const Sets = page(() => import("./pages/Sets"), "Sets");
const SetDetail = page(() => import("./pages/SetDetail"), "SetDetail");
const Account = page(() => import("./pages/Account"), "Account");
const AccountOffers = page(() => import("./pages/AccountOffers"), "AccountOffers");

// One page instance per address. Moving between two accounts (the parent
// and child chips, the linked-account arrows) used to reuse the mounted
// page, so a slow load of the account just left could land on the next
// one: its moments, filters, or its lock map saved under the new address.
function AccountPage() {
  const { address } = useParams();
  return <Account key={address} />;
}
function AccountOffersPage() {
  const { address } = useParams();
  return <AccountOffers key={address} />;
}
const Offers = page(() => import("./pages/Offers"), "Offers");
const Settings = page(() => import("./pages/Settings"), "Settings");
const EarlyAdopters = page(() => import("./pages/EarlyAdopters"), "EarlyAdopters");
const Players = page(() => import("./pages/Players"), "Players");
const PlayerDetail = page(() => import("./pages/PlayerDetail"), "PlayerDetail");
const Teams = page(() => import("./pages/Teams"), "Teams");
const TeamDetail = page(() => import("./pages/TeamDetail"), "TeamDetail");
const About = page(() => import("./pages/About"), "About");
const Arenas = page(() => import("./pages/Arenas"), "Arenas");
const Seasons = page(() => import("./pages/Seasons"), "Seasons");
const Calendar = page(() => import("./pages/Calendar"), "Calendar");
const Live = page(() => import("./pages/Live"), "Live");
const Corrections = page(() => import("./pages/Corrections"), "Corrections");
const EditionDetail = page(() => import("./pages/EditionDetail"), "EditionDetail");
const ArenaDetail = page(() => import("./pages/ArenaDetail"), "ArenaDetail");
const Annotate = page(() => import("./pages/Annotate"), "Annotate");
const Assets = page(() => import("./pages/Assets"), "Assets");
const Legacy = page(() => import("./pages/Legacy"), "Legacy");
const Glossary = page(() => import("./pages/Glossary"), "Glossary");
const CubeLab = page(() => import("./pages/CubeLab"), "CubeLab");

// Initialize FCL immediately on load to prevent child components from querying before FCL is ready
initFCL();

/**
 * Scroll on navigation. Forward (PUSH) starts at the top: a link clicked
 * halfway down the plays list must not open the play page halfway down
 * too. Back and forward (POP) return to where the reader was on that
 * history entry: the browser's own restoration fires before a page's data
 * has rendered, when the page is still short, so the position is kept
 * per history key here and restored once the page is tall enough.
 * One exception: the parallel pills on an edition page are links to the
 * same set and play with another subedition suffix, in-page state rather
 * than a new page, so the reader stays where the pills are.
 */
const scrollPositions = new Map();
const editionPage = (pathname) => {
  const m = /^\/editions\/(\d+_\d+)(?:_\d+)?\/?$/.exec(pathname);
  return m ? m[1] : null;
};
function ScrollToTop() {
  const location = useLocation();
  const type = useNavigationType();
  const lastY = useRef(0);
  const prevKey = useRef(location.key);
  const prevPath = useRef(location.pathname);
  useEffect(() => {
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
    const onScroll = () => { lastY.current = window.scrollY; };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    // The entry just left keeps the position it was scrolled to
    if (prevKey.current !== location.key) scrollPositions.set(prevKey.current, lastY.current);
    prevKey.current = location.key;
    const from = prevPath.current;
    prevPath.current = location.pathname;
    if (type === "POP") {
      const target = scrollPositions.get(location.key) || 0;
      if (target > 0) {
        // Wait for the page to grow back to the height it had; give up
        // after two seconds and settle for what is there. Cancelled on
        // the next navigation so an old timer never yanks the new page.
        let tries = 0;
        let timer = null;
        let cancelled = false;
        const attempt = () => {
          if (cancelled) return;
          const max = document.documentElement.scrollHeight - window.innerHeight;
          if (max >= target || tries >= 20) { window.scrollTo(0, Math.min(target, Math.max(0, max))); return; }
          tries++;
          timer = setTimeout(attempt, 100);
        };
        attempt();
        return () => {
          cancelled = true;
          if (timer !== null) clearTimeout(timer);
        };
      }
    }
    const edition = editionPage(location.pathname);
    if (edition && edition === editionPage(from)) return undefined;
    window.scrollTo(0, 0);
    return undefined;
  }, [location.key, type, location.pathname]);
  return null;
}

function App() {
  // Initialize database sync on startup
  useEffect(() => {
    runSmartSync();
  }, []);

  return (
    <Router>
      <ScrollToTop />
      {/* Premium Glassmorphic Header */}
      <Navbar />

      {/* Main Pages Content Container */}
      <main className="app-main">
        <Suspense fallback={<div className="loader-container"><div className="spinner"></div></div>}>
        <Routes>
          {import.meta.env.DEV && EmojiLab && (
            <Route path="/dev/emoji" element={<Suspense fallback={null}><EmojiLab /></Suspense>} />
          )}
          <Route path="/" element={<Home />} />
          <Route path="/plays" element={<Plays />} />
          <Route path="/plays/:playID" element={<PlayDetail />} />
          <Route path="/sets" element={<Sets />} />
          <Route path="/sets/:setID" element={<SetDetail />} />
          <Route path="/editions/:editionKey" element={<EditionDetail />} />
          <Route path="/corrections" element={<Corrections />} />
          <Route path="/account/:address" element={<AccountPage />} />
          <Route path="/account/:address/offers" element={<AccountOffersPage />} />
          <Route path="/offers" element={<Offers />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/about/early-adopters" element={<EarlyAdopters />} />
          <Route path="/early-adopters" element={<Navigate to="/about/early-adopters" replace />} />
          <Route path="/players" element={<Players />} />
          <Route path="/players/:playerName" element={<PlayerDetail />} />
           <Route path="/teams" element={<Teams />} />
          <Route path="/teams/:teamID" element={<TeamDetail />} />
          <Route path="/seasons" element={<Seasons />} />
          <Route path="/arenas" element={<Arenas />} />
          <Route path="/arenas/:arenaName" element={<ArenaDetail />} />
          <Route path="/about" element={<About />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/calendar/:date" element={<Calendar />} />
          <Route path="/live" element={<Live />} />
          {/* Experimental frame annotator; no nav link yet */}
          <Route path="/annotate" element={<Annotate />} />
          <Route path="/assets" element={<Assets />} />
          {/* Old nbatopshot.com links: a paste box, and the old path mirrored
              under /legacy/ redirects straight through when it resolves */}
          <Route path="/legacy" element={<Legacy />} />
          <Route path="/legacy/*" element={<Legacy />} />
          <Route path="/glossary" element={<Glossary />} />
          <Route path="/cube" element={<CubeLab />} />
          {/* The page shipped as /marketplace for a day; keep old links alive */}
          <Route path="/marketplace" element={<Navigate to="/live" replace />} />
          <Route
            path="*"
            element={
              <div className="glass-panel text-center" style={{ padding: "60px 20px" }}>
                <h2>Page not found</h2>
                <p className="text-muted mt-8">There is nothing at this address.</p>
                <a href="/" className="btn-primary mt-20" style={{ display: "inline-flex" }}>Home</a>
              </div>
            }
          />
        </Routes>
        </Suspense>
      </main>

      {/* Embedded Global Styles for Layout structure */}
      <style>{`
        .app-main {
          padding: 0 24px 60px;
          width: 100%;
          min-width: 0;
          box-sizing: border-box;
        }
      `}</style>
    </Router>
  );
}

export default App;
