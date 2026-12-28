import { useEffect, useMemo, useRef, useState } from "react";
import type { Rules, TxResult, VaultState } from "../../lib/types";
import { useChain } from "../chain-context";
import { AddressLink } from "../components/Figures";
import { Button, Field, useValidatedField } from "../components/Controls";
import { Modal, TxProgress } from "../components/Overlay";
import { RevokeButton } from "../components/Revoke";
import { RuleField } from "../components/RuleField";
import { AllowIcon, CapIcon, CheckMark, CooldownIcon, ExitIcon, GainIcon, RouterIcon } from "../components/Icons";
import { useA, useLangCode, useWallet, venueName } from "../app-copy";
import * as journal from "../journal";
import { bps, bpsPoints, ledgerNumber, ledgersAsDuration, stroops, truncateAddress } from "../format";
import { concentrationCap, delegationLedgersLeft, delegationLive } from "../rules";
import { useReveal } from "../motion";

type Open = "limits" | "venues" | "router" | null;

/** 4000 → "40%", 9050 → "90.5%": a tile shows the number, not the padding. */
const pct = (v: number) => `${(v / 100).toFixed(2).replace(/\.?0+$/, "")}%`;

export function Covenant({ state, refresh }: { state: VaultState; refresh: () => void }) {
  const a = useA();
  const r = a.rules;
  const root = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState<Open>(null);
  const [fieldNext, setFieldNext] = useState<Rules | null>(null);
  const [draftVenues, setDraftVenues] = useState<string[] | null>(null);
  const sign = useSignRules(state, refresh);
  useReveal(root, []);

  const { rules } = state;
  const left = delegationLedgersLeft(state);
  const live = delegationLive(state);

  const tiles: { label: string; value: string; unit?: string; glyph: number }[] = [
    { label: r.cap, value: pct(rules.maxVenueBps), unit: `${stroops(concentrationCap(state)).split(".")[0]} XLM`, glyph: 1 },
    { label: r.exit, value: pct(rules.maxUtilBps), glyph: 2 },
    { label: r.gain, value: (rules.minGainBps / 100).toFixed(2).replace(/\.?0+$/, ""), unit: r.gainUnit, glyph: 3 },
    { label: r.gap, value: String(rules.minInterval), unit: r.gapUnit(ledgersAsDuration(rules.minInterval)), glyph: 4 },
  ];

  return (
    <div className="page app-page" ref={root}>
      <header className="app-head" data-reveal>
        <h1 className="display">{r.title}</h1>
        <p className="app-sub">{r.sub}</p>
      </header>

      <section className="rule-tiles">
        {tiles.map((t, i) => (
          <div key={t.label} className="rule-tile spot" data-reveal style={{ "--i": i } as React.CSSProperties}>
            <span className="glyph" aria-hidden="true">
              {GLYPHS[t.glyph]}
            </span>
            <span className="stat-label">{t.label}</span>
            <span className="rt-big">{t.value}</span>
            {t.unit ? <span className="rt-unit">{t.unit}</span> : null}
          </div>
        ))}
      </section>
      <div className="section-actions" data-reveal>
        <Button variant="primary" onClick={() => setOpen("limits")}>
          {r.editLimits}
        </Button>
      </div>

      <RuleField
        state={state}
        onReview={(next) => {
          sign.begin();
          setFieldNext(next);
        }}
        onDraft={setDraftVenues}
      />

      <section className="app-section" data-reveal>
        <div className="sec-row">
          <h2 className="display h-sec">
            {r.allow} <span className="count">{(draftVenues ?? rules.venues).length}</span>
          </h2>
          <Button onClick={() => setOpen("venues")}>{r.editVenues}</Button>
        </div>
        <AllowedList state={state} draft={draftVenues} />
      </section>

      <section className="app-section" data-reveal>
        <div className="sec-row">
          <h2 className="display h-sec">{r.router}</h2>
          <Button onClick={() => setOpen("router")}>{state.delegation ? r.changeRouter : r.delegate}</Button>
        </div>
        {state.delegation ? (
          <div className={live ? "router-card spot is-live" : "router-card spot"}>
            <div className="rc-col">
              <span className="stat-label">{r.router}</span>
              <AddressLink address={state.delegation.router} head={6} tail={4} label={r.router} />
            </div>
            <div className="rc-col">
              <span className="stat-label">{r.expiry}</span>
              <span className="rc-val">{live && left !== null ? r.expiryIn(ledgersAsDuration(left)) : r.expired}</span>
              <small className="num">#{ledgerNumber(state.delegation.expiresAt)}</small>
            </div>
            <div className="rc-col">
              <span className="stat-label">{r.lastMove}</span>
              <span className="rc-val">{state.lastMove === 0 ? r.never : r.ago(state.ledger - state.lastMove)}</span>
            </div>
            {live ? (
              <div className="rc-act">
                <RevokeButton state={state} refresh={refresh} />
              </div>
            ) : null}
          </div>
        ) : (
          <div className="router-card">
            <p>{r.routerNone}</p>
          </div>
        )}
      </section>

      {fieldNext ? (
        <ReviewRules
          current={sign.before}
          next={fieldNext}
          busy={sign.busy}
          result={sign.result}
          backLabel={r.field.back}
          onBack={() => setFieldNext(null)}
          onConfirm={() => sign.commit(fieldNext)}
          onClose={() => setFieldNext(null)}
        />
      ) : null}
      {open === "limits" ? <LimitsModal state={state} refresh={refresh} onClose={() => setOpen(null)} /> : null}
      {open === "venues" ? <VenuesModal state={state} refresh={refresh} onClose={() => setOpen(null)} /> : null}
      {open === "router" ? <RouterModal state={state} refresh={refresh} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

/**
 * The allowlist as the rule field has it: a venue switched off there shows off
 * here at once, marked as not signed yet, so the two never disagree.
 */
function AllowedList({ state, draft }: { state: VaultState; draft: string[] | null }) {
  const a = useA();
  const lang = useLangCode();
  const shown = draft ?? state.rules.venues;
  return (
    <ul className="allowed">
      {state.venues.map((v) => {
        const on = shown.includes(v.address);
        const signedOn = state.rules.venues.includes(v.address);
        const pending = on !== signedOn;
        const cls = [on ? "is-on" : "is-off", pending ? "is-pending" : ""].filter(Boolean).join(" ");
        return (
          <li key={v.address} className={cls}>
            <span className="al-mk" aria-hidden="true">
              {on ? <CheckMark size={12} /> : null}
            </span>
            <span className="al-name">{venueName(v.label, lang)}</span>
            {pending ? <span className="al-pending">{on ? a.rules.joining : a.rules.leaving}</span> : null}
            <span className="sr-only">{on ? a.common.open : a.common.offList}</span>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------ signing */

/**
 * Signs a new set of rules. Keeps the rules as they were when review opened:
 * after signing the vault refreshes, and the review must still show what
 * changed, not "nothing to change".
 */
function useSignRules(state: VaultState, refresh: () => void) {
  const a = useA();
  const r = a.rules;
  const chain = useChain();
  const wallet = useWallet();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TxResult | null>(null);
  const [before, setBefore] = useState<Rules>(state.rules);

  const begin = () => {
    setResult(null);
    setBefore(state.rules);
  };

  const commit = (next: Rules) => {
    if (!wallet.address) {
      wallet.requestConnect();
      return;
    }
    setBusy(true);
    setResult(null);
    chain
      .setRules(state.vault, next)
      .then((res) => {
        setResult(res);
        journal.record({
          ledger: state.ledger,
          signed: true,
          verdict: res.ok ? "settled" : "failed",
          title: `${r.limitsModal}: ${bps(next.maxVenueBps)} · ${bps(next.maxUtilBps)} · ${bpsPoints(next.minGainBps)} · ${next.minInterval}`,
          detail: res.ok ? undefined : res.message,
          errorCode: res.errorCode,
          errorName: res.errorName,
          hash: res.hash,
        });
        if (res.ok) refresh();
      })
      .catch(() => setResult({ ok: false, message: a.tx.notSent }))
      .finally(() => setBusy(false));
  };

  return { busy, result, before, begin, commit };
}

/* ------------------------------------------------------------- limits */

function percentToBps(raw: string): number | null {
  const t = raw.trim().replace(/%$/, "");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return null;
  const value = Math.round(Number(t) * 100);
  return Number.isFinite(value) ? value : null;
}

const toPct = (v: number) => (v / 100).toFixed(2);

function LimitsModal({ state, refresh, onClose }: { state: VaultState; refresh: () => void; onClose: () => void }) {
  const a = useA();
  const r = a.rules;
  const [step, setStep] = useState<"edit" | "review">("edit");
  const [next, setNext] = useState<Rules | null>(null);
  const sign = useSignRules(state, refresh);

  const cap = useValidatedField(toPct(state.rules.maxVenueBps), (raw) => {
    const v = percentToBps(raw);
    if (v === null) return r.errs.cap;
    if (v === 0) return r.errs.capZero;
    if (v > 10_000) return r.errs.capMax;
    return null;
  });
  const exit = useValidatedField(toPct(state.rules.maxUtilBps), (raw) => {
    const v = percentToBps(raw);
    if (v === null) return r.errs.exit;
    if (v > 10_000) return r.errs.exitMax;
    return null;
  });
  const gain = useValidatedField(String(state.rules.minGainBps), (raw) => (/^\d{1,5}$/.test(raw.trim()) ? null : r.errs.gain));
  const gap = useValidatedField(String(state.rules.minInterval), (raw) => (/^\d{1,7}$/.test(raw.trim()) ? null : r.errs.gap));

  function review() {
    const fields = [cap, exit, gain, gap];
    const errs = fields.map((f) => f.check());
    const bad = fields.find((_, i) => errs[i]);
    if (bad) {
      bad.ref.current?.focus();
      return;
    }
    setNext({
      venues: state.rules.venues,
      maxVenueBps: percentToBps(cap.value)!,
      maxUtilBps: percentToBps(exit.value)!,
      minGainBps: Number(gain.value.trim()),
      minInterval: Number(gap.value.trim()),
    });
    sign.begin();
    setStep("review");
  }

  if (step === "review" && next) {
    return (
      <ReviewRules
        current={sign.before}
        next={next}
        busy={sign.busy}
        result={sign.result}
        onBack={() => setStep("edit")}
        onConfirm={() => sign.commit(next)}
        onClose={onClose}
      />
    );
  }

  return (
    <Modal title={r.limitsModal} onClose={onClose} icon={GLYPHS[1]}>
      <div className="field-grid">
        <Field label={r.fields.cap} htmlFor={cap.id} error={cap.error} hint={r.fields.capHint(stroops(concentrationCap(state)).split(".")[0]!)}>
          <input {...cap.inputProps} className="num-input" inputMode="decimal" autoComplete="off" />
        </Field>
        <Field label={r.fields.exit} htmlFor={exit.id} error={exit.error} hint={r.fields.exitHint}>
          <input {...exit.inputProps} className="num-input" inputMode="decimal" autoComplete="off" />
        </Field>
        <Field label={r.fields.gain} htmlFor={gain.id} error={gain.error} hint={r.fields.gainHint}>
          <input {...gain.inputProps} className="num-input" inputMode="numeric" autoComplete="off" />
        </Field>
        <Field label={r.fields.gap} htmlFor={gap.id} error={gap.error} hint={r.fields.gapHint(ledgersAsDuration(Number(gap.value.trim()) || 0))}>
          <input {...gap.inputProps} className="num-input" inputMode="numeric" autoComplete="off" />
        </Field>
      </div>
      <div className="form-actions">
        <Button variant="primary" onClick={review}>
          {r.next} →
        </Button>
        <Button onClick={onClose}>{a.common.cancel}</Button>
      </div>
    </Modal>
  );
}

/**
 * The last look before a rule change is signed: every limit, now and after.
 * A loosening is marked in amber, because it is the one change that widens
 * what a router may do.
 */
function ReviewRules({
  current,
  next,
  busy,
  result,
  onBack,
  onConfirm,
  onClose,
  backLabel,
}: {
  current: Rules;
  next: Rules;
  busy: boolean;
  result: TxResult | null;
  onBack: () => void;
  onConfirm: () => void;
  onClose: () => void;
  backLabel?: string;
}) {
  const a = useA();
  const r = a.rules;
  const rows = [
    { label: r.labels.cap, was: bps(current.maxVenueBps), now: bps(next.maxVenueBps), looser: next.maxVenueBps > current.maxVenueBps },
    { label: r.labels.exit, was: bps(current.maxUtilBps), now: bps(next.maxUtilBps), looser: next.maxUtilBps > current.maxUtilBps },
    { label: r.labels.gain, was: bpsPoints(current.minGainBps), now: bpsPoints(next.minGainBps), looser: next.minGainBps < current.minGainBps },
    { label: r.labels.gap, was: String(current.minInterval), now: String(next.minInterval), looser: next.minInterval < current.minInterval },
  ].map((x) => ({ ...x, isChanged: x.was !== x.now }));
  // The allowlist: shown as a count, compared as a set, so a swap still counts.
  const added = next.venues.filter((v) => !current.venues.includes(v));
  const dropped = current.venues.filter((v) => !next.venues.includes(v));
  rows.push({
    label: r.labels.venues,
    was: String(current.venues.length),
    now: String(next.venues.length),
    looser: added.length > 0,
    isChanged: added.length + dropped.length > 0,
  });
  const changed = rows.filter((x) => x.isChanged);
  const loosens = changed.some((x) => x.looser);
  const done = !!result?.ok;

  return (
    <Modal wide icon={GLYPHS[1]} title={changed.length ? r.reviewN(changed.length) : r.nothingToChange} description={r.reviewNote} onClose={onClose}>
      <div className="diff">
        {rows.map((x) => {
          const isChanged = x.isChanged;
          return (
            <div key={x.label} className={["diff-row", isChanged ? "changed" : "", isChanged && x.looser ? "looser" : ""].filter(Boolean).join(" ")}>
              <span>{x.label}</span>
              <span className="was">{x.was}</span>
              <span className="arrow-glyph" aria-hidden="true">
                →
              </span>
              <span className="now">{x.now}</span>
            </div>
          );
        })}
      </div>

      {changed.length ? (
        <p className={loosens ? "assure caution" : "assure"}>{loosens ? r.looser : r.tighter}</p>
      ) : null}

      <TxProgress busy={busy} result={result} />

      <div className="form-actions">
        {done ? (
          <Button variant="primary" onClick={onClose}>
            {a.common.done}
          </Button>
        ) : (
          <>
            <Button variant={loosens ? "danger" : "primary"} busy={busy} disabled={changed.length === 0} onClick={onConfirm}>
              {loosens ? r.loosen : r.sign}
            </Button>
            <Button onClick={onBack}>← {backLabel ?? r.limitsModal}</Button>
          </>
        )}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------- venues */

function VenuesModal({ state, refresh, onClose }: { state: VaultState; refresh: () => void; onClose: () => void }) {
  const a = useA();
  const r = a.rules;
  const lang = useLangCode();
  const chain = useChain();
  const [selected, setSelected] = useState<string[]>(state.rules.venues);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TxResult | null>(null);

  useEffect(() => {
    setSelected(state.rules.venues);
  }, [state.rules.venues.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  const wallet = useWallet();
  const orphaned = state.venues.filter((v) => v.balance > 0n && !selected.includes(v.address));
  const dirty = selected.slice().sort().join(",") !== state.rules.venues.slice().sort().join(",");

  function save() {
    if (!wallet.address) {
      wallet.requestConnect();
      return;
    }
    setBusy(true);
    setResult(null);
    chain
      .setRules(state.vault, { ...state.rules, venues: selected })
      .then((res) => {
        setResult(res);
        journal.record({
          ledger: state.ledger,
          signed: true,
          verdict: res.ok ? "settled" : "failed",
          title: `${r.venuesModal}: ${selected.length}`,
          detail: res.ok ? undefined : res.message,
          errorCode: res.errorCode,
          errorName: res.errorName,
          hash: res.hash,
        });
        if (res.ok) refresh();
      })
      .catch(() => setResult({ ok: false, message: a.tx.notSent }))
      .finally(() => setBusy(false));
  }

  return (
    <Modal title={r.venuesModal} description={r.selected(selected.length)} onClose={onClose} icon={GLYPHS[0]}>
      {result?.ok ? null : (
      <ul className="pick">
        {state.venues.map((v) => {
          const checked = selected.includes(v.address);
          const id = `allow-${v.address}`;
          return (
            <li key={v.address}>
              <input
                type="checkbox"
                id={id}
                checked={checked}
                onChange={(e) => setSelected((prev) => (e.target.checked ? [...prev, v.address] : prev.filter((x) => x !== v.address)))}
              />
              <label htmlFor={id}>
                <span>{venueName(v.label, lang)}</span>
                <small>{v.balance > 0n ? r.holds(stroops(v.balance)) : v.real ? a.common.live : a.common.test}</small>
              </label>
            </li>
          );
        })}
      </ul>
      )}
      {!result?.ok && orphaned.length ? (
        <p className="assure caution" role="alert">
          {r.orphan(orphaned.map((v) => venueName(v.label, lang)).join(", "))}
        </p>
      ) : null}
      <TxProgress busy={busy} result={result} />
      <div className="form-actions">
        {result?.ok ? (
          <Button variant="primary" onClick={onClose}>
            {a.common.done}
          </Button>
        ) : (
          <>
            <Button variant="primary" busy={busy} disabled={!dirty || orphaned.length > 0} onClick={save}>
              {r.save}
            </Button>
            <Button onClick={onClose}>{a.common.cancel}</Button>
          </>
        )}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------- router */

function RouterModal({ state, refresh, onClose }: { state: VaultState; refresh: () => void; onClose: () => void }) {
  const a = useA();
  const r = a.rules;
  const chain = useChain();
  const presets = useMemo(
    () => [
      { label: r.presets.hour, ledgers: 720 },
      { label: r.presets.day, ledgers: 17_280 },
      { label: r.presets.week, ledgers: 120_960 },
    ],
    [r],
  );
  const [preset, setPreset] = useState(17_280);
  // Named once, when the dialog opens: after a first delegation succeeds the
  // vault has a router, and the title must not change under the reader.
  const [title] = useState(state.delegation ? r.changeRouter : r.delegate);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TxResult | null>(null);
  const router = useValidatedField("", (raw) => {
    const t = raw.trim();
    if (t === "") return r.errs.router;
    if (!/^[GC][A-Z2-7]{55}$/.test(t)) return r.errs.routerFormat;
    return null;
  });

  const wallet = useWallet();

  function delegate() {
    if (router.check()) {
      router.ref.current?.focus();
      return;
    }
    if (!wallet.address) {
      wallet.requestConnect();
      return;
    }
    const address = router.value.trim();
    const expiresAt = state.ledger + preset;
    setBusy(true);
    setResult(null);
    chain
      .delegate(state.vault, address, expiresAt)
      .then((res) => {
        setResult(res);
        journal.record({
          ledger: state.ledger,
          signed: true,
          verdict: res.ok ? "settled" : "failed",
          title: `${r.router}: ${truncateAddress(address, 6, 4)} → #${ledgerNumber(expiresAt)}`,
          detail: res.ok ? undefined : res.message,
          errorCode: res.errorCode,
          errorName: res.errorName,
          hash: res.hash,
        });
        if (res.ok) refresh();
      })
      .catch(() => setResult({ ok: false, message: a.tx.notSent }))
      .finally(() => setBusy(false));
  }

  return (
    <Modal title={title} onClose={onClose} icon={GLYPHS[5]}>
      {result?.ok ? null : (
        <>
      <Field label={r.fields.router} htmlFor={router.id} error={router.error} hint={r.fields.routerHint}>
        <input
          {...router.inputProps}
          className="num-input"
          autoComplete="off"
          spellCheck={false}
          placeholder="G…"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              delegate();
            }
          }}
        />
      </Field>
      <div className="field">
        <span className="field-label">{r.fields.expiry}</span>
        <div className="seg" role="radiogroup" aria-label={r.fields.expiry}>
          {presets.map((p) => (
            <button key={p.ledgers} type="button" role="radio" aria-checked={preset === p.ledgers} onClick={() => setPreset(p.ledgers)}>
              {p.label}
            </button>
          ))}
        </div>
        <p className="field-hint num">#{ledgerNumber(state.ledger + preset)}</p>
      </div>
        </>
      )}
      <TxProgress busy={busy} result={result} />
      <div className="form-actions">
        {result?.ok ? (
          <Button variant="primary" onClick={onClose}>
            {a.common.done}
          </Button>
        ) : (
          <>
            <Button variant="primary" busy={busy} onClick={delegate}>
              {r.sign}
            </Button>
            <Button onClick={onClose}>{a.common.cancel}</Button>
          </>
        )}
      </div>
    </Modal>
  );
}

const GLYPHS = [
  <AllowIcon key="a" />,
  <CapIcon key="b" />,
  <ExitIcon key="c" />,
  <GainIcon key="d" />,
  <CooldownIcon key="e" />,
  <RouterIcon key="f" />,
];
