/**
 * The wallet, loaded only when someone asks to connect.
 *
 * The kit pulls in Ledger, Trezor and WalletConnect transports, which is a lot
 * of code and all of it assumes a browser. Importing it lazily keeps it out of
 * the first paint and keeps this module importable where there is no `window`
 * at all, which is what lets the simulate-only paths work anywhere.
 */

import type { Address } from "../types";
import { messageOf } from "./errors";

/** Only what this layer needs from the kit, so the rest can stay untyped here. */
interface Kit {
  getSupportedWallets(): Promise<{ id: string; name: string; isAvailable: boolean }[]>;
  setWallet(id: string): void;
  getAddress(): Promise<{ address: string }>;
  signTransaction(
    xdr: string,
    opts?: { networkPassphrase?: string; address?: string },
  ): Promise<{ signedTxXdr: string; signerAddress?: string }>;
  openModal(params: {
    onWalletSelected: (option: { id: string; name: string }) => void;
    onClosed?: (err: Error) => void;
    modalTitle?: string;
  }): Promise<void>;
  disconnect(): Promise<void>;
}

export class WalletUnavailable extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WalletUnavailable";
  }
}

/**
 * Wallets that live in the browser as an extension. The kit also lists web
 * wallets (Albedo, xBull, HOT) that are always "available", so their presence
 * says nothing about whether this browser has a Stellar wallet of its own.
 */
const EXTENSIONS = new Set(["freighter", "rabet", "lobstr", "hana", "klever"]);

const REMEMBERED_ADDRESS = "covenant.wallet.address";
const REMEMBERED_WALLET = "covenant.wallet.id";

function store(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null; // a browser with storage blocked; not worth failing a connect over
  }
}

export function remembered(): { address: Address | null; walletId: string | null } {
  const s = store();
  return {
    address: s?.getItem(REMEMBERED_ADDRESS) ?? null,
    walletId: s?.getItem(REMEMBERED_WALLET) ?? null,
  };
}

function remember(address: Address, walletId: string) {
  const s = store();
  s?.setItem(REMEMBERED_ADDRESS, address);
  s?.setItem(REMEMBERED_WALLET, walletId);
}

function forget() {
  const s = store();
  s?.removeItem(REMEMBERED_ADDRESS);
  s?.removeItem(REMEMBERED_WALLET);
}

/** What the chain needs from a wallet: the kit below, or the test wallet (sandbox.ts). */
export interface WalletLike {
  connect(): Promise<Address>;
  sign(xdrEnvelope: string, address: Address): Promise<string>;
  disconnect(): Promise<void>;
}

export class WalletLink implements WalletLike {
  private kit: Kit | null = null;
  private loading: Promise<Kit> | null = null;

  constructor(private readonly networkPassphrase: string) {}

  private async load(): Promise<Kit> {
    if (this.kit) return this.kit;
    if (this.loading) return this.loading;
    if (typeof window === "undefined") {
      throw new WalletUnavailable(
        "No browser here, so no wallet. Reads and simulations still work.",
      );
    }
    this.loading = (async () => {
      let mod: typeof import("@creit.tech/stellar-wallets-kit");
      try {
        mod = await import("@creit.tech/stellar-wallets-kit");
      } catch (e) {
        throw new WalletUnavailable(`Could not load the wallet kit: ${messageOf(e)}`);
      }
      const { StellarWalletsKit, WalletNetwork, allowAllModules } = mod;
      const network =
        this.networkPassphrase === WalletNetwork.PUBLIC
          ? WalletNetwork.PUBLIC
          : WalletNetwork.TESTNET;
      const kit = new StellarWalletsKit({
        network,
        modules: allowAllModules(),
        selectedWalletId: remembered().walletId ?? undefined,
      }) as unknown as Kit;
      this.kit = kit;
      return kit;
    })();
    try {
      return await this.loading;
    } finally {
      this.loading = null;
    }
  }

  /**
   * Opens the kit's picker and returns the chosen account. Rejects with
   * `WalletUnavailable` when there is nothing to pick, which the caller can
   * show as a sentence rather than a stack trace.
   */
  async connect(): Promise<Address> {
    const kit = await this.load();

    let wallets: Awaited<ReturnType<Kit["getSupportedWallets"]>>;
    try {
      wallets = await kit.getSupportedWallets();
    } catch (e) {
      throw new WalletUnavailable(`Could not list wallets: ${messageOf(e)}`);
    }
    if (!wallets.some((w) => w.isAvailable)) {
      throw new WalletUnavailable(
        "No Stellar wallet is available in this browser. Install Freighter, or open this page in a wallet browser, and try again.",
      );
    }

    const hasExtension = wallets.some((w) => w.isAvailable && EXTENSIONS.has(w.id));
    const chosen = await new Promise<{ id: string; name: string }>((resolve, reject) => {
      kit
        .openModal({
          modalTitle: "Connect a wallet",
          onWalletSelected: resolve,
          // Closing the picker in a browser with no wallet of its own is the
          // usual way to end up here, and the true reason is worth saying.
          onClosed: () =>
            reject(
              new WalletUnavailable(
                hasExtension
                  ? "No wallet chosen."
                  : "No Stellar wallet is available in this browser. Install Freighter, or open this page in a wallet browser, and try again.",
              ),
            ),
        })
        .catch(reject);
    });

    kit.setWallet(chosen.id);
    let address: string;
    try {
      ({ address } = await kit.getAddress());
    } catch (e) {
      throw new WalletUnavailable(
        `${chosen.name} did not hand over an address: ${messageOf(e)}`,
      );
    }
    remember(address, chosen.id);
    return address;
  }

  async sign(xdrEnvelope: string, address: Address): Promise<string> {
    const kit = await this.load();
    const { signedTxXdr } = await kit.signTransaction(xdrEnvelope, {
      networkPassphrase: this.networkPassphrase,
      address,
    });
    return signedTxXdr;
  }

  async disconnect(): Promise<void> {
    forget();
    if (!this.kit) return;
    try {
      await this.kit.disconnect();
    } catch {
      // Nothing to undo locally; the address is already forgotten.
    }
  }
}
