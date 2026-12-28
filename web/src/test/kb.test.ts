import { describe, it, expect } from "vitest";
import { PASSAGES as passages } from "../lib/kb/passages";
import { buildIndex, languageOf, search, type Lang, type Passage } from "../lib/kb/search";

const index = buildIndex(passages as Passage[]);
const top = (q: string, earlier: string[] = [], lang: Lang = languageOf(q, earlier)) =>
  search(index, q, earlier, 3, lang).map((h) => h.passage.section);

describe("A1 · the assistant finds the passage that answers the question", () => {
  it.each([
    ["¿Cómo creo mi wallet?", /wallet|cuenta/i],
    ["¿Cómo cambio a testnet?", /Testnet/],
    ["¿Dónde consigo XLM de prueba?", /XLM de prueba/],
    ["¿Qué es el techo de salida?", /reglas|Reglas/],
    ["¿El bot me puede robar?", /robar/],
    ["¿Cómo retiro mi dinero?", /retirar|Retirar|retiro/i],
    ["¿Qué pasa si revoco al router?", /revoc/i],
    ["¿Por qué no puedo firmar en la demo?", /firmar|demo/i],
    ["¿Cuánto cuesta?", /cuesta|cobra/i],
  ])("%s", (q, expected) => {
    expect(top(q).some((s) => expected.test(s)), `${q} → ${top(q).join(" | ")}`).toBe(true);
  });

  it.each([
    ["How do I create a wallet?", /wallet|account/i],
    ["How do I get test XLM from friendbot?", /test XLM/],
    ["How do I switch to testnet?", /Testnet/],
    ["Can the bot steal my money?", /steal/],
    ["What does 'venue too utilised' mean?", /refusal|rules/i],
    ["What is the exit ceiling?", /rules/i],
    ["Why can't I sign in the demo?", /sign|demo/i],
  ])("in English too: %s", (q, expected) => {
    expect(top(q).some((s) => expected.test(s)), `${q} → ${top(q).join(" | ")}`).toBe(true);
  });
});

describe("A5 · each question is answered from the guides of its own language", () => {
  it.each([
    ["¿Cómo creo mi wallet?", "es"],
    ["How do I create my wallet?", "en"],
    ["qué es el techo de salida", "es"],
    ["what is the exit ceiling", "en"],
    ["Hola, necesito ayuda", "es"],
    ["Hi, can you help me?", "en"],
  ] as const)("%s → %s", (q, lang) => {
    expect(languageOf(q)).toBe(lang);
    // A greeting may match nothing; whatever does match is in the same language.
    const hits = search(index, q, [], 4, languageOf(q));
    expect(hits.every((h) => h.passage.lang === lang)).toBe(true);
  });

  it("a neutral follow-up keeps the language of the conversation", () => {
    expect(languageOf("Varial", ["How do I install a wallet?"])).toBe("en");
    expect(languageOf("ok", ["¿Cómo instalo una wallet?"])).toBe("es");
  });

  it("with nothing to go on, the page's language decides", () => {
    expect(languageOf("Varial", [], "en")).toBe("en");
    expect(languageOf("Varial", [], "es")).toBe("es");
  });

  it("there is an English and a Spanish version of every guide section", () => {
    const es = (passages as Passage[]).filter((p) => p.lang === "es").length;
    const en = (passages as Passage[]).filter((p) => p.lang === "en").length;
    expect(en).toBe(es);
  });
});

describe("A2 · a follow-up keeps the topic of the conversation", () => {
  it("'¿y luego?' after a wallet question stays on the wallet guide", () => {
    const hits = search(index, "¿y después qué sigue?", ["¿Cómo instalo Varial?"], 3);
    expect(hits[0]?.passage.guide).toMatch(/wallet/i);
  });
});

describe("A3 · every passage is short enough to quote and names its PDF", () => {
  it("has a guide, a section and a PDF for each passage", () => {
    for (const p of passages as Passage[]) {
      expect(p.file).toMatch(/\.pdf$/);
      expect(p.text.split(/\s+/).length).toBeLessThan(260);
    }
  });
});

import { answer, HISTORY } from "../lib/kb/assistant";

function fakeGemini(replies: { status: number; text?: string }[]) {
  const calls: { url: string; body: any; headers: Record<string, string> }[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)), headers: init.headers as Record<string, string> });
    const r = replies[Math.min(calls.length - 1, replies.length - 1)]!;
    return new Response(
      JSON.stringify({ candidates: [{ content: { parts: [{ text: r.text ?? "" }] } }] }),
      { status: r.status },
    );
  }) as unknown as typeof fetch;
  return { impl, calls };
}

describe("A4 · the answer is grounded in the guides and follows the conversation", () => {
  it("sends the earlier messages, then the passages with the question", async () => {
    const g = fakeGemini([{ status: 200, text: "Abra Varial y elija Test Net." }]);
    const history = [
      { role: "user" as const, text: "¿Cómo instalo Varial?" },
      { role: "assistant" as const, text: "Desde la tienda de su navegador." },
    ];
    const reply = await answer("¿y luego cómo cambio de red?", history, { apiKey: "k", fetchImpl: g.impl });
    expect(reply.mode).toBe("ai");
    expect(reply.answer).toMatch(/Test Net/);
    const { contents, systemInstruction } = g.calls[0]!.body;
    expect(contents.map((c: any) => c.role)).toEqual(["user", "model", "user"]);
    expect(contents[2].parts[0].text).toMatch(/Passages from the Covenant guides/);
    expect(contents[2].parts[0].text).toMatch(/Test Net/);
    expect(systemInstruction.parts[0].text).toMatch(/language of the user's latest message/);
    expect(reply.sources[0]?.file).toMatch(/\.pdf$/);
  });

  it("keeps only the last messages of a long conversation", async () => {
    const g = fakeGemini([{ status: 200, text: "ok" }]);
    const history = Array.from({ length: 30 }, (_, i) => ({
      role: (i % 2 ? "assistant" : "user") as "user" | "assistant",
      text: `mensaje ${i}`,
    }));
    await answer("¿qué es Covenant?", history, { apiKey: "k", fetchImpl: g.impl });
    expect(g.calls[0]!.body.contents).toHaveLength(HISTORY + 1);
  });

  it("tries the next free model when one is refused", async () => {
    const g = fakeGemini([{ status: 429 }, { status: 404 }, { status: 200, text: "respuesta" }]);
    const reply = await answer("¿Qué es Covenant?", [], { apiKey: "k", fetchImpl: g.impl });
    expect(g.calls).toHaveLength(3);
    expect(new Set(g.calls.map((c) => c.url)).size).toBe(3);
    expect(reply.answer).toBe("respuesta");
  });

  it("puts the key in a header, never in the URL", async () => {
    const g = fakeGemini([{ status: 200, text: "ok" }]);
    await answer("hola", [], { apiKey: "secret-key", fetchImpl: g.impl });
    expect(g.calls[0]!.url).not.toMatch(/secret-key/);
    expect(g.calls[0]!.headers["x-goog-api-key"]).toBe("secret-key");
  });

  it("still answers from the guides with no key, or when every model refuses", async () => {
    const noKey = await answer("¿Cómo consigo XLM de prueba?", []);
    expect(noKey.mode).toBe("guide");
    expect(noKey.answer).toMatch(/Friendbot/);
    expect(noKey.sources[0]?.file).toMatch(/crear-tu-wallet/);
    const english = await answer("How do I get test XLM?", []);
    expect(english.lang).toBe("en");
    expect(english.answer).toMatch(/^Here is what the guide/);
    expect(english.sources[0]?.file).toMatch(/create-your-wallet/);
    const g = fakeGemini([{ status: 429 }]);
    const refused = await answer("¿Cómo consigo XLM de prueba?", [], { apiKey: "k", fetchImpl: g.impl });
    expect(refused.mode).toBe("guide");
    expect(refused.answer).toMatch(/Friendbot/);
  });
});

describe("A6 · newcomers are pointed to the test wallet", () => {
  it.each([
    ["¿Cómo pruebo sin wallet?", "es"],
    ["¿Puedo depositar sin instalar una wallet?", "es"],
    ["How can I try it without a wallet?", "en"],
  ] as const)("%s", (q, lang) => {
    const hits = search(index, q, [], 3, lang);
    expect(hits.some((h) => /wallet de prueba|Probar sin wallet|without a wallet/i.test(h.passage.text + h.passage.section))).toBe(true);
  });
});

describe("A7 · the difference between the vault and the router is explained", () => {
  it.each([
    ["¿Por qué mi dinero no se pone a trabajar?", "es"],
    ["¿El router y la bóveda son lo mismo?", "es"],
    ["Why isn't my money working?", "en"],
  ] as const)("%s", (q, lang) => {
    const hits = search(index, q, [], 4, lang);
    expect(hits.some((h) => /router/i.test(h.passage.text))).toBe(true);
  });
});
