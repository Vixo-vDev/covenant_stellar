/**
 * "Try it without a wallet": the flow that mints a test wallet and a vault of
 * its own (lib/chain/sandbox), and the bar that says which mode a tab is in.
 *
 * Anything can start the flow with `startTry()`; so can opening the page with
 * `?try=1`, which is the direct way in for anyone, or anything, testing it.
 */

import { useEffect, useState } from "react";
import { TESTNET } from "../../lib/chain";
import {
  SandboxError,
  addRouter,
  createSandbox,
  currentMode,
  enterSandbox,
  enterSimulation,
  leave,
  loadSandbox,
  saveSandbox,
  type Step,
} from "../../lib/chain/sandbox";
import { useA } from "../app-copy";
import { truncateAddress } from "../format";
import { Button } from "./Controls";
import { CheckMark, KeyIcon } from "./Icons";
import { Modal } from "./Overlay";

/** The preview build is already simulated; there is nothing to switch to. */
export const CAN_TRY = import.meta.env.VITE_MOCK !== "1";

const EVENT = "covenant:try";

export function startTry() {
  window.dispatchEvent(new Event(EVENT));
}

/** Reloads the page in its new mode, on the vault, without the ?try flag. */
function reloadInto(route: string) {
  const url = new URL(window.location.href);
  url.searchParams.delete("try");
  url.hash = route;
  window.history.replaceState(null, "", url.toString());
  window.location.reload();
}

const ORDER: Step[] = ["key", "fund", "vault", "router"];

export function TryFlow() {
  const t = useA().tryIt;
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step | null>(null);
  const [failed, setFailed] = useState<Step | null>(null);

  const run = async () => {
    setFailed(null);
    setStep("key");
    try {
      const sandbox = await createSandbox(TESTNET, setStep);
      enterSandbox(sandbox);
      reloadInto("#position");
    } catch (e) {
      setFailed(e instanceof SandboxError ? e.step : "vault");
    }
  };

  useEffect(() => {
    if (!CAN_TRY) return;
    const begin = () => {
      if (currentMode() === "sandbox") return reloadInto("#position");
      setOpen(true);
      void run();
    };
    window.addEventListener(EVENT, begin);
    if (new URLSearchParams(window.location.search).get("try") === "1") begin();
    return () => window.removeEventListener(EVENT, begin);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!open) return null;
  const busy = step !== null && failed === null;
  const reached = failed ?? step;

  return (
    <Modal title={t.title} description={t.desc} icon={<KeyIcon />} onClose={() => !busy && setOpen(false)}>
      <ol className="try-steps" aria-live="polite">
        {ORDER.map((s) => {
          const i = ORDER.indexOf(s);
          const at = reached ? ORDER.indexOf(reached) : -1;
          const state = failed === s ? "is-failed" : i < at ? "is-done" : i === at ? "is-now" : "";
          return (
            <li key={s} className={state}>
              <span className="try-mark" aria-hidden="true">
                {state === "is-done" ? <CheckMark size={12} /> : null}
              </span>
              {t.steps[s]}
            </li>
          );
        })}
      </ol>
      <p className="try-note">{t.keyNote}</p>
      {failed ? (
        <>
          <div className="notice notice-refuse" role="alert">
            {failed === "fund" ? t.failFund : t.failVault}
          </div>
          <div className="form-actions">
            <Button variant="primary" onClick={() => void run()}>
              {t.retry}
            </Button>
            <Button
              onClick={() => {
                enterSimulation();
                reloadInto("#position");
              }}
            >
              {t.sim}
            </Button>
            <Button variant="quiet" onClick={() => setOpen(false)}>
              {t.cancel}
            </Button>
          </div>
        </>
      ) : null}
    </Modal>
  );
}

/** Says, on every page, that this tab runs on a test wallet or the simulation. */
export function ModeBar({ explorer }: { explorer: (id: string) => string }) {
  const t = useA().tryIt;
  const mode = currentMode();
  if (!CAN_TRY || !mode) return null;
  const sandbox = mode === "sandbox" ? loadSandbox() : null;
  return (
    <>
    <div className={`modebar ${mode === "sim" ? "is-sim" : ""}`}>
      <div className="modebar-inner">
        <div className="modebar-text">
          {sandbox ? t.sandboxBar(truncateAddress(sandbox.owner, 4, 4)) : t.simBar}
          <span className="sub">
            {sandbox ? t.sandboxSub : t.simSub}
            {sandbox ? (
              <>
                {" "}
                <a href={explorer(sandbox.vault)} target="_blank" rel="noreferrer">
                  {t.yourVault}
                </a>
              </>
            ) : null}
          </span>
        </div>
        <Button
          small
          variant="quiet"
          onClick={() => {
            leave();
            reloadInto("#");
          }}
        >
          {t.leave}
        </Button>
      </div>
    </div>
    {sandbox && !sandbox.router ? <AddRouter /> : null}
    </>
  );
}

/** For a test vault made without its router (an older one, or a failed step). */
function AddRouter() {
  const t = useA().tryIt;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <div className="modebar modebar-note">
      <div className="modebar-inner">
        <div className="modebar-text">
          <span className="sub">{failed ? t.routerFailed : t.noRouter}</span>
        </div>
        <Button
          small
          busy={busy}
          onClick={async () => {
            const s = loadSandbox();
            if (!s) return;
            setBusy(true);
            setFailed(false);
            try {
              saveSandbox(await addRouter(s, TESTNET.rpcUrl));
              window.location.reload();
            } catch {
              setFailed(true);
              setBusy(false);
            }
          }}
        >
          {t.addRouter}
        </Button>
      </div>
    </div>
  );
}
