/**
 * The keeper's half of the covenant.
 *
 * The contract is what stops a bad move; this is what keeps the keeper from
 * proposing one. Every rule here mirrors a check in contracts/covenant, so a
 * proposal that passes `decide` should never be reverted for breaking a rule.
 * Where the two disagree, the contract is right by definition.
 */

export interface Rules {
  venues: string[];
  maxVenueBps: number;
  minGainBps: number;
  maxUtilBps: number;
  minInterval: number;
}

export interface VenueState {
  address: string;
  apyBps: number;
  utilBps: number;
  /** Underlying the vault currently holds here. */
  balance: bigint;
}

export interface VaultState {
  idle: bigint;
  venues: VenueState[];
  lastMove: number;
  ledger: number;
  /**
   * The router's permission as the vault holds it. `null` means revoked.
   * Left out, the policy assumes the caller already checked it.
   */
  delegation?: { router: string; expiresAt: number } | null;
}

export type Move =
  | { kind: "invest"; to: string; amount: bigint; reason: string }
  | { kind: "rebalance"; from: string; to: string; amount: bigint; reason: string };

export type Decision =
  | { act: true; move: Move }
  | { act: false; reason: string };

export function total(v: VaultState): bigint {
  return v.venues.reduce((sum, x) => sum + x.balance, v.idle);
}

/** Most this venue may hold under the owner's cap, in underlying. */
export function capFor(v: VaultState, rules: Rules): bigint {
  return (total(v) * BigInt(rules.maxVenueBps)) / 10_000n;
}

/** Venues the rules allow, that are exitable, sorted best-paying first. */
export function eligible(v: VaultState, rules: Rules): VenueState[] {
  return v.venues
    .filter((x) => rules.venues.includes(x.address))
    .filter((x) => x.utilBps < rules.maxUtilBps)
    .sort((a, b) => b.apyBps - a.apyBps);
}

export function decide(v: VaultState, rules: Rules): Decision {
  // Without a live permission every move is refused, so none is proposed.
  if (v.delegation === null) {
    return { act: false, reason: "the owner revoked the router" };
  }
  if (v.delegation && v.ledger > v.delegation.expiresAt) {
    return { act: false, reason: `the router's term ended at ledger ${v.delegation.expiresAt}` };
  }
  if (v.lastMove !== 0 && v.ledger < v.lastMove + rules.minInterval) {
    const wait = v.lastMove + rules.minInterval - v.ledger;
    return { act: false, reason: `cooldown: ${wait} ledgers to go` };
  }

  const open = eligible(v, rules);
  if (open.length === 0) {
    return { act: false, reason: "no venue is both allowed and exitable right now" };
  }
  const cap = capFor(v, rules);

  // Idle money earns nothing, so placing it beats any rebalance.
  if (v.idle > 0n) {
    for (const venue of open) {
      const room = cap - venue.balance;
      if (room <= 0n) continue;
      const amount = v.idle < room ? v.idle : room;
      if (amount <= 0n) continue;
      return {
        act: true,
        move: {
          kind: "invest",
          to: venue.address,
          amount,
          reason: `${amount} idle into ${venue.apyBps} bps, ${room} of room under the cap`,
        },
      };
    }
  }

  // Otherwise move from the worst-paying holding to the best-paying venue.
  const best = open[0]!;
  const held = v.venues.filter((x) => x.balance > 0n && x.address !== best.address);
  if (held.length === 0) {
    return { act: false, reason: "nothing to move, or it is already in the best venue" };
  }
  const worst = held.reduce((a, b) => (a.apyBps <= b.apyBps ? a : b));

  const gain = best.apyBps - worst.apyBps;
  if (gain < rules.minGainBps) {
    return { act: false, reason: `only ${gain} bps of gain, ${rules.minGainBps} required` };
  }

  const room = cap - best.balance;
  if (room <= 0n) {
    return { act: false, reason: `${best.address} is already at the concentration cap` };
  }
  const amount = worst.balance < room ? worst.balance : room;

  return {
    act: true,
    move: {
      kind: "rebalance",
      from: worst.address,
      to: best.address,
      amount,
      reason: `${worst.apyBps} -> ${best.apyBps} bps, a gain of ${gain}`,
    },
  };
}
