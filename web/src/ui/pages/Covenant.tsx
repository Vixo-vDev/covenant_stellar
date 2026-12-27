import { useEffect, useMemo, useState } from "react";
import type { Rules, TxResult, VaultState } from "../../lib/types";
import { useChain } from "../chain-context";
import { AddressLink, Ledger, Percent, Points, TxLink } from "../components/Figures";
import { Button, Field, useValidatedField } from "../components/Controls";
import { ConfirmDialog } from "../components/Overlay";
import { RevokeButton } from "../components/Revoke";
import * as journal from "../journal";
import { bps, ledgerNumber, ledgersAsDuration, stroops, truncateAddress } from "../format";
import { concentrationCap, cooldownLeft, delegationLedgersLeft, delegationLive } from "../rules";

const SECTIONS = [
  { id: "terms", label: "The covenant" },
  { id: "venues", label: "Venues you allow" },
  { id: "limits", label: "Limits" },
  { id: "router", label: "Standing permission" },
] as const;

/** Kept outside the component so switching pages does not discard a half-made edit. */
const draft: { limits: LimitsDraft | null } = { limits: null };

interface LimitsDraft {
  cap: string;
  ceiling: string;
  gain: string;
  interval: string;
}

export function Covenant({
  state,
  refresh,
}: {
  state: VaultState;
  refresh: () => void;
}) {
  const [active, setActive] = useState<string>("terms");

  useEffect(() => {
    const headings = SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    const observer = new IntersectionObserver(
      (items) => {
        const visible = items.filter((i) => i.isIntersecting);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-120px 0px -60% 0px" },
    );
    for (const h of headings) observer.observe(h);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="page">
      <header className="page-head">
        <div className="page-head-text">
          <h1>Covenant</h1>
          <p>
            The rules this vault enforces. Only the owner can change them, and the contract
            re-checks every one of them on every move a router makes.
          </p>
        </div>
      </header>

      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Covenant sections">
          {SECTIONS.map((s) => (
            <button
              type="button"
              key={s.id}
              aria-current={active === s.id ? "true" : undefined}
              onClick={() => {
                const target = document.getElementById(s.id);
                const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                target?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
                target?.focus({ preventScroll: true });
              }}
            >
              {s.label}
            </button>
          ))}
        </nav>

        <div>
          <Terms state={state} />
          <Allowlist state={state} refresh={refresh} />
          <Limits state={state} refresh={refresh} />
          <Router state={state} refresh={refresh} />
        </div>
      </div>
    </div>
  );
}

function Terms({ state }: { state: VaultState }) {
  const { rules } = state;
  const left = delegationLedgersLeft(state);
  const cooldown = cooldownLeft(state);

  return (
    <section className="section" style={{ marginTop: 0 }}>
      <div className="section-head">
        <h2 id="terms" tabIndex={-1}>The covenant, as it stands</h2>
        <p>
          Six sentences, each one a check inside the contract. A move that fails any of them
          reverts, and the money does not leave the vault.
        </p>
      </div>
      <div className="panel panel-pad">
        <dl className="kv terms">
          <dt>Only these venues, ever</dt>
          <dd>
            {rules.venues.length} addresses, written into the contract. Anything else is refused on
            sight.
          </dd>

          <dt>Never more than this in one venue</dt>
          <dd>
            <Percent value={rules.maxVenueBps} /> of the vault, which is {stroops(concentrationCap(state))}{" "}
            XLM at today&rsquo;s total.
          </dd>

          <dt>Never a venue you could not leave</dt>
          <dd>
            Refuse any venue <Percent value={rules.maxUtilBps} /> drawn or worse, whatever it pays.
          </dd>

          <dt>Not for a trivial gain</dt>
          <dd>
            A move between venues must earn at least <Points value={rules.minGainBps} /> more,
            measured by the contract from the venues themselves.
          </dd>

          <dt>Not more often than this</dt>
          <dd>
            {rules.minInterval} ledgers between moves, about {ledgersAsDuration(rules.minInterval)}.{" "}
            {cooldown > 0
              ? `${cooldown} still to run.`
              : state.lastMove === 0
                ? "No move has been made yet."
                : `Last move was ${state.ledger - state.lastMove} ledgers ago.`}
          </dd>

          <dt>And not after this ledger</dt>
          <dd>
            {state.delegation ? (
              <>
                Ledger <Ledger value={state.delegation.expiresAt} />
                {left !== null && left >= 0
                  ? `, which is ${left} ledgers away, about ${ledgersAsDuration(left)}.`
                  : ". That ledger has passed, so the permission is already dead."}
              </>
            ) : (
              "No permission is outstanding. Only the owner can move this money."
            )}
          </dd>
        </dl>
      </div>
    </section>
  );
}

function Allowlist({ state, refresh }: { state: VaultState; refresh: () => void }) {
  const chain = useChain();
  const [selected, setSelected] = useState<string[]>(state.rules.venues);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TxResult | null>(null);
  const chainVenues = state.rules.venues.join(",");

  useEffect(() => {
    setSelected(state.rules.venues);
    // Re-sync whenever the chain's own list changes under us.
  }, [chainVenues]); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = selected.join(",") !== chainVenues;
  const orphaned = state.venues.filter((v) => v.balance > 0n && !selected.includes(v.address));

  function save() {
    setBusy(true);
    setResult(null);
    chain
      .setRules(state.vault, { ...state.rules, venues: selected })
      .then((r) => {
        setResult(r);
        journal.record({
          ledger: state.ledger,
          signed: true,
          verdict: r.ok ? "settled" : "failed",
          title: `Set the allowlist to ${selected.length} ${selected.length === 1 ? "venue" : "venues"}`,
          detail: r.ok ? undefined : r.message,
          errorCode: r.errorCode,
          errorName: r.errorName,
          hash: r.hash,
        });
        if (r.ok) refresh();
      })
      .catch(() =>
        setResult({ ok: false, message: "The change was not sent. Check the wallet, then try again." }),
      )
      .finally(() => setBusy(false));
  }

  return (
    <section className="section">
      <div className="section-head">
        <h2 id="venues" tabIndex={-1}>Venues you allow</h2>
        <p>
          A venue off this list cannot hold a single stroop of this vault, whatever it pays and
          whoever proposes it.
        </p>
      </div>
      <ul className="allowlist">
        {state.venues.map((v) => {
          const checked = selected.includes(v.address);
          return (
            <li key={v.address}>
              <input
                type="checkbox"
                id={`allow-${v.address}`}
                checked={checked}
                onChange={(e) =>
                  setSelected((prev) =>
                    e.target.checked ? [...prev, v.address] : prev.filter((a) => a !== v.address),
                  )
                }
              />
              <label htmlFor={`allow-${v.address}`} className="grow">
                {v.label}
                <span className="row-sub">
                  {v.balance > 0n
                    ? `Holds ${stroops(v.balance)} XLM`
                    : v.real
                      ? "Reads a live pool, holds nothing yet"
                      : "A test instrument, holds nothing yet"}
                </span>
              </label>
              <span className="col-pad">
                <AddressLink address={v.address} label={v.label} />
              </span>
            </li>
          );
        })}
      </ul>

      {orphaned.length > 0 ? (
        <div className="notice notice-refuse" style={{ marginTop: "var(--s-3)" }} role="alert">
          {orphaned.map((v) => v.label).join(" and ")}{" "}
          {orphaned.length === 1 ? "holds" : "hold"} money and would come off the list. Withdrawal
          unwinds venues in allowlist order, so funds in a venue that is no longer listed stay where
          they are. Take the money out first.
        </div>
      ) : null}

      <div className="form-actions">
        <Button variant="primary" busy={busy} onClick={save}>
          Save the allowlist
        </Button>
        <Button onClick={() => setSelected(state.rules.venues)}>Discard changes</Button>
        {dirty ? <span className="updating">{selected.length} selected, not yet saved.</span> : null}
      </div>
      <Receipt result={result} subject="allowlist" />
    </section>
  );
}

function percentToBps(raw: string): number | null {
  const t = raw.trim().replace(/%$/, "");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return null;
  const value = Math.round(Number(t) * 100);
  return Number.isFinite(value) ? value : null;
}

function bpsToPercentInput(v: number): string {
  return (v / 100).toFixed(2);
}

function Limits({ state, refresh }: { state: VaultState; refresh: () => void }) {
  const chain = useChain();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TxResult | null>(null);
  const [confirming, setConfirming] = useState<Rules | null>(null);

  const fromChain: LimitsDraft = useMemo(
    () => ({
      cap: bpsToPercentInput(state.rules.maxVenueBps),
      ceiling: bpsToPercentInput(state.rules.maxUtilBps),
      gain: String(state.rules.minGainBps),
      interval: String(state.rules.minInterval),
    }),
    [state.rules.maxVenueBps, state.rules.maxUtilBps, state.rules.minGainBps, state.rules.minInterval],
  );

  const start = draft.limits ?? fromChain;

  const cap = useValidatedField(start.cap, (raw) => {
    const v = percentToBps(raw);
    if (v === null) return "Enter a share of the vault as a percentage, such as 40.00";
    if (v === 0) return "A cap of zero would leave the vault unable to hold anything";
    if (v > 10_000) return "A cap cannot exceed 100.00% of the vault";
    return null;
  });
  const ceiling = useValidatedField(start.ceiling, (raw) => {
    const v = percentToBps(raw);
    if (v === null) return "Enter a utilisation ceiling as a percentage, such as 90.00";
    if (v > 10_000) return "A ceiling cannot exceed 100.00%";
    return null;
  });
  const gain = useValidatedField(start.gain, (raw) => {
    if (!/^\d{1,5}$/.test(raw.trim())) return "Enter the minimum gain in basis points, such as 150";
    return null;
  });
  const interval = useValidatedField(start.interval, (raw) => {
    if (!/^\d{1,7}$/.test(raw.trim())) return "Enter a number of ledgers, such as 12";
    return null;
  });

  const current: LimitsDraft = {
    cap: cap.value,
    ceiling: ceiling.value,
    gain: gain.value,
    interval: interval.value,
  };
  const dirty =
    current.cap !== fromChain.cap ||
    current.ceiling !== fromChain.ceiling ||
    current.gain !== fromChain.gain ||
    current.interval !== fromChain.interval;

  useEffect(() => {
    draft.limits = dirty ? { ...current } : null;
  }, [dirty, current.cap, current.ceiling, current.gain, current.interval]); // eslint-disable-line react-hooks/exhaustive-deps

  function proposed(): Rules | null {
    const errors = [cap.check(), ceiling.check(), gain.check(), interval.check()];
    const firstBad = [cap, ceiling, gain, interval].find((_, i) => errors[i]);
    if (firstBad) {
      firstBad.ref.current?.focus();
      firstBad.ref.current?.scrollIntoView({ block: "center" });
      return null;
    }
    return {
      venues: state.rules.venues,
      maxVenueBps: percentToBps(cap.value)!,
      maxUtilBps: percentToBps(ceiling.value)!,
      minGainBps: Number(gain.value.trim()),
      minInterval: Number(interval.value.trim()),
    };
  }

  function loosenings(next: Rules): string[] {
    const out: string[] = [];
    if (next.maxVenueBps > state.rules.maxVenueBps) {
      out.push(
        `the single-venue cap from ${bps(state.rules.maxVenueBps)} to ${bps(next.maxVenueBps)}`,
      );
    }
    if (next.maxUtilBps > state.rules.maxUtilBps) {
      out.push(`the exit ceiling from ${bps(state.rules.maxUtilBps)} to ${bps(next.maxUtilBps)}`);
    }
    if (next.minGainBps < state.rules.minGainBps) {
      out.push(`the minimum gain from ${state.rules.minGainBps} bps to ${next.minGainBps} bps`);
    }
    if (next.minInterval < state.rules.minInterval) {
      out.push(
        `the gap between moves from ${state.rules.minInterval} ledgers to ${next.minInterval}`,
      );
    }
    return out;
  }

  function submit() {
    const next = proposed();
    if (!next) return;
    if (loosenings(next).length > 0) {
      setConfirming(next);
      return;
    }
    commit(next);
  }

  function commit(next: Rules) {
    setBusy(true);
    setResult(null);
    setConfirming(null);
    chain
      .setRules(state.vault, next)
      .then((r) => {
        setResult(r);
        journal.record({
          ledger: state.ledger,
          signed: true,
          verdict: r.ok ? "settled" : "failed",
          title: `Set the limits: cap ${bps(next.maxVenueBps)}, exit ceiling ${bps(next.maxUtilBps)}, gain ${next.minGainBps} bps, gap ${next.minInterval} ledgers`,
          detail: r.ok ? undefined : r.message,
          errorCode: r.errorCode,
          errorName: r.errorName,
          hash: r.hash,
        });
        if (r.ok) {
          draft.limits = null;
          refresh();
        }
      })
      .catch(() =>
        setResult({ ok: false, message: "The change was not sent. Check the wallet, then try again." }),
      )
      .finally(() => setBusy(false));
  }

  return (
    <section className="section">
      <div className="section-head">
        <h2 id="limits" tabIndex={-1}>Limits</h2>
        <p>
          Four numbers. Raising a cap or a ceiling widens what a router may do with your money, so
          that change is confirmed by name before it is signed.
        </p>
      </div>
      <div className="panel panel-pad">
        <div className="field-row" style={{ alignItems: "flex-start" }}>
          <Field
            narrow
            label="Most in one venue"
            htmlFor={cap.id}
            error={cap.error}
            hint={`Today that is ${stroops(concentrationCap(state))} XLM.`}
          >
            <input {...cap.inputProps} className="num-input" inputMode="decimal" autoComplete="off" placeholder="40.00" />
          </Field>
          <Field
            narrow
            label="Refuse a venue drawn past"
            htmlFor={ceiling.id}
            error={ceiling.error}
            hint="The exit rule. Blend's own pool ceiling is 95.00%."
          >
            <input
              {...ceiling.inputProps}
              className="num-input"
              inputMode="decimal"
              autoComplete="off"
              placeholder="90.00"
            />
          </Field>
        </div>
        <div className="field-row" style={{ alignItems: "flex-start", marginTop: "var(--s-4)" }}>
          <Field
            narrow
            label="Least gain worth a move"
            htmlFor={gain.id}
            error={gain.error}
            hint="In basis points. 150 is 1.5 points of extra yield."
          >
            <input {...gain.inputProps} className="num-input" inputMode="numeric" autoComplete="off" placeholder="150" />
          </Field>
          <Field
            narrow
            label="Ledgers between moves"
            htmlFor={interval.id}
            error={interval.error}
            hint={`${interval.value.trim() === "" ? "12" : interval.value} ledgers is about ${ledgersAsDuration(Number(interval.value.trim()) || 0)}.`}
          >
            <input
              {...interval.inputProps}
              className="num-input"
              inputMode="numeric"
              autoComplete="off"
              placeholder="12"
            />
          </Field>
        </div>

        <div className="form-actions">
          <Button variant="primary" busy={busy} onClick={submit}>
            Save the limits
          </Button>
          <Button
            onClick={() => {
              cap.reset(fromChain.cap);
              ceiling.reset(fromChain.ceiling);
              gain.reset(fromChain.gain);
              interval.reset(fromChain.interval);
              draft.limits = null;
            }}
          >
            Discard changes
          </Button>
          {dirty ? <span className="updating">Edited, not yet signed.</span> : null}
        </div>
        <Receipt result={result} subject="limits" />
      </div>

      {confirming ? (
        <ConfirmDialog
          title="Loosen your own covenant?"
          body={
            <>
              <p>
                This widens what a router may do with your money: {loosenings(confirming).join("; ")}
                .
              </p>
              <p style={{ marginTop: "var(--s-3)" }}>
                The contract will enforce the new line from the next move onward. Venues that are
                refused today may be open after this.
              </p>
            </>
          }
          confirmLabel="Loosen the covenant"
          busy={busy}
          onConfirm={() => commit(confirming)}
          onCancel={() => setConfirming(null)}
        />
      ) : null}
    </section>
  );
}

const EXPIRY_PRESETS = [
  { label: "One hour, about 720 ledgers", ledgers: 720 },
  { label: "One day, about 17,280 ledgers", ledgers: 17_280 },
  { label: "One week, about 120,960 ledgers", ledgers: 120_960 },
] as const;

function Router({ state, refresh }: { state: VaultState; refresh: () => void }) {
  const chain = useChain();
  const [busy, setBusy] = useState<"delegate" | "revoke" | null>(null);
  const [result, setResult] = useState<TxResult | null>(null);
  const [preset, setPreset] = useState<number>(EXPIRY_PRESETS[1].ledgers);

  const live = delegationLive(state);
  const left = delegationLedgersLeft(state);

  const router = useValidatedField("", (raw) => {
    const t = raw.trim();
    if (t === "") return "Enter the router's address, starting with G or C";
    if (!/^[GC][A-Z2-7]{55}$/.test(t)) {
      return "A Stellar address is 56 characters, starting with G for an account or C for a contract";
    }
    return null;
  });

  function delegate() {
    if (router.check()) {
      router.ref.current?.focus();
      return;
    }
    const address = router.value.trim();
    const expiresAt = state.ledger + preset;
    setBusy("delegate");
    setResult(null);
    chain
      .delegate(state.vault, address, expiresAt)
      .then((r) => {
        setResult(r);
        journal.record({
          ledger: state.ledger,
          signed: true,
          verdict: r.ok ? "settled" : "failed",
          title: `Delegated ${truncateAddress(address, 6, 4)} until ledger ${ledgerNumber(expiresAt)}`,
          detail: r.ok ? undefined : r.message,
          errorCode: r.errorCode,
          errorName: r.errorName,
          hash: r.hash,
        });
        if (r.ok) {
          router.reset("");
          refresh();
        }
      })
      .catch(() =>
        setResult({ ok: false, message: "The delegation was not sent. Check the wallet, then try again." }),
      )
      .finally(() => setBusy(null));
  }

  return (
    <section className="section">
      <div className="section-head">
        <h2 id="router" tabIndex={-1}>Standing permission</h2>
        <p>
          A router may propose moves within the covenant. It can never withdraw, never change a
          rule, and never reach a venue you did not allow.
        </p>
      </div>

      {state.delegation ? (
        <div className={live ? "danger-zone" : "panel panel-pad"}>
          <dl className="kv">
            <dt>Router</dt>
            <dd>
              <AddressLink address={state.delegation.router} head={8} tail={6} label="Router" />
            </dd>
            <dt>Runs until</dt>
            <dd>
              ledger <Ledger value={state.delegation.expiresAt} />
              {left !== null && left >= 0 ? (
                <>, {left} ledgers away, about {ledgersAsDuration(left)}</>
              ) : (
                ", already lapsed"
              )}
            </dd>
            <dt>Last move</dt>
            <dd>
              {state.lastMove === 0 ? (
                "none yet"
              ) : (
                <>
                  ledger <Ledger value={state.lastMove} />, {state.ledger - state.lastMove} ledgers
                  ago
                </>
              )}
            </dd>
          </dl>
          {live ? (
            <div className="form-actions">
              <RevokeButton state={state} refresh={refresh} onResult={setResult} />
              <span className="updating">
                One call, effective on the next instruction it tries. Nothing can block it.
              </span>
            </div>
          ) : (
            <p className="field-hint" style={{ marginTop: "var(--s-3)" }}>
              This permission has lapsed on its own. The router can make no move.
            </p>
          )}
        </div>
      ) : (
        <div className="panel panel-pad">
          <h3>No router holds a permission</h3>
          <p className="field-hint" style={{ marginTop: "var(--s-1)" }}>
            Only the owner can move this money. Delegate below to let a router work inside the
            covenant.
          </p>
        </div>
      )}

      <div className="panel panel-pad" style={{ marginTop: "var(--s-4)" }}>
        <h3>{state.delegation ? "Replace the router" : "Delegate a router"}</h3>
        <div style={{ marginTop: "var(--s-4)" }}>
          <Field
            label="Router address"
            htmlFor={router.id}
            error={router.error}
            hint="An account (G…) or a contract (C…). It is checked against this address on every call."
          >
            <input
              {...router.inputProps}
              className="num-input"
              autoComplete="off"
              spellCheck={false}
              placeholder="GAOZBFJ…IMKN"
            />
          </Field>
          <Field
            label="Permission lapses after"
            htmlFor="expiry-preset"
            hint={`Ledger ${ledgerNumber(state.ledger + preset)}, counting from the ledger now. The contract stops obeying the router at that point whether or not you remember.`}
          >
            <select
              id="expiry-preset"
              value={preset}
              onChange={(e) => setPreset(Number(e.target.value))}
            >
              {EXPIRY_PRESETS.map((p) => (
                <option key={p.ledgers} value={p.ledgers}>
                  {p.label}
                </option>
              ))}
            </select>
          </Field>
          <div className="form-actions">
            <Button variant="primary" busy={busy === "delegate"} onClick={delegate}>
              {state.delegation ? "Replace the router" : "Delegate the router"}
            </Button>
          </div>
        </div>
        <Receipt result={result} subject="permission" />
      </div>

    </section>
  );
}

function Receipt({ result, subject }: { result: TxResult | null; subject: string }) {
  if (!result) return null;
  return (
    <div
      className={result.ok ? "notice notice-done" : "notice notice-refuse"}
      role="status"
      style={{ marginTop: "var(--s-4)" }}
    >
      {result.ok ? (
        <>
          The {subject} is set on chain.
          {result.hash ? (
            <>
              {" "}
              <TxLink hash={result.hash} />
            </>
          ) : null}
        </>
      ) : (
        <>
          The {subject} was not changed. {result.message ?? "Try again in a moment."}
          {result.errorName ? (
            <>
              {" "}
              <span className="code-tag">
                Error(Contract, #{result.errorCode}) {result.errorName}
              </span>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
