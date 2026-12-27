import { useCallback, useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Controls";
import { CloseMark } from "./Icons";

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
      if (focusFirst === "panel") {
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

export function SlideOver({
  title,
  description,
  onClose,
  children,
}: {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement | null>(null);
  const headingId = useId();
  const onKeyDown = useFocusTrap(panel, onClose, "panel");

  return createPortal(
    <>
      <div className="scrim" onClick={onClose} />
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        ref={panel}
        onKeyDown={onKeyDown}
        tabIndex={-1}
      >
        <div className="sheet-head">
          <div style={{ flex: "1 1 auto" }}>
            <h2 id={headingId}>{title}</h2>
            {description ? <p>{description}</p> : null}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close panel">
            <CloseMark />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </>,
    document.body,
  );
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

  return createPortal(
    <>
      <div className="scrim" onClick={onCancel} />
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
          <Button onClick={onCancel}>Cancel</Button>
        </div>
      </div>
    </>,
    document.body,
  );
}
