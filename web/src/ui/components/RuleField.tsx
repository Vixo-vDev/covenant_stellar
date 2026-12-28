/**
 * The rule field: your rules, drawn over the venues they judge.
 *
 * Every venue is a point: how much of it is lent out (across) against the
 * yield it offers (up, on a log scale, because 5% and 1,400% share the
 * chart). The exit ceiling is a line you drag; everything right of it is
 * ground you could not get out of. Tapping a point puts the venue on your
 * list or takes it off. Nothing is signed until you press review, and the
 * review is the same one the limits form uses.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import type { Rules, VaultState } from "../../lib/types";
import { useA, useLangCode, venueName } from "../app-copy";
import { stroops } from "../format";

const MIN_CEIL = 1000; // 10%
const MAX_CEIL = 10000; // 100%
const LABEL_H = 20;

const pctText = (bpsValue: number) => `${(bpsValue / 100).toFixed(2).replace(/\.?0+$/, "")}%`;

export function RuleField({
  state,
  onReview,
  onDraft,
}: {
  state: VaultState;
  onReview: (next: Rules) => void;
  /** The allowlist as the field has it now, signed or not. */
  onDraft?: (venues: string[]) => void;
}) {
  const a = useA();
  const f = a.rules.field;
  const lang = useLangCode();
  const signed = state.rules;

  const [ceil, setCeil] = useState(signed.maxUtilBps);
  const [list, setList] = useState<string[]>(signed.venues);
  const [note, setNote] = useState<{ text: string; tone: "ok" | "no" } | null>(null);
  const [size, setSize] = useState({ w: 800, h: 360 });
  const [dragging, setDragging] = useState(false);
  const plot = useRef<HTMLDivElement | null>(null);

  // A new signature resets the draft to what the contract now holds.
  const signedKey = `${signed.maxUtilBps}|${signed.venues.join(",")}`;
  useEffect(() => {
    setCeil(signed.maxUtilBps);
    setList(signed.venues);
    setNote(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedKey]);

  useEffect(() => {
    onDraft?.(list);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list]);

  useEffect(() => {
    const el = plot.current;
    if (!el) return;
    const fit = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Log scale for yield: 1% at the floor, the next power of ten at the top.
  const maxPct = Math.max(100, ...state.venues.map((v) => v.apyBps / 100));
  // A little headroom above the highest venue, not a whole decade.
  const topExp = Math.max(2, Math.log10(maxPct) + 0.22);
  const yOf = (apyBps: number) => {
    const p = Math.max(1, apyBps / 100);
    return 1 - Math.log10(p) / topExp; // 0 top, 1 bottom
  };
  const yTicks = Array.from({ length: Math.floor(topExp) + 1 }, (_, i) => 10 ** i);

  const points = useMemo(() => {
    const pts = state.venues.map((v) => {
      const onList = list.includes(v.address);
      const over = v.utilBps >= ceil;
      const kind = !onList ? "off" : over ? "refused" : "open";
      return { v, onList, kind, x: Math.min(1, v.utilBps / 10000), y: yOf(v.apyBps), dy: 0, left: false };
    });
    // Labels: right of the dot, or left near the right edge; nudge apart
    // vertically when two would collide.
    const byY = [...pts].sort((p, q) => p.y - q.y);
    const placed: { x: number; y: number; left: boolean }[] = [];
    for (const p of byY) {
      p.left = p.x > 0.7;
      let ly = p.y * size.h;
      for (let guard = 0; guard < 8; guard++) {
        const hit = placed.find((o) => o.left === p.left && Math.abs(o.x - p.x) * size.w < 190 && Math.abs(o.y - ly) < LABEL_H);
        if (!hit) break;
        ly = hit.y + LABEL_H;
      }
      p.dy = ly - p.y * size.h;
      placed.push({ x: p.x, y: ly, left: p.left });
    }
    return pts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.venues, list, ceil, size.w, size.h, topExp]);

  const open = points.filter((p) => p.kind === "open").length;

  // Dragging the ceiling, anywhere on the plot.
  const fromPointer = (clientX: number) => {
    const el = plot.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    const v = Math.round((t * 10000) / 25) * 25;
    setCeil(Math.min(MAX_CEIL, Math.max(MIN_CEIL, v)));
  };
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest(".rf-dot")) return;
    setDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    fromPointer(e.clientX);
  };
  const onMove = (e: React.PointerEvent) => {
    if (dragging) fromPointer(e.clientX);
  };
  const onUp = () => setDragging(false);

  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 500 : 50;
    let v = ceil;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") v += step;
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") v -= step;
    else if (e.key === "Home") v = MIN_CEIL;
    else if (e.key === "End") v = MAX_CEIL;
    else return;
    e.preventDefault();
    setCeil(Math.min(MAX_CEIL, Math.max(MIN_CEIL, v)));
  };

  const toggle = (addr: string) => {
    const v = state.venues.find((x) => x.address === addr);
    if (!v) return;
    const name = venueName(v.label, lang);
    if (list.includes(addr)) {
      if (v.balance > 0n) {
        setNote({ text: f.holds(name, stroops(v.balance)), tone: "no" });
        return;
      }
      setList((l) => l.filter((x) => x !== addr));
      setNote({ text: f.removed(name), tone: "ok" });
    } else {
      setList((l) => [...l, addr]);
      setNote({ text: f.added(name), tone: "ok" });
    }
  };

  const listChanged = list.length !== signed.venues.length || list.some((x) => !signed.venues.includes(x));
  const changes = (ceil !== signed.maxUtilBps ? 1 : 0) + (listChanged ? 1 : 0);
  const undo = () => {
    setCeil(signed.maxUtilBps);
    setList(signed.venues);
    setNote(null);
  };
  const review = () => onReview({ ...signed, maxUtilBps: ceil, venues: state.venues.map((v) => v.address).filter((x) => list.includes(x)) });

  const cx = ceil / 10000;

  return (
    <section className="rf" aria-labelledby="rf-title">
      <header className="rf-head">
        <p className="rf-eyebrow">{f.eyebrow}</p>
        <h2 className="rf-title" id="rf-title">
          {f.title}
        </h2>
      </header>

      <div className="rf-frame">
        <span className="rf-ylab" aria-hidden="true">
          {f.y}
        </span>
        <div className="rf-axis-y" aria-hidden="true">
          {yTicks.map((tk) => (
            <span key={tk} style={{ top: `${(1 - Math.log10(tk) / topExp) * 100}%` }}>
              {tk.toLocaleString("en-US")}%
            </span>
          ))}
        </div>

        <div
          ref={plot}
          className={dragging ? "rf-plot is-dragging" : "rf-plot"}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          style={{ "--cx": `${cx * 100}%` } as React.CSSProperties}
        >
          {yTicks.map((tk) => (
            <span key={tk} className="rf-grid-y" style={{ top: `${(1 - Math.log10(tk) / topExp) * 100}%` }} aria-hidden="true" />
          ))}
          {[0.25, 0.5, 0.75].map((x) => (
            <span key={x} className="rf-grid-x" style={{ left: `${x * 100}%` }} aria-hidden="true" />
          ))}

          <div className="rf-zone" aria-hidden="true">
            {(1 - cx) * size.w > 130 ? <span className="rf-zone-label">{f.zone}</span> : null}
          </div>

          <div
            className="rf-ceil"
            role="slider"
            tabIndex={0}
            aria-label={f.slider}
            aria-valuemin={MIN_CEIL / 100}
            aria-valuemax={MAX_CEIL / 100}
            aria-valuenow={ceil / 100}
            aria-valuetext={pctText(ceil)}
            onKeyDown={onKey}
          >
            <span className={cx > 0.88 ? "rf-ceil-pill is-end" : cx < 0.12 ? "rf-ceil-pill is-start" : "rf-ceil-pill"}>{f.ceiling(pctText(ceil))}</span>
            <span className="rf-ceil-grip" aria-hidden="true" />
          </div>

          {points.map((p) => (
            <button
              key={p.v.address}
              type="button"
              className={`rf-dot is-${p.kind}`}
              style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
              aria-pressed={p.onList}
              aria-label={`${venueName(p.v.label, lang)}, ${pctText(p.v.utilBps)} · ${pctText(p.v.apyBps)}: ${p.onList ? f.dotOn : f.dotOff}`}
              onClick={() => toggle(p.v.address)}
            >
              <span className="rf-core" aria-hidden="true" />
              <span className={p.left ? "rf-label is-left" : "rf-label"} style={{ transform: `translateY(calc(-50% + ${p.dy}px))` }} aria-hidden="true">
                <strong>{venueName(p.v.label, lang)}</strong>
                <span>{pctText(p.v.apyBps)}</span>
              </span>
            </button>
          ))}
        </div>

        <div className="rf-axis-x" aria-hidden="true">
          {[0, 25, 50, 75, 100].map((x) => (
            <span key={x} style={{ left: `${x}%` }}>
              {x}%
            </span>
          ))}
        </div>
        <span className="rf-xlab" aria-hidden="true">
          {f.x} →
        </span>
      </div>

      <div className="rf-status">
        <p className="rf-count" aria-live="polite">
          <span className="num">{open}</span> {f.open(open, points.length).replace(/^\d+\s*/, "")}
        </p>
        <ul className="rf-legend" aria-hidden="true">
          <li className="is-open">{f.legendOpen}</li>
          <li className="is-refused">{f.legendRefused}</li>
          <li className="is-off">{f.legendOff}</li>
        </ul>
      </div>
      {note ? (
        <p className={`rf-note is-${note.tone}`} aria-live="polite">
          {note.text}
        </p>
      ) : null}

      <div className={changes ? "rf-draft is-on" : "rf-draft"} aria-hidden={!changes}>
        <span className="rf-draft-dot" aria-hidden="true" />
        <p>
          <strong>{f.unsigned(changes || 1)}</strong>
          <span>{f.hint}</span>
        </p>
        <button type="button" className="vow-btn" onClick={undo} tabIndex={changes ? 0 : -1}>
          {f.undo}
        </button>
        <button type="button" className="rf-review" onClick={review} tabIndex={changes ? 0 : -1}>
          {f.review} →
        </button>
      </div>
    </section>
  );
}
