/**
 * A Chain that answers from memory.
 *
 * It exists so the interface can be built and judged without a wallet, a
 * network or a deployment. Every rule check below is a transcription of
 * `Covenant::invest` and `Covenant::rebalance` in the same order, so a verdict
 * here is the verdict the contract would give. The figures for the four Blend
 * reserves are the ones read from the live TestnetV2 pool at ledger 6,463,232
 * and recorded in the project README.
 *
 * Swap this for the real implementation by changing one import in main.tsx.
 */

import type { Address, Chain, Rules, TxHash, TxResult, VaultState, Venue } from "./types";
import { CONTRACT_ERRORS } from "./types";

const BPS = 10_000n;

const VAULT: Address = "CAKET6D4PQWXUMTIIBDI67VI4PFJAUM55OCQBBGO4TPLEX4RNM6BMOHG";
const OWNER: Address = "GAYQ23O5EZOJZONPTIHKOZLR7HXMQ2FT3SRK3VUKKWETELDJNLKOJD57";
const ROUTER: Address = "GCJGITX3HHSOLK4MZWYDHOLZ63HGLNQIPCG7JJ7IDYRUJIPSSKMDM7MO";
/** The native XLM Stellar Asset Contract on testnet. */
const TOKEN: Address = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";

const V = {
  instrumentA: "CCBGDMNA2G3GPC2EDFHRXJM2B7W5JJVEVXUHPQIHPKFEM3T4F7DJMPKU",
  instrumentB: "CA5M7XHVPRBKF57UCYAMLUZG5AIHLO4RFZFD7UPEYWOSUTPPNJO7VEPW",
  blendXlm: "CDQLAS4R3QKRJ7VUTJJXLE54RXR6ALBB5N2SNPAKMT3NEACKDIZJDSW6",
  blendUsdc: "CACNGDU2NUUV47RQZQ4Q4F3AIQ6AIFOSMI4YQJRGMOTBD2WPS6YBKNDA",
  blendWeth: "CBC2KYWCAZ5SC5LZWPKMOVC56GJENKTB4UEBM2R5Y2CP6JPRPJMMLJMZ",
  blendWbtc: "CCR2HSF3BHYXH2VGMBHVBBOH7HMNRYJVRIPBRAHMAVB24CXKAL62XTEX",
  unlisted: "CCLASQA2JVAKONU6BHR62PTQFMXIM3XBG636QOKMVAQ3K44NFOH4MX4R",
} as const;

const BASE_LEDGER = 6_463_232;
const LEDGER_MS = 5_000;

interface World {
  idle: bigint;
  venues: Venue[];
  rules: Rules;
  delegation: { router: Address; expiresAt: number } | null;
  lastMove: number;
  connected: Address | null;
  startedAt: number;
}

function initialWorld(): World {
  const startedAt = Date.now();
  const ledger = BASE_LEDGER;
  return {
    // 312.0000000 XLM earning nothing, waiting for a venue the rules allow.
    idle: 3_120_000_000n,
    venues: [
      {
        address: V.instrumentA,
        label: "Instrument A",
        real: false,
        apyBps: 500,
        utilBps: 1_200,
        // The odd tail is interest accrued between the deposit and this read.
        balance: 2_000_001_155n,
      },
      {
        address: V.instrumentB,
        label: "Instrument B",
        real: false,
        apyBps: 900,
        utilBps: 4_500,
        balance: 3_890_000_000n,
      },
      {
        address: V.blendXlm,
        label: "Blend TestnetV2 · XLM",
        real: true,
        apyBps: 18_220,
        utilBps: 9_242,
        balance: 0n,
      },
      {
        address: V.blendUsdc,
        label: "Blend TestnetV2 · USDC",
        real: true,
        apyBps: 3_030,
        utilBps: 9_477,
        balance: 0n,
      },
      {
        address: V.blendWeth,
        label: "Blend TestnetV2 · wETH",
        real: true,
        apyBps: 142_744,
        utilBps: 9_916,
        balance: 0n,
      },
      {
        address: V.blendWbtc,
        label: "Blend TestnetV2 · wBTC",
        real: true,
        apyBps: 112_942,
        utilBps: 9_841,
        balance: 0n,
      },
      {
        address: V.unlisted,
        label: "Unlisted pool",
        real: false,
        apyBps: 5_000,
        utilBps: 2_000,
        balance: 0n,
      },
    ],
    rules: {
      venues: [V.instrumentA, V.instrumentB, V.blendXlm, V.blendUsdc, V.blendWeth, V.blendWbtc],
      maxVenueBps: 4_000,
      minGainBps: 150,
      maxUtilBps: 9_000,
      minInterval: 12,
    },
    delegation: { router: ROUTER, expiresAt: ledger + 2_400 },
    // Far enough back that the cooldown has run out: the venue that is open is
    // open because of the rules, not because the clock happened to be kind.
    lastMove: ledger - 12,
    connected: OWNER,
    startedAt,
  };
}

const world: World = initialWorld();

function ledgerNow(): number {
  return BASE_LEDGER + Math.floor((Date.now() - world.startedAt) / LEDGER_MS);
}

function sleep(min: number, max: number): Promise<void> {
  return new Promise((r) => setTimeout(r, min + Math.random() * (max - min)));
}

function hash(): TxHash {
  let out = "";
  for (let i = 0; i < 64; i++) out += "0123456789abcdef"[Math.floor(Math.random() * 16)];
  return out;
}

function fail(code: number, message: string): TxResult {
  return { ok: false, errorCode: code, errorName: CONTRACT_ERRORS[code], message };
}

function allowedVenues(): Venue[] {
  return world.venues.filter((v) => world.rules.venues.includes(v.address));
}

/** Matches `Covenant::total`: idle plus holdings across the *allowed* venues. */
function total(): bigint {
  return allowedVenues().reduce((sum, v) => sum + v.balance, world.idle);
}

function find(address: Address): Venue | undefined {
  return world.venues.find((v) => v.address === address);
}

function checkAllowed(address: Address): TxResult | null {
  if (world.rules.venues.includes(address)) return null;
  return fail(5, "The vault's allowlist does not contain this venue.");
}

function checkExitable(v: Venue): TxResult | null {
  if (v.utilBps < world.rules.maxUtilBps) return null;
  return fail(8, "The venue is drawn past the vault's exit ceiling.");
}

function checkConcentration(v: Venue, adding: bigint): TxResult | null {
  const cap = (total() * BigInt(world.rules.maxVenueBps)) / BPS;
  if (v.balance + adding <= cap) return null;
  return fail(6, "The venue would hold more than the vault's single-venue cap.");
}

function checkCooldown(): TxResult | null {
  if (world.lastMove === 0) return null;
  if (ledgerNow() >= world.lastMove + world.rules.minInterval) return null;
  return fail(9, "A move was made too recently.");
}

const EXPLORER = "https://stellar.expert/explorer/testnet";

export const mockChain: Chain = {
  network: "testnet",

  async connect() {
    await sleep(600, 1100);
    world.connected = OWNER;
    return OWNER;
  },

  async disconnect() {
    await sleep(60, 140);
    world.connected = null;
  },

  connected() {
    return world.connected;
  },

  async readVault(vault: Address): Promise<VaultState> {
    await sleep(140, 340);
    return {
      vault,
      owner: OWNER,
      token: TOKEN,
      rules: { ...world.rules, venues: [...world.rules.venues] },
      delegation: world.delegation ? { ...world.delegation } : null,
      idle: world.idle,
      venues: world.venues.map((v) => ({ ...v })),
      lastMove: world.lastMove,
      ledger: ledgerNow(),
    };
  },

  async readLedger() {
    await sleep(60, 160);
    return ledgerNow();
  },

  async deposit(_vault, amount) {
    await sleep(900, 1700);
    if (amount <= 0n) return fail(10, "The amount must be greater than zero.");
    world.idle += amount;
    return { ok: true, hash: hash() };
  },

  async withdraw(_vault, amount) {
    await sleep(900, 1700);
    if (amount <= 0n) return fail(10, "The amount must be greater than zero.");
    if (amount > total()) {
      return fail(11, "The vault does not hold this much, idle or invested.");
    }
    // Idle first, then venues unwound in allowlist order: `Covenant::withdraw`.
    let missing = amount - world.idle;
    world.idle = missing > 0n ? 0n : world.idle - amount;
    if (missing > 0n) {
      for (const address of world.rules.venues) {
        if (missing <= 0n) break;
        const v = find(address);
        if (!v || v.balance <= 0n) continue;
        const take = v.balance < missing ? v.balance : missing;
        v.balance -= take;
        missing -= take;
      }
    }
    return { ok: true, hash: hash() };
  },

  async setRules(_vault, rules) {
    await sleep(900, 1500);
    if (rules.maxVenueBps === 0 || rules.maxVenueBps > 10_000 || rules.maxUtilBps > 10_000) {
      return fail(14, "The rules would leave the vault unable to hold anything.");
    }
    // As the contract: a venue listed twice would be counted twice.
    if (new Set(rules.venues).size !== rules.venues.length) {
      return fail(14, "A venue is listed twice.");
    }
    // As the contract: a venue leaves the list only once it is empty.
    const orphaned = world.rules.venues.filter((v) => !rules.venues.includes(v) && (find(v)?.balance ?? 0n) > 0n);
    if (orphaned.length > 0) {
      return fail(15, "The new rules would drop a venue that still holds the vault's money.");
    }
    world.rules = { ...rules, venues: [...rules.venues] };
    return { ok: true, hash: hash() };
  },

  async delegate(_vault, router, expiresAt) {
    await sleep(900, 1500);
    world.delegation = { router, expiresAt };
    return { ok: true, hash: hash() };
  },

  async revoke() {
    await sleep(700, 1200);
    world.delegation = null;
    return { ok: true, hash: hash() };
  },

  /**
   * The rule half of `invest`, without the router's authorisation: the
   * question a depositor asks is "would my rules permit this", which has an
   * answer whether or not a router currently holds a permission.
   */
  async simulateInvest(_vault, venue, amount) {
    await sleep(220, 480);
    if (amount <= 0n) return fail(10, "The amount must be greater than zero.");
    const notAllowed = checkAllowed(venue);
    if (notAllowed) return notAllowed;
    const v = find(venue);
    if (!v) return fail(5, "No venue is deployed at this address.");
    if (world.idle < amount) {
      return fail(11, "The vault does not hold this much idle.");
    }
    return (
      checkExitable(v) ?? checkConcentration(v, amount) ?? checkCooldown() ?? { ok: true }
    );
  },

  async simulateRebalance(_vault, from, to, amount) {
    await sleep(220, 480);
    if (amount <= 0n) return fail(10, "The amount must be greater than zero.");
    if (from === to) return fail(13, "A move must have two different venues.");
    const notAllowed = checkAllowed(to);
    if (notAllowed) return notAllowed;
    const src = find(from);
    const dst = find(to);
    if (!src || !dst) return fail(5, "No venue is deployed at this address.");
    if (src.balance < amount) {
      return fail(12, "The vault does not hold this much in the source venue.");
    }
    if (dst.apyBps - src.apyBps < world.rules.minGainBps) {
      return fail(7, "The move does not clear the vault's minimum gain.");
    }
    return (
      checkExitable(dst) ?? checkConcentration(dst, amount) ?? checkCooldown() ?? { ok: true }
    );
  },

  preview: true,
  explorerTx: (h) => `${EXPLORER}/tx/${h}`,
  explorerContract: (a) => `${EXPLORER}/${a.startsWith("C") ? "contract" : "account"}/${a}`,
};

/** The vault this build points at. The real implementation will read its own. */
export const MOCK_VAULT = VAULT;
