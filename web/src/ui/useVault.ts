import { useCallback, useEffect, useRef, useState } from "react";
import type { Address, Chain, TxResult, VaultState } from "../lib/types";
import { CONTRACT_ERRORS } from "../lib/types";
import * as journal from "./journal";
import { ERROR_RULE, RULE_NAME, evaluateInvest } from "./rules";
import { stroops } from "./format";

/** How often the vault is re-read. Stellar closes a ledger about every 5s. */
const POLL_MS = 6_000;

/** Why connecting failed, so the page can say the true reason. */
export type ConnectError = "noWallet" | "noAnswer";

export interface Connection {
  address: Address | null;
  connecting: boolean;
  error: ConnectError | null;
  connect: () => void;
  disconnect: () => void;
}

export function useConnection(chain: Chain): Connection {
  const [address, setAddress] = useState<Address | null>(() => chain.connected());
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<ConnectError | null>(null);

  const connect = useCallback(() => {
    setConnecting(true);
    setError(null);
    chain
      .connect()
      .then((a) => setAddress(a))
      .catch((e: unknown) => {
        const message = e instanceof Error ? e.message : String(e);
        // Closing the picker is a choice, not a failure.
        if (/No wallet chosen/i.test(message)) return;
        // No wallet at all, or the one picked is not installed here.
        const missing = /No Stellar wallet is available|did not hand over an address|not installed|not available/i.test(message);
        setError(missing ? "noWallet" : "noAnswer");
      })
      .finally(() => setConnecting(false));
  }, [chain]);

  const disconnect = useCallback(() => {
    chain.disconnect().finally(() => setAddress(null));
  }, [chain]);

  return { address, connecting, error, connect, disconnect };
}

export type Phase = "idle" | "loading" | "ready" | "error";

export interface VaultView {
  state: VaultState | null;
  phase: Phase;
  refreshing: boolean;
  error: string | null;
  refresh: () => void;
}

export function useVault(chain: Chain, vault: Address, enabled: boolean): VaultView {
  const [state, setState] = useState<VaultState | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const live = useRef(0);

  const read = useCallback(
    (first: boolean) => {
      const token = ++live.current;
      if (first) setPhase("loading");
      else setRefreshing(true);
      chain
        .readVault(vault)
        .then((next) => {
          if (token !== live.current) return;
          setState(next);
          setPhase("ready");
          setError(null);
        })
        .catch(() => {
          if (token !== live.current) return;
          setError("The vault could not be read just now. Try again, or check the network.");
          setPhase((p) => (p === "loading" ? "error" : p));
        })
        .finally(() => {
          if (token === live.current) setRefreshing(false);
        });
    },
    [chain, vault],
  );

  useEffect(() => {
    if (!enabled) {
      setPhase("idle");
      setState(null);
      return;
    }
    read(true);
    const t = setInterval(() => read(false), POLL_MS);
    return () => clearInterval(t);
  }, [enabled, read]);

  return { state, phase, refreshing, error, refresh: () => read(false) };
}

export type VerdictMap = Record<Address, TxResult>;

/**
 * Asks the chain, for every venue, what it would say to putting `amount` in.
 * Nothing is signed and nothing is spent: this is the refusal arriving before
 * the transaction rather than after it.
 */
export function useVenueVerdicts(
  chain: Chain,
  state: VaultState | null,
  amount: bigint,
): { verdicts: VerdictMap; checking: boolean } {
  const [verdicts, setVerdicts] = useState<VerdictMap>({});
  const [checking, setChecking] = useState(false);
  const live = useRef(0);
  const latest = useRef<VaultState | null>(state);
  latest.current = state;

  const vault = state?.vault;
  /** Everything a verdict depends on, collapsed into one comparable string. */
  const stateKey = state
    ? [
        state.ledger,
        state.idle,
        state.lastMove,
        state.rules.maxVenueBps,
        state.rules.maxUtilBps,
        state.rules.minGainBps,
        state.rules.minInterval,
        state.rules.venues.join(","),
        state.venues.map((v) => `${v.address}:${v.balance}:${v.utilBps}:${v.apyBps}`).join("|"),
      ].join("~")
    : "";

  useEffect(() => {
    const state = latest.current;
    if (!state || !vault || amount <= 0n) return;
    const token = ++live.current;
    const venues = state.venues;
    setChecking(true);
    Promise.all(
      venues.map((venue) =>
        chain
          .simulateInvest(vault, venue.address, amount)
          .catch<TxResult>(() => ({
            ok: false,
            message: "The network did not answer this check. Try again in a moment.",
          }))
          .then((result) => [venue.address, result] as const),
      ),
    ).then((pairs) => {
      if (token !== live.current) return;
      setVerdicts(Object.fromEntries(pairs));
      setChecking(false);
      for (const [address, result] of pairs) {
        const venue = venues.find((v) => v.address === address);
        if (!venue) continue;
        const refusal = evaluateInvest(state, venue, amount);
        const rule = result.errorCode ? ERROR_RULE[result.errorCode] : undefined;
        journal.recordIfChanged(`invest:${address}:${amount}`, {
          ledger: state.ledger,
          signed: false,
          verdict: result.ok ? "allowed" : "refused",
          title: `${result.ok ? "Would allow" : "Would refuse"} ${stroops(amount)} XLM into ${venue.label}`,
          probe: { amount: stroops(amount), venue: venue.label },
          detail: result.ok
            ? "Every rule in the covenant is satisfied for this amount."
            : `${rule ? `${RULE_NAME[rule]}. ` : ""}${refusal?.says ?? result.message ?? ""}`,
          errorCode: result.errorCode,
          errorName: result.errorName ?? (result.errorCode ? CONTRACT_ERRORS[result.errorCode] : undefined),
        });
      }
    });
  }, [chain, vault, amount, stateKey]);

  return { verdicts, checking };
}
