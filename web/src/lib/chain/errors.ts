/**
 * Turning a host error back into the rule that caused it.
 *
 * The whole interface hangs on this. When the vault refuses a move it returns
 * `Err(Error::VenueTooUtilised)`, which reaches us as the host error
 * `Error(Contract, #8)`. Anything less than the number and the name is a
 * "transaction failed", and a "transaction failed" tells a depositor nothing.
 *
 * Two independent paths find the number, because the two places it appears are
 * populated by different parts of the stack:
 *
 *   1. the `error` string on a failed simulation, e.g.
 *      `"HostError: Error(Contract, #8)"`;
 *   2. the diagnostic events, where the last event carries an `ScVal` of type
 *      `scvError` whose contract code is 8.
 *
 * Path 1 is what testnet RPC gives today. Path 2 is the fallback, and is the
 * only path for a transaction that failed after submission, where there is no
 * error string at all.
 */

import { xdr } from "@stellar/stellar-sdk";
import { CONTRACT_ERRORS, type TxResult } from "../types";

export interface ContractError {
  code: number;
  name: string;
}

/** `Error(Contract, #8)` — the number is what we are after. */
const CONTRACT_ERROR = /Error\(\s*Contract\s*,\s*#(\d+)\s*\)/;

/** `Error(Storage, MissingValue)`, `Error(Auth, InvalidAction)`, and friends. */
const HOST_ERROR = /Error\(\s*([A-Za-z]+)\s*,\s*([A-Za-z#0-9]+)\s*\)/;

export function named(code: number): ContractError {
  return { code, name: CONTRACT_ERRORS[code] ?? "Unknown" };
}

export function errorFromText(text: string): ContractError | null {
  const m = CONTRACT_ERROR.exec(text);
  if (!m?.[1]) return null;
  return named(Number(m[1]));
}

/** A readable sentence for a host error that is not the contract refusing. */
export function hostErrorNote(text: string): string | null {
  const m = HOST_ERROR.exec(text);
  if (!m) return null;
  const [, kind, what] = m;
  if (kind === "Storage" && what === "MissingValue") {
    return "The contract has no state at this address. Either it was never deployed here, or testnet has been reset.";
  }
  if (kind === "Auth") return "The network refused the authorisation on this call.";
  if (kind === "WasmVm") return "The contract has no such function. The deployed build may be older than this interface.";
  return `The host rejected the call: ${kind}/${what}.`;
}

/**
 * Walk an `ScVal` looking for an embedded contract error. Errors show up as a
 * topic or as the event's data, and sometimes nested one vector deep, so this
 * descends rather than guessing a position.
 */
function errorInScVal(v: xdr.ScVal, depth = 0): number | null {
  if (depth > 4) return null;
  switch (v.switch().name) {
    case "scvError": {
      const e = v.error();
      return e.switch().name === "sceContract" ? e.contractCode() : null;
    }
    case "scvVec": {
      for (const child of v.vec() ?? []) {
        const found = errorInScVal(child, depth + 1);
        if (found !== null) return found;
      }
      return null;
    }
    case "scvMap": {
      for (const entry of v.map() ?? []) {
        const found = errorInScVal(entry.val(), depth + 1);
        if (found !== null) return found;
      }
      return null;
    }
    default:
      return null;
  }
}

export function errorFromEvents(
  events: readonly xdr.DiagnosticEvent[] | undefined,
): ContractError | null {
  if (!events?.length) return null;
  // Newest last: the refusal is the final thing the host recorded.
  for (let i = events.length - 1; i >= 0; i--) {
    const ev = events[i];
    if (!ev) continue;
    let body: xdr.ContractEventV0;
    try {
      body = ev.event().body().v0();
    } catch {
      continue; // an event body arm we do not know; not where errors live
    }
    for (const v of [...body.topics(), body.data()]) {
      const code = errorInScVal(v);
      if (code !== null) return named(code);
    }
  }
  return null;
}

/** The one shape a typed refusal takes. Every path that finds a code ends here. */
export function refusalResult(e: ContractError): TxResult {
  const known = e.name !== "Unknown";
  return {
    ok: false,
    errorCode: e.code,
    errorName: e.name,
    message: known
      ? `The covenant refused this move: ${e.name} (#${e.code}).`
      : `The contract refused with error #${e.code}, which this interface does not recognise. The deployed build may be newer than this page.`,
  };
}

/** Whatever we can learn from an error string, its diagnostic events, or both. */
export function describe(
  text: string,
  events?: readonly xdr.DiagnosticEvent[],
): TxResult {
  const refusal = errorFromText(text) ?? errorFromEvents(events);
  if (refusal) return refusalResult(refusal);
  return { ok: false, message: hostErrorNote(text) ?? text };
}

/** An error thrown by the SDK, the RPC client, or the wallet. */
export function messageOf(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  try {
    return JSON.stringify(e);
  } catch {
    return String(e);
  }
}

/**
 * A read failed. `readVault` returns `VaultState`, so it has no channel for a
 * typed refusal; it throws this instead and the UI catches it.
 */
export class ChainError extends Error {
  readonly errorCode?: number;
  readonly errorName?: string;
  constructor(message: string, code?: number, name?: string) {
    super(message);
    this.name = "ChainError";
    this.errorCode = code;
    this.errorName = name;
  }
}
