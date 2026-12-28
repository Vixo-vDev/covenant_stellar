/**
 * The session journal: every question this interface put to the chain and the
 * answer it got back.
 *
 * It is deliberately not a history of the vault. The Chain interface exposes no
 * event log, so nothing here is read from the ledger — these are this browser's
 * own calls, kept in order, with the contract's reply against each one. A
 * refusal recorded here cost nothing: simulation never reaches the ledger.
 */

export type Verdict = "allowed" | "refused" | "settled" | "failed";

export interface Entry {
  id: number;
  at: number;
  ledger: number;
  /** "Simulated" calls never reach the ledger; "signed" ones do. */
  signed: boolean;
  title: string;
  detail?: string;
  errorCode?: number;
  errorName?: string;
  hash?: string;
  verdict: Verdict;
  /** A simulated probe: rendered from these fields in the reader's language. */
  probe?: { amount: string; venue: string };
}

const LIMIT = 120;

let entries: Entry[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
/** The last verdict logged per subject, so a repeated answer is not re-logged. */
const lastSeen = new Map<string, string>();

function emit() {
  for (const l of listeners) l();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function snapshot(): Entry[] {
  return entries;
}

export function record(entry: Omit<Entry, "id" | "at">): void {
  entries = [{ ...entry, id: nextId++, at: Date.now() }, ...entries].slice(0, LIMIT);
  emit();
}

/**
 * Record a repeating check only when its answer has changed. The venue sweep
 * runs every ledger; without this the journal would be the same page over and
 * over instead of a record of what moved.
 */
export function recordIfChanged(key: string, entry: Omit<Entry, "id" | "at">): void {
  const fingerprint = `${entry.verdict}:${entry.errorCode ?? 0}:${entry.detail ?? ""}`;
  if (lastSeen.get(key) === fingerprint) return;
  lastSeen.set(key, fingerprint);
  record(entry);
}

export function clearJournal(): void {
  entries = [];
  lastSeen.clear();
  emit();
}
