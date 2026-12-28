/**
 * The two promises, shown rather than said.
 *
 * Gates: the bot's path to your money crosses six checks, any of which you
 * can close. Yours crosses one: your signature. That is literally the
 * contract: `withdraw()` asks for the owner's auth and nothing else.
 *
 * Strip: ledgers roll by, the bot moves, you revoke, and its very next try
 * bounces. `revoke()` deletes the delegation; there is no waiting period.
 */

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Copy } from "../i18n";
import { REPO } from "../i18n";
import { prefersReducedMotion } from "../motion";
import {
  AllowIcon,
  CapIcon,
  CheckMark,
  BarMark,
  CooldownIcon,
  ExitIcon,
  ExpiryIcon,
  GainIcon,
  KeyIcon,
  OutwardMark,
  RevokeIcon,
  WalletIcon,
} from "./Icons";

const GATE_ICONS = [AllowIcon, CapIcon, ExitIcon, GainIcon, CooldownIcon, ExpiryIcon];
const RUN_MS = 3200;
const TRAVEL_MS = 1500;
const TICK_MS = 1500;
const BASE_LEDGER = 6_463_200;
const WITHDRAW_SRC = `${REPO}/blob/main/contracts/covenant/src/lib.rs#L128-L160`;

/** Whether the element is on screen right now (two-way, unlike useSeen). */
function useOnScreen<T extends HTMLElement>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) {
      setOn(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => setOn(!!e?.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, on];
}

export function Vows({ t }: { t: Copy }) {
  return (
    <div className="vows">
      <Gates t={t} />
      <Strip t={t} />
    </div>
  );
}

/* ---------------------------------------------------------------- gates */

function Gates({ t }: { t: Copy }) {
  const v = t.vows.withdraw;
  const n = GATE_ICONS.length;
  const [closed, setClosed] = useState<boolean[]>(() => GATE_ICONS.map((_, i) => i === 2));
  const [run, setRun] = useState(0);
  const [arrived, setArrived] = useState(false);
  const [touched, setTouched] = useState(false);
  // The demo holds still while the pointer is over the card, so a gate never
  // changes under the hand that is reaching for it.
  const [held, setHeld] = useState(false);
  const [ref, onScreen] = useOnScreen<HTMLDivElement>();
  const still = prefersReducedMotion();

  // A new run every few seconds while on screen.
  useEffect(() => {
    if (still || !onScreen) return;
    const id = window.setInterval(() => setRun((r) => r + 1), RUN_MS);
    return () => window.clearInterval(id);
  }, [still, onScreen]);

  // Until the visitor plays with it, the gates change on their own.
  useEffect(() => {
    if (touched || held || still || run === 0 || run % 2 !== 0) return;
    setClosed((c) => {
      const next = c.map(() => false);
      next[Math.floor(Math.random() * (n + 1)) % n] = Math.random() > 0.15;
      return next;
    });
  }, [run, touched, held, still, n]);

  const stopAt = closed.findIndex(Boolean);
  const botTo = stopAt < 0 ? 100 : ((stopAt + 0.5) / n) * 100 - 50 / n;
  const botMs = Math.max(300, TRAVEL_MS * (botTo / 100));

  useEffect(() => {
    if (still) {
      setArrived(true);
      return;
    }
    setArrived(false);
    const id = window.setTimeout(() => setArrived(true), Math.max(botMs, TRAVEL_MS));
    return () => window.clearTimeout(id);
  }, [run, botMs, still]);

  const toggle = (i: number) => {
    setTouched(true);
    setClosed((c) => c.map((x, j) => (j === i ? !x : x)));
    setRun((r) => r + 1);
  };
  const allClosed = closed.every(Boolean);
  const setAll = () => {
    setTouched(true);
    setClosed(GATE_ICONS.map(() => !allClosed));
    setRun((r) => r + 1);
  };

  return (
    <div
      className="vow vow-gates"
      ref={ref}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <header className="vow-head">
        <p className="vow-fn">{v.fn}</p>
        <h3 className="vow-title">{v.title}</h3>
        <p className="vow-sub">{v.sub}</p>
      </header>

      <div className="lanes">
        {/* The bot's lane: six gates, each one yours to close. */}
        <div className="lane lane-bot">
          <div className="lane-who">
            <span className="lane-name">{v.bot}</span>
            <code>{v.botFn}</code>
          </div>
          <div className="lane-track" style={{ "--n": n } as React.CSSProperties}>
            <span className="lane-line" aria-hidden="true" />
            <span
              key={`b${run}`}
              className={["lane-dot", arrived && stopAt >= 0 ? "is-stopped" : ""].join(" ")}
              style={{ "--to": `${botTo}%`, "--dur": `${botMs}ms` } as React.CSSProperties}
              aria-hidden="true"
            />
            {GATE_ICONS.map((G, i) => (
              <button
                key={i}
                type="button"
                className={["vgate", closed[i] ? "is-closed" : "", arrived && i === stopAt ? "is-hit" : ""].join(" ")}
                aria-pressed={closed[i]}
                aria-label={`${v.gates[i]}: ${closed[i] ? v.closed : v.open}`}
                onClick={() => toggle(i)}
              >
                <G />
                <span className="vgate-tip">{v.gates[i]}</span>
              </button>
            ))}
          </div>
          <Result show={arrived} tone={stopAt >= 0 ? "no" : "ok"}>
            {stopAt >= 0 ? v.refused(v.gates[stopAt] ?? "") : v.moved}
          </Result>
        </div>

        {/* Yours: one gate. The ghost marks are checks that withdraw() never runs. */}
        <div className="lane lane-you">
          <div className="lane-who">
            <span className="lane-name">{v.you}</span>
            <code>{v.youFn}</code>
          </div>
          <div className="lane-track" style={{ "--n": n } as React.CSSProperties}>
            <span className="lane-line is-clear" aria-hidden="true" />
            <span
              key={`y${run}`}
              className="lane-dot is-you"
              style={{ "--to": "100%", "--dur": `${TRAVEL_MS}ms` } as React.CSSProperties}
              aria-hidden="true"
            />
            <span className="vgate is-sig" title={v.sig}>
              <KeyIcon />
              <span className="vgate-tip">{v.sig}</span>
            </span>
            {GATE_ICONS.slice(1).map((_, i) => (
              <span key={i} className="ghost" aria-hidden="true" />
            ))}
          </div>
          <Result show={arrived} tone="ok" icon={<WalletIcon />}>
            {v.settled}
          </Result>
        </div>
      </div>

      <footer className="vow-foot">
        <p className="vow-hint">{v.hint}</p>
        <button type="button" className="vow-btn" onClick={setAll}>
          {allClosed ? v.openAll : v.closeAll}
        </button>
        <a className="vow-code" href={WITHDRAW_SRC} target="_blank" rel="noreferrer">
          {v.code} <OutwardMark />
        </a>
        <p className="vow-caveat">{v.caveat}</p>
      </footer>
    </div>
  );
}

function Result({ show, tone, icon, children }: { show: boolean; tone: "ok" | "no"; icon?: ReactNode; children: ReactNode }) {
  return (
    <p className={["lane-out", `is-${tone}`, show ? "is-shown" : ""].join(" ")} aria-live="polite">
      <span className="lane-out-mk" aria-hidden="true">
        {icon ?? (tone === "ok" ? <CheckMark /> : <BarMark />)}
      </span>
      <span>{children}</span>
    </p>
  );
}

/* ---------------------------------------------------------------- strip */

function Strip({ t }: { t: Copy }) {
  const v = t.vows.revoke;
  const [head, setHead] = useState(BASE_LEDGER + 11);
  const [revokedAt, setRevokedAt] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);
  const [held, setHeld] = useState(false);
  const [ref, onScreen] = useOnScreen<HTMLDivElement>();
  const still = prefersReducedMotion();

  useEffect(() => {
    if (!onScreen) return;
    const id = window.setInterval(() => setHead((h) => h + 1), TICK_MS);
    return () => window.clearInterval(id);
  }, [onScreen]);

  // Unattended, it revokes and re-delegates on a loop.
  useEffect(() => {
    if (touched || held) return;
    const phase = (head - BASE_LEDGER) % 14;
    if (phase === 4) setRevokedAt(head);
    if (phase === 0) setRevokedAt(null);
  }, [head, touched, held]);

  const act = () => {
    setTouched(true);
    setRevokedAt((r) => (r === null ? head : null));
  };

  const blocks = Array.from({ length: 12 }, (_, i) => head - 11 + i);
  const tries = (l: number) => l % 3 !== 0;

  return (
    <div
      className="vow vow-strip"
      ref={ref}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <header className="vow-head">
        <p className="vow-fn">{v.fn}</p>
        <h3 className="vow-title">{v.title}</h3>
        <p className="vow-sub">{v.sub}</p>
      </header>

      <div className="strip" aria-hidden="true">
        <div key={still ? "s" : head} className={still ? "strip-row" : "strip-row is-rolling"}>
          {blocks.map((l) => {
            const isRevoke = revokedAt === l;
            const after = revokedAt !== null && l > revokedAt;
            const kind = isRevoke ? "revoke" : tries(l) ? (after ? "refused" : "moved") : "quiet";
            return (
              <div key={l} className={`blk is-${kind}${l === head ? " is-head" : ""}`}>
                <span className="blk-n">#{(l % 10000).toString().padStart(4, "0")}</span>
                <span className="blk-mk">
                  {kind === "revoke" ? <RevokeIcon /> : kind === "moved" ? <CheckMark /> : kind === "refused" ? <BarMark /> : null}
                </span>
                <span className="blk-what">{kind === "revoke" ? v.revoked : kind === "moved" ? v.moved : kind === "refused" ? v.refused : ""}</span>
              </div>
            );
          })}
        </div>
      </div>

      <footer className="vow-foot">
        <p className="vow-hint" aria-live="polite">
          {revokedAt === null ? v.live : v.gone}
        </p>
        <button type="button" className={revokedAt === null ? "vow-btn is-danger" : "vow-btn"} onClick={act}>
          {revokedAt === null ? v.action : v.again}
        </button>
        <p className="vow-caveat">{v.note}</p>
      </footer>
    </div>
  );
}
