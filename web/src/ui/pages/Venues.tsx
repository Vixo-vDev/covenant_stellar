import { useEffect, useMemo, useRef, useState } from "react";
import type { Refusal, TxResult, VaultState, Venue } from "../../lib/types";
import { CONTRACT_ERRORS } from "../../lib/types";
import { TESTNET } from "../../lib/chain";
import { RouterRefusal, currentMode, investAsRouter, loadSandbox } from "../../lib/chain/sandbox";
import { useChain } from "../chain-context";
import { AddressLink } from "../components/Figures";
import { Button, useValidatedField } from "../components/Controls";
import { Modal } from "../components/Overlay";
import { ArrowMark, BarMark, CheckMark, ClockMark, SearchMark } from "../components/Icons";
import { errorWhy, useA, useLangCode, venueName } from "../app-copy";
import type { AppCopy } from "../app-copy";
import { bps, bpsPoints, ledgerNumber, ledgersAsDuration, parseAmount, stroops, toAmountInput } from "../format";
import {
  BPS,
  ERROR_RULE,
  concentrationCap,
  cooldownLeft,
  delegationLive,
  evaluateGain,
  evaluateInvest,
  isAllowed,
  roomIn,
  totalOf,
} from "../rules";
import type { RuleId } from "../rules";
import type { VerdictMap } from "../useVault";
import { useReveal } from "../motion";

const PROBE_KEY = "covenant.probe-amount";

type SortKey = "apy" | "util" | "held" | "label";
type Filter = "all" | "open" | "refused";

export function readStoredProbe(fallback: bigint): bigint {
  try {
    const raw = localStorage.getItem(PROBE_KEY);
    if (!raw) return fallback;
    const parsed = parseAmount(raw);
    return parsed && parsed > 0n ? parsed : fallback;
  } catch {
    return fallback;
  }
}

/** One line on why a venue said no, in the reader's language. */
export function whyLine(a: AppCopy, refusal: Refusal): string {
  switch (refusal.rule) {
    case "allowlist":
      return a.why.allowlist;
    case "utilisation":
      return a.why.utilisation(bps(refusal.actual), bps(refusal.ceiling));
    case "concentration":
      return refusal.room > 0n ? a.why.concentration(stroops(refusal.room)) : a.why.full;
    case "gain":
      return a.why.gain(bpsPoints(refusal.actual), bpsPoints(refusal.required));
    case "cooldown":
      return a.why.cooldown(ledgersAsDuration(refusal.ledgersLeft));
  }
}

export function Venues({
  state,
  probe,
  setProbe,
  verdicts,
  checking,
  refresh,
}: {
  state: VaultState;
  probe: bigint;
  setProbe: (next: bigint) => void;
  verdicts: VerdictMap;
  checking: boolean;
  refresh?: () => void;
}) {
  const a = useA();
  const lang = useLangCode();
  const root = useRef<HTMLDivElement | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<SortKey>("apy");
  const [open, setOpen] = useState<string | null>(null);

  const total = totalOf(state);
  const refusedCount = state.venues.filter((v) => verdicts[v.address]?.ok === false).length;
  const answered = Object.keys(verdicts).length > 0;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.venues
      .filter((v) => {
        if (q && !venueName(v.label, lang).toLowerCase().includes(q) && !v.address.toLowerCase().includes(q)) return false;
        const r = verdicts[v.address];
        if (filter === "open" && !(r && r.ok)) return false;
        if (filter === "refused" && !(r && !r.ok)) return false;
        return true;
      })
      .sort((x, y) => {
        switch (sort) {
          case "apy":
            return y.apyBps - x.apyBps;
          case "util":
            return y.utilBps - x.utilBps;
          case "held":
            return x.balance < y.balance ? 1 : x.balance > y.balance ? -1 : 0;
          case "label":
            return x.label.localeCompare(y.label);
        }
      });
  }, [state.venues, query, filter, sort, verdicts, lang]);

  useReveal(root, [rows.length]);
  const selected = state.venues.find((v) => v.address === open) ?? null;

  return (
    <div className="page app-page" ref={root}>
      <header className="app-head" data-reveal>
        <h1 className="display">{a.venues.title}</h1>
        <p className="app-sub">
          {answered ? (
            a.venues.closed(refusedCount, state.venues.length)
          ) : (
            <span className="updating">{a.common.asking}</span>
          )}
        </p>
      </header>

      <div className="toolbar" data-reveal style={{ "--i": 1 } as React.CSSProperties}>
        <ProbeControl state={state} probe={probe} setProbe={setProbe} />
        <div className="toolbar-row">
          <div className="seg" role="radiogroup" aria-label={a.venues.filter.all}>
            {(["all", "open", "refused"] as const).map((f) => (
              <button key={f} type="button" role="radio" aria-checked={filter === f} onClick={() => setFilter(f)}>
                {a.venues.filter[f]}
              </button>
            ))}
          </div>
          <label className="search">
            <span className="sr-only">{a.venues.search}</span>
            <SearchMark />
            <input type="search" value={query} placeholder={a.venues.search} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
          </label>
          <label className="sort">
            <span>{a.venues.sort.label}</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="apy">{a.venues.sort.apy}</option>
              <option value="util">{a.venues.sort.util}</option>
              <option value="held">{a.venues.sort.held}</option>
              <option value="label">{a.venues.sort.name}</option>
            </select>
          </label>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="empty-big">
          <p>{a.venues.empty}</p>
          <Button
            onClick={() => {
              setQuery("");
              setFilter("all");
            }}
          >
            {a.venues.clear}
          </Button>
        </div>
      ) : (
        <ul className="venue-grid">
          {rows.map((v, i) => (
            <VenueCard
              key={v.address}
              venue={v}
              state={state}
              probe={probe}
              total={total}
              result={verdicts[v.address]}
              checking={checking}
              index={i}
              onOpen={() => setOpen(v.address)}
            />
          ))}
        </ul>
      )}

      {selected ? (
        <VenueSheet
          venue={selected}
          state={state}
          probe={probe}
          result={verdicts[selected.address]}
          refresh={refresh}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  );
}

function ProbeControl({ state, probe, setProbe }: { state: VaultState; probe: bigint; setProbe: (next: bigint) => void }) {
  const a = useA();
  const validate = useMemo(
    () => (raw: string) => {
      const parsed = parseAmount(raw);
      return parsed === null || parsed <= 0n ? a.venues.probeErr : null;
    },
    [a],
  );
  const field = useValidatedField(toAmountInput(probe), validate);

  function apply() {
    if (field.check()) {
      field.ref.current?.focus();
      return;
    }
    const parsed = parseAmount(field.value);
    if (parsed) setProbe(parsed);
  }

  return (
    <div className="probe">
      <label htmlFor={field.id} className="probe-label">
        {a.venues.probe}
      </label>
      <div className="probe-input">
        <input
          {...field.inputProps}
          inputMode="decimal"
          autoComplete="off"
          placeholder="100"
          onKeyDown={(e) => {
            if (e.key === "Enter") apply();
          }}
        />
        <span className="unit">XLM</span>
      </div>
      <Button variant="primary" onClick={apply}>
        {a.venues.probeGo}
      </Button>
      <Button
        variant="quiet"
        onClick={() => {
          field.set(toAmountInput(state.idle));
          setProbe(state.idle);
        }}
      >
        {a.venues.probeIdle}
      </Button>
      {field.error ? (
        <p className="field-error probe-msg" id={`${field.id}-error`} role="alert">
          {field.error}
        </p>
      ) : probe > state.idle ? (
        <p className="probe-msg caution">{a.venues.overIdle(stroops(state.idle))}</p>
      ) : null}
    </div>
  );
}

function VenueCard({
  venue,
  state,
  probe,
  total,
  result,
  checking,
  index,
  onOpen,
}: {
  venue: Venue;
  state: VaultState;
  probe: bigint;
  total: bigint;
  result: TxResult | undefined;
  checking: boolean;
  index: number;
  onOpen: () => void;
}) {
  const a = useA();
  const lang = useLangCode();
  const refused = result ? !result.ok : false;
  const refusal = refused ? evaluateInvest(state, venue, probe) : null;
  const rule: RuleId | undefined = refusal?.rule ?? (result?.errorCode ? ERROR_RULE[result.errorCode] : undefined);
  const share = total > 0n ? Number((venue.balance * BigInt(BPS)) / total) : 0;
  const ceiling = state.rules.maxUtilBps;
  const overCeiling = venue.utilBps >= ceiling;
  const name = venueName(venue.label, lang);
  const pending = !result && checking;

  return (
    <li
      className={refused ? "venue-card spot is-refused" : result?.ok ? "venue-card spot is-open" : "venue-card spot"}
      data-reveal
      style={{ "--i": index % 3 } as React.CSSProperties}
    >
      <button type="button" className="venue-hit" onClick={onOpen} aria-label={name} />
      <div className="vc-top">
        <span className="vc-name">{name}</span>
        <span className={venue.real ? "vtag vtag-live" : "vtag"}>
          {!isAllowed(state.rules, venue.address) ? a.common.offList : venue.real ? a.common.live : a.common.test}
        </span>
      </div>

      <div className="vc-yield">
        <span className={refused ? "big struck" : "big"}>{bps(venue.apyBps)}</span>
        <span className="vc-yield-label">{a.venues.yield}</span>
      </div>

      <div className="vc-meter" aria-label={`${a.venues.util} ${bps(venue.utilBps)}, ${a.venues.ceiling(bps(ceiling))}`}>
        <div className="vc-meter-top">
          <span>{a.venues.util}</span>
          <span className={overCeiling ? "num is-over" : "num"}>{bps(venue.utilBps)}</span>
        </div>
        <div className="vc-track">
          <div className={overCeiling ? "vc-fill is-over" : "vc-fill"} style={{ width: `${Math.min(100, venue.utilBps / 100)}%` }} />
          <div className="vc-mark" style={{ left: `${ceiling / 100}%` }} />
        </div>
      </div>

      {venue.balance > 0n ? (
        <div className="vc-held">
          <span>{a.venues.held}</span>
          <span className="num">
            {stroops(venue.balance)} · {bps(share)}
          </span>
        </div>
      ) : null}

      <div className="vc-verdict">
        {pending ? (
          <span className="pill">
            <ClockMark /> {a.common.asking}
          </span>
        ) : refused ? (
          <>
            <span className="pill pill-refused">
              <BarMark /> {a.common.refused}
              {rule ? <span className="pill-rule"> · {a.rule[rule]}</span> : null}
            </span>
            <p className="vc-why">{refusal ? whyLine(a, refusal) : errorWhy(a, result)}</p>
          </>
        ) : result?.ok ? (
          <span className="pill pill-open">
            <CheckMark /> {a.common.open}
          </span>
        ) : null}
        <span className="vc-arrow" aria-hidden="true">
          <ArrowMark />
        </span>
      </div>
    </li>
  );
}

/** Every rule, checked one by one against this venue, at this amount. */
function VenueSheet({
  venue,
  state,
  probe,
  result,
  refresh,
  onClose,
}: {
  venue: Venue;
  state: VaultState;
  probe: bigint;
  result: TxResult | undefined;
  refresh?: () => void;
  onClose: () => void;
}) {
  const a = useA();
  const lang = useLangCode();
  const chain = useChain();
  const [moves, setMoves] = useState<{ from: Venue; result: TxResult }[]>([]);
  const sources = state.venues.filter((v) => v.balance > 0n && v.address !== venue.address);
  const sourceKey = sources.map((s) => s.address).join("|");

  useEffect(() => {
    let live = true;
    Promise.all(
      sources.map((from) => chain.simulateRebalance(state.vault, from.address, venue.address, probe).then((r) => ({ from, result: r }))),
    ).then((rs) => {
      if (live) setMoves(rs);
    });
    return () => {
      live = false;
    };
  }, [chain, state.vault, venue.address, probe, sourceKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const room = roomIn(state, venue);
  const cooldown = cooldownLeft(state);
  const allowed = isAllowed(state.rules, venue.address);
  const exitable = venue.utilBps < state.rules.maxUtilBps;
  const concentrated = venue.balance + probe > concentrationCap(state);
  const c = a.venues.sheet.checks;
  const name = venueName(venue.label, lang);

  return (
    <Modal
      title={name}
      description={<AddressLink address={venue.address} head={8} tail={6} label={name} />}
      onClose={onClose}
    >
      <div className="sheet-stats">
        <div>
          <span className="stat-label">{a.venues.yield}</span>
          <span className="sheet-big">{bps(venue.apyBps)}</span>
        </div>
        <div>
          <span className="stat-label">{a.venues.util}</span>
          <span className="sheet-big">{bps(venue.utilBps)}</span>
        </div>
        <div>
          <span className="stat-label">{a.venues.sheet.roomLeft}</span>
          <span className="sheet-big sm">{room > 0n ? stroops(room) : a.venues.sheet.noRoom}</span>
        </div>
      </div>

      <div className="sheet-q">
        <span>{a.venues.sheet.putting(stroops(probe))}</span>
        {result ? (
          <span className={result.ok ? "pill pill-open" : "pill pill-refused"}>
            {result.ok ? <CheckMark /> : <BarMark />}
            {a.venues.sheet.chainSaid}: {result.ok ? a.venues.sheet.yes : a.venues.sheet.no}
          </span>
        ) : null}
      </div>

      <ul className="checks">
        <Check name={a.rule.allowlist} pass={allowed} detail={allowed ? c.allowYes : c.allowNo} />
        <Check
          name={a.rule.utilisation}
          pass={exitable}
          detail={exitable ? c.exitYes(bps(venue.utilBps), bps(state.rules.maxUtilBps)) : c.exitNo(bps(venue.utilBps), bps(state.rules.maxUtilBps))}
        />
        <Check name={a.rule.concentration} pass={!concentrated} detail={c.cap(stroops(venue.balance + probe), stroops(concentrationCap(state)))} />
        <Check name={a.rule.cooldown} pass={cooldown === 0} detail={cooldown === 0 ? c.coolYes : c.coolNo(ledgersAsDuration(cooldown))} />
        <Check
          name={a.rule.expiry}
          pass={delegationLive(state)}
          detail={state.delegation ? (delegationLive(state) ? c.expYes(ledgerNumber(state.delegation.expiresAt)) : c.expNo) : c.expNone}
        />
      </ul>

      {result && !result.ok && allowed && exitable && !concentrated && cooldown === 0 && delegationLive(state) && !result.errorName ? (
        <div className="notice notice-refuse">{a.tryIt.venueRefused}</div>
      ) : null}

      {sources.length > 0 ? (
        <>
          <h3 className="sheet-h">{a.venues.sheet.moveIn}</h3>
          <ul className="checks">
            {moves.map(({ from, result: r }) => {
              const gainRefusal = evaluateGain(state, from, venue);
              const diff = venue.apyBps - from.apyBps;
              const rule = r.errorCode ? ERROR_RULE[r.errorCode] : undefined;
              return (
                <Check
                  key={from.address}
                  name={a.venues.sheet.from(venueName(from.label, lang))}
                  pass={r.ok}
                  detail={`${diff >= 0 ? a.venues.sheet.gains(bpsPoints(diff)) : a.venues.sheet.loses(bpsPoints(-diff))}${
                    !r.ok
                      ? rule
                        ? ` · ${a.rule[rule]}${gainRefusal && rule === "gain" ? ` · ${whyLine(a, gainRefusal)}` : ""}`
                        : ` · ${errorWhy(a, r)}`
                      : ""
                  }`}
                />
              );
            })}
            {moves.length === 0 ? (
              <li className="check">
                <span className="updating">{a.common.asking}</span>
              </li>
            ) : null}
          </ul>
        </>
      ) : null}

      <BotMove venue={venue} amount={probe} refresh={refresh} />

      <div className="form-actions">
        <Button onClick={onClose}>{a.common.close}</Button>
      </div>
    </Modal>
  );
}

function Check({ name, pass, detail }: { name: string; pass: boolean; detail: string }) {
  return (
    <li className={pass ? "check" : "check is-refused"}>
      <span className={pass ? "check-mk ok" : "check-mk no"} aria-hidden="true">
        {pass ? <CheckMark size={12} /> : <BarMark size={12} />}
      </span>
      <span className="check-body">
        <strong>{name}</strong>
        <span>{detail}</span>
      </span>
    </li>
  );
}

/**
 * In a test vault, the visitor can act as the bot: the tab's test router signs
 * a real invest. The contract applies every rule; a refused move signs nothing.
 */
function BotMove({ venue, amount, refresh }: { venue: Venue; amount: bigint; refresh?: () => void }) {
  const a = useA();
  const t = a.tryIt;
  const chain = useChain();
  const sandbox = currentMode() === "sandbox" ? loadSandbox() : null;
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  if (!sandbox?.router || amount <= 0n) return null;
  return (
    <div className="bot-move">
      <p className="bot-move-note">{t.asBotNote}</p>
      <Button
        variant="primary"
        busy={busy}
        onClick={async () => {
          setBusy(true);
          setDone(null);
          setRefused(null);
          try {
            setDone(await investAsRouter(sandbox, TESTNET.rpcUrl, venue.address, amount));
            refresh?.();
          } catch (e) {
            // A rule of the vault has a name; anything else is the venue's own refusal.
            const name = e instanceof RouterRefusal && e.code !== null ? CONTRACT_ERRORS[e.code] : undefined;
            setRefused(name ? `${t.asBotRefused} ${errorWhy(a, { errorName: name })}` : t.venueRefused);
          } finally {
            setBusy(false);
          }
        }}
      >
        {t.asBot(stroops(amount))}
      </Button>
      {done ? (
        <div className="notice notice-done" role="status">
          {t.asBotDone(stroops(amount))}{" "}
          <a href={chain.explorerTx(done)} target="_blank" rel="noreferrer">
            {a.tx.tx} {done.slice(0, 8)}…
          </a>
        </div>
      ) : null}
      {refused ? (
        <div className="notice notice-refuse" role="alert">
          {refused}
        </div>
      ) : null}
    </div>
  );
}
