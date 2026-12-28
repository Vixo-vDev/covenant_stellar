/**
 * Tests from the TDD plan, written before any fix. The ones that failed are
 * the bugs the plan set out to find.
 */
import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it, vi } from "vitest";
import { capFor, decide, total, type Rules, type VaultState } from "./policy.js";
import { VaultClient } from "./vault.js";

// A small seeded generator, so a failure can be replayed exactly.
function rng(seed: number) {
  let s = seed >>> 0;
  return (n: number) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s % n;
  };
}

const VENUES = ["CA", "CB", "CC", "CD"];

describe("K2 · the policy never proposes what the contract would refuse", () => {
  it("holds for 5,000 random vaults", () => {
    const r = rng(42);
    for (let i = 0; i < 5_000; i++) {
      const rules: Rules = {
        venues: VENUES.filter(() => r(4) > 0),
        maxVenueBps: 1 + r(10_000),
        minGainBps: r(500),
        maxUtilBps: r(10_001),
        minInterval: r(200),
      };
      const state: VaultState = {
        idle: BigInt(r(100_000)),
        venues: VENUES.map((address) => ({
          address,
          apyBps: r(3_000),
          utilBps: r(10_000),
          balance: BigInt(r(3) === 0 ? 0 : r(60_000)),
        })),
        lastMove: r(2) ? 0 : 1_000 + r(300),
        ledger: 1_000 + r(400),
      };
      const d = decide(state, rules);
      if (!d.act) continue;
      const m = d.move;
      const to = state.venues.find((v) => v.address === m.to)!;
      // Every check below mirrors one in contracts/covenant.
      expect(state.lastMove === 0 || state.ledger >= state.lastMove + rules.minInterval).toBe(true);
      expect(rules.venues).toContain(m.to);
      expect(to.utilBps).toBeLessThan(rules.maxUtilBps);
      expect(m.amount > 0n).toBe(true);
      expect(to.balance + m.amount <= capFor(state, rules)).toBe(true);
      if (m.kind === "invest") {
        expect(m.amount <= state.idle).toBe(true);
      } else {
        const from = state.venues.find((v) => v.address === m.from)!;
        expect(m.from).not.toBe(m.to);
        expect(m.amount <= from.balance).toBe(true);
        expect(to.apyBps - from.apyBps).toBeGreaterThanOrEqual(rules.minGainBps);
      }
      expect(total(state)).toBeGreaterThanOrEqual(0n);
    }
  });
});

describe("K7 · the keeper does not propose moves without a live router", () => {
  const rules: Rules = { venues: ["CA"], maxVenueBps: 4_000, minGainBps: 150, maxUtilBps: 9_000, minInterval: 100 };
  const base = {
    idle: 100_000n,
    venues: [{ address: "CA", apyBps: 500, utilBps: 5_000, balance: 0n }],
    lastMove: 0,
    ledger: 1_000,
  };
  it("stays put after the owner revoked", () => {
    const d = decide({ ...base, delegation: null } as VaultState, rules);
    expect(d.act).toBe(false);
  });
  it("stays put after the router's term ended", () => {
    const d = decide({ ...base, delegation: { router: "G", expiresAt: 999 } } as VaultState, rules);
    expect(d.act).toBe(false);
  });
});

describe("K5 · sending survives what the network says back", () => {
  function clientWith(sendStatus: string) {
    const c = new VaultClient("CVAULT", Keypair.random());
    const fake = {
      getAccount: vi.fn(async (id: string) => ({ accountId: () => id, sequenceNumber: () => "1", incrementSequenceNumber() {} })),
      sendTransaction: vi.fn(async () => ({ status: sendStatus, hash: "abc" })),
      getTransaction: vi.fn(async () => ({ status: "NOT_FOUND" })),
    };
    (c as unknown as { server: unknown }).server = fake;
    // build() needs a real account object; skip it.
    (c as unknown as { build: unknown }).build = async () => ({});
    (c as unknown as { prepare: unknown }).prepare = async () => ({ sign() {} });
    return { c, fake };
  }

  it("reports TRY_AGAIN_LATER at once instead of waiting 40 seconds for nothing", async () => {
    const { c, fake } = clientWith("TRY_AGAIN_LATER");
    const out = await Promise.race([
      c.send("invest", []),
      new Promise<"timeout">((r) => setTimeout(() => r("timeout"), 2_000)),
    ]);
    expect(out).not.toBe("timeout");
    expect(fake.getTransaction).not.toHaveBeenCalled();
  });

  it("keeps following a DUPLICATE, because that transaction is already queued", async () => {
    const { c, fake } = clientWith("DUPLICATE");
    fake.getTransaction.mockResolvedValueOnce({ status: "SUCCESS" } as never);
    const out = await c.send("invest", []);
    expect(out.ok).toBe(true);
    expect(fake.getTransaction).toHaveBeenCalled();
  });
});

describe("K3 · the keeper refuses any key but the router's", () => {
  it("refuses the owner's key", async () => {
    const { keyProblem } = await import("./guard.js");
    expect(keyProblem({ me: "GOWNER", owner: "GOWNER", delegation: { router: "GROUTER", expiresAt: 2_000 }, ledger: 1_000 })).toMatch(/owner/i);
  });
  it("refuses a key that is not the delegated router", async () => {
    const { keyProblem } = await import("./guard.js");
    expect(keyProblem({ me: "GOTHER", owner: "GOWNER", delegation: { router: "GROUTER", expiresAt: 2_000 }, ledger: 1_000 })).toMatch(/router/i);
  });
  it("accepts the router's own key", async () => {
    const { keyProblem } = await import("./guard.js");
    expect(keyProblem({ me: "GROUTER", owner: "GOWNER", delegation: { router: "GROUTER", expiresAt: 2_000 }, ledger: 1_000 })).toBeNull();
  });
});
