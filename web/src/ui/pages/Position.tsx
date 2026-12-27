import { useMemo, useState, useSyncExternalStore } from "react";
import type { Chain, TxResult, VaultState } from "../../lib/types";
import { useChain } from "../chain-context";
import { Amount, AddressLink, Ledger, Percent, TxLink } from "../components/Figures";
import { Button, Field, useValidatedField } from "../components/Controls";
import { SlideOver } from "../components/Overlay";
import * as journal from "../journal";
import { clockTime, ledgerNumber, parseAmount, stroops } from "../format";
import {
  BPS,
  concentrationCap,
  delegationLedgersLeft,
  delegationLive,
  investedOf,
  totalOf,
} from "../rules";

type Tab = "holdings" | "journal";

export function Position({
  state,
  refresh,
  loading,
}: {
  state: VaultState;
  refresh: () => void;
  loading: boolean;
}) {
  const chain = useChain();
  const [tab, setTab] = useState<Tab>("holdings");
  const [sheet, setSheet] = useState<"deposit" | "withdraw" | null>(null);

  const total = totalOf(state);
  const invested = investedOf(state);
  const holding = state.venues.filter((v) => v.balance > 0n);
  const ledgersLeft = delegationLedgersLeft(state);

  return (
    <div className="page">
      <header className="page-head">
        <div className="page-head-text">
          <h1>Vault</h1>
          <dl className="kv" style={{ marginTop: "var(--s-3)" }}>
            <dt>Contract</dt>
            <dd>
              <AddressLink address={state.vault} head={8} tail={6} label="Vault contract" />
            </dd>
            <dt>Owner</dt>
            <dd>
              <AddressLink address={state.owner} head={8} tail={6} label="Owner account" />
            </dd>
            <dt>Asset</dt>
            <dd>
              XLM <AddressLink address={state.token} label="XLM asset contract" />
            </dd>
            <dt>Router</dt>
            <dd>
              {state.delegation && delegationLive(state) ? (
                <>
                  <AddressLink address={state.delegation.router} label="Delegated router" /> until
                  ledger <Ledger value={state.delegation.expiresAt} />
                </>
              ) : state.delegation ? (
                <>Permission expired at ledger <Ledger value={state.delegation.expiresAt} /></>
              ) : (
                "None. No address but the owner can move this money."
              )}
            </dd>
          </dl>
        </div>
        <div className="page-actions">
          <Button variant="primary" onClick={() => setSheet("deposit")}>
            Deposit XLM
          </Button>
          <Button onClick={() => setSheet("withdraw")}>Withdraw XLM</Button>
        </div>
      </header>

      <div className="nav" style={{ padding: 0, marginBottom: "var(--s-4)" }}>
        <button
          type="button"
          aria-current={tab === "holdings" ? "page" : undefined}
          onClick={() => setTab("holdings")}
        >
          Holdings
        </button>
        <button
          type="button"
          aria-current={tab === "journal" ? "page" : undefined}
          onClick={() => setTab("journal")}
        >
          Journal
        </button>
      </div>

      {tab === "holdings" ? (
        <>
          <div className="standing-sheet">
            <div className="stat">
              <span className="stat-label">Total held</span>
              <Amount value={total} lead />
              <span className="stat-note">Idle balance plus every allowed venue.</span>
            </div>
            <div className="stat">
              <span className="stat-label">Idle</span>
              <Amount value={state.idle} lead />
              <span className="stat-note">
                In the vault, earning nothing, withdrawable at once.
              </span>
            </div>
            <div className="stat">
              <span className="stat-label">At work in venues</span>
              <Amount value={invested} lead />
              <span className="stat-note">
                Across {holding.length} {holding.length === 1 ? "venue" : "venues"}, unwound on
                withdrawal.
              </span>
            </div>
            <div className="stat">
              <span className="stat-label">Cap per venue</span>
              <Amount value={concentrationCap(state)} lead />
              <span className="stat-note">
                <Percent value={state.rules.maxVenueBps} /> of the total, re-checked on every move.
              </span>
            </div>
          </div>

          <section className="section">
            <div className="section-head">
              <h2>Where the money sits</h2>
              <p>
                Read from the vault at ledger {ledgerNumber(state.ledger)}. Venue balances include
                interest accrued since the deposit, which is why they rarely end in zeros.
              </p>
            </div>
            <div className="table-frame">
              <table className="data" role="table">
                <thead role="rowgroup">
                  <tr role="row">
                    <th role="columnheader" scope="col">Venue</th>
                    <th role="columnheader" scope="col" className="right">
                      Yield
                    </th>
                    <th role="columnheader" scope="col" className="right">
                      Utilisation
                    </th>
                    <th role="columnheader" scope="col" className="right">
                      Held
                    </th>
                    <th role="columnheader" scope="col" className="right">
                      Share of vault
                    </th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {holding.length === 0 ? (
                    <tr role="row">
                      <td role="cell" colSpan={5} data-label="">
                        <div className="empty">
                          <h3>Nothing is at work yet</h3>
                          <p>
                            Every XLM in this vault is idle. A venue can only take it if the
                            covenant allows that venue, at that amount, right now.
                          </p>
                          <a className="btn" href="#/venues">
                            Review venues
                          </a>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    holding.map((v) => {
                      const share = total > 0n ? Number((v.balance * BigInt(BPS)) / total) : 0;
                      return (
                        <tr role="row" key={v.address}>
                          <td role="cell" data-label="">
                            <span className="row-title">{v.label}</span>
                            <span className="row-sub">
                              <AddressLink address={v.address} label={v.label} />
                              {v.real ? ", reads a live pool" : ", a test instrument"}
                            </span>
                          </td>
                          <td role="cell" className="right" data-label="Yield">
                            <Percent value={v.apyBps} />
                          </td>
                          <td role="cell" className="right" data-label="Utilisation">
                            <Percent value={v.utilBps} />
                          </td>
                          <td role="cell" className="right" data-label="Held">
                            <Amount value={v.balance} />
                          </td>
                          <td role="cell" className="right" data-label="Share of vault">
                            <Percent value={share} />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <h2>What nothing can block</h2>
            </div>
            <div className="panel guarantees">
              <div>
                <h3>Your withdrawal</h3>
                <p>
                  Withdrawal takes idle funds first, then unwinds venues in allowlist order until
                  your amount is covered. No rule, router, expiry or cooldown sits in front of it;
                  there is no path in the contract that can refuse it.
                </p>
              </div>
              <div>
              <h3>Your revocation</h3>
              <p>
                One call removes the router&rsquo;s permission, and it takes effect on the next
                instruction the router tries.{" "}
                {ledgersLeft !== null && ledgersLeft >= 0 ? (
                  <>
                    The current permission would lapse on its own at ledger{" "}
                    <Ledger value={state.delegation!.expiresAt} /> in any case.
                  </>
                ) : (
                  <>No permission is outstanding.</>
                )}
              </p>
              </div>
            </div>
          </section>
        </>
      ) : (
        <Journal />
      )}

      {sheet === "deposit" ? (
        <MoveFunds
          mode="deposit"
          state={state}
          chain={chain}
          onDone={refresh}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === "withdraw" ? (
        <MoveFunds
          mode="withdraw"
          state={state}
          chain={chain}
          onDone={refresh}
          onClose={() => setSheet(null)}
        />
      ) : null}

      {loading ? (
        <p className="updating" style={{ marginTop: "var(--s-4)" }} role="status">
          Re-reading the vault.
        </p>
      ) : null}
    </div>
  );
}

function Journal() {
  const entries = useSyncExternalStore(journal.subscribe, journal.snapshot);

  return (
    <section>
      <div className="section-head">
        <h2>Journal</h2>
        <p>
          What this interface asked the chain, and what the chain answered. Simulated checks never
          reach the ledger, so a refusal recorded here cost nothing but a round trip. This is not
          the vault&rsquo;s on-chain history: it starts when the page opens.
        </p>
      </div>
      <div className="table-frame">
        {entries.length === 0 ? (
          <div className="empty">
            <h3>Nothing asked yet</h3>
            <p>
              Open the venues page and the interface will put every venue to the chain. Each answer
              lands here.
            </p>
            <a className="btn" href="#/venues">
              Review venues
            </a>
          </div>
        ) : (
          <ul className="journal">
            {entries.map((e) => (
              <li
                key={e.id}
                className={
                  e.verdict === "refused" || e.verdict === "failed"
                    ? "refused"
                    : e.verdict === "settled"
                      ? "settled"
                      : ""
                }
              >
                <span className="journal-when">
                  {clockTime(e.at)}
                  <br />
                  <span style={{ color: "var(--ink-3)" }}>#{ledgerNumber(e.ledger)}</span>
                </span>
                <span className="journal-what">
                  {e.title}
                  <span className="journal-why">
                    {e.signed ? "Signed and submitted." : "Simulated, never submitted."}
                    {e.detail ? ` ${e.detail}` : ""}
                    {e.errorName ? (
                      <>
                        {" "}
                        <span className="code-tag">
                          Error(Contract, #{e.errorCode}) {e.errorName}
                        </span>
                      </>
                    ) : null}
                    {e.hash ? (
                      <>
                        {" "}
                        <TxLink hash={e.hash} />
                      </>
                    ) : null}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/** Deposit and withdrawal differ by one word and one ceiling, so they share a form. */
function MoveFunds({
  mode,
  state,
  chain,
  onDone,
  onClose,
}: {
  mode: "deposit" | "withdraw";
  state: VaultState;
  chain: Chain;
  onDone: () => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TxResult | null>(null);
  const total = totalOf(state);
  const ceiling = mode === "withdraw" ? total : null;

  const validate = useMemo(
    () => (raw: string) => {
      const parsed = parseAmount(raw);
      if (raw.trim() === "") return "Enter an amount in XLM, such as 100.0000000";
      if (parsed === null) return "Enter an amount in XLM with up to seven decimal places";
      if (parsed <= 0n) return "Enter an amount above zero";
      if (ceiling !== null && parsed > ceiling) {
        return `This vault holds ${stroops(ceiling)} XLM in total`;
      }
      return null;
    },
    [ceiling],
  );

  const field = useValidatedField("", validate);

  function submit() {
    if (field.check()) {
      field.ref.current?.focus();
      return;
    }
    const amount = parseAmount(field.value);
    if (amount === null) return;
    setBusy(true);
    setResult(null);
    const call = mode === "deposit" ? chain.deposit(state.vault, amount) : chain.withdraw(state.vault, amount);
    call
      .then((r) => {
        setResult(r);
        journal.record({
          ledger: state.ledger,
          signed: true,
          verdict: r.ok ? "settled" : "failed",
          title: `${mode === "deposit" ? "Deposited" : "Withdrew"} ${stroops(amount)} XLM`,
          detail: r.ok ? undefined : r.message,
          errorCode: r.errorCode,
          errorName: r.errorName,
          hash: r.hash,
        });
        if (r.ok) {
          field.reset();
          onDone();
        }
      })
      .catch(() =>
        setResult({
          ok: false,
          message: "The transaction was not sent. Check the wallet, then try again.",
        }),
      )
      .finally(() => setBusy(false));
  }

  return (
    <SlideOver
      title={mode === "deposit" ? "Deposit XLM" : "Withdraw XLM"}
      description={
        mode === "deposit"
          ? "Funds arrive idle. A router can only move them where the covenant allows."
          : "Idle funds are used first, then venues are unwound in allowlist order."
      }
      onClose={onClose}
    >
      <Field
        label="Amount in XLM"
        htmlFor={field.id}
        error={field.error}
        hint={
          mode === "deposit" ? (
            <>Seven decimal places. The full figure is kept; nothing is rounded.</>
          ) : (
            <>
              Up to {stroops(total)} XLM, of which {stroops(state.idle)} is idle. The rest is
              unwound from venues to cover you.
            </>
          )
        }
      >
        <input
          {...field.inputProps}
          inputMode="decimal"
          autoComplete="off"
          className="num-input"
          placeholder="100.0000000"
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
        />
      </Field>

      {mode === "withdraw" ? (
        <div className="notice notice-plain">
          A withdrawal cannot be refused by any rule in this contract, and does not need the
          router&rsquo;s permission to lapse first.
        </div>
      ) : null}

      <div className="form-actions">
        <Button variant="primary" busy={busy} onClick={submit}>
          {mode === "deposit" ? "Deposit XLM" : "Withdraw XLM"}
        </Button>
        <Button onClick={onClose}>Cancel</Button>
      </div>

      {result ? (
        <div
          className={result.ok ? "notice notice-done" : "notice notice-refuse"}
          role="status"
          style={{ marginTop: "var(--s-4)" }}
        >
          {result.ok ? (
            <>
              {mode === "deposit" ? "Deposited." : "Withdrawn."} The vault is being re-read.
              {result.hash ? (
                <>
                  {" "}
                  <TxLink hash={result.hash} />
                </>
              ) : null}
            </>
          ) : (
            <>
              The {mode === "deposit" ? "deposit" : "withdrawal"} did not go through.{" "}
              {result.message ?? "Try again in a moment."}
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
      ) : null}
    </SlideOver>
  );
}
