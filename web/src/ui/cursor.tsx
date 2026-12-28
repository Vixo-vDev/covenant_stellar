import { useEffect, useRef } from "react";

/**
 * A cursor that responds to what it is over.
 *
 * - A dot that sits exactly on the pointer (no lag, so aiming is never worse)
 *   and a ring that follows it with a little inertia.
 * - The ring grows over anything clickable, tightens on press, and turns into
 *   a text bar over fields.
 * - Cards marked `.spot` light up where the pointer is.
 * - Primary buttons lean toward the pointer, a few pixels.
 * - The page's purple glow drifts after the pointer.
 * - The hero verdict card tilts with the pointer.
 *
 * Only for a fine pointer (mouse, trackpad) with motion allowed. Touch and
 * reduced motion get the plain system cursor and none of this.
 */
export function LiveCursor() {
  const dot = useRef<HTMLDivElement | null>(null);
  const ring = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || still.matches) return;

    const root = document.documentElement;
    root.classList.add("has-live-cursor");

    let x = -100;
    let y = -100;
    let rx = -100;
    let ry = -100;
    let visible = false;
    let frame = 0;
    let magnet: HTMLElement | null = null;
    let tilt: HTMLElement | null = null;

    const CLICKABLE = "a, button, summary, select, label[for], [role='button'], [role='radio'], [role='tab'], [role='slider'], .venue-hit, input[type='checkbox'], input[type='radio'], input[type='range']";
    const STATEFUL = "[aria-pressed], [role='switch'], [role='slider'], [role='radio'], input[type='checkbox'], input[type='radio'], input[type='range']";
    const TEXT = "input:not([type='checkbox']):not([type='radio']):not([type='range']), textarea, [contenteditable='true']";

    function loop() {
      rx += (x - rx) * 0.2;
      ry += (y - ry) * 0.2;
      if (dot.current) dot.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (ring.current) ring.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      frame = requestAnimationFrame(loop);
    }
    frame = requestAnimationFrame(loop);

    function setMode(target: Element | null) {
      const r = ring.current;
      const d = dot.current;
      if (!r || !d) return;
      const text = target?.closest(TEXT);
      const hit = !text && target?.closest(CLICKABLE);
      const danger = hit && (hit as HTMLElement).classList?.contains("btn-danger");
      // Controls that show their own state (a gate, a point, a switch) must
      // stay readable under the pointer: the ring opens around them instead
      // of filling them.
      const stateful = hit && (hit as HTMLElement).matches?.(STATEFUL);
      r.dataset.mode = text ? "text" : hit ? (stateful ? "toggle" : danger ? "danger" : "hover") : "";
      d.dataset.mode = r.dataset.mode;
    }

    function onMove(e: PointerEvent) {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      x = e.clientX;
      y = e.clientY;
      if (!visible) {
        visible = true;
        rx = x;
        ry = y;
        root.classList.add("cursor-in");
      }
      const target = e.target as Element | null;
      setMode(target);

      // Light where the pointer is, on the card under it.
      const spot = target?.closest<HTMLElement>(".spot");
      if (spot) {
        const b = spot.getBoundingClientRect();
        spot.style.setProperty("--mx", `${x - b.left}px`);
        spot.style.setProperty("--my", `${y - b.top}px`);
      }

      // The page glow drifts toward the pointer.
      root.style.setProperty("--gx", `${(x / window.innerWidth) * 100}%`);
      root.style.setProperty("--gy", `${(y / window.innerHeight) * 100}%`);

      // Primary buttons lean in.
      const btn = target?.closest<HTMLElement>(".btn-primary, .btn-lg");
      if (magnet && magnet !== btn) {
        magnet.style.transform = "";
        magnet = null;
      }
      if (btn && !btn.hasAttribute("disabled")) {
        const b = btn.getBoundingClientRect();
        const dx = (x - (b.left + b.width / 2)) / (b.width / 2);
        const dy = (y - (b.top + b.height / 2)) / (b.height / 2);
        btn.style.transform = `translate(${dx * 4}px, ${dy * 3}px)`;
        magnet = btn;
      }

      // The verdict card tilts.
      const card = target?.closest<HTMLElement>(".tilt");
      if (tilt && tilt !== card) {
        tilt.style.transform = "";
        tilt = null;
      }
      if (card) {
        const b = card.getBoundingClientRect();
        const px = (x - b.left) / b.width - 0.5;
        const py = (y - b.top) / b.height - 0.5;
        card.style.transform = `perspective(900px) rotateX(${(-py * 5).toFixed(2)}deg) rotateY(${(px * 6).toFixed(2)}deg)`;
        tilt = card;
      }
    }

    function onDown() {
      root.classList.add("cursor-down");
    }
    function onUp() {
      root.classList.remove("cursor-down");
    }
    function onLeave() {
      visible = false;
      root.classList.remove("cursor-in");
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    document.addEventListener("mouseleave", onLeave);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.removeEventListener("mouseleave", onLeave);
      root.classList.remove("has-live-cursor", "cursor-in", "cursor-down");
    };
  }, []);

  return (
    <>
      <div className="cursor-ring" ref={ring} aria-hidden="true" />
      <div className="cursor-dot" ref={dot} aria-hidden="true" />
    </>
  );
}
