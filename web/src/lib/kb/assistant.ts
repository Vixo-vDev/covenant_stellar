/**
 * The assistant: retrieval over the user guides, then an answer from Gemini
 * grounded in what was found. Runs on the server (api/chat.ts); the API key
 * never reaches the browser.
 *
 * Without a key, or when every model refuses (the free tier's daily quota, say),
 * it still answers: with the passage that best matches, quoted from the guides.
 */

import { PASSAGES } from "./passages.js";
import { buildIndex, languageOf, search, type Hit, type Lang } from "./search.js";

export interface Turn {
  role: "user" | "assistant";
  text: string;
}

export interface Source {
  guide: string;
  section: string;
  file: string;
}

export interface Reply {
  answer: string;
  sources: Source[];
  /** The language the question was read in; the sources are that language's PDFs. */
  lang: Lang;
  /** "ai" when a model wrote the answer, "guide" when it is a quote from the guides. */
  mode: "ai" | "guide";
}

/** How many earlier messages travel with each question. */
export const HISTORY = 10;
export const MAX_QUESTION = 800;
const MAX_TURN = 1_500;

/** Free-tier models, tried in order; GEMINI_MODEL, when set, goes first. */
const MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash"];

const index = buildIndex(PASSAGES);

const SYSTEM = `You are the assistant on the Covenant website. Covenant is a vault on the Stellar test network: the owner sets rules for their money, a bot (the "router") moves the money to earn yield, and a smart contract refuses any move that breaks a rule.

Your audience is people who are new to Stellar and to this kind of product. Be friendly, formal, professional and direct. Avoid technical jargon; when a technical word is unavoidable, explain it in plain words.

Rules:
- Answer ONLY from the passages of the Covenant guides given with each question and from the conversation so far. If the guides do not cover it, say so plainly and suggest what the guides do cover.
- Always answer in the language of the user's latest message.
- Keep answers short: a few sentences, or numbered steps when the user asks how to do something.
- Use the conversation history to understand follow-up questions such as "and then?" or "what about the other one?".
- Never ask for, and tell users never to share, a secret key or recovery phrase.
- Do not give financial or investment advice. Covenant runs on a test network with test money and has not been audited.
- Do not invent buttons, numbers, addresses or features that are not in the passages.`;

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function sourcesOf(hits: Hit[]): Source[] {
  const seen = new Set<string>();
  const out: Source[] = [];
  for (const { passage } of hits) {
    const key = `${passage.file}#${passage.section}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ guide: passage.guide, section: passage.section, file: passage.file });
  }
  return out;
}

/** What the model sees for the latest question: the passages, then the question. */
export function groundedQuestion(question: string, hits: Hit[]): string {
  // The passages are in the user's language already; the model replies in it.
  const context = hits.length
    ? hits.map((h, i) => `[${i + 1}] ${h.passage.guide} › ${h.passage.section}\n${h.passage.text}`).join("\n\n")
    : "(No passage of the guides matches this question.)";
  return `Passages from the Covenant guides:\n\n${context}\n\nUser's question:\n${question}`;
}

/** The answer when no model can write one: the best passage, quoted. */
export function guideAnswer(hits: Hit[], lang: Lang): Reply {
  const spanish = lang === "es";
  const best = hits[0]?.passage;
  if (!best) {
    return {
      answer: spanish
        ? "No encontré eso en las guías de Covenant. Puedo ayudarle con qué es Covenant, cómo crear y conectar su wallet, cómo usar la demo y las preguntas frecuentes."
        : "I could not find that in the Covenant guides. I can help with what Covenant is, how to create and connect a wallet, how to use the demo, and common questions.",
      sources: [],
      lang,
      mode: "guide",
    };
  }
  const lead = spanish ? `Esto dice la guía "${best.guide}":` : `Here is what the guide "${best.guide}" says:`;
  return { answer: `${lead}\n\n${best.text}`, sources: sourcesOf(hits.slice(0, 1)), lang, mode: "guide" };
}

type Fetch = typeof fetch;

/** One question, with the conversation so far, answered from the guides. */
export async function answer(
  question: string,
  history: Turn[],
  opts: { apiKey?: string; model?: string; fetchImpl?: Fetch; lang?: Lang } = {},
): Promise<Reply> {
  const q = clip(question.trim(), MAX_QUESTION);
  const past = history.slice(-HISTORY).map((t) => ({ ...t, text: clip(t.text, MAX_TURN) }));
  const asked = past.filter((t) => t.role === "user").map((t) => t.text);
  // The guides of the language the user writes in; the page's language decides
  // only when the message itself does not tell.
  const lang = languageOf(q, asked, opts.lang ?? "es");
  const hits = search(index, q, asked, 4, lang);
  if (!opts.apiKey) return guideAnswer(hits, lang);

  const contents = [
    ...past.map((t) => ({ role: t.role === "user" ? "user" : "model", parts: [{ text: t.text }] })),
    { role: "user", parts: [{ text: groundedQuestion(q, hits) }] },
  ];
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents,
    generationConfig: { temperature: 0.3, maxOutputTokens: 700 },
  });
  const doFetch = opts.fetchImpl ?? fetch;
  const models = [...new Set([opts.model, ...MODELS].filter((m): m is string => !!m))];

  for (const model of models) {
    try {
      const res = await doFetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": opts.apiKey }, body },
      );
      if (!res.ok) continue; // unknown model, quota, or a passing outage: try the next one
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
      if (text) return { answer: text, sources: sourcesOf(hits), lang, mode: "ai" };
    } catch {
      // network trouble: try the next model, then fall back to the guides
    }
  }
  return guideAnswer(hits, lang);
}
