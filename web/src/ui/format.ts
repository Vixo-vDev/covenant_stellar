/**
 * Display formatting only. Nothing here is ever fed back into a call:
 * amounts travel as bigint stroops and rates as integer basis points.
 */

const DECIMALS = 7n;
const SCALE = 10_000_000n; // 10 ** 7

/** The two halves of a figure, so a column can align on the decimal point. */
export interface Split {
  sign: string;
  int: string;
  frac: string;
}

export function splitStroops(v: bigint): Split {
  const neg = v < 0n;
  const abs = neg ? -v : v;
  const whole = abs / SCALE;
  const rest = abs % SCALE;
  return {
    sign: neg ? "\u2212" : "",
    int: groupDigits(whole.toString()),
    frac: rest.toString().padStart(Number(DECIMALS), "0"),
  };
}

/** "1,000.0000000" — full precision, for copying and for prose. */
export function stroops(v: bigint): string {
  const s = splitStroops(v);
  const frac = s.frac.replace(/0+$/, "");
  return frac ? `${s.sign}${s.int}.${frac}` : `${s.sign}${s.int}`;
}

function groupDigits(digits: string): string {
  let out = "";
  for (let i = 0; i < digits.length; i++) {
    const fromEnd = digits.length - i;
    out += digits[i];
    if (fromEnd > 1 && fromEnd % 3 === 1) out += ",";
  }
  return out;
}

/** "92.42%" from 9242. */
export function bps(v: number): string {
  const neg = v < 0;
  const a = Math.abs(Math.trunc(v));
  const whole = Math.floor(a / 100);
  const cents = a % 100;
  return `${neg ? "\u2212" : ""}${groupDigits(String(whole))}.${String(cents).padStart(2, "0")}%`;
}

/** "150 bps" — for rule thresholds, where the unit is the point. */
/** Basis points read as percentage points: 150 → "1.5 pts". */
export function bpsPoints(v: number): string {
  const pts = v / 100;
  const shown = Number.isInteger(pts) ? String(pts) : pts.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  return `${groupDigits(shown.split(".")[0]!)}${shown.includes(".") ? "." + shown.split(".")[1] : ""} pts`;
}

/** Why a typed amount is not an amount: "format" (not a number) or "decimals". */
export function amountProblem(input: string): "format" | "decimals" | null {
  const t = input.trim().replace(/,/g, "");
  if (t === "" || !/^\d*(\.\d*)?$/.test(t)) return "format";
  const frac = t.split(".")[1] ?? "";
  return frac.length > Number(DECIMALS) ? "decimals" : null;
}

/** Parse a typed decimal amount into stroops. Null when it is not a number. */
export function parseAmount(input: string): bigint | null {
  const t = input.trim().replace(/,/g, "");
  if (t === "" || !/^\d*(\.\d*)?$/.test(t)) return null;
  const [whole = "", frac = ""] = t.split(".");
  if (frac.length > Number(DECIMALS)) return null;
  const padded = frac.padEnd(Number(DECIMALS), "0");
  return BigInt(whole === "" ? "0" : whole) * SCALE + BigInt(padded === "" ? "0" : padded);
}

/** The inverse, for prefilling an input: trailing zeros trimmed, decimal kept. */
export function toAmountInput(v: bigint): string {
  const s = splitStroops(v);
  const frac = s.frac.replace(/0+$/, "");
  return frac === "" ? s.int.replace(/,/g, "") : `${s.int.replace(/,/g, "")}.${frac}`;
}

export function truncateAddress(a: string, head = 6, tail = 4): string {
  if (a.length <= head + tail + 1) return a;
  return `${a.slice(0, head)}\u2026${a.slice(-tail)}`;
}

/** Stellar closes a ledger about every five seconds. */
export const LEDGER_SECONDS = 5;

export function ledgersAsDuration(ledgers: number): string {
  const secs = Math.max(0, Math.round(ledgers * LEDGER_SECONDS));
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours < 24) return rem === 0 ? `${hours}h` : `${hours}h ${rem}m`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

export function ledgerNumber(n: number): string {
  return groupDigits(String(n));
}

export function clockTime(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
