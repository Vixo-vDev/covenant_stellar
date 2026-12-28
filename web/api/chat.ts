/**
 * POST /api/chat — the site's assistant, as a Vercel function.
 *
 * Body: { question: string, history?: { role: "user" | "assistant", text: string }[], lang?: "es" | "en" }
 * `lang` is the page's language, used only when the question itself does not show one.
 * Reply: { answer, sources, mode }
 *
 * The Gemini key comes from the GEMINI_API_KEY environment variable, set in the
 * Vercel project; it is never sent to the browser. GEMINI_MODEL is optional.
 */

import { HISTORY, MAX_QUESTION, answer, type Turn } from "../src/lib/kb/assistant.js";

// A small, per-instance limit so one visitor cannot spend the free quota for
// everyone. Instances are short-lived, so this is a brake, not a wall.
const WINDOW_MS = 10 * 60_000;
const PER_WINDOW = 30;
const seen = new Map<string, number[]>();

function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (seen.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  seen.set(ip, recent);
  if (seen.size > 5_000) seen.clear();
  return recent.length > PER_WINDOW;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

export async function POST(request: Request): Promise<Response> {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (limited(ip)) return json({ error: "too_many" }, 429);

  let payload: { question?: unknown; history?: unknown; lang?: unknown };
  try {
    payload = await request.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  const question = typeof payload.question === "string" ? payload.question.trim() : "";
  if (!question || question.length > MAX_QUESTION * 2) return json({ error: "bad_request" }, 400);

  const history: Turn[] = Array.isArray(payload.history)
    ? payload.history
        .filter(
          (t): t is Turn =>
            !!t &&
            typeof t === "object" &&
            ((t as Turn).role === "user" || (t as Turn).role === "assistant") &&
            typeof (t as Turn).text === "string",
        )
        .slice(-HISTORY)
    : [];

  const reply = await answer(question, history, {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL,
    lang: payload.lang === "en" ? "en" : "es",
  });
  return json(reply);
}
