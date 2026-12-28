import type { Refusal } from "../../lib/types";
import { useChain } from "../chain-context";
import { useA } from "../app-copy";
import { bps, bpsPoints, ledgerNumber, ledgersAsDuration, splitStroops, stroops, truncateAddress } from "../format";
import { RULE_NAME } from "../rules";
import { BarMark, CheckMark, ClockMark, OutwardMark } from "./Icons";

/**
 * A money figure, split so that every row in a column lines up on its decimal
 * point. The seven stroop digits are always shown — quieter, but never gone.
 */
export function Amount({ value, lead = false }: { value: bigint; lead?: boolean }) {
  const s = splitStroops(value);
  return (
    <span className={lead ? "amt is-lead" : "amt"} title={`${stroops(value)} XLM`}>
      <span className="int">
        {s.sign}
        {s.int}
      </span>
      <span className="frac">.{s.frac}</span>
    </span>
  );
}

export function Percent({ value, struck = false }: { value: number; struck?: boolean }) {
  return <span className={struck ? "num struck" : "num"}>{bps(value)}</span>;
}

export function Points({ value }: { value: number }) {
  return <span className="num">{bpsPoints(value)}</span>;
}

export function Ledger({ value }: { value: number }) {
  return <span className="num">{ledgerNumber(value)}</span>;
}

export function AddressLink({
  address,
  head = 6,
  tail = 4,
  label,
}: {
  address: string;
  head?: number;
  tail?: number;
  label?: string;
}) {
  const chain = useChain();
  return (
    <a
      className="num"
      href={chain.explorerContract(address)}
      target="_blank"
      rel="noreferrer noopener"
      title={address}
      aria-label={`${label ? `${label}, ` : ""}${address}, open in the block explorer`}
    >
      {truncateAddress(address, head, tail)} <OutwardMark />
    </a>
  );
}

export function TxLink({ hash }: { hash: string }) {
  const chain = useChain();
  const a = useA();
  if (chain.preview) {
    // A simulated write: the hash exists on no network, so there is nothing to open.
    return (
      <span className="num tx-sim" title={a.tx.simulatedLong}>
        {truncateAddress(hash, 8, 4)} <span className="tx-sim-tag">{a.tx.simulated}</span>
      </span>
    );
  }
  return (
    <a
      className="num"
      href={chain.explorerTx(hash)}
      target="_blank"
      rel="noreferrer noopener"
      title={hash}
      aria-label={`Transaction ${hash}, open in the block explorer`}
    >
      {truncateAddress(hash, 8, 4)} <OutwardMark />
    </a>
  );
}

export function Verdict({ refused, pending }: { refused: boolean; pending?: boolean }) {
  if (pending) {
    return (
      <span className="verdict" style={{ color: "var(--ink-3)" }}>
        <ClockMark />
        Asking the chain
      </span>
    );
  }
  return refused ? (
    <span className="verdict verdict-refused">
      <BarMark />
      Refused
    </span>
  ) : (
    <span className="verdict verdict-open">
      <CheckMark />
      Open
    </span>
  );
}

/** The rule that closed a venue, and the two numbers that decided it. */
export function RefusalNote({
  refusal,
  errorName,
  errorCode,
}: {
  refusal: Refusal;
  errorName?: string;
  errorCode?: number;
}) {
  return (
    <div className="refusal">
      <p className="refusal-says">
        <span className="refusal-rule">{RULE_NAME[refusal.rule]}. </span>
        {refusal.says}
      </p>
      <p className="refusal-figures">
        {figuresFor(refusal)}
        {errorName ? (
          <>
            {" · "}
            <span className="code-tag">
              Error(Contract, #{errorCode}) {errorName}
            </span>
          </>
        ) : null}
      </p>
    </div>
  );
}

function figuresFor(refusal: Refusal): string {
  switch (refusal.rule) {
    case "utilisation":
      return `${bps(refusal.actual)} drawn against your ${bps(refusal.ceiling)} ceiling`;
    case "concentration":
      return refusal.room > 0n
        ? `${stroops(refusal.room)} XLM of room left under the cap`
        : "already at or over the cap";
    case "gain":
      return `${bpsPoints(refusal.actual)} of gain against the ${bpsPoints(refusal.required)} you require`;
    case "cooldown":
      return `${refusal.ledgersLeft} ${refusal.ledgersLeft === 1 ? "ledger" : "ledgers"} to wait, about ${ledgersAsDuration(refusal.ledgersLeft)}`;
    case "allowlist":
      return "not one of the addresses in the vault's allowlist";
  }
}
