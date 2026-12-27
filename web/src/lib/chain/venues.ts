/**
 * Venue identity, which is the one thing the chain cannot tell us.
 *
 * A venue contract reports its yield, its utilisation and what we hold there,
 * but not what it *is*. The vault's allowlist is a list of addresses; whether
 * an address is a real lending market or a dial we turn to prove a rule works
 * is knowledge that lives here, off-chain, and nowhere else.
 */

import type { Address } from "../types";

export interface VenueIdentity {
  label: string;
  /** True only for an adapter over a live protocol. */
  real: boolean;
  /** One line the UI may show under the label. */
  note?: string;
}

/**
 * Testnet deployment, 2026-12. Keys are contract addresses as the chain
 * reports them, so a lookup is a plain string match.
 */
export const VENUE_DIRECTORY: Readonly<Record<Address, VenueIdentity>> = {
  CDA75EEWKZP7DDXP7A7BYO7OYXRQTMCXGT2BUWZPEOTFE7NNOUOV2FB2: {
    label: "Blend v2 — XLM pool",
    real: true,
    note: "Adapter over a live Blend lending pool. Its yield and utilisation are the pool's own.",
  },
  CDX2PWBBGY72736YO53O5EVE4YWJRNYOJ2H2CO7KFARMLLJKKYL7EMNQ: {
    label: "Blend v2 — wETH pool",
    real: true,
    note: "A live Blend reserve, lent out past the pool's own ceiling. Its yield is real and so is the reason you cannot have it.",
  },
  CDX3Z4VHBGK33GSYV64GUTCCYJORU7CLQRR6MWWQEFGTZLIZTALZHH4E: {
    label: "Blend v2 — wBTC pool",
    real: true,
    note: "A live Blend reserve, also past the pool's ceiling.",
  },
  CB52PVF43P5YWDJEX2TD7RNC2J6MBQN3PM64TE4TZDDRL3KGYTH67HWX: {
    label: "Blend v2 — USDC pool",
    real: true,
    note: "A live Blend reserve. The quietest of the four and still 94% lent out.",
  },
  CCU4B7ZLIB3HVECR465SSY6Z7Q5GJ5KLUOZRQWWXYZD43VB6QRQD64IC: {
    label: "Test venue — steady",
    real: false,
    note: "A test instrument held at 5.00% with half its funds lent out.",
  },
  CAFNX4VBZ6QIAJ7US3NVFP475TEEOEZ7AJG2DAFF7FMRKBNVWEWG7EYU: {
    label: "Test venue — higher paying",
    real: false,
    note: "A test instrument at 9.00%, enough above the steady one to clear the gain rule.",
  },
  CB74B74NQZASG3B6BNBRJ6UXKCTBSW5ZVORRTABLOQGAZKBL26WEXWFW: {
    label: "Test venue — illiquid",
    real: false,
    note: "Pays 40.00% and is 95% lent out. Exists to be refused by the utilisation rule.",
  },
  CDXCH47RH27MJMV5GO3W7K7Z5QJQ7DJCJ56WJXIW7OHQTT6SVEWG2KRV: {
    label: "Unlisted venue",
    real: false,
    note: "Deployed but never added to a vault's allowlist. Exists to be refused.",
  },
};

/** Never fails: an address we do not know still has to render. */
export function venueIdentity(address: Address): VenueIdentity {
  const known = VENUE_DIRECTORY[address];
  if (known) return known;
  return {
    label: `Unknown venue ${address.slice(0, 4)}…${address.slice(-4)}`,
    real: false,
    note: "Not in the interface's venue directory.",
  };
}
