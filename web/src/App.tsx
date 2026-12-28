import { useCallback, useEffect, useState } from "react";
import type { Address, Chain } from "./lib/types";
import { ChainContext } from "./ui/chain-context";
import { Button } from "./ui/components/Controls";
import { Ledger } from "./ui/components/Figures";
import { CloseMark, MenuMark, OutwardMark, WalletIcon } from "./ui/components/Icons";
import { LOGO_FAVICON, Logo } from "./ui/components/Logo";
import { Modal } from "./ui/components/Overlay";
import { RevokeButton } from "./ui/components/Revoke";
import { ledgersAsDuration, toAmountInput, truncateAddress } from "./ui/format";
import { COPY, REPO, useLang } from "./ui/i18n";
import type { Copy } from "./ui/i18n";
import { delegationLedgersLeft, delegationLive } from "./ui/rules";
import { Covenant } from "./ui/pages/Covenant";
import { Home } from "./ui/pages/Home";
import { Position } from "./ui/pages/Position";
import { Venues, readStoredProbe } from "./ui/pages/Venues";
import { useConnection, useVault, useVenueVerdicts } from "./ui/useVault";
import { Assistant } from "./ui/components/Assistant";
import { CAN_TRY, ModeBar, TryFlow, startTry } from "./ui/components/TryIt";
import { APP_COPY, LangContext, WalletContext, useA } from "./ui/app-copy";
import { LiveCursor } from "./ui/cursor";
import "./ui/styles.css";

type Route = "home" | "position" | "venues" | "covenant";
const ROUTE_IDS: Route[] = ["home", "position", "venues", "covenant"];

const PROBE_KEY = "covenant.probe-amount";
/** 100.0000000 XLM: a figure a depositor would actually try. */
const DEFAULT_PROBE = 1_000_000_000n;

function routeFromHash(): Route {
  const id = window.location.hash.replace(/^#\/?/, "");
  return (ROUTE_IDS as string[]).includes(id) ? (id as Route) : "home";
}

/** A plain #name, which is what survives being shared as a link. */
function go(route: Route) {
  window.location.hash = route === "home" ? "" : `#${route}`;
  if (route === "home") window.dispatchEvent(new HashChangeEvent("hashchange"));
}

export function App({ chain, vault }: { chain: Chain; vault: Address }) {
  const [route, setRoute] = useState<Route>(routeFromHash);
  const [lang, setLang] = useLang();
  const t = COPY[lang];
  const a = APP_COPY[lang];
  const [menuOpen, setMenuOpen] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const connection = useConnection(chain);
  // Reads need no wallet; the chain simulates them from an account that does
  // not exist. A visitor sees the vault and every verdict before connecting.
  const view = useVault(chain, vault, true);
  const [probe, setProbeState] = useState<bigint>(() => readStoredProbe(DEFAULT_PROBE));
  const { verdicts, checking } = useVenueVerdicts(chain, view.state, probe);

  useEffect(() => {
    const onHash = () => {
      setRoute(routeFromHash());
      setMenuOpen(false);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>("link[rel='icon']") ?? document.createElement("link");
    link.rel = "icon";
    link.href = LOGO_FAVICON;
    document.head.appendChild(link);
  }, []);

  useEffect(() => {
    const names: Record<Route, string> = {
      home: "Covenant — your money, your rules",
      position: `${t.nav.position} · Covenant`,
      venues: `${t.nav.venues} · Covenant`,
      covenant: `${t.nav.covenant} · Covenant`,
    };
    document.title = names[route];
  }, [route, t]);

  // Once the wallet has connected, the modal that led there has done its job.
  useEffect(() => {
    if (connection.address) setConnecting(false);
  }, [connection.address]);

  const setProbe = useCallback((next: bigint) => {
    setProbeState(next);
    try {
      localStorage.setItem(PROBE_KEY, toAmountInput(next));
    } catch {
      // A browser with storage switched off still works; the amount just resets.
    }
  }, []);

  const state = view.state;
  const inApp = route !== "home";

  const navItems: { id: Route; label: string }[] = [
    { id: "home", label: t.nav.home },
    { id: "position", label: t.nav.position },
    { id: "venues", label: t.nav.venues },
    { id: "covenant", label: t.nav.covenant },
  ];

  return (
    <LangContext.Provider value={{ lang, a }}>
    <WalletContext.Provider value={{ address: connection.address, requestConnect: () => setConnecting(true) }}>
    <ChainContext.Provider value={chain}>
      <LiveCursor />
      <a className="skip-link" href="#main">
        {a.common.skip}
      </a>

      <header className={menuOpen ? "masthead is-open" : "masthead"}>
        <div className="masthead-inner">
          <a
            className="mark"
            href="#"
            onClick={(e) => {
              e.preventDefault();
              go("home");
            }}
            aria-label="Covenant, home"
          >
            <Logo size={26} />
          </a>

          <nav className="nav" aria-label="Sections">
            {navItems.map((r) => (
              <a
                key={r.id}
                href={r.id === "home" ? "#" : `#${r.id}`}
                aria-current={route === r.id ? "page" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  go(r.id);
                }}
              >
                {r.label}
              </a>
            ))}
            {connection.address ? (
              <button type="button" className="nav-disconnect" onClick={connection.disconnect}>
                {t.wallet.disconnect}
              </button>
            ) : null}
          </nav>

          <span className="masthead-spacer" />

          {state ? (
            <span className="ledger-clock" title="Latest ledger read from the network">
              <span className="pulse" aria-hidden="true" />
              <span className="label">{t.ledger}</span>
              <Ledger value={state.ledger} />
            </span>
          ) : null}

          <div className="lang-toggle" role="group" aria-label="Language">
            <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>
              EN
            </button>
            <button type="button" aria-pressed={lang === "es"} onClick={() => setLang("es")}>
              ES
            </button>
          </div>

          {connection.address ? (
            <span className="wallet-chip">
              <span className="dot" aria-hidden="true" />
              <span className="num">{truncateAddress(connection.address, 4, 4)}</span>
              <Button variant="quiet" small onClick={connection.disconnect} className="chip-disconnect">
                {t.wallet.disconnect}
              </Button>
            </span>
          ) : (
            <Button variant="primary" small onClick={() => setConnecting(true)}>
              <span className="connect-full">{t.wallet.connect}</span>
              <span className="connect-short">{t.wallet.connectShort}</span>
            </Button>
          )}

          <button
            type="button"
            className="icon-btn menu-btn"
            aria-expanded={menuOpen}
            aria-label={t.nav.menu}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? (
              <CloseMark />
            ) : (
              <MenuMark />
            )}
          </button>
        </div>
      </header>

      <ModeBar explorer={(id) => chain.explorerContract(id)} />

      {inApp && state && delegationLive(state) ? (
        <div className="standing">
          <div className="standing-inner">
            <div className="standing-text">
              <span className="pulse-dot" aria-hidden="true" />
              {a.standing.short(truncateAddress(state.delegation!.router, 4, 4), ledgersAsDuration(delegationLedgersLeft(state) ?? 0))}
            </div>
            <RevokeButton small state={state} refresh={view.refresh} />
          </div>
        </div>
      ) : null}

      <main id="main" tabIndex={-1}>
        {route === "home" ? (
          <Home t={t} state={state} go={go} />
        ) : view.phase === "loading" ? (
          <Loading />
        ) : view.phase === "error" || !state ? (
          <ReadFailed message={view.error} retry={view.refresh} />
        ) : route === "venues" ? (
          <Venues state={state} probe={probe} setProbe={setProbe} verdicts={verdicts} checking={checking} refresh={view.refresh} />
        ) : route === "covenant" ? (
          <Covenant state={state} refresh={view.refresh} />
        ) : (
          <Position state={state} refresh={view.refresh} loading={view.refreshing} />
        )}
      </main>

      <SiteFooter t={t} explorer={chain.explorerContract(vault)} />

      <Assistant />
      <TryFlow />

      {connecting ? (
        <ConnectModal
          t={t}
          busy={connection.connecting}
          error={connection.error ? a.wallet[connection.error] : null}
          onConnect={connection.connect}
          onTry={() => {
            setConnecting(false);
            startTry();
          }}
          onClose={() => setConnecting(false)}
        />
      ) : null}
    </ChainContext.Provider>
    </WalletContext.Provider>
    </LangContext.Provider>
  );
}

function ConnectModal({
  t,
  busy,
  error,
  onConnect,
  onTry,
  onClose,
}: {
  t: Copy;
  busy: boolean;
  error: string | null;
  onConnect: () => void;
  onTry: () => void;
  onClose: () => void;
}) {
  const a = useA();
  return (
    <Modal
      title={t.connect.title}
      description={t.connect.desc}
      onClose={onClose}
      icon={<WalletIcon />}
    >
      <ul className="connect-points">
        {t.connect.points.map((p, i) => (
          <li key={i}>{p}</li>
        ))}
      </ul>
      {error ? (
        <div className="notice notice-refuse" role="alert">
          {error}
        </div>
      ) : null}
      <div className="form-actions">
        <Button variant="primary" busy={busy} onClick={onConnect}>
          {error ? t.connect.retry : t.connect.choose}
        </Button>
        <Button variant="quiet" onClick={onClose}>
          {t.connect.later}
        </Button>
      </div>
      {CAN_TRY ? (
        <div className="connect-try">
          <p>
            <strong>{a.tryIt.or}</strong> {a.tryIt.pitch}
          </p>
          <Button onClick={onTry}>{a.tryIt.button}</Button>
        </div>
      ) : null}
    </Modal>
  );
}

function SiteFooter({ t, explorer }: { t: Copy; explorer: string }) {
  const bold = (s: string) =>
    s.split("**").map((p, i) => (i % 2 === 1 ? <strong key={i}>{p}</strong> : <span key={i}>{p}</span>));
  return (
    <footer className="site-foot">
      <div className="site-foot-inner">
        <div>
          <a
            className="mark"
            href="#"
            onClick={(e) => {
              e.preventDefault();
              go("home");
            }}
          >
            <Logo size={24} />
          </a>
          <p className="blurb">{t.foot.blurb}</p>
        </div>
        <div>
          <h3>{t.foot.product}</h3>
          <ul>
            <li>
              <a href="#position">{t.nav.position}</a>
            </li>
            <li>
              <a href="#venues">{t.nav.venues}</a>
            </li>
            <li>
              <a href="#covenant">{t.nav.covenant}</a>
            </li>
          </ul>
        </div>
        <div>
          <h3>{t.foot.verify}</h3>
          <ul>
            <li>
              <a href={REPO} target="_blank" rel="noreferrer">
                {t.foot.source} <OutwardMark />
              </a>
            </li>
            <li>
              <a href={`${REPO}/blob/main/AGENTS.md`} target="_blank" rel="noreferrer">
                {t.foot.run} <OutwardMark />
              </a>
            </li>
            <li>
              <a href={explorer} target="_blank" rel="noreferrer">
                {t.foot.explorer} <OutwardMark />
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="legal">
        {t.foot.legal.map((l, i) => (
          <p key={i}>{bold(l)}</p>
        ))}
      </div>
    </footer>
  );
}

function Loading() {
  const a = useA();
  return (
    <div className="page" aria-busy="true">
      <div className="page-head">
        <div className="page-head-text">
          <span className="skeleton" style={{ width: "180px", height: "2em" }} />
        </div>
      </div>
      <div className="standing-sheet">
        {[0, 1, 2, 3].map((i) => (
          <div className="stat" key={i}>
            <span className="skeleton" style={{ width: "40%", marginBottom: "var(--s-3)" }} />
            <span className="skeleton" style={{ height: "1.4em", width: "70%" }} />
          </div>
        ))}
      </div>
      <p className="updating" role="status" style={{ marginTop: "var(--s-4)" }}>
        {a.common.reading}
      </p>
    </div>
  );
}

function ReadFailed({ message, retry }: { message: string | null; retry: () => void }) {
  const a = useA();
  return (
    <div className="page">
      <div className="notice notice-refuse" role="alert">
        {message ?? a.common.readFailed}
        <div className="notice-actions">
          <Button small onClick={retry}>
            {a.common.tryAgain}
          </Button>
        </div>
      </div>
    </div>
  );
}
