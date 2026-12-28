/**
 * Motion, without a motion library.
 *
 * Everything here animates opacity and transform only, so the browser keeps it
 * on the compositor at 60fps, and nothing runs at all when the visitor has
 * asked for reduced motion. That is also why there is no Framer Motion in the
 * bundle: it would add weight to do what CSS transitions already do here.
 */

import { useEffect, useRef, useState } from "react";

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Reveals every `[data-reveal]` inside `root` as it scrolls into view.
 *
 * The hiding class goes on <html> only once an observer exists, so with
 * scripts off, or with reduced motion, the content is simply there.
 */
export function useReveal(root: React.RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useEffect(() => {
    const el = root.current;
    if (!el || prefersReducedMotion() || !("IntersectionObserver" in window)) return;

    document.documentElement.classList.add("js-reveal");
    const targets = Array.from(el.querySelectorAll<HTMLElement>("[data-reveal]:not([data-in])"));
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.setAttribute("data-in", "");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    targets.forEach((t) => io.observe(t));

    // React replaces nodes when their key changes (a language switch does
    // that to anything keyed by its label), and a replaced node would stay
    // hidden forever. Watch for them and observe them too.
    const mo = new MutationObserver((records) => {
      for (const r of records) {
        r.addedNodes.forEach((n) => {
          if (!(n instanceof HTMLElement)) return;
          const fresh = n.matches("[data-reveal]:not([data-in])") ? [n] : [];
          fresh.push(...Array.from(n.querySelectorAll<HTMLElement>("[data-reveal]:not([data-in])")));
          fresh.forEach((t) => io.observe(t));
        });
      }
    });
    mo.observe(el, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/** True once the element has been on screen. One-way: it never goes back. */
export function useSeen<T extends HTMLElement>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [seen, setSeen] = useState(() => prefersReducedMotion());
  useEffect(() => {
    if (seen) return;
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return [ref, seen];
}

/**
 * Counts from zero to `target` once `run` turns true. 600ms, ease-out: long
 * enough to read as a measurement arriving, short enough not to perform.
 */
export function useCountUp(target: number, run: boolean, duration = 600): number {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0));
  useEffect(() => {
    if (!run) return;
    if (prefersReducedMotion()) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(target * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run, duration]);
  return value;
}

/**
 * Glides from the value it showed last to `target` whenever `target` changes.
 * Used where a number changes in place (the simulator), so it reads as the
 * same figure moving, not a new one appearing.
 */
export function useTween(target: number, duration = 520): number {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  const shown = useRef(target);
  useEffect(() => {
    if (prefersReducedMotion()) {
      shown.current = target;
      setValue(target);
      return;
    }
    from.current = shown.current;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = from.current + (target - from.current) * eased;
      shown.current = v;
      setValue(v);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}
