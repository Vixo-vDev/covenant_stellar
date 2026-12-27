/**
 * The covenant, restated in the browser.
 *
 * The chain is the authority: every verdict shown to a user is confirmed by
 * `simulateInvest` before it is called a verdict. This module exists only to
 * *explain* an answer — to turn `Error(Contract, #8)` into the rule it came
 * from and the two numbers that decided it. The order of the checks here is
 * the order in `Covenant::invest`, so the explanation matches the error.
 */

import type { Refusal, Rules, VaultState, Venue } from "../lib/types";

export const BPS = 10_000;

export type RuleId = "allowlist" | "concentration" | "utilisation" | "gain" | "cooldown" | "expiry";

/** Maps a contract error number onto the rule that raised it. */
export const ERROR_RULE: Record<number, RuleId> = {
  4: "expiry",
  5: "allowlist",
  6: "concentration",
  7: "gain",
  8: "utilisation",
  9: "cooldown",
};

export function totalOf(state: VaultState): bigint {
  return state.venues.reduce((sum, v) => sum + v.balance, state.idle);
}

export function investedOf(state: VaultState): bigint {
  return state.venues.reduce((sum, v) => sum + v.balance, 0n);
}

/** The most any one venue may hold, in stroops, at the vault's current total. */
export function concentrationCap(state: VaultState): bigint {
  return (totalOf(state) * BigInt(state.rules.maxVenueBps)) / BigInt(BPS);
}

/** What could still be added to this venue before the cap is breached. */
export function roomIn(state: VaultState, venue: Venue): bigint {
  return concentrationCap(state) - venue.balance;
}

export function isAllowed(rules: Rules, address: string): boolean {
  return rules.venues.includes(address);
}

export function cooldownLeft(state: VaultState): number {
  if (state.lastMove === 0) return 0;
  return Math.max(0, state.lastMove + state.rules.minInterval - state.ledger);
}

export function delegationLedgersLeft(state: VaultState): number | null {
  if (!state.delegation) return null;
  return state.delegation.expiresAt - state.ledger;
}

export function delegationLive(state: VaultState): boolean {
  const left = delegationLedgersLeft(state);
  return left !== null && left >= 0;
}

/** More than the vault holds idle: not a rule, a shortfall. */
export function idleShortfall(state: VaultState, amount: bigint): bigint {
  return amount > state.idle ? amount - state.idle : 0n;
}

/**
 * What the rules would say about putting `amount` into `venue`, in the
 * contract's own order. Null means every rule is satisfied.
 */
export function evaluateInvest(state: VaultState, venue: Venue, amount: bigint): Refusal | null {
  const { rules } = state;

  if (!isAllowed(rules, venue.address)) {
    return {
      rule: "allowlist",
      says: "This venue is not on the allowlist you wrote into the contract.",
    };
  }

  if (venue.utilBps >= rules.maxUtilBps) {
    return {
      rule: "utilisation",
      says: "You said you must be able to leave. You could not leave this one.",
      actual: venue.utilBps,
      ceiling: rules.maxUtilBps,
    };
  }

  const room = roomIn(state, venue);
  if (venue.balance + amount > concentrationCap(state)) {
    return {
      rule: "concentration",
      says: "This would put more than your cap into a single venue.",
      room: room < 0n ? 0n : room,
    };
  }

  const left = cooldownLeft(state);
  if (left > 0) {
    return {
      rule: "cooldown",
      says: "A move was made recently. You set a minimum gap between moves.",
      ledgersLeft: left,
    };
  }

  return null;
}

/** The gain rule only governs a move between two venues. */
export function evaluateGain(state: VaultState, from: Venue, to: Venue): Refusal | null {
  const gain = to.apyBps - from.apyBps;
  if (gain < state.rules.minGainBps) {
    return {
      rule: "gain",
      says: "The move does not earn enough to be worth making.",
      actual: gain,
      required: state.rules.minGainBps,
    };
  }
  return null;
}

/** Plain-language names, used in headings and in refusal badges alike. */
export const RULE_NAME: Record<RuleId, string> = {
  allowlist: "Allowlist",
  concentration: "Concentration cap",
  utilisation: "Exit rule",
  gain: "Minimum gain",
  cooldown: "Cooldown",
  expiry: "Router expiry",
};
