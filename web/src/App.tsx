import { useCallback, useEffect, useState } from "react";
import type { Address, Chain } from "./lib/types";
import { ChainContext } from "./ui/chain-context";
import { AddressLink, Ledger } from "./ui/components/Figures";
import { Button } from "./ui/components/Controls";
import { RevokeButton } from "./ui/components/Revoke";
import { ledgerNumber, ledgersAsDuration, toAmountInput, truncateAddress } from "./ui/format";
import { delegationLedgersLeft, delegationLive } from "./ui/rules";
import { Covenant } from "./ui/pages/Covenant";
import { Position } from "./ui/pages/Position";
import { Venues, readStoredProbe } from "./ui/pages/Venues";
import { useConnection, useVault, useVenueVerdicts } from "./ui/useVault";
import "./ui/styles.css";

type Route = "position" | "venues" | "covenant";

const ROUTES: { id: Route; label: string }[] = [
  { id: "position", label: "Position" },
  { id: "venues", label: "Venues" },
  { id: "covenant", label: "Covenant" },
];

const PROBE_KEY = "covenant.probe-amount";
/** 100.0000000 XLM: a figure a depositor would actually try. */
const DEFAULT_PROBE = 1_000_000_000n;

function routeFromHash(): Route {
  const id = window.location.hash.replace(/^#\/?/, "");
  return ROUTES.some((r) => r.id === id) ? (id as Route) : "position";
}

export function App({ chain, vault }: { chain: Chain; vault: Address }) {
  const [route, setRoute] = useState<Route>(routeFromHash);
  const connection = useConnection(chain);
  // Reads need no wallet; the chain simulates them from an account that does
  // not exist. A visitor sees the vault and every verdict before connecting.
  const view = useVault(chain, vault, true);
  const [probe, setProbeState] = useState<bigint>(() => readStoredProbe(DEFAULT_PROBE));
  const { verdicts, checking } = useVenueVerdicts(chain, view.state, probe);

  useEffect(() => {
    const onHash = () => {
      setRoute(routeFromHash());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const setProbe = useCallback((next: bigint) => {
    setProbeState(next);
    try {
      localStorage.setItem(PROBE_KEY, toAmountInput(next));
    } catch {
      // A browser with storage switched off still works; the amount just resets.
    }
  }, []);

  const state = view.state;

  return (
    <ChainContext.Provider value={chain}>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>

      <header className="masthead">
        <div className="masthead-inner">
          <span className="mark">
            Covenant
            <span className="mark-sub">
              Stellar {chain.network}, unaudited, test funds only
            </span>
          </span>
          <span className="masthead-spacer" />
          {state ? (
            <span className="ledger-clock">
              <span>Ledger</span>
              <Ledger value={state.ledger} />
            </span>
          ) : null}
          {connection.address ? (
            <span className="ledger-clock">
              <AddressLink address={connection.address} label="Connected account" />
              <Button variant="quiet" small onClick={connection.disconnect}>
                Disconnect wallet
              </Button>
            </span>
          ) : null}
        </div>
        {state ? (
          <nav className="nav" aria-label="Sections">
            {ROUTES.map((r) => (
              <button
                type="button"
                key={r.id}
                aria-current={route === r.id ? "page" : undefined}
                onClick={() => {
                  window.location.hash = `#/${r.id}`;
                }}
              >
                {r.label}
              </button>
            ))}
          </nav>
        ) : null}
      </header>

      {state && delegationLive(state) ? (
        <div className="standing">
          <div className="standing-inner">
            <div className="standing-text">
              A router holds a standing permission on this vault.
              <span className="sub">
                <span className="num">{truncateAddress(state.delegation!.router, 8, 6)}</span> may
                move funds between allowed venues until ledger{" "}
                <span className="num">{ledgerNumber(state.delegation!.expiresAt)}</span>, about{" "}
                {ledgersAsDuration(delegationLedgersLeft(state) ?? 0)} from now. It cannot withdraw,
                cannot change a rule, and cannot reach a venue you did not allow.
              </span>
            </div>
            <RevokeButton state={state} refresh={view.refresh} />
          </div>
        </div>
      ) : null}

      <main id="main" tabIndex={-1}>
        {!connection.address && route === "position" ? <Gate connection={connection} /> : null}
        {view.phase === "loading" ? (
          <Loading />
        ) : view.phase === "error" || !state ? (
          <ReadFailed message={view.error} retry={view.refresh} />
        ) : route === "venues" ? (
          <Venues
            state={state}
            probe={probe}
            setProbe={setProbe}
            verdicts={verdicts}
            checking={checking}
          />
        ) : route === "covenant" ? (
          <Covenant state={state} refresh={view.refresh} />
        ) : (
          <Position state={state} refresh={view.refresh} loading={view.refreshing} />
        )}
      </main>

      <footer className="page" style={{ paddingTop: 0 }}>
        <p className="updating prose">
          Figures are read from the contracts named on each row and shown to seven decimal places,
          the precision the ledger keeps. Every address links to the block explorer. Nothing on this
          page is advice.
        </p>
      </footer>
    </ChainContext.Provider>
  );
}

function Gate({ connection }: { connection: ReturnType<typeof useConnection> }) {
  return (
    <div className="gate">
      <h1>Your limits live in the contract</h1>
      <p className="lede">
        A router moves this vault&rsquo;s money between yield venues. It cannot break a rule you
        wrote, because the contract re-checks every one of them on every move and reverts.
      </p>
      <p>
        Six rules: which venues, how much may sit in one of them, how drawn a venue may be before
        you could no longer leave it, how much a move must earn, how often a move may happen, and
        the ledger at which the router&rsquo;s permission dies. Two things no rule, router or expiry
        can stand in front of: your withdrawal, and your revocation.
      </p>
      <p>
        Everything below is read from the chain and needs no wallet, verdicts included: each one is
        the network&rsquo;s own answer to the move, asked before anyone signs, and a refusal costs
        nothing but a round trip. Connect only when you want to deposit, withdraw, change a rule or
        revoke the router.
      </p>
      <div className="form-actions">
        <Button variant="primary" busy={connection.connecting} onClick={connection.connect}>
          Connect wallet
        </Button>
      </div>
      {connection.error ? (
        <div className="notice notice-refuse" role="alert" style={{ marginTop: "var(--s-4)" }}>
          {connection.error}
          <div className="notice-actions">
            <Button small onClick={connection.connect}>
              Try again
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Loading() {
  return (
    <div className="page" aria-busy="true">
      <div className="page-head">
        <div className="page-head-text">
          <h1>Vault</h1>
          <p>Reading the vault.</p>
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
      <div className="table-frame" style={{ marginTop: "var(--s-8)" }}>
        <table className="data" role="table">
          <tbody role="rowgroup">
            {[0, 1, 2].map((i) => (
              <tr role="row" key={i}>
                <td role="cell" data-label="">
                  <span className="skeleton" style={{ width: "55%" }} />
                </td>
                <td role="cell" data-label="">
                  <span className="skeleton" style={{ width: "30%" }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="updating" role="status" style={{ marginTop: "var(--s-4)" }}>
        Reading the vault from the network.
      </p>
    </div>
  );
}

function ReadFailed({ message, retry }: { message: string | null; retry: () => void }) {
  return (
    <div className="page">
      <div className="notice notice-refuse" role="alert">
        {message ?? "The vault could not be read just now."}
        <div className="notice-actions">
          <Button small onClick={retry}>
            Try again
          </Button>
        </div>
      </div>
    </div>
  );
}
