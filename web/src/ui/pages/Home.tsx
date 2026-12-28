import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Venue, VaultState } from "../../lib/types";
import {
  AllowIcon,
  ArrowMark,
  BarMark,
  CapIcon,
  CautionIcon,
  CheckMark,
  CloseMark,
  CodeIcon,
  CooldownIcon,
  ExitIcon,
  ExpiryIcon,
  GainIcon,

  KeyIcon,
  OutwardMark,
  TestIcon,
} from "../components/Icons";
import { Copy as CopyGlyph, Plus } from "@phosphor-icons/react";
import { bps, ledgerNumber, splitStroops, truncateAddress } from "../format";
import type { Copy, Rich } from "../i18n";
import { REPO } from "../i18n";
import { Vows } from "../components/Vows";
import { ReceiptRing } from "../components/ReceiptRing";
import { prefersReducedMotion, useCountUp, useReveal, useSeen, useTween } from "../motion";
import { useA, useLangCode, venueName } from "../app-copy";
import { CAN_TRY, startTry } from "../components/TryIt";
import { evaluateInvest, totalOf } from "../rules";

/** What the landing page tests every venue with: 100 XLM, a sum a person would try. */
const PROBE = 1_000_000_000n;

/** "*phrase*" → <em>phrase</em>. Only one emphasis per line, by design. */
export function rich(text: Rich): ReactNode {
  const parts = text.split("*");
  return parts.map((p, i) => (i % 2 === 1 ? <em key={i}>{p}</em> : <Fragment key={i}>{p}</Fragment>));
}

export function Home({
  t,
  state,
  go,
}: {
  t: Copy;
  state: VaultState | null;
  go: (route: "venues" | "position") => void;
}) {
  const root = useRef<HTMLDivElement | null>(null);
  const a = useA();
  useReveal(root, [!!state, t]);

  const verdicts = useMemo(() => {
    if (!state) return [];
    return state.venues.map((v) => ({ venue: v, refusal: evaluateInvest(state, v, PROBE) }));
  }, [state]);

  /** The hero shows the most tempting thing the rules turn down. */
  const showcase = useMemo(() => {
    const refusedByExit = verdicts.filter((x) => x.refusal?.rule === "utilisation");
    const pool = refusedByExit.length ? refusedByExit : verdicts;
    return pool.slice().sort((a, b) => b.venue.apyBps - a.venue.apyBps)[0]?.venue ?? null;
  }, [verdicts]);

  const trustRow = t.trust.map((item, i) => (
    <li key={i} className={item.honest ? "honest" : undefined}>
      {item.honest ? <CautionIcon /> : TRUST_ICONS[i % TRUST_ICONS.length]}
      {item.text}
    </li>
  ));

  return (
    <div className="home" ref={root}>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-grid">
          <div className="hero-copy">
            <span className="eyebrow" data-reveal>
              <span className="pulse-dot" aria-hidden="true" />
              {t.hero.eyebrow}
            </span>
            <h1 id="hero-title" className="display">
              <span className="l1" data-reveal style={{ "--i": 1 } as React.CSSProperties}>
                {t.hero.line1}
              </span>
              <span className="l2" data-reveal style={{ "--i": 2 } as React.CSSProperties}>
                <em>{t.hero.line2}</em>
              </span>
            </h1>
            <p className="tag" data-reveal style={{ "--i": 3 } as React.CSSProperties}>
              {t.hero.tag}
            </p>
            <p className="lede" data-reveal style={{ "--i": 4 } as React.CSSProperties}>
              {t.hero.lede}
            </p>
            <div className="hero-actions" data-reveal style={{ "--i": 5 } as React.CSSProperties}>
              <button type="button" className="btn btn-primary btn-lg" onClick={() => go("venues")}>
                {t.hero.primary}
                <span className="arrow" aria-hidden="true">
                  <ArrowMark />
                </span>
              </button>
              <button
                type="button"
                className="btn btn-lg"
                onClick={() => document.getElementById("how")?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" })}
              >
                {t.hero.secondary}
              </button>
            </div>
            <p className="hero-note" data-reveal style={{ "--i": 6 } as React.CSSProperties}>
              {t.hero.note}
              {CAN_TRY ? (
                <>
                  {" · "}
                  <button type="button" className="link-button" onClick={startTry}>
                    {a.tryIt.button}
                  </button>
                </>
              ) : null}
            </p>
          </div>
          <div className="hero-card" data-reveal style={{ "--i": 3 } as React.CSSProperties}>
            <RefusalCard t={t} state={state} venue={showcase} />
          </div>
        </div>
      </section>

      <section className="trust" aria-label="Facts">
        <div className="marquee-band">
          <div className="marquee">
            <ul>{trustRow}</ul>
            <ul aria-hidden="true">{trustRow}</ul>
          </div>
        </div>
      </section>

      <section aria-labelledby="preview-title">
        <Head eyebrow={t.preview.eyebrow} title={t.preview.title} id="preview-title" />
        <Preview t={t} state={state} verdicts={verdicts} />
      </section>

      <section id="how" aria-labelledby="how-title">
        <Head eyebrow={t.how.eyebrow} title={t.how.title} id="how-title" />
        <ol className="steps">
          {t.how.steps.map((s, i) => (
            <li key={i} className="spot" data-reveal style={{ "--i": i } as React.CSSProperties}>
              <span className="step-n" aria-hidden="true">
                0{i + 1}
              </span>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="rules-title">
        <Head eyebrow={t.rules.eyebrow} title={t.rules.title} id="rules-title" />
        <div className="rules-grid">
          {t.rules.items.map((r, i) => (
            <div key={i} className="spot" data-reveal style={{ "--i": i % 3 } as React.CSSProperties}>
              <span className="glyph" aria-hidden="true">
                {RULE_GLYPHS[i]}
              </span>
              <h3>{r.title}</h3>
              <p className="says">{r.says}</p>
            </div>
          ))}
        </div>
        <Vows t={t} />
      </section>

      <section aria-labelledby="proof-title">
        <Head eyebrow={t.proof.eyebrow} title={t.proof.title} id="proof-title" />
        <ReceiptRing t={t} />
      </section>

      <section aria-labelledby="cost-title">
        <Head eyebrow={t.cost.eyebrow} title={t.cost.title} id="cost-title" />
        <div className="ticket" data-reveal>
          <div className="ticket-big">
            <span className="ticket-pct">{t.cost.ours.price}</span>
            <span className="price-label">{t.cost.ours.label}</span>
            <p className="ticket-keep">{t.cost.keep}</p>
          </div>
          <div className="ticket-cut" aria-hidden="true" />
          <div className="ticket-lines">
            <span className="price-label">{t.cost.ticket}</span>
            <dl>
              {t.cost.lines.map((l) => (
                <div key={l.label} className="ticket-line">
                  <dt>{l.label}</dt>
                  <dd className="num">{l.value}</dd>
                </div>
              ))}
              <div className="ticket-line is-total">
                <dt>{t.cost.total}</dt>
                <dd className="num">{t.cost.totalValue}</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <section className="faq-wrap" aria-labelledby="faq-title">
        <div className="faq-head" data-reveal>
          <span className="eyebrow">{t.faq.eyebrow}</span>
          <h2 id="faq-title" className="display">
            {rich(t.faq.title)}
          </h2>
        </div>
        <div className="faq" data-reveal style={{ "--i": 1 } as React.CSSProperties}>
          {t.faq.items.map((f, i) => (
            <details key={i} className="spot" open={i === 0}>
              <summary>
                <span className="faq-q">{f.q}</span>
                <span className="plus" aria-hidden="true">
                  <Plus size={14} weight="bold" />
                </span>
              </summary>
              <div className="answer">
                <p>{f.a}</p>
              </div>
            </details>
          ))}
        </div>
        <div className="faq-more" data-reveal>
          <div className="faq-more-copy">
            <strong>{t.faq.more}</strong>
            <p>{t.faq.moreNote}</p>
          </div>
          <div className="faq-more-actions">
            <a className="btn btn-lg btn-light" href={`${REPO}/tree/main/contracts/covenant`} target="_blank" rel="noreferrer">
              {t.faq.code}
              <OutwardMark />
            </a>
            <a className="btn btn-lg btn-ghost-light" href={`${REPO}/blob/main/AGENTS.md`} target="_blank" rel="noreferrer">
              {t.faq.run}
              <OutwardMark />
            </a>
            <p className="faq-more-foot num">{t.faq.foot}</p>
          </div>
        </div>
      </section>

      <section className="finale" aria-labelledby="finale-title">
        <div className="finale-card" data-reveal>
          <h2 id="finale-title" className="display">
            {rich(t.finale.title)}
          </h2>
          <div className="hero-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={() => go("position")}>
              {t.finale.primary}
              <span className="arrow" aria-hidden="true">
                <ArrowMark />
              </span>
            </button>
            <a className="btn btn-lg" href={REPO} target="_blank" rel="noreferrer">
              {t.finale.secondary}
              <OutwardMark />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

function Head({ eyebrow, title, id }: { eyebrow: string; title: Rich; id: string }) {
  return (
    <div className="home-head" data-reveal>
      <span className="eyebrow">{eyebrow}</span>
      <h2 id={id} className="display">
        {rich(title)}
      </h2>
    </div>
  );
}

/* ------------------------------------------------------------------ hero */

function RefusalCard({ t, state, venue }: { t: Copy; state: VaultState | null; venue: Venue | null }) {
  const lang = useLangCode();
  const [ref, seen] = useSeen<HTMLDivElement>();
  const realCeiling = state?.rules.maxUtilBps ?? 9000;

  // The venues it cycles through: most borrowed first, so the first one shown
  // is the most tempting refusal.
  const list = useMemo(() => (state ? state.venues.slice().sort((x, y) => y.utilBps - x.utilBps) : []), [state]);
  const [index, setIndex] = useState(0);
  const [ceiling, setCeiling] = useState<number | null>(null);
  const [hold, setHold] = useState(false);
  const touched = ceiling !== null;
  const ceil = ceiling ?? realCeiling;

  // Start on the showcase venue once the vault arrives.
  useEffect(() => {
    if (!venue || !list.length) return;
    const i = list.findIndex((v) => v.address === venue.address);
    if (i >= 0) setIndex(i);
  }, [venue?.address, list.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Every few seconds, the next venue, until the visitor takes over.
  useEffect(() => {
    if (!seen || hold || touched || list.length < 2 || prefersReducedMotion()) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % list.length), 3600);
    return () => window.clearInterval(id);
  }, [seen, hold, touched, list.length]);

  const v = list[index] ?? venue;
  const util = v?.utilBps ?? 0;
  const refused = util >= ceil;
  const yieldShown = useTween(seen && v ? v.apyBps / 100 : 0, 600);
  const utilShown = useTween(seen ? util / 100 : 0, 600);
  // What the card shows follows the moving bar, not the next venue's final
  // value, so the verdict flips at the instant the bar crosses the ceiling
  // and the numbers and the verdict never disagree mid-animation.
  const shownRefused = seen ? utilShown * 100 >= ceil : refused;

  return (
    <div
      className={shownRefused ? "refusal-card tilt spot" : "refusal-card tilt spot is-allowed"}
      ref={ref}
      onPointerEnter={() => setHold(true)}
      onPointerLeave={() => setHold(false)}
      onFocusCapture={() => setHold(true)}
      onBlurCapture={() => setHold(false)}
    >
      <div className="rc-head">
        <span className="rc-live">
          <span className="pulse-dot" aria-hidden="true" />
          {t.card.live}
        </span>
        <span className="rc-ledger num">{state ? `#${ledgerNumber(state.ledger)}` : "…"}</span>
      </div>

      {v && state ? (
        <>
          <div className="rc-venue" key={v.address}>
            <div className="rc-swap">
              <span className="name">{venueName(v.label, lang)}</span>
              <CopyAddress address={v.address} t={t} />
            </div>
            <div className={shownRefused ? "rc-yield is-refused" : "rc-yield"}>
              <span className="big">
                {yieldShown.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%
              </span>
              <span className="lbl">{t.card.yieldLabel}</span>
            </div>
          </div>

          <div className="meter">
            <div className="meter-top">
              <span>{t.card.lent}</span>
              <span className={shownRefused ? "num is-over" : "num"}>{utilShown.toFixed(2)}%</span>
            </div>
            <div className="meter-track">
              <div
                className={shownRefused ? "meter-fill is-over" : "meter-fill"}
                style={
                  {
                    width: `${utilShown}%`,
                    "--ceil-rel": `${utilShown > 0 ? Math.min(100, (ceil / 100 / utilShown) * 100) : 100}%`,
                  } as React.CSSProperties
                }
              />
              <div className="meter-line" style={{ left: `${ceil / 100}%` }} aria-hidden="true">
                <span className="meter-handle" />
              </div>
              <input
                className="meter-range"
                type="range"
                min={5000}
                max={10000}
                step={25}
                value={ceil}
                aria-label={`${t.card.ceilingLabel}, ${t.card.drag}`}
                aria-valuetext={bps(ceil)}
                onChange={(e) => setCeiling(Number(e.target.value))}
              />
            </div>
            <div className="meter-foot">
              <span className="meter-hint">{t.card.drag}</span>
              <span>
                {t.card.ceilingLabel} <span className="num meter-ceil">{bps(ceil)}</span>
              </span>
            </div>
          </div>

          <div className={shownRefused ? "rc-verdict" : "rc-verdict is-allowed"} aria-live="polite">
            <strong>
              {shownRefused ? <CloseMark size={14} /> : <CheckMark size={14} />}
              {shownRefused ? t.card.verdict : t.card.allowed}
            </strong>
            <p>{shownRefused ? t.card.says : t.card.allowedSays}</p>
            {shownRefused ? (
              <details className="rc-error">
                <summary>{t.card.errorLabel}</summary>
                <code>Error(Contract, #8) VenueTooUtilised</code>
              </details>
            ) : null}
          </div>

          <div className="rc-foot">
            <div className="rc-dots" role="group" aria-label={t.card.pick}>
              {list.map((x, i) => (
                <button
                  key={x.address}
                  type="button"
                  className={i === index ? "is-on" : undefined}
                  aria-label={`${t.card.pick}: ${venueName(x.label, lang)}`}
                  aria-pressed={i === index}
                  onClick={() => setIndex(i)}
                />
              ))}
            </div>
            {touched ? (
              <span className="rc-note">
                {t.card.preview(bps(realCeiling))}{" "}
                <button type="button" className="link-btn" onClick={() => setCeiling(null)}>
                  {t.card.reset}
                </button>
              </span>
            ) : (
              <span className="rc-note">{t.card.foot}</span>
            )}
          </div>
        </>
      ) : (
        <div style={{ marginTop: "var(--s-6)", display: "grid", gap: "var(--s-3)" }} aria-busy="true">
          <span className="skeleton" style={{ width: "60%", height: "1.2em" }} />
          <span className="skeleton" style={{ width: "40%", height: "2.2em" }} />
          <span className="skeleton" style={{ width: "100%", height: "10px", marginTop: "var(--s-4)" }} />
          <span className="skeleton" style={{ width: "100%", height: "5em", marginTop: "var(--s-4)" }} />
        </div>
      )}
    </div>
  );
}

/** The venue's address, short, and a click away from the clipboard. */
function CopyAddress({ address, t }: { address: string; t: Copy }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={copied ? "addr-badge is-copied" : "addr-badge"}
      aria-label={`${t.card.copy}: ${address}`}
      onClick={() => {
        navigator.clipboard?.writeText(address).then(
          () => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1400);
          },
          () => undefined,
        );
      }}
    >
      <span className="num">{truncateAddress(address, 6, 4)}</span>
      {copied ? <CheckMark size={12} /> : <CopyGlyph size={12} weight="bold" aria-hidden />}
      <span className="sr-only" aria-live="polite">
        {copied ? t.card.copied : ""}
      </span>
    </button>
  );
}

/* --------------------------------------------------------------- preview */

function Preview({
  t,
  state,
  verdicts,
}: {
  t: Copy;
  state: VaultState | null;
  verdicts: { venue: Venue; refusal: unknown }[];
}) {
  const [ref, seen] = useSeen<HTMLDivElement>();
  const lang = useLangCode();
  const total = state ? totalOf(state) : 0n;
  const idle = state?.idle ?? 0n;
  const closed = verdicts.filter((v) => v.refusal).length;

  const totalShown = useCountUp(Number(total) / 1e7, seen && !!state);
  const idleShown = useCountUp(Number(idle) / 1e7, seen && !!state);
  const closedShown = useCountUp(closed, seen && !!state);

  const bars = verdicts.slice().sort((a, b) => b.venue.apyBps - a.venue.apyBps);
  const max = Math.max(1, ...bars.map((b) => b.venue.apyBps));
  // Square root, so a 1,400% pool doesn't flatten every honest 5% one to nothing.
  const scale = (v: number) => Math.sqrt(v) / Math.sqrt(max);

  return (
    <div className="preview" ref={ref}>
      <div className="pv-card spot" data-reveal>
        <span className="stat-label">{t.preview.held}</span>
        <span className="figure">
          {state ? <Money value={total} shown={totalShown} /> : <span className="skeleton" style={{ width: "70%", height: "1em" }} />}
        </span>
      </div>
      <div className="pv-card spot" data-reveal style={{ "--i": 1 } as React.CSSProperties}>
        <span className="stat-label">{t.preview.idle}</span>
        <span className="figure">
          {state ? <Money value={idle} shown={idleShown} /> : <span className="skeleton" style={{ width: "70%", height: "1em" }} />}
        </span>
      </div>
      <div className="pv-card spot" data-reveal style={{ "--i": 2 } as React.CSSProperties}>
        <span className="stat-label">{t.preview.closed}</span>
        <span className="figure">
          {state ? (
            <>
              {Math.round(closedShown)}
              <small>/ {verdicts.length}</small>
            </>
          ) : (
            <span className="skeleton" style={{ width: "40%", height: "1em" }} />
          )}
        </span>
      </div>

      <div className="pv-chart" data-reveal>
        <span className="stat-label">{t.preview.chart}</span>
        {bars.length ? (
          <ul className="bars" aria-label={t.preview.chart}>
            {bars.map((b, i) => {
              const w = Math.max(2, scale(b.venue.apyBps) * 100);
              const refused = !!b.refusal;
              return (
                <li key={b.venue.address} className={refused ? "bar-row is-refused" : "bar-row"}>
                  <span className="bar-label">
                    <span className="dot" aria-hidden="true" />
                    {venueName(b.venue.label, lang)}
                  </span>
                  <span className="bar-track">
                    <span
                      className="bar"
                      style={{ width: `${w}%`, "--grow": seen ? 1 : 0, transitionDelay: `${i * 70}ms` } as React.CSSProperties}
                    />
                  </span>
                  <span className="bar-value num">{bps(b.venue.apyBps)}</span>
                  <span className={refused ? "pill pill-refused" : "pill pill-open"}>
                    {refused ? <BarMark size={12} /> : <CheckMark size={12} />}
                    {refused ? t.preview.refused : t.preview.open}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <span className="skeleton" style={{ height: "160px", marginTop: "var(--s-5)" }} />
        )}
      </div>
    </div>
  );
}

/** An amount while it counts up, then exact to seven places once it lands. */
function Money({ value, shown }: { value: bigint; shown: number }) {
  const target = Number(value) / 1e7;
  if (Math.abs(shown - target) < 1e-9 || shown >= target) {
    const s = splitStroops(value);
    return (
      <>
        {s.sign}
        {s.int}
        {s.frac.replace(/0+$/, "") && <small>.{s.frac.replace(/0+$/, "")}</small>}
      </>
    );
  }
  return (
    <>
      {Math.floor(shown).toLocaleString("en-US")}
      {splitStroops(value).frac.replace(/0+$/, "") && <small>.{splitStroops(value).frac.replace(/0+$/, "")}</small>}
    </>
  );
}

/* --------------------------------------------------------------- glyphs */


const TRUST_ICONS = [<CodeIcon key="c" />, <TestIcon key="t" />, <KeyIcon key="k" />];

const RULE_GLYPHS = [
  <AllowIcon key="a" />,
  <CapIcon key="b" />,
  <ExitIcon key="c" />,
  <GainIcon key="d" />,
  <CooldownIcon key="e" />,
  <ExpiryIcon key="f" />,
];
