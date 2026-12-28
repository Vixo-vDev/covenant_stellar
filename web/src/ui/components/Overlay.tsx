import { useCallback, useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import type { TxResult } from "../../lib/types";
import { useChain } from "../chain-context";
import { truncateAddress } from "../format";
import { errorWhy, useA } from "../app-copy";
import { Button } from "./Controls";
import { CheckMark, CloseMark } from "./Icons";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Traps Tab inside `ref`, closes on Escape, and restores focus on unmount. */
function useFocusTrap(
  ref: React.RefObject<HTMLElement | null>,
  onClose: () => void,
  focusFirst: "panel" | "first" | "last",
) {
  const returnTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    returnTo.current = document.activeElement as HTMLElement | null;
    const panel = ref.current;
    if (panel) {
      const field = panel.querySelector<HTMLElement>("input:not([type=checkbox]):not([type=radio]), textarea, select");
      if (focusFirst === "panel" && field) {
        field.focus();
      } else if (focusFirst === "panel") {
        panel.focus();
      } else {
        const items = panel.querySelectorAll<HTMLElement>(FOCUSABLE);
        const target = focusFirst === "last" ? items[items.length - 1] : items[0];
        (target ?? panel).focus();
      }
    }
    return () => returnTo.current?.focus();
  }, [ref, focusFirst]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const panel = ref.current;
      if (!panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    },
    [ref, onClose],
  );

  return onKeyDown;
}

/**
 * Holds the page still while a modal is open. Counted, so two modals stacked
 * on each other do not unlock the page when the inner one closes.
 */
let locks = 0;
function useScrollLock() {
  useEffect(() => {
    locks += 1;
    if (locks === 1) {
      const gap = window.innerWidth - document.documentElement.clientWidth;
      document.body.style.overflow = "hidden";
      if (gap > 0) document.body.style.paddingRight = `${gap}px`;
    }
    return () => {
      locks -= 1;
      if (locks === 0) {
        document.body.style.overflow = "";
        document.body.style.paddingRight = "";
      }
    };
  }, []);
}

export function Modal({
  title,
  description,
  icon,
  danger = false,
  wide = false,
  onClose,
  children,
}: {
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  danger?: boolean;
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement | null>(null);
  const headingId = useId();
  const descId = useId();
  const onKeyDown = useFocusTrap(panel, onClose, "panel");
  const a = useA();
  useScrollLock();

  return createPortal(
    <>
      <div className="scrim" onClick={onClose} />
      <div className="modal-wrap">
        <div
          className={wide ? "modal wide" : "modal"}
          role="dialog"
          aria-modal="true"
          aria-labelledby={headingId}
          aria-describedby={description ? descId : undefined}
          ref={panel}
          onKeyDown={onKeyDown}
          tabIndex={-1}
        >
          <div className="sheet-head">
            {icon ? <div className={danger ? "modal-icon is-danger" : "modal-icon"}>{icon}</div> : null}
            <div style={{ flex: "1 1 auto", minWidth: 0 }}>
              <h2 id={headingId}>{title}</h2>
              {description ? <p id={descId}>{description}</p> : null}
            </div>
            <button type="button" className="icon-btn" onClick={onClose} aria-label={a.common.close}>
              <CloseMark />
            </button>
          </div>
          <div className="sheet-body">{children}</div>
        </div>
      </div>
    </>,
    document.body,
  );
}

/**
 * Kept under its old name so every page that opened a side panel now opens a
 * modal, without each page having to change.
 */
export function SlideOver(props: {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  return <Modal {...props} />;
}

/**
 * A named confirmation. The entity is in the title, the consequence is in the
 * body, the destructive verb is on the button, and Cancel holds focus.
 */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  busy = false,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const panel = useRef<HTMLDivElement | null>(null);
  const headingId = useId();
  const onKeyDown = useFocusTrap(panel, onCancel, "last");
  const a = useA();
  useScrollLock();

  return createPortal(
    <>
      <div className="scrim" onClick={onCancel} />
      <div className="modal-wrap">
        <div
          className="dialog"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby={headingId}
          ref={panel}
          onKeyDown={onKeyDown}
          tabIndex={-1}
        >
          <h2 id={headingId}>{title}</h2>
          <div className="prose">{body}</div>
          <div className="form-actions">
            <Button variant="danger" busy={busy} onClick={onConfirm}>
              {confirmLabel}
            </Button>
            <Button onClick={onCancel}>{a.common.cancel}</Button>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}

/**
 * The life of one transaction, as three steps.
 *
 * The chain layer asks the network before the wallet opens, so a refusal
 * stops at step one and never asks for a signature; a wallet that is closed
 * or declined stops at step two; only a settled transaction reaches three.
 */
export function TxProgress({
  busy,
  result,
}: {
  busy: boolean;
  result: TxResult | null;
}) {
  const chain = useChain();
  const a = useA();
  if (!busy && !result) return null;

  const refused = !!result && !result.ok && result.errorCode !== undefined;
  const failed = !!result && !result.ok && result.errorCode === undefined;
  const done = !!result?.ok;

  type State = "wait" | "active" | "done" | "failed";
  const step1: State = refused ? "failed" : busy || done || failed ? "done" : "wait";
  const step2: State = refused ? "wait" : failed ? "failed" : done ? "done" : busy ? "active" : "wait";
  const step3: State = done ? "done" : "wait";

  return (
    <div className="tx" role="status" aria-live="polite">
      <ol className="tx-steps">
        <Step state={step1} title={a.tx.checked}>
          {refused ? a.tx.refusedNote(errorWhy(a, result)) : a.tx.checkedNote}
        </Step>
        <Step state={step2} title={a.tx.signed}>
          {failed ? result?.message ?? a.tx.notSent : a.tx.signedNote}
        </Step>
        <Step state={step3} title={a.tx.settled}>
          {done && result?.hash ? (
            <>
              {a.tx.tx}{" "}
              {chain.preview ? (
                <span className="num tx-sim" title={a.tx.simulatedLong}>
                  {truncateAddress(result.hash, 8, 6)} <span className="tx-sim-tag">{a.tx.simulated}</span>
                </span>
              ) : (
                <a href={chain.explorerTx(result.hash)} target="_blank" rel="noreferrer">
                  {truncateAddress(result.hash, 8, 6)}
                </a>
              )}
            </>
          ) : (
            a.tx.settledNote
          )}
        </Step>
      </ol>
      {refused && result?.errorCode !== undefined ? (
        <div className="tx-foot">
          <span className="code-tag">
            Error(Contract, #{result.errorCode}) {result.errorName}
          </span>
        </div>
      ) : null}
    </div>
  );
}

function Step({
  state,
  title,
  children,
}: {
  state: "wait" | "active" | "done" | "failed";
  title: string;
  children: ReactNode;
}) {
  const cls =
    state === "active" ? "tx-step is-active" : state === "done" ? "tx-step is-done" : state === "failed" ? "tx-step is-failed" : "tx-step";
  return (
    <li className={cls} aria-current={state === "active" ? "step" : undefined}>
      <span className="tx-dot" aria-hidden="true">
        {state === "done" ? <CheckMark size={12} /> : state === "failed" ? <CloseMark size={11} /> : null}
      </span>
      <span>
        {title}
        <small>{children}</small>
      </span>
    </li>
  );
}
