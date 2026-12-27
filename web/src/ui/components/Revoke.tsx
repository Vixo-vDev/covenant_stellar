import { useState } from "react";
import type { TxResult, VaultState } from "../../lib/types";
import { useChain } from "../chain-context";
import { truncateAddress } from "../format";
import * as journal from "../journal";
import { Button } from "./Controls";
import { ConfirmDialog } from "./Overlay";

/**
 * One control, used by the standing band and by the covenant page, so the two
 * can never drift apart. Revocation is the owner's guarantee: nothing in the
 * contract can refuse it.
 */
export function RevokeButton({
  state,
  refresh,
  onResult,
  small = false,
}: {
  state: VaultState;
  refresh: () => void;
  onResult?: (result: TxResult) => void;
  small?: boolean;
}) {
  const chain = useChain();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = state.delegation?.router ?? "";

  function revoke() {
    setBusy(true);
    chain
      .revoke(state.vault)
      .then((r) => {
        journal.record({
          ledger: state.ledger,
          signed: true,
          verdict: r.ok ? "settled" : "failed",
          title: `Revoked the permission held by ${truncateAddress(router, 6, 4)}`,
          detail: r.ok ? "Effective on the next instruction the router tries." : r.message,
          errorCode: r.errorCode,
          errorName: r.errorName,
          hash: r.hash,
        });
        onResult?.(r);
        setConfirming(false);
        if (r.ok) refresh();
      })
      .catch(() => {
        const failure: TxResult = {
          ok: false,
          message: "The revocation was not sent. Check the wallet, then try again.",
        };
        onResult?.(failure);
        setConfirming(false);
      })
      .finally(() => setBusy(false));
  }

  return (
    <>
      <Button variant="danger" small={small} busy={busy} onClick={() => setConfirming(true)}>
        Revoke the router
      </Button>
      {confirming ? (
        <ConfirmDialog
          title={`Revoke ${truncateAddress(router, 6, 4)}?`}
          body={
            <>
              <p>
                The router loses its permission at once, on the next instruction it tries. Money
                already in venues stays where it is, earning, and you can withdraw it whenever you
                like.
              </p>
              <p style={{ marginTop: "var(--s-3)" }}>
                Delegating again later is one more call, so this is not permanent.
              </p>
            </>
          }
          confirmLabel="Revoke the router"
          busy={busy}
          onConfirm={revoke}
          onCancel={() => setConfirming(false)}
        />
      ) : null}
    </>
  );
}
