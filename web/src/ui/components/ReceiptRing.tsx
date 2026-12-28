/**
 * The receipts, riding a 3D orbit.
 *
 * Each card sits on an elliptical track and always faces the reader (a
 * billboard), so text is never mirrored. The ring steps card to card on its own,
 * stops while you hover, focus or drag it, and snaps to the nearest card when
 * you let go. Arrows and the keyboard step one card at a time. Only the card
 * in front is interactive; the rest are scenery.
 *
 * The animation writes transforms straight to the DOM from one rAF loop, so
 * React renders only when the front card changes.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { Copy } from "../i18n";
import { useChain } from "../chain-context";
import { prefersReducedMotion } from "../motion";
import { ArrowMark, BarMark, CapIcon, CheckMark, DepositIcon, ExitIcon, OutwardMark, RevokeIcon, WithdrawIcon } from "./Icons";

const ICONS = [ExitIcon, DepositIcon, CapIcon, RevokeIcon, WithdrawIcon];
// How long a receipt rests at the front, and how long the glide to the next takes.
const DWELL_MS = 2200;
const GLIDE_S = 0.9;
const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const TILT = 14;

export function ReceiptRing({ t }: { t: Copy }) {
  const chain = useChain();
  const items = t.proof.receipts;
  const n = items.length;
  const step = 360 / n;

  const wrap = useRef<HTMLDivElement | null>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const angle = useRef(0); // degrees; card i is in front when angle = -i * step
  const target = useRef<number | null>(null);
  const held = useRef(false);
  const drag = useRef<{ x: number; a: number; moved: boolean } | null>(null);
  const [front, setFront] = useState(0);
  const [geo, setGeo] = useState({ r: 300, w: 300, h: 196 });
  const still = prefersReducedMotion();

  // Size the orbit to its container.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => {
      const W = el.clientWidth;
      const w = Math.min(300, Math.max(220, W * 0.62));
      // On a phone the neighbours peek in from the edges; on a wide screen
      // they sit clear of the front card.
      const r = W < 600 ? W * 0.56 : Math.min(380, Math.max(W * 0.31, (w + 28) / 0.95));
      setGeo({ r, w, h: w < 260 ? 210 : 196 });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const place = useCallback(() => {
    const A = angle.current;
    let best = 0;
    let bestZ = -Infinity;
    cards.current.forEach((c, i) => {
      if (!c) return;
      const th = i * step + A;
      const rad = (th * Math.PI) / 180;
      const z = Math.cos(rad); // 1 in front, -1 behind
      c.style.transform = `rotateY(${th}deg) translateZ(${geo.r}px) rotateY(${-th}deg) rotateX(${TILT}deg)`;
      c.style.opacity = String(0.18 + 0.82 * ((z + 1) / 2) ** 1.6);
      c.style.filter = z > 0.92 ? "none" : `blur(${((1 - z) * 1.6).toFixed(2)}px)`;
      c.style.zIndex = String(Math.round((z + 1) * 50));
      if (z > bestZ) {
        bestZ = z;
        best = i;
      }
    });
    setFront((f) => (f === best ? f : best));
  }, [geo.r, step]);

  // One loop: spin, ease toward a target, or hold still.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let visible = true;
    let dwell = 0;
    let glide = { from: 0, to: NaN, t: 0 };
    const io = new IntersectionObserver(([e]) => (visible = !!e?.isIntersecting));
    if (wrap.current) io.observe(wrap.current);
    const tick = (now: number) => {
      const dt = Math.min(64, now - last) / 1000;
      last = now;
      if (visible) {
        if (target.current !== null) {
          // A timed glide that eases in and out, restarted whenever the target moves.
          if (glide.to !== target.current) glide = { from: angle.current, to: target.current, t: 0 };
          glide.t += dt;
          const p = Math.min(1, glide.t / GLIDE_S);
          angle.current = glide.from + (glide.to - glide.from) * ease(p);
          if (p >= 1) {
            angle.current = target.current;
            target.current = null;
            glide.to = NaN;
          }
          dwell = 0;
        } else if (!held.current && !drag.current && !still) {
          // Rest on a card long enough to read it, then glide to the next.
          dwell += dt * 1000;
          if (dwell >= DWELL_MS) {
            dwell = 0;
            target.current = Math.round(angle.current / step) * step - step;
          }
        } else {
          dwell = 0;
        }
        place();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [place, still]);

  const snapTo = (a: number) => {
    target.current = Math.round(a / step) * step;
  };
  const go = (dir: 1 | -1) => {
    const base = target.current ?? angle.current;
    target.current = Math.round(base / step) * step - dir * step;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("a,button")) return;
    drag.current = { x: e.clientX, a: angle.current, moved: false };
    target.current = null;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 3) d.moved = true;
    angle.current = d.a + dx * (180 / (Math.PI * geo.r));
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    drag.current = null;
    snapTo(angle.current);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(-1);
    }
  };

  const cur = items[front];

  return (
    <div className="ring-wrap" ref={wrap}>
      <div
        className="ring"
        role="group"
        aria-roledescription={t.proof.carousel}
        aria-label={t.proof.title.replace(/\*/g, "")}
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onMouseEnter={() => (held.current = true)}
        onMouseLeave={() => (held.current = false)}
        onFocus={() => (held.current = true)}
        onBlur={() => (held.current = false)}
        style={{ "--r": `${geo.r}px`, "--w": `${geo.w}px`, "--h": `${geo.h}px`, "--tilt": `${TILT}deg` } as React.CSSProperties}
      >
        <div className="ring-stage">
          <div className="ring-track" aria-hidden="true" />
          {items.map((r, i) => {
            const Icon = ICONS[i] ?? CheckMark;
            const isFront = i === front;
            return (
              <div
                key={i}
                ref={(el) => {
                  cards.current[i] = el;
                }}
                className={["ring-card", r.refused ? "is-refused" : "", isFront ? "is-front" : ""].join(" ")}
                aria-hidden={!isFront}
              >
                <div className="rcard-top">
                  <span className="rcard-n">
                    {String(i + 1).padStart(2, "0")}
                    <span> / {String(n).padStart(2, "0")}</span>
                  </span>
                  <span className={r.refused ? "rcard-pill is-no" : "rcard-pill"}>
                    {r.refused ? <BarMark /> : <CheckMark />}
                    {r.refused ? t.proof.stopped : t.proof.settled}
                  </span>
                </div>
                <span className="rcard-icon" aria-hidden="true">
                  <Icon />
                </span>
                <p className="rcard-what">{r.what}</p>
                {r.hash ? (
                  <a className="rcard-hash" href={chain.explorerTx(r.hash)} target="_blank" rel="noreferrer" tabIndex={isFront ? 0 : -1}>
                    {r.hash.slice(0, 8)}…{r.hash.slice(-4)} <OutwardMark />
                  </a>
                ) : (
                  <span className="rcard-hash is-none">{t.proof.noHash}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="ring-ctrl">
        <button type="button" className="ring-btn is-prev" onClick={() => go(-1)} aria-label={t.proof.prev}>
          <ArrowMark />
        </button>
        <div className="ring-dots" aria-hidden="true">
          {items.map((_, i) => (
            <span key={i} className={i === front ? "is-on" : undefined} />
          ))}
        </div>
        <button type="button" className="ring-btn" onClick={() => go(1)} aria-label={t.proof.next}>
          <ArrowMark />
        </button>
      </div>
      <p className="sr-only" aria-live="polite">
        {cur ? `${front + 1} / ${n}: ${cur.what}` : ""}
      </p>
      <p className="receipts-foot ring-foot">
        {t.proof.foot} <span className="ring-hint">{t.proof.spin}</span>
      </p>
    </div>
  );
}
