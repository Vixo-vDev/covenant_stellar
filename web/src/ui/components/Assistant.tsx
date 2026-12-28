/**
 * The assistant: a button in the corner and a panel that answers questions
 * from the Covenant guides.
 *
 * Questions go to /api/chat with the last messages of the conversation, so a
 * follow-up is understood in context. Where that function is not there (the
 * preview build) or cannot answer, the same search runs in the browser and the
 * reply quotes the guide instead.
 */

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ChatCircleText, PaperPlaneRight, ArrowCounterClockwise, FilePdf } from "@phosphor-icons/react";
import type { Reply, Source, Turn } from "../../lib/kb/assistant";
import { useA, useLangCode } from "../app-copy";
import { CloseMark } from "./Icons";

interface Message extends Turn {
  sources?: Source[];
  mode?: Reply["mode"];
  failed?: boolean;
}

const STORE = "covenant.assistant";
const HISTORY = 10;
const DOCS = `${import.meta.env.BASE_URL}docs/`;

function load(): Message[] {
  try {
    const raw = sessionStorage.getItem(STORE);
    return raw ? (JSON.parse(raw) as Message[]) : [];
  } catch {
    return [];
  }
}

function save(messages: Message[]) {
  try {
    sessionStorage.setItem(STORE, JSON.stringify(messages.slice(-40)));
  } catch {
    // private mode or full storage: the conversation just won't survive a reload
  }
}

/** Asks the server; when it is not there, answers from the guides in the browser. */
async function ask(question: string, history: Turn[], lang: "es" | "en"): Promise<Reply | "too_many"> {
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question, history, lang }),
    });
    if (res.status === 429) return "too_many";
    if (res.ok && res.headers.get("content-type")?.includes("application/json")) {
      return (await res.json()) as Reply;
    }
  } catch {
    // no server here: fall through to the guides
  }
  const { answer } = await import("../../lib/kb/assistant");
  return answer(question, history, { lang });
}

/** Paragraphs and numbered or bulleted lines, with **bold**; nothing else is markup. */
function Rich({ text }: { text: string }) {
  const blocks = text.trim().split(/\n{2,}/);
  const inline = (line: string, key: number) => (
    <span key={key}>
      {line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
      )}
    </span>
  );
  return (
    <>
      {blocks.map((block, b) => {
        const lines = block.split("\n").filter((l) => l.trim());
        const numbered = lines.every((l) => /^\s*\d+[.)]\s/.test(l));
        const bulleted = lines.every((l) => /^\s*[-*•]\s/.test(l));
        if (lines.length > 1 && (numbered || bulleted)) {
          const Tag = numbered ? "ol" : "ul";
          return (
            <Tag key={b}>
              {lines.map((l, i) => (
                <li key={i}>{inline(l.replace(/^\s*(\d+[.)]|[-*•])\s/, ""), 0)}</li>
              ))}
            </Tag>
          );
        }
        return <p key={b}>{lines.map((l, i) => (i ? [<br key={`b${i}`} />, inline(l, i)] : inline(l, i)))}</p>;
      })}
    </>
  );
}

export function Assistant() {
  const t = useA().assistant;
  const lang = useLangCode();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>(load);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => save(messages), [messages]);

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        opener.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, open]);

  const send = useCallback(
    async (text: string) => {
      const question = text.trim();
      if (!question || busy) return;
      const history: Turn[] = messages
        .filter((m) => !m.failed)
        .slice(-HISTORY)
        .map(({ role, text }) => ({ role, text }));
      setMessages((m) => [...m, { role: "user", text: question }]);
      setDraft("");
      setBusy(true);
      try {
        const reply = await ask(question, history, lang);
        setMessages((m) => [
          ...m,
          reply === "too_many"
            ? { role: "assistant", text: t.tooMany, failed: true }
            : { role: "assistant", text: reply.answer, sources: reply.sources, mode: reply.mode },
        ]);
      } catch {
        setMessages((m) => [...m, { role: "assistant", text: t.error, failed: true }]);
      } finally {
        setBusy(false);
        input.current?.focus();
      }
    },
    [busy, messages, t, lang],
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send(draft);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send(draft);
    }
  };

  return (
    <>
      <button
        ref={opener}
        type="button"
        className={`asst-fab${open ? " is-open" : ""}`}
        aria-expanded={open}
        aria-controls="assistant-panel"
        onClick={() => setOpen((o) => !o)}
      >
        <ChatCircleText size={22} weight="duotone" aria-hidden />
        <span className="asst-fab-label">{t.open}</span>
      </button>

      {open ? (
        <section id="assistant-panel" className="asst" role="dialog" aria-modal="false" aria-labelledby="asst-title">
          <header className="asst-head">
            <div>
              <h2 id="asst-title" className="asst-title">
                {t.title}
              </h2>
              <p className="asst-sub">{t.sub}</p>
            </div>
            <div className="asst-head-actions">
              {messages.length ? (
                <button type="button" className="asst-icon" onClick={() => setMessages([])} title={t.clear}>
                  <ArrowCounterClockwise size={16} weight="bold" aria-hidden />
                  <span className="sr-only">{t.clear}</span>
                </button>
              ) : null}
              <button
                type="button"
                className="asst-icon"
                onClick={() => {
                  setOpen(false);
                  opener.current?.focus();
                }}
                title={t.close}
              >
                <CloseMark />
                <span className="sr-only">{t.close}</span>
              </button>
            </div>
          </header>

          <div className="asst-log" ref={log} aria-live="polite">
            <div className="asst-msg is-bot">
              <span className="sr-only">{t.bot}: </span>
              <p>{t.greeting}</p>
            </div>

            {messages.length === 0 ? (
              <>
                <div className="asst-suggest">
                  {t.suggestions.map((s) => (
                    <button key={s} type="button" className="asst-chip" onClick={() => void send(s)}>
                      {s}
                    </button>
                  ))}
                </div>
                <div className="asst-guides">
                  <p className="asst-guides-h">{t.guides}</p>
                  <ul>
                    {t.guideList.map((g) => (
                      <li key={g.file}>
                        <a href={`${DOCS}${g.file}`} target="_blank" rel="noreferrer">
                          <FilePdf size={16} weight="duotone" aria-hidden />
                          {g.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            ) : null}

            {messages.map((m, i) => (
              <div key={i} className={`asst-msg ${m.role === "user" ? "is-user" : "is-bot"}${m.failed ? " is-failed" : ""}`}>
                <span className="sr-only">{m.role === "user" ? t.you : t.bot}: </span>
                {m.role === "user" ? <p>{m.text}</p> : <Rich text={m.text} />}
                {m.mode === "guide" && m.sources?.length ? <p className="asst-note">{t.fromGuide}</p> : null}
                {m.sources?.length ? (
                  <p className="asst-src">
                    {t.sources}:{" "}
                    {m.sources.slice(0, 2).map((s, j) => (
                      <a key={j} href={`${DOCS}${s.file}`} target="_blank" rel="noreferrer">
                        {s.guide} › {s.section}
                      </a>
                    ))}
                  </p>
                ) : null}
              </div>
            ))}

            {busy ? (
              <div className="asst-msg is-bot is-thinking" role="status">
                <span className="asst-dots" aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
                <span className="sr-only">{t.thinking}</span>
              </div>
            ) : null}
          </div>

          <form className="asst-form" onSubmit={onSubmit}>
            <label className="sr-only" htmlFor="asst-input">
              {t.placeholder}
            </label>
            <textarea
              id="asst-input"
              ref={input}
              rows={1}
              maxLength={800}
              value={draft}
              placeholder={t.placeholder}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKeyDown}
            />
            <button type="submit" className="asst-send" disabled={!draft.trim() || busy}>
              <PaperPlaneRight size={18} weight="fill" aria-hidden />
              <span className="sr-only">{t.send}</span>
            </button>
          </form>
          <p className="asst-foot">{t.disclaimer}</p>
        </section>
      ) : null}
    </>
  );
}
