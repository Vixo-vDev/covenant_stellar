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
  CDQLAS4R3QKRJ7VUTJJXLE54RXR6ALBB5N2SNPAKMT3NEACKDIZJDSW6: {
    label: "Blend v2 — XLM pool",
    real: true,
    note: "Adapter over a live Blend lending pool. Its yield and utilisation are the pool's own.",
  },
  CBC2KYWCAZ5SC5LZWPKMOVC56GJENKTB4UEBM2R5Y2CP6JPRPJMMLJMZ: {
    label: "Blend v2 — wETH pool",
    real: true,
    note: "A live Blend reserve that lends wETH, lent out past the pool's own ceiling. Read for its rate; an XLM vault cannot supply it.",
  },
  CCR2HSF3BHYXH2VGMBHVBBOH7HMNRYJVRIPBRAHMAVB24CXKAL62XTEX: {
    label: "Blend v2 — wBTC pool",
    real: true,
    note: "A live Blend reserve that lends wBTC, also past the pool's ceiling. Read for its rate; an XLM vault cannot supply it.",
  },
  CACNGDU2NUUV47RQZQ4Q4F3AIQ6AIFOSMI4YQJRGMOTBD2WPS6YBKNDA: {
    label: "Blend v2 — USDC pool",
    real: true,
    note: "A live Blend reserve that lends USDC. Read for its rate; an XLM vault cannot supply it.",
  },
  CCBGDMNA2G3GPC2EDFHRXJM2B7W5JJVEVXUHPQIHPKFEM3T4F7DJMPKU: {
    label: "Test venue — steady",
    real: false,
    note: "A test instrument held at 5.00% with half its funds lent out.",
  },
  CA5M7XHVPRBKF57UCYAMLUZG5AIHLO4RFZFD7UPEYWOSUTPPNJO7VEPW: {
    label: "Test venue — higher paying",
    real: false,
    note: "A test instrument at 9.00%, enough above the steady one to clear the gain rule.",
  },
  CBRYIEROA6BRPFGFDP42VILVKVDANTDAO25WAYUW6FVSC5QJJTOWAQQZ: {
    label: "Test venue — illiquid",
    real: false,
    note: "Pays 40.00% and is 95% lent out. Exists to be refused by the utilisation rule.",
  },
  CCLASQA2JVAKONU6BHR62PTQFMXIM3XBG636QOKMVAQ3K44NFOH4MX4R: {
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
