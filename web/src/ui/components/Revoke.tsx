import { useState } from "react";
import type { TxResult, VaultState } from "../../lib/types";
import { useChain } from "../chain-context";
import { truncateAddress } from "../format";
import * as journal from "../journal";
import { useA, useWallet } from "../app-copy";
import { Button } from "./Controls";
import { Modal, TxProgress } from "./Overlay";
import { RevokeIcon } from "./Icons";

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
  const a = useA();
  const wallet = useWallet();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TxResult | null>(null);
  // Frozen when the dialog opens: after revoking, the vault refreshes and the
  // title must still name the router that was revoked.
  const [router, setRouter] = useState(state.delegation?.router ?? "");

  function revoke() {
    if (!wallet.address) {
      setConfirming(false);
      wallet.requestConnect();
      return;
    }
    setBusy(true);
    setResult(null);
    chain
      .revoke(state.vault)
      .then((r) => {
        journal.record({
          ledger: state.ledger,
          signed: true,
          verdict: r.ok ? "settled" : "failed",
          title: `${a.revoke.button}: ${truncateAddress(router, 6, 4)}`,
          detail: r.ok ? undefined : r.message,
          errorCode: r.errorCode,
          errorName: r.errorName,
          hash: r.hash,
        });
        setResult(r);
        onResult?.(r);
        if (r.ok) refresh();
      })
      .catch(() => {
        const failure: TxResult = { ok: false, message: a.tx.notSent };
        setResult(failure);
        onResult?.(failure);
      })
      .finally(() => setBusy(false));
  }

  function close() {
    setConfirming(false);
    setResult(null);
  }

  return (
    <>
      <Button variant="danger" small={small} busy={busy} onClick={() => {
          setRouter(state.delegation?.router ?? "");
          setConfirming(true);
        }}>
        {a.revoke.button}
      </Button>
      {confirming ? (
        <Modal danger icon={<RevokeIcon />} title={a.revoke.title(truncateAddress(router, 6, 4))} onClose={close}>
          {result?.ok ? null : <p className="modal-body-text">{a.revoke.body}</p>}
          <TxProgress busy={busy} result={result} />
          <div className="form-actions">
            {result?.ok ? (
              <Button variant="primary" onClick={close}>
                {a.common.done}
              </Button>
            ) : (
              <>
                <Button variant="danger" busy={busy} onClick={revoke}>
                  {a.revoke.confirm}
                </Button>
                <Button onClick={close}>{a.common.cancel}</Button>
              </>
            )}
          </div>
        </Modal>
      ) : null}
    </>
  );
}
