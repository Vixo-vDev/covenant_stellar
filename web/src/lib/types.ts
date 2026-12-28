/**
 * The seam between the interface and the chain.
 *
 * The UI is built against this and nothing else. The chain layer implements it.
 * Neither half may change it alone: it is the agreement.
 *
 * Money is always bigint stroops, 7 decimals. Never a float, never a string,
 * never rounded before it reaches the screen. Rates are integer basis points.
 */

export type Address = string; // G… account or C… contract
export type TxHash = string;

/** The rules the depositor set. Stored in the contract; only the owner changes them. */
export interface Rules {
  venues: Address[];
  /** Most of the vault's total that may sit in one venue. 4000 = 40%. */
  maxVenueBps: number;
  /** A move must improve yield by at least this. 150 = 1.5 points. */
  minGainBps: number;
  /** Refuse any venue at or above this utilisation. 9000 = 90%. */
  maxUtilBps: number;
  /** Ledgers that must pass between moves. */
  minInterval: number;
}

export interface Delegation {
  router: Address;
  /** Ledger sequence after which the permission is dead. */
  expiresAt: number;
}

export interface Venue {
  address: Address;
  /** A name the UI can show. Not on-chain; resolved from a local list. */
  label: string;
  /** True for the Blend adapter, false for a test instrument. */
  real: boolean;
  apyBps: number;
  utilBps: number;
  /** What the vault holds here, in stroops. */
  balance: bigint;
}

export interface VaultState {
  vault: Address;
  owner: Address;
  token: Address;
  rules: Rules;
  delegation: Delegation | null;
  /** Stroops sitting in the vault, earning nothing. */
  idle: bigint;
  venues: Venue[];
  lastMove: number;
  ledger: number;
}

/** Why a venue is closed to this vault right now, or null if it is open. */
export type Refusal =
  | { rule: "allowlist"; says: string }
  | { rule: "utilisation"; says: string; actual: number; ceiling: number }
  | { rule: "concentration"; says: string; room: bigint }
  | { rule: "gain"; says: string; actual: number; required: number }
  | { rule: "cooldown"; says: string; ledgersLeft: number };

/** The contract's typed errors, by their on-chain number. */
export const CONTRACT_ERRORS: Record<number, string> = {
  1: "NotOwner",
  2: "NotRouter",
  3: "NoDelegation",
  4: "DelegationExpired",
  5: "VenueNotAllowed",
  6: "ConcentrationExceeded",
  7: "GainTooSmall",
  8: "VenueTooUtilised",
  9: "CooldownActive",
  10: "AmountNotPositive",
  11: "InsufficientIdle",
  12: "InsufficientPosition",
  13: "SameVenue",
  14: "BadRules",
  15: "VenueHasFunds",
};

export interface TxResult {
  ok: boolean;
  hash?: TxHash;
  /** Set when the contract refused: the number and its name. */
  errorCode?: number;
  errorName?: string;
  message?: string;
}

/**
 * Everything the interface may ask of the chain.
 *
 * `simulate*` never sends and never needs a wallet: it asks the network what
 * would happen. The UI uses it to show a refusal before anyone signs.
 */
export interface Chain {
  readonly network: "testnet" | "mainnet";

  connect(): Promise<Address>;
  disconnect(): Promise<void>;
  connected(): Address | null;

  readVault(vault: Address): Promise<VaultState>;
  readLedger(): Promise<number>;

  deposit(vault: Address, amount: bigint): Promise<TxResult>;
  withdraw(vault: Address, amount: bigint): Promise<TxResult>;
  setRules(vault: Address, rules: Rules): Promise<TxResult>;
  delegate(vault: Address, router: Address, expiresAt: number): Promise<TxResult>;
  revoke(vault: Address): Promise<TxResult>;

  /** Ask the network what a move would do, without sending it. */
  simulateInvest(vault: Address, venue: Address, amount: bigint): Promise<TxResult>;
  simulateRebalance(
    vault: Address,
    from: Address,
    to: Address,
    amount: bigint,
  ): Promise<TxResult>;

  explorerTx(hash: TxHash): string;
  explorerContract(address: Address): string;

  /**
   * True when writes are simulated in the browser (the design preview). Their
   * hashes exist on no network, so the interface must not link them.
   */
  readonly preview?: boolean;
}
