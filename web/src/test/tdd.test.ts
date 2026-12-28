/**
 * Web tests from the TDD plan, written before any fix.
 */
import { describe, expect, it } from "vitest";
import { APP_COPY, errorWhy } from "../ui/app-copy";
import { COPY } from "../ui/i18n";
import { amountProblem, parseAmount, stroops, toAmountInput } from "../ui/format";
import { mockChain, MOCK_VAULT } from "../lib/mock";

const ERRORS = [
  "NotOwner", "NotRouter", "NoDelegation", "DelegationExpired", "VenueNotAllowed",
  "ConcentrationExceeded", "GainTooSmall", "VenueTooUtilised", "CooldownActive",
  "AmountNotPositive", "InsufficientIdle", "InsufficientPosition", "SameVenue", "BadRules",
];

describe("W1 · every contract error has words in both languages", () => {
  for (const lang of ["en", "es"] as const) {
    it(lang, () => {
      const missing = ERRORS.filter((name) => errorWhy(APP_COPY[lang], { errorName: name }) === name);
      expect(missing).toEqual([]);
    });
  }
});

function shape(o: unknown, path = ""): string[] {
  if (typeof o === "function") return [`${path}()`];
  if (Array.isArray(o)) return [`${path}[${o.length}]`, ...o.flatMap((v, i) => shape(v, `${path}[${i}]`))];
  if (o && typeof o === "object") return Object.entries(o).flatMap(([k, v]) => shape(v, path ? `${path}.${k}` : k));
  return [path];
}

describe("W2 · English and Spanish say the same set of things", () => {
  it("landing copy", () => expect(shape(COPY.es)).toEqual(shape(COPY.en)));
  it("app copy", () => expect(shape(APP_COPY.es)).toEqual(shape(APP_COPY.en)));
});

function strings(o: unknown): string[] {
  if (typeof o === "string") return [o];
  if (typeof o === "function") {
    try {
      const r = (o as (...a: unknown[]) => unknown)("X", "Y", "Z");
      return typeof r === "string" ? [r] : [];
    } catch {
      return [];
    }
  }
  if (o && typeof o === "object") return Object.values(o).flatMap(strings);
  return [];
}

describe("W3 · Spanish shows no raw technical names", () => {
  it("has no CamelCase contract identifiers", () => {
    const allowed = /TestnetV2|StellarExpert|GitHub|DoraHacks/;
    const raw = [...strings(COPY.es), ...strings(APP_COPY.es)]
      .flatMap((s) => s.match(/\b[A-Z][a-z]+[A-Z][A-Za-z]+\b/g) ?? [])
      .filter((w) => !allowed.test(w));
    expect(raw).toEqual([]);
  });
});

describe("W4 · amounts", () => {
  it("parses and prints back without drift", () => {
    for (const v of [0n, 1n, 10_000_000n, 123_456_789n, 9_999_999_999_999n]) {
      expect(parseAmount(toAmountInput(v))).toBe(v);
    }
  });
  it("rejects what is not an amount", () => {
    expect(amountProblem("abc")).toBe("format");
    expect(amountProblem("1.12345678")).toBe("decimals");
    expect(amountProblem("-5")).toBe("format");
    expect(amountProblem("1e5")).toBe("format");
    expect(amountProblem("12.5")).toBe(null);
  });
  it("prints stroops without padding zeros", () => {
    expect(stroops(3_120_000_000n)).toBe("312");
    expect(stroops(3_604_000_462n)).toBe("360.4000462");
  });
});

describe("W5 · the preview enforces the contract's rules", () => {
  it("refuses to drop a venue that still holds money (B1)", async () => {
    const s = await mockChain.readVault(MOCK_VAULT);
    const held = s.venues.find((v) => v.balance > 0n && s.rules.venues.includes(v.address))!;
    const r = await mockChain.setRules(MOCK_VAULT, { ...s.rules, venues: s.rules.venues.filter((v) => v !== held.address) });
    expect(r.ok).toBe(false);
  });
  it("refuses a list that names a venue twice (B3)", async () => {
    const s = await mockChain.readVault(MOCK_VAULT);
    const r = await mockChain.setRules(MOCK_VAULT, { ...s.rules, venues: [...s.rules.venues, s.rules.venues[0]!] });
    expect(r.ok).toBe(false);
  });
});
