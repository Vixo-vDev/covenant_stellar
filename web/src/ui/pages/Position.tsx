import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Chain, TxResult, VaultState } from "../../lib/types";
import { useChain } from "../chain-context";
import { AddressLink, TxLink } from "../components/Figures";
import { Button, Field, useValidatedField } from "../components/Controls";
import { Modal, TxProgress } from "../components/Overlay";
import { CheckMark, DepositIcon, RevokeIcon, ShieldIcon, WithdrawIcon } from "../components/Icons";
import { errorWhy, useA, useLangCode, useWallet, venueName } from "../app-copy";
import * as journal from "../journal";
import { amountProblem, bps, clockTime, ledgerNumber, parseAmount, splitStroops, stroops, toAmountInput } from "../format";
import { BPS, concentrationCap, delegationLive, investedOf, totalOf } from "../rules";
import { useCountUp, useReveal } from "../motion";

type Tab = "holdings" | "activity";

/** Distinct, calm slices for the allocation bar; idle is always the quiet one. */
const SLICE = ["var(--pz-lav)", "var(--pz-mint)", "var(--pz-peach)", "var(--pz-sky)", "var(--pz-rose)", "var(--pz-butter)"];

export function Position({ state, refresh, loading }: { state: VaultState; refresh: () => void; loading: boolean }) {
  const a = useA();
  const lang = useLangCode();
  const chain = useChain();
  const root = useRef<HTMLDivElement | null>(null);
  const [tab, setTab] = useState<Tab>("holdings");
  const [sheet, setSheet] = useState<"deposit" | "withdraw" | null>(null);
  useReveal(root, [tab]);

  const total = totalOf(state);
  const invested = investedOf(state);
  const holding = state.venues.filter((v) => v.balance > 0n).sort((x, y) => (x.balance < y.balance ? 1 : -1));
  const totalShown = useCountUp(Number(total) / 1e7, true);
  const split = splitStroops(total);
  const share = (v: bigint) => (total > 0n ? Number((v * BigInt(BPS)) / total) : 0);

  return (
    <div className="page app-page" ref={root}>
      <header className="pos-head" data-reveal>
        <div>
          <span className="eyebrow">{a.position.eyebrow}</span>
          <p className="pos-total">
            <span className="int">{Math.floor(totalShown).toLocaleString("en-US")}</span>
            {split.frac.replace(/0+$/, "") && <span className="frac">.{split.frac.replace(/0+$/, "")}</span>}
            <span className="unit">XLM</span>
          </p>
        </div>
        <div className="pos-actions">
          <Button variant="primary" onClick={() => setSheet("deposit")}>
            {a.position.deposit}
          </Button>
          <Button onClick={() => setSheet("withdraw")}>{a.position.withdraw}</Button>
        </div>
      </header>

      <div className="seg seg-tabs" role="tablist" data-reveal style={{ "--i": 1 } as React.CSSProperties}>
        {(["holdings", "activity"] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {a.position.tabs[k]}
          </button>
        ))}
      </div>

      {tab === "holdings" ? (
        <>
          <div className="tiles">
            <Tile label={a.position.idle} value={state.idle} note={bps(share(state.idle))} i={0} />
            <Tile label={a.position.working} value={invested} note={bps(share(invested))} i={1} />
            <Tile label={a.position.cap} value={concentrationCap(state)} note={bps(state.rules.maxVenueBps)} i={2} />
          </div>

          <section className="app-section" data-reveal>
            <h2 className="display h-sec">{a.position.where}</h2>
            <div className="alloc" role="img" aria-label={a.position.where}>
              {state.idle > 0n ? <span className="alloc-slice idle" style={{ flexGrow: share(state.idle) }} /> : null}
              {holding.map((v, i) => (
                <span key={v.address} className="alloc-slice" style={{ flexGrow: share(v.balance), background: SLICE[i % SLICE.length] }} />
              ))}
            </div>
            <ul className="alloc-list">
              <li>
                <span className="dot idle" />
                <span className="al-name">{a.position.idleSlice}</span>
                <span className="al-amt num">{stroops(state.idle)}</span>
                <span className="al-pct num">{bps(share(state.idle))}</span>
              </li>
              {holding.map((v, i) => (
                <li key={v.address}>
                  <span className="dot" style={{ background: SLICE[i % SLICE.length] }} />
                  <span className="al-name">
                    {venueName(v.label, lang)}
                    <small>
                      {bps(v.apyBps)} {a.position.yieldShort} · {bps(v.utilBps)} {a.position.utilShort}
                    </small>
                  </span>
                  <span className="al-amt num">{stroops(v.balance)}</span>
                  <span className="al-pct num">{bps(share(v.balance))}</span>
                </li>
              ))}
            </ul>
            {holding.length === 0 ? (
              <div className="empty-big">
                <p>{a.position.nothing}</p>
                <a className="btn" href="#venues">
                  {a.position.nothingCta}
                </a>
              </div>
            ) : null}
          </section>

          <div className="promise app-promise" data-reveal>
            <p>
              <span className="promise-mk" aria-hidden="true">
                <ShieldIcon size={22} />
              </span>
              {a.position.promise1}
            </p>
            <p>
              <span className="promise-mk" aria-hidden="true">
                <RevokeIcon size={22} />
              </span>
              {a.position.promise2}
            </p>
          </div>

          <dl className="facts" data-reveal>
            <div>
              <dt>{a.position.details.contract}</dt>
              <dd>
                <AddressLink address={state.vault} label={a.position.details.contract} />
              </dd>
            </div>
            <div>
              <dt>{a.position.details.owner}</dt>
              <dd>
                <AddressLink address={state.owner} label={a.position.details.owner} />
              </dd>
            </div>
            <div>
              <dt>{a.position.details.asset}</dt>
              <dd>
                XLM · <AddressLink address={state.token} label="XLM" />
              </dd>
            </div>
            <div>
              <dt>{a.position.details.router}</dt>
              <dd>
                {state.delegation && delegationLive(state) ? (
                  <>
                    <AddressLink address={state.delegation.router} label={a.position.details.router} />
                  </>
                ) : (
                  a.position.details.none
                )}
              </dd>
            </div>
          </dl>
        </>
      ) : (
        <Activity />
      )}

      {sheet ? <MoveFunds mode={sheet} state={state} chain={chain} onDone={refresh} onClose={() => setSheet(null)} /> : null}

      {loading ? (
        <p className="updating" role="status" style={{ marginTop: "var(--s-4)" }}>
          {a.common.reading}
        </p>
      ) : null}
    </div>
  );
}

function Tile({ label, value, note, i }: { label: string; value: bigint; note: string; i: number }) {
  const s = splitStroops(value);
  return (
    <div className="tile spot" data-reveal style={{ "--i": i } as React.CSSProperties}>
      <span className="stat-label">{label}</span>
      <span className="tile-big">
        {s.sign}
        {s.int}
        {s.frac.replace(/0+$/, "") && <small>.{s.frac.replace(/0+$/, "")}</small>}
      </span>
      <span className="tile-note num">{note}</span>
    </div>
  );
}

function Activity() {
  const a = useA();
  const lang = useLangCode();
  const entries = useSyncExternalStore(journal.subscribe, journal.snapshot);
  const [showSims, setShowSims] = useState(false);
  const signed = entries.filter((e) => e.signed);
  const sims = entries.length - signed.length;
  const shown = showSims ? entries : signed;

  if (entries.length === 0) {
    return (
      <div className="empty-big">
        <p>{a.position.activity.empty}</p>
        <a className="btn" href="#venues">
          {a.position.nothingCta}
        </a>
      </div>
    );
  }
  return (
    <>
      {shown.length === 0 ? (
        <div className="empty-big">
          <p>{a.position.activity.emptySigned}</p>
        </div>
      ) : (
        <ul className="feed">
          {shown.map((e) => {
            const bad = e.verdict === "refused" || e.verdict === "failed";
            const title = e.probe
              ? (e.verdict === "allowed" ? a.position.activity.wouldAllow : a.position.activity.wouldRefuse)(e.probe.amount, venueName(e.probe.venue, lang))
              : e.title;
            return (
              <li key={e.id} className={bad ? "is-refused" : e.verdict === "settled" ? "is-settled" : ""}>
                <span className="feed-mk" aria-hidden="true" />
                <span className="feed-what">
                  {title}
                  <small>
                    {e.signed ? a.position.activity.signed : a.position.activity.simulated}
                    {e.errorName ? ` · ${errorWhy(a, e)}` : ""}
                  </small>
                </span>
                <span className="feed-when num">
                  {clockTime(e.at)}
                  <small>#{ledgerNumber(e.ledger)}</small>
                  {e.hash ? <TxLink hash={e.hash} /> : null}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {sims > 0 ? (
        <button type="button" className="link-btn feed-toggle" onClick={() => setShowSims((v) => !v)}>
          {showSims ? a.position.activity.hideSims : a.position.activity.showSims(sims)}
        </button>
      ) : null}
    </>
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
  const a = useA();
  const m = a.position.move;
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TxResult | null>(null);
  const total = totalOf(state);
  const ceiling = mode === "withdraw" ? total : null;

  const validate = useMemo(
    () => (raw: string) => {
      if (raw.trim() === "") return m.errEmpty;
      const problem = amountProblem(raw);
      if (problem === "format") return m.errNumber;
      if (problem === "decimals") return m.errFormat;
      const parsed = parseAmount(raw);
      if (parsed === null) return m.errNumber;
      if (parsed <= 0n) return m.errZero;
      if (ceiling !== null && parsed > ceiling) return m.errOver(stroops(ceiling));
      return null;
    },
    [ceiling, m],
  );
  const field = useValidatedField("", validate);

  const wallet = useWallet();
  const [sent, setSent] = useState<bigint | null>(null);

  function submit() {
    if (!wallet.address) {
      wallet.requestConnect();
      return;
    }
    if (field.check()) {
      field.ref.current?.focus();
      return;
    }
    const amount = parseAmount(field.value);
    if (amount === null) return;
    setBusy(true);
    setResult(null);
    setSent(amount);
    const call = mode === "deposit" ? chain.deposit(state.vault, amount) : chain.withdraw(state.vault, amount);
    call
      .then((r) => {
        setResult(r);
        journal.record({
          ledger: state.ledger,
          signed: true,
          verdict: r.ok ? "settled" : "failed",
          title: mode === "deposit" ? m.deposited(stroops(amount)) : m.withdrew(stroops(amount)),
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
      .catch(() => setResult({ ok: false, message: a.tx.notSent }))
      .finally(() => setBusy(false));
  }

  const quick: [string, bigint][] = [
    [m.quick.quarter, (total * 25n) / 100n],
    [m.quick.half, total / 2n],
    [m.quick.idle, state.idle],
    [m.quick.all, total],
  ];

  return (
    <Modal
      icon={mode === "deposit" ? <DepositIcon /> : <WithdrawIcon />}
      title={mode === "deposit" ? m.depositTitle : m.withdrawTitle}
      description={mode === "deposit" ? m.depositNote : m.withdrawNote}
      onClose={onClose}
    >
      {result?.ok ? (
        <p className="settled-line">
          <CheckMark size={16} /> {m.done(stroops(sent ?? 0n))}
        </p>
      ) : (
        <>
      <Field label={m.amount} htmlFor={field.id} error={field.error} hint={mode === "withdraw" ? m.available(stroops(total)) : undefined}>
        <div className="amount-input">
          <input
            {...field.inputProps}
            inputMode="decimal"
            autoComplete="off"
            placeholder="100"
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
          />
          <span className="unit">XLM</span>
        </div>
      </Field>

      {mode === "withdraw" && total > 0n ? (
        <div className="chips" role="group" aria-label={m.amount}>
          {quick.map(([label, amount]) =>
            amount > 0n ? (
              <button key={label} type="button" className="chip selectable" onClick={() => field.set(toAmountInput(amount))}>
                {label}
              </button>
            ) : null,
          )}
        </div>
      ) : null}

      {mode === "withdraw" ? (
        <p className="assure">
          <CheckMark size={14} /> {m.always}
        </p>
      ) : null}
        </>
      )}

      <TxProgress busy={busy} result={result} />

      <div className="form-actions">
        {result?.ok ? (
          <Button variant="primary" onClick={onClose}>
            {a.common.done}
          </Button>
        ) : (
          <>
            <Button variant="primary" busy={busy} onClick={submit}>
              {mode === "deposit" ? a.position.deposit : a.position.withdraw}
            </Button>
            <Button onClick={onClose}>{a.common.cancel}</Button>
          </>
        )}
      </div>
    </Modal>
  );
}
