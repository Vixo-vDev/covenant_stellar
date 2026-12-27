import { useEffect, useMemo, useState } from "react";
import type { TxResult, VaultState, Venue } from "../../lib/types";
import { CONTRACT_ERRORS } from "../../lib/types";
import { useChain } from "../chain-context";
import { Amount, AddressLink, Ledger, Percent, Points, RefusalNote, Verdict } from "../components/Figures";
import { Button, Field, useValidatedField } from "../components/Controls";
import { SlideOver } from "../components/Overlay";
import { bps, ledgerNumber, ledgersAsDuration, parseAmount, stroops, toAmountInput } from "../format";
import {
  BPS,
  ERROR_RULE,
  RULE_NAME,
  concentrationCap,
  cooldownLeft,
  delegationLive,
  evaluateGain,
  evaluateInvest,
  isAllowed,
  roomIn,
  totalOf,
} from "../rules";
import type { VerdictMap } from "../useVault";
import { CheckMark, BarMark } from "../components/Icons";

const PROBE_KEY = "covenant.probe-amount";
const PAGE_SIZE = 10;

type SortKey = "label" | "apy" | "util" | "held";
type Dir = "asc" | "desc";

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

export function Venues({
  state,
  probe,
  setProbe,
  verdicts,
  checking,
}: {
  state: VaultState;
  probe: bigint;
  setProbe: (next: bigint) => void;
  verdicts: VerdictMap;
  checking: boolean;
}) {
  const [query, setQuery] = useState("");
  const [verdictFilter, setVerdictFilter] = useState<"all" | "open" | "refused">("all");
  const [kindFilter, setKindFilter] = useState<"all" | "live" | "test">("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: Dir }>({ key: "apy", dir: "desc" });
  const [open, setOpen] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  const total = totalOf(state);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = state.venues.filter((v) => {
      if (q && !v.label.toLowerCase().includes(q) && !v.address.toLowerCase().includes(q)) {
        return false;
      }
      if (kindFilter === "live" && !v.real) return false;
      if (kindFilter === "test" && v.real) return false;
      const result = verdicts[v.address];
      if (verdictFilter === "open" && !(result && result.ok)) return false;
      if (verdictFilter === "refused" && !(result && !result.ok)) return false;
      return true;
    });
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sort.key) {
        case "apy":
          return (a.apyBps - b.apyBps) * dir;
        case "util":
          return (a.utilBps - b.utilBps) * dir;
        case "held":
          return (a.balance < b.balance ? -1 : a.balance > b.balance ? 1 : 0) * dir;
        case "label":
          return a.label.localeCompare(b.label) * dir;
      }
    });
  }, [state.venues, query, kindFilter, verdictFilter, sort, verdicts]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pageCount - 1);
  const visible = rows.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);
  const refusedCount = state.venues.filter((v) => verdicts[v.address]?.ok === false).length;
  const answered = Object.keys(verdicts).length > 0;
  const selected = state.venues.find((v) => v.address === open) ?? null;

  function toggleSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "label" ? "asc" : "desc" }));
  }

  function sortState(key: SortKey): "ascending" | "descending" | "none" {
    if (sort.key !== key) return "none";
    return sort.dir === "asc" ? "ascending" : "descending";
  }

  const chips: { label: string; clear: () => void }[] = [];
  if (query.trim()) chips.push({ label: `Matching "${query.trim()}"`, clear: () => setQuery("") });
  if (verdictFilter !== "all") {
    chips.push({
      label: verdictFilter === "open" ? "Open only" : "Refused only",
      clear: () => setVerdictFilter("all"),
    });
  }
  if (kindFilter !== "all") {
    chips.push({
      label: kindFilter === "live" ? "Live pools only" : "Test instruments only",
      clear: () => setKindFilter("all"),
    });
  }

  return (
    <div className="page">
      <header className="page-head">
        <div className="page-head-text">
          <h1>Venues</h1>
          <p>
            Every venue this vault knows, with the yield and utilisation the contract reads from it
            directly. The verdict on each is the chain&rsquo;s own answer to the move, asked before
            anyone signs.
            {answered ? (
              <>
                {" "}
                {refusedCount} of {state.venues.length} are closed to this vault right now.
              </>
            ) : null}
          </p>
        </div>
      </header>

      <ProbeControl state={state} probe={probe} setProbe={setProbe} />

      <div
        className="field-row"
        style={{ marginTop: "var(--s-6)", marginBottom: "var(--s-3)", alignItems: "flex-end" }}
      >
        <div className="field" style={{ flex: "1 1 18rem", marginBottom: 0 }}>
          <label htmlFor="venue-search">Search venues</label>
          <input
            id="venue-search"
            type="search"
            value={query}
            autoComplete="off"
            placeholder="wETH, or an address"
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </div>
        <details className="filters">
          <summary className="btn">Filters{chips.length ? ` (${chips.length})` : ""}</summary>
          <div className="filters-panel panel">
            <fieldset>
              <legend className="stat-label">Verdict</legend>
              {(["all", "open", "refused"] as const).map((v) => (
                <label className="check" key={v}>
                  <input
                    type="radio"
                    name="verdict-filter"
                    checked={verdictFilter === v}
                    onChange={() => {
                      setVerdictFilter(v);
                      setPage(0);
                    }}
                  />
                  <span>{v === "all" ? "Every venue" : v === "open" ? "Open only" : "Refused only"}</span>
                </label>
              ))}
            </fieldset>
            <hr className="rule-off" style={{ margin: "var(--s-3) 0" }} />
            <fieldset>
              <legend className="stat-label">Kind</legend>
              {(["all", "live", "test"] as const).map((v) => (
                <label className="check" key={v}>
                  <input
                    type="radio"
                    name="kind-filter"
                    checked={kindFilter === v}
                    onChange={() => {
                      setKindFilter(v);
                      setPage(0);
                    }}
                  />
                  <span>
                    {v === "all"
                      ? "Every kind"
                      : v === "live"
                        ? "Live pools"
                        : "Test instruments"}
                  </span>
                </label>
              ))}
            </fieldset>
          </div>
        </details>
      </div>

      {chips.length ? (
        <div className="chips" aria-label="Active filters">
          {chips.map((c) => (
            <button type="button" className="chip" key={c.label} onClick={c.clear}>
              {c.label}
              <span aria-hidden="true"> ×</span>
              <span className="sr-only">, remove this filter</span>
            </button>
          ))}
          <button
            type="button"
            className="btn btn-quiet btn-small"
            onClick={() => {
              setQuery("");
              setVerdictFilter("all");
              setKindFilter("all");
            }}
          >
            Clear all filters
          </button>
        </div>
      ) : null}

      <div className="table-frame">
        <table className="data" role="table">
          <caption>
            Yield and utilisation as the venues reported them at ledger{" "}
            <Ledger value={state.ledger} />. The router supplies no figures of its own.
          </caption>
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col" aria-sort={sortState("label")}>
                <SortButton active={sort.key === "label"} dir={sort.dir} onClick={() => toggleSort("label")}>
                  Venue
                </SortButton>
              </th>
              <th role="columnheader" scope="col" className="right" aria-sort={sortState("apy")}>
                <SortButton active={sort.key === "apy"} dir={sort.dir} onClick={() => toggleSort("apy")}>
                  Yield
                </SortButton>
              </th>
              <th role="columnheader" scope="col" className="right" aria-sort={sortState("util")}>
                <SortButton active={sort.key === "util"} dir={sort.dir} onClick={() => toggleSort("util")}>
                  Utilisation
                </SortButton>
              </th>
              <th role="columnheader" scope="col" className="right" aria-sort={sortState("held")}>
                <SortButton active={sort.key === "held"} dir={sort.dir} onClick={() => toggleSort("held")}>
                  Held
                </SortButton>
              </th>
              <th role="columnheader" scope="col">Verdict on {stroops(probe)} XLM</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {visible.length === 0 ? (
              <tr role="row">
                <td role="cell" colSpan={5} data-label="">
                  <div className="empty">
                    <h3>No venue matches those filters</h3>
                    <p>
                      {state.venues.length} venues are known to this vault. Widen the filters to see
                      them.
                    </p>
                    <Button
                      onClick={() => {
                        setQuery("");
                        setVerdictFilter("all");
                        setKindFilter("all");
                      }}
                    >
                      Clear all filters
                    </Button>
                  </div>
                </td>
              </tr>
            ) : (
              visible.map((v) => (
                <VenueRow
                  key={v.address}
                  venue={v}
                  state={state}
                  probe={probe}
                  total={total}
                  result={verdicts[v.address]}
                  checking={checking}
                  onOpen={() => setOpen(v.address)}
                />
              ))
            )}
          </tbody>
        </table>
        <div className="pagination">
          <span className="updating">
            {rows.length === 0
              ? "No venues shown"
              : `Showing ${current * PAGE_SIZE + 1}\u2013${current * PAGE_SIZE + visible.length} of ${rows.length} ${rows.length === 1 ? "venue" : "venues"}`}
          </span>
          <div style={{ display: "flex", gap: "var(--s-2)" }}>
            <Button small disabled={current === 0} onClick={() => setPage(current - 1)}>
              Previous page
            </Button>
            <Button
              small
              disabled={current >= pageCount - 1}
              onClick={() => setPage(current + 1)}
            >
              Next page
            </Button>
          </div>
        </div>
      </div>

      {selected ? (
        <VenueSheet
          venue={selected}
          state={state}
          probe={probe}
          result={verdicts[selected.address]}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  );
}

function SortButton({
  children,
  active,
  dir,
  onClick,
}: {
  children: React.ReactNode;
  active: boolean;
  dir: Dir;
  onClick: () => void;
}) {
  return (
    <button type="button" className="sort-btn" onClick={onClick}>
      {children}
      <span className="sort-mark" aria-hidden="true">
        {active ? (dir === "asc" ? "\u2191" : "\u2193") : ""}
      </span>
      <span className="sr-only">
        {active ? `, sorted ${dir === "asc" ? "ascending" : "descending"}` : ", sort by this column"}
      </span>
    </button>
  );
}

/** The question every verdict on this page answers. */
function ProbeControl({
  state,
  probe,
  setProbe,
}: {
  state: VaultState;
  probe: bigint;
  setProbe: (next: bigint) => void;
}) {
  const validate = useMemo(
    () => (raw: string) => {
      const parsed = parseAmount(raw);
      if (raw.trim() === "") return "Enter an amount in XLM to test, such as 100.0000000";
      if (parsed === null) return "Enter an amount in XLM with up to seven decimal places";
      if (parsed <= 0n) return "Enter an amount above zero";
      return null;
    },
    [],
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

  const over = probe > state.idle;

  return (
    <div className="panel panel-pad">
      <div className="field-row">
        <Field narrow label="Amount to test" htmlFor={field.id} error={field.error}>
          <input
            {...field.inputProps}
            className="num-input"
            inputMode="decimal"
            autoComplete="off"
            placeholder="100.0000000"
            onKeyDown={(e) => {
              if (e.key === "Enter") apply();
            }}
          />
        </Field>
        <Button variant="primary" onClick={apply}>
          Ask the chain
        </Button>
        <Button
          onClick={() => {
            field.set(toAmountInput(state.idle));
            setProbe(state.idle);
          }}
        >
          Use the whole idle balance
        </Button>
      </div>
      <p className="field-hint" style={{ marginTop: "var(--s-3)" }}>
        The chain is asked this exact amount for every venue below. Nothing is signed and nothing
        is spent, so a refusal here costs a round trip and no more.
      </p>
      {over ? (
        <div className="notice notice-plain">
          This is more than the {stroops(state.idle)} XLM the vault holds idle, so the contract
          answers every venue with <span className="code-tag">InsufficientIdle</span> before it ever
          reaches a rule.
        </div>
      ) : null}
    </div>
  );
}

function VenueRow({
  venue,
  state,
  probe,
  total,
  result,
  checking,
  onOpen,
}: {
  venue: Venue;
  state: VaultState;
  probe: bigint;
  total: bigint;
  result: TxResult | undefined;
  checking: boolean;
  onOpen: () => void;
}) {
  const refused = result ? !result.ok : false;
  const refusal = refused ? evaluateInvest(state, venue, probe) : null;
  const share = total > 0n ? Number((venue.balance * BigInt(BPS)) / total) : 0;

  return (
    <tr role="row" className={`selectable${refused ? " refused" : ""}`}>
      <td role="cell" data-label="">
        <span className="row-title">
          <button type="button" onClick={onOpen}>
            {venue.label}
          </button>
        </span>
        <span className="row-sub">
          <AddressLink address={venue.address} label={venue.label} />
          {venue.real ? ", reads a live pool" : ", a test instrument"}
          {isAllowed(state.rules, venue.address) ? "" : ", off the allowlist"}
        </span>
      </td>
      <td role="cell" className="right" data-label="Yield">
        <Percent value={venue.apyBps} struck={refused} />
      </td>
      <td role="cell" className="right" data-label="Utilisation">
        <Percent value={venue.utilBps} struck={refused && refusal?.rule === "utilisation"} />
      </td>
      <td role="cell" className="right" data-label="Held">
        <Amount value={venue.balance} />
        {venue.balance > 0n ? (
          <span className="row-sub" style={{ textAlign: "right" }}>
            {bps(share)} of the vault
          </span>
        ) : null}
      </td>
      <td role="cell" data-label="">
        <Verdict refused={refused} pending={!result && checking} />
        {refused ? (
          refusal ? (
            <RefusalNote
              refusal={refusal}
              errorName={result?.errorName}
              errorCode={result?.errorCode}
            />
          ) : (
            <div className="refusal">
              <p className="refusal-says">{result?.message ?? "The chain refused this move."}</p>
              {result?.errorName ? (
                <p className="refusal-figures">
                  <span className="code-tag">
                    Error(Contract, #{result.errorCode}) {result.errorName}
                  </span>
                </p>
              ) : null}
            </div>
          )
        ) : result?.ok ? (
          <p className="refusal-figures" style={{ marginTop: "var(--s-1)", borderLeft: 0, paddingLeft: 0 }}>
            Every rule satisfied at this amount.
          </p>
        ) : null}
      </td>
    </tr>
  );
}

/** Every rule, checked one by one against this venue, at this amount. */
function VenueSheet({
  venue,
  state,
  probe,
  result,
  onClose,
}: {
  venue: Venue;
  state: VaultState;
  probe: bigint;
  result: TxResult | undefined;
  onClose: () => void;
}) {
  const chain = useChain();
  const [moves, setMoves] = useState<{ from: Venue; result: TxResult }[]>([]);
  const sources = state.venues.filter((v) => v.balance > 0n && v.address !== venue.address);
  const sourceKey = sources.map((s) => s.address).join("|");

  useEffect(() => {
    let live = true;
    Promise.all(
      sources.map((from) =>
        chain
          .simulateRebalance(state.vault, from.address, venue.address, probe)
          .then((r) => ({ from, result: r })),
      ),
    ).then((rs) => {
      if (live) setMoves(rs);
    });
    return () => {
      live = false;
    };
    // The source venues and the amount are what a rebalance verdict turns on.
  }, [chain, state.vault, venue.address, probe, sourceKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const room = roomIn(state, venue);
  const cooldown = cooldownLeft(state);
  const allowed = isAllowed(state.rules, venue.address);
  const exitable = venue.utilBps < state.rules.maxUtilBps;
  const concentrated = venue.balance + probe > concentrationCap(state);

  return (
    <SlideOver
      title={venue.label}
      description={
        <>
          {venue.real ? "Reads a live pool on every call." : "A test instrument with a dial on it."}{" "}
          <AddressLink address={venue.address} head={8} tail={6} label={venue.label} />
        </>
      }
      onClose={onClose}
    >
      <dl className="kv">
        <dt>Yield</dt>
        <dd>
          <Percent value={venue.apyBps} /> a year
        </dd>
        <dt>Utilisation</dt>
        <dd>
          <Percent value={venue.utilBps} /> of the venue is lent out
        </dd>
        <dt>Vault holds</dt>
        <dd>{stroops(venue.balance)} XLM</dd>
        <dt>Room under cap</dt>
        <dd>{room > 0n ? `${stroops(room)} XLM` : "none, the cap is already met"}</dd>
      </dl>

      <hr className="rule-off" />

      <h3>Putting {stroops(probe)} XLM in</h3>
      <p className="field-hint" style={{ marginBottom: "var(--s-4)" }}>
        Each rule below is checked by the contract on every single move, in this order. The chain
        answered{" "}
        {result ? (
          result.ok ? (
            <strong>yes</strong>
          ) : (
            <strong>
              no, {result.errorName ?? CONTRACT_ERRORS[result.errorCode ?? 0] ?? "refused"}
            </strong>
          )
        ) : (
          "nothing yet"
        )}
        .
      </p>

      <ul className="rule-check">
        <RuleCheck
          name={RULE_NAME.allowlist}
          pass={allowed}
          detail={
            allowed
              ? "This address is one of the venues written into the contract."
              : "This address is not in the vault's allowlist, so no amount can enter it."
          }
        />
        <RuleCheck
          name={RULE_NAME.utilisation}
          pass={exitable}
          detail={
            <>
              {bps(venue.utilBps)} drawn against your {bps(state.rules.maxUtilBps)} ceiling.{" "}
              {exitable
                ? "You could still get out of this one."
                : "You said you must be able to leave, and you could not leave this one."}
            </>
          }
        />
        <RuleCheck
          name={RULE_NAME.concentration}
          pass={!concentrated}
          detail={
            <>
              This venue would hold {stroops(venue.balance + probe)} XLM against a cap of{" "}
              {stroops(concentrationCap(state))} — {bps(state.rules.maxVenueBps)} of the vault.
            </>
          }
        />
        <RuleCheck
          name={RULE_NAME.cooldown}
          pass={cooldown === 0}
          detail={
            cooldown === 0
              ? `The last move was ${state.lastMove === 0 ? "never made" : `${state.ledger - state.lastMove} ledgers ago`}, past the ${state.rules.minInterval}-ledger gap you set.`
              : `${cooldown} ${cooldown === 1 ? "ledger" : "ledgers"} of the ${state.rules.minInterval}-ledger gap remain, about ${ledgersAsDuration(cooldown)}.`
          }
        />
        <RuleCheck
          name={RULE_NAME.expiry}
          pass={delegationLive(state)}
          detail={
            state.delegation
              ? delegationLive(state)
                ? `The router's permission runs to ledger ${ledgerNumber(state.delegation.expiresAt)}.`
                : "The router's permission has lapsed, so it can make no move at all."
              : "No router holds a permission, so only you can move this money."
          }
        />
      </ul>

      {sources.length > 0 ? (
        <>
          <hr className="rule-off" />
          <h3>Moving money here from another venue</h3>
          <p className="field-hint" style={{ marginBottom: "var(--s-3)" }}>
            A move between venues must also clear your minimum gain of{" "}
            <Points value={state.rules.minGainBps} />. The contract reads both yields itself.
          </p>
          <ul className="rule-check">
            {moves.map(({ from, result: r }) => {
              const gainRefusal = evaluateGain(state, from, venue);
              const rule = r.errorCode ? ERROR_RULE[r.errorCode] : undefined;
              return (
                <RuleCheck
                  key={from.address}
                  name={`From ${from.label}`}
                  pass={r.ok}
                  detail={
                    <>
                      {venue.apyBps - from.apyBps >= 0 ? "Gains " : "Loses "}
                      <Points value={Math.abs(venue.apyBps - from.apyBps)} />.{" "}
                      {r.ok
                        ? "The chain would allow this move."
                        : `${rule ? `${RULE_NAME[rule]}. ` : ""}${gainRefusal?.says ?? r.message ?? ""}`}
                    </>
                  }
                />
              );
            })}
            {moves.length === 0 ? <li className="rule-row">Asking the chain.</li> : null}
          </ul>
        </>
      ) : null}

      <div className="form-actions">
        <Button onClick={onClose}>Close panel</Button>
      </div>
    </SlideOver>
  );
}

function RuleCheck({
  name,
  pass,
  detail,
}: {
  name: string;
  pass: boolean;
  detail: React.ReactNode;
}) {
  return (
    <li className={`rule-row${pass ? "" : " refused"}`}>
      <span className={pass ? "verdict verdict-open" : "verdict verdict-refused"}>
        {pass ? <CheckMark /> : <BarMark />}
        <span className="sr-only">{pass ? "Satisfied" : "Refused"}</span>
      </span>
      <span>
        <strong style={{ fontWeight: "var(--w-medium)" }}>{name}</strong>
        <span className="journal-why">{detail}</span>
      </span>
    </li>
  );
}
