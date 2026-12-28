/**
 * Finds the passages of the user guides that answer a question.
 *
 * BM25 over each passage's title, keywords and text. The guides exist in
 * Spanish and in English; a question is searched in the guides of its own
 * language (see `languageOf`), so the answer quotes the matching PDF.
 */

export type Lang = "es" | "en";

export interface Passage {
  id: string;
  lang: Lang;
  guide: string;
  file: string;
  section: string;
  keywords: string;
  text: string;
}

export interface Hit {
  passage: Passage;
  score: number;
}

const STOP = new Set(
  (
    "a al algo como con cual cuando de del donde el ella en era es esa ese eso esta este esto hay la las le les lo los mas me mi mis muy no o para pero por que se si sin sobre su sus te tiene tu tus un una uno unos y ya yo usted puedo puede hacer hago como cual qué cómo " +
    "a an and are as at be by can do does for from how i if in is it its me my of on or so that the this to was what when where which who why will with you your about there"
  ).split(" "),
);

/** Lower case, no accents, no punctuation, light stemming, no stop words. */
export function terms(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ñ\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map(stem);
}

function stem(w: string): string {
  if (w.length > 5 && w.endsWith("es")) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s")) return w.slice(0, -1);
  return w;
}

export interface Index {
  passages: Passage[];
  docs: string[][];
  df: Map<string, number>;
  avgLen: number;
}

const ES_WORDS = new Set(
  "que qué como cómo cual cuál cuando cuándo donde dónde por para porque el la los las un una de del mi mis tu es son está estoy puedo puede tengo hago hacer quiero necesito con sin se y o pero si sí no también hola gracias billetera cartera bóveda boveda regla reglas retirar depositar".split(" "),
);
const EN_WORDS = new Set(
  "what how why when where which who is are am do does did can could should would will the a an of to in on for with my your i you it this that and or but if not also hello hi thanks please vault rule rules withdraw deposit get make".split(" "),
);

/**
 * The language a message is written in, from accents and common words. Short
 * or neutral messages ("ok", "Varial") fall back to the earlier messages, then
 * to the page's language.
 */
export function languageOf(text: string, earlier: string[] = [], fallback: Lang = "es"): Lang {
  const score = (t: string) => {
    const lower = t.toLowerCase();
    let es = /[ñ¿¡áéíóú]/.test(lower) ? 2 : 0;
    let en = 0;
    for (const w of lower.split(/[^a-zñáéíóúü]+/)) {
      if (ES_WORDS.has(w)) es += 1;
      if (EN_WORDS.has(w)) en += 1;
    }
    return es - en;
  };
  const now = score(text);
  if (now > 0) return "es";
  if (now < 0) return "en";
  for (const t of [...earlier].reverse()) {
    const s = score(t);
    if (s > 0) return "es";
    if (s < 0) return "en";
  }
  return fallback;
}

export function buildIndex(passages: Passage[]): Index {
  // Title and keywords count twice: they say what the passage is about.
  const docs = passages.map((p) =>
    terms(`${p.section} ${p.section} ${p.keywords} ${p.keywords} ${p.guide} ${p.text}`),
  );
  const df = new Map<string, number>();
  for (const d of docs) for (const t of new Set(d)) df.set(t, (df.get(t) ?? 0) + 1);
  const avgLen = docs.reduce((s, d) => s + d.length, 0) / Math.max(1, docs.length);
  return { passages, docs, df, avgLen };
}

function bm25(index: Index, query: string[]): number[] {
  const k1 = 1.4;
  const b = 0.75;
  const n = index.docs.length;
  return index.docs.map((doc) => {
    const tf = new Map<string, number>();
    for (const t of doc) tf.set(t, (tf.get(t) ?? 0) + 1);
    let score = 0;
    for (const q of new Set(query)) {
      const f = tf.get(q);
      if (!f) continue;
      const df = index.df.get(q) ?? 0;
      const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * doc.length) / index.avgLen)));
    }
    return score;
  });
}

/**
 * The best passages for a question. Earlier questions in the conversation count
 * at half weight, so a follow-up such as "and how do I do that?" still finds the
 * passage the conversation is about.
 */
export function search(index: Index, question: string, earlier: string[] = [], k = 4, lang?: Lang): Hit[] {
  const now = bm25(index, terms(question));
  const before = earlier.length ? bm25(index, terms(earlier.slice(-2).join(" "))) : null;
  return index.passages
    .map((passage, i) => ({ passage, score: (now[i] ?? 0) + 0.5 * (before?.[i] ?? 0) }))
    .filter((h) => h.score > 0 && (!lang || h.passage.lang === lang))
    .sort((x, y) => y.score - x.score)
    .slice(0, k);
}
