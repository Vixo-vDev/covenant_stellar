/**
 * The words on the landing page and around the edges of the app, in English
 * and Spanish. The app's own pages are English for now; this file is where a
 * translation of them would start.
 *
 * Copy rule: say what is true, in the plainest words that are still precise.
 * No superlatives, nothing "seamless", no promise the contract does not keep.
 */

import { useCallback, useEffect, useState } from "react";

export type Lang = "en" | "es";

const KEY = "covenant.lang";

function initial(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "en" || saved === "es") return saved;
  } catch {
    // Storage off: fall through to the browser's language.
  }
  return typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("es") ? "es" : "en";
}

export function useLang(): [Lang, (l: Lang) => void] {
  const [lang, setLangState] = useState<Lang>(initial);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(KEY, l);
    } catch {
      // Not remembered; it still switches.
    }
  }, []);
  return [lang, setLang];
}

/** Text with *one emphasised phrase* in asterisks, rendered in italic serif. */
export type Rich = string;

export interface Receipt {
  hash?: string;
  refused?: boolean;
  what: string;
  note?: string;
}

export interface Copy {
  nav: { home: string; position: string; venues: string; covenant: string; menu: string };
  wallet: { connect: string; connectShort: string; disconnect: string; connected: string };
  ledger: string;
  standing: { title: string; body: (router: string, until: string, left: string) => string; revoke: string };
  hero: { eyebrow: string; line1: string; line2: string; tag: string; lede: string; primary: string; secondary: string; note: string };
  card: {
    live: string;
    at: (ledger: string) => string;
    yieldLabel: string;
    lent: string;
    ceiling: (pct: string) => string;
    verdict: string;
    says: string;
    foot: string;
    real: string;
    drag: string;
    ceilingLabel: string;
    copy: string;
    copied: string;
    errorLabel: string;
    allowed: string;
    allowedSays: string;
    allowedTag: string;
    preview: (p: string) => string;
    reset: string;
    pick: string;
  };
  trust: { text: string; honest?: boolean }[];
  preview: { eyebrow: string; title: Rich; held: string; idle: string; closed: string; chart: string; refused: string; open: string };
  how: { eyebrow: string; title: Rich; steps: { title: string; body: string }[] };
  rules: { eyebrow: string; title: Rich; items: { title: string; says: string }[] };
  vows: {
    withdraw: {
      fn: string;
      title: string;
      sub: string;
      bot: string;
      botFn: string;
      you: string;
      youFn: string;
      gates: string[];
      open: string;
      closed: string;
      sig: string;
      moved: string;
      refused: (gate: string) => string;
      settled: string;
      hint: string;
      closeAll: string;
      openAll: string;
      code: string;
      caveat: string;
    };
    revoke: {
      fn: string;
      title: string;
      sub: string;
      moved: string;
      refused: string;
      revoked: string;
      live: string;
      gone: string;
      action: string;
      again: string;
      note: string;
    };
  };
  proof: { eyebrow: string; title: Rich; receipts: Receipt[]; noHash: string; foot: string; settled: string; stopped: string; prev: string; next: string; spin: string; carousel: string };
  cost: { eyebrow: string; title: Rich; ours: { price: string; label: string }; network: { price: string; label: string }; ticket: string; lines: { label: string; value: string }[]; total: string; totalValue: string; keep: string };
  faq: { eyebrow: string; title: Rich; items: { q: string; a: string }[]; more: string; moreNote: string; code: string; run: string; foot: string };
  finale: { title: Rich; primary: string; secondary: string };
  foot: {
    blurb: string;
    product: string;
    verify: string;
    source: string;
    run: string;
    explorer: string;
    legal: string[];
  };
  connect: { title: string; desc: string; points: string[]; choose: string; later: string; retry: string };
}

const RECEIPT_HASHES = {
  raise: "f1e45600326d47b099c3f0c4542dd7ee038a56e7c1d815a88d3032b095a84a1c",
  blend: "5d561eb9464bf55bc59fd5d61d87270da0b6dce85891bf8316548fde8ea60596",
  cap: "6cfaad5b6aeee66cb0237e0a3a379c9a1896a3735ade35214bd89315a4d41ebb",
  move: "dd25f9c9ebf4ffb71916fbc4d674837e9114c39118033a50174047593b8f5174",
  revoke: "3ec81d0151e5fdae21477bd3b89ece35aa827f4a0019a140d3fb2ca03f60ec1d",
  out: "a871df7adc44f98f3cbdecb0502f14a76db6b596e278fe0f32c8367195c57022",
  keeper: "1b317a3b33bdc31aa3764dab6e63f068938c7c5c707664e2b6cc54c8c910ec35",
};

export const REPO = "https://github.com/Vixo-vDev/covenant_stellar";

const en: Copy = {
  nav: { home: "Overview", position: "Position", venues: "Venues", covenant: "Covenant", menu: "Menu" },
  wallet: { connect: "Connect wallet", connectShort: "Connect", disconnect: "Disconnect", connected: "Connected" },
  ledger: "Ledger",
  standing: {
    title: "A router holds a live permission on this vault.",
    body: (r, until, left) =>
      `${r} may move funds between the venues you allowed until ledger ${until}, about ${left} from now. It cannot withdraw, cannot change a rule, and cannot reach a venue you did not approve.`,
    revoke: "Revoke the router",
  },
  hero: {
    eyebrow: "Live on Stellar testnet",
    line1: "Your money.",
    line2: "Your rules.",
    tag: "The contract enforces them.",
    lede: "A bot moves your money to earn yield. It can't cross a line you drew.",
    primary: "See it refuse",
    secondary: "How it works",
    note: "No wallet needed to look",
  },
  card: {
    live: "Live verdict",
    at: (l) => `ledger ${l}`,
    yieldLabel: "yearly yield on offer",
    lent: "Lent out",
    ceiling: (p) => `your ceiling ${p}`,
    verdict: "Refused",
    says: "You couldn't get out. So the bot can't get in.",
    foot: "Checked before signing · Cost: zero.",
    real: "live Blend pool",
    drag: "drag to adjust",
    ceilingLabel: "Your ceiling",
    copy: "Copy address",
    copied: "Copied",
    errorLabel: "Contract error",
    allowed: "Passes your exit rule",
    allowedSays: "You could still get out, so this rule lets it in.",
    allowedTag: "Exit rule satisfied",
    preview: (p) => `Preview only. Your vault's real ceiling is ${p}.`,
    reset: "Reset",
    pick: "Show venue",
  },
  trust: [
    { text: "Open source" },
    { text: "82 tests · 17 attacks" },
    { text: "Your keys stay yours" },
    { text: "Not audited yet", honest: true },
  ],
  preview: {
    eyebrow: "Right now",
    title: "Live. *Verifiable.*",
    held: "In the vault",
    idle: "Free to withdraw",
    closed: "Venues it refuses",
    chart: "Yield on offer",
    refused: "refused",
    open: "open",
  },
  how: {
    eyebrow: "How it works",
    title: "Three steps. *Zero trust.*",
    steps: [
      { title: "You write the rules", body: "Which pools. How much. When to leave." },
      { title: "You lend a bot a leash", body: "It moves funds. It never holds keys." },
      { title: "The contract says no", body: "Break a rule and nothing moves." },
    ],
  },
  rules: {
    eyebrow: "The rules",
    title: "Six limits. *Two promises.*",
    items: [
      { title: "Only pools you chose", says: "These, and only these." },
      { title: "Never too much in one", says: "Never more than 40% here." },
      { title: "Never where you're stuck", says: "Never above 90% lent out." },
      { title: "No moving for crumbs", says: "Only for 1.5 points or more." },
      { title: "Not too often", says: "Now and then, not every minute." },
      { title: "A leash that expires", says: "Until Friday, then it's over." },
    ],
  },
  vows: {
    withdraw: {
      fn: "Promise one",
      title: "Your withdrawal always works.",
      sub: "Six gates for the bot. One for you.",
      bot: "The bot",
      botFn: "invest()",
      you: "You",
      youFn: "withdraw()",
      gates: ["Your list", "Cap per venue", "Exit ceiling", "Minimum gain", "Cooldown", "Expiry"],
      open: "open",
      closed: "closed",
      sig: "Your signature",
      moved: "Moved",
      refused: (g) => `Stopped · ${g}`,
      settled: "In your wallet",
      hint: "Tap a gate to close it. Your lane doesn't have any.",
      closeAll: "Close every gate",
      openAll: "Open every gate",
      code: "Read withdraw()",
      caveat: "Pulling from a venue still needs the venue to pay out. That's what the exit ceiling is for.",
    },
    revoke: {
      fn: "Promise two",
      title: "Revoking is instant.",
      sub: "The bot's next try already bounces.",
      moved: "moved",
      refused: "refused",
      revoked: "revoke()",
      live: "The bot is working.",
      gone: "The bot is out. Your money stays put.",
      action: "Revoke now",
      again: "Delegate again",
      note: "No waiting period. Nothing to unwind.",
    },
  },
  proof: {
    eyebrow: "Proof",
    title: "No testimonials. *Receipts.*",
    receipts: [
      { refused: true, what: "Bot tried a pool 92% lent out" },
      { hash: RECEIPT_HASHES.blend, what: "200 XLM into a real Blend pool" },
      { hash: RECEIPT_HASHES.cap, what: "Bot invested exactly the 40% cap" },
      { hash: RECEIPT_HASHES.revoke, what: "Owner revoked the bot" },
      { hash: RECEIPT_HASHES.out, what: "Owner withdrew everything" },
    ],
    noHash: "stopped before the ledger",
    settled: "On the ledger",
    stopped: "Stopped",
    prev: "Previous receipt",
    next: "Next receipt",
    spin: "Drag to spin.",
    carousel: "carousel",
    foot: "Refused moves have no hash: they never reach the chain.",
  },
  cost: {
    eyebrow: "Cost",
    title: "*Nothing* from us.",
    ours: { price: "0%", label: "Covenant fee" },
    network: { price: "<$0.01", label: "Stellar network, per move" },
    ticket: "What a move costs you",
    lines: [
      { label: "Covenant fee", value: "$0.00" },
      { label: "Performance fee", value: "$0.00" },
      { label: "Withdrawal fee", value: "$0.00" },
      { label: "Stellar network", value: "<$0.01" },
    ],
    total: "Total",
    totalValue: "<$0.01",
    keep: "You keep every point of yield.",
  },
  faq: {
    eyebrow: "Questions",
    title: "Short *answers*.",
    more: "Still curious?",
    moreNote: "Every answer here can be checked in the code.",
    code: "Read the contract",
    run: "Run it in 10 minutes",
    foot: "MIT · 82 tests · 17 attacks refused",
    items: [
      { q: "Can the bot steal my money?", a: "No. It can only move funds between pools you approved. It can't withdraw." },
      { q: "What if Covenant disappears?", a: "Your withdrawal is a contract call. It works without us." },
      { q: "Why refuse a pool paying 1,400%?", a: "Because it's 99% lent out. You'd get in and couldn't get out." },
      { q: "Is this financial advice?", a: "No. It's experimental testnet software. Not audited." },
    ],
  },
  finale: {
    title: "Let the bot work. *Keep the last word.*",
    primary: "Open the vault",
    secondary: "Read the code",
  },
  foot: {
    blurb: "A vault on Stellar where the limits belong to you and the contract enforces them.",
    product: "Product",
    verify: "Verify it",
    source: "Source code",
    run: "Run it yourself",
    explorer: "The vault on Stellar Expert",
    legal: [
      "**Experimental testnet software. Not audited.** Test funds only, with no monetary value. Not a bank, broker or adviser; not financial advice. Yields come from third-party contracts and can change at any time.",
      "Built for Stellar Hacks: Full Orbit, December 2026. Released under the MIT licence.",
    ],
  },
  connect: {
    title: "Connect a wallet",
    desc: "Only to act. Looking around never needs one.",
    points: [
      "Covenant will never ask for your secret key or recovery phrase. If anything does, close it.",
      "Every action opens your wallet for a signature you can read first.",
      "A move your rules would refuse is stopped before your wallet even opens.",
    ],
    choose: "Choose a wallet",
    later: "Not now",
    retry: "Try again",
  },
};

const es: Copy = {
  nav: { home: "Inicio", position: "Posición", venues: "Venues", covenant: "Reglas", menu: "Menú" },
  wallet: { connect: "Conectar wallet", connectShort: "Conectar", disconnect: "Desconectar", connected: "Conectada" },
  ledger: "Ledger",
  standing: {
    title: "Un router tiene un permiso vigente sobre esta bóveda.",
    body: (r, until, left) =>
      `${r} puede mover fondos entre los venues que permitiste hasta el ledger ${until}, dentro de unos ${left}. No puede retirar, no puede cambiar una regla y no puede llegar a un venue que no aprobaste.`,
    revoke: "Revocar al router",
  },
  hero: {
    eyebrow: "En vivo en testnet de Stellar",
    line1: "Tu dinero.",
    line2: "Tus reglas.",
    tag: "El contrato las hace cumplir.",
    lede: "Un bot mueve tu dinero para que rinda. No puede cruzar ninguna línea que trazaste.",
    primary: "Míralo rechazar",
    secondary: "Cómo funciona",
    note: "Sin wallet para mirar",
  },
  card: {
    live: "Veredicto en vivo",
    at: (l) => `ledger ${l}`,
    yieldLabel: "rendimiento anual ofrecido",
    lent: "Prestado",
    ceiling: (p) => `tu techo ${p}`,
    verdict: "Rechazado",
    says: "De aquí no podrías salir. Así que el bot no entra.",
    foot: "Revisado antes de firmar · Costo: cero.",
    real: "alberca real de Blend",
    drag: "arrastra para ajustar",
    ceilingLabel: "Tu techo",
    copy: "Copiar dirección",
    copied: "Copiada",
    errorLabel: "Error del contrato",
    allowed: "Pasa tu regla de salida",
    allowedSays: "Todavía podrías salir, así que esta regla lo deja entrar.",
    allowedTag: "Regla de salida cumplida",
    preview: (p) => `Solo vista previa. El techo real de tu bóveda es ${p}.`,
    reset: "Restablecer",
    pick: "Ver venue",
  },
  trust: [
    { text: "Código abierto" },
    { text: "82 pruebas · 17 ataques" },
    { text: "Tus llaves son tuyas" },
    { text: "Sin auditar aún", honest: true },
  ],
  preview: {
    eyebrow: "Ahora mismo",
    title: "En vivo. *Verificable.*",
    held: "En la bóveda",
    idle: "Libre para retirar",
    closed: "Venues que rechaza",
    chart: "Rendimiento ofrecido",
    refused: "rechazado",
    open: "abierto",
  },
  how: {
    eyebrow: "Cómo funciona",
    title: "Tres pasos. *Cero confianza.*",
    steps: [
      { title: "Escribes las reglas", body: "Qué albercas. Cuánto. Cuándo salir." },
      { title: "Le das una correa al bot", body: "Mueve fondos. Nunca toca tus llaves." },
      { title: "El contrato dice no", body: "Si rompe una regla, nada se mueve." },
    ],
  },
  rules: {
    eyebrow: "Las reglas",
    title: "Seis límites. *Dos promesas.*",
    items: [
      { title: "Solo las albercas que elegiste", says: "Estas, y nada más." },
      { title: "Nunca demasiado en una", says: "Nunca más del 40% aquí." },
      { title: "Nunca donde no puedas salir", says: "Nunca arriba del 90% prestado." },
      { title: "Nada de moverse por migajas", says: "Solo por 1.5 puntos o más." },
      { title: "No tan seguido", says: "De vez en cuando, no cada minuto." },
      { title: "Un permiso que se acaba", says: "Hasta el viernes, y ya." },
    ],
  },
  vows: {
    withdraw: {
      fn: "Promesa uno",
      title: "Tu retiro siempre funciona.",
      sub: "Seis puertas para el bot. Una para ti.",
      bot: "El bot",
      botFn: "invest()",
      you: "Tú",
      youFn: "withdraw()",
      gates: ["Tu lista", "Tope por venue", "Techo de salida", "Ganancia mínima", "Espera", "Vencimiento"],
      open: "abierta",
      closed: "cerrada",
      sig: "Tu firma",
      moved: "Movió",
      refused: (g) => `Frenado · ${g}`,
      settled: "En tu wallet",
      hint: "Toca una puerta para cerrarla. Tu carril no tiene ninguna.",
      closeAll: "Cerrar todas",
      openAll: "Abrir todas",
      code: "Ver withdraw()",
      caveat: "Sacar de un venue necesita que el venue pague. Para eso existe el techo de salida.",
    },
    revoke: {
      fn: "Promesa dos",
      title: "Revocar es instantáneo.",
      sub: "El siguiente intento del bot ya rebota.",
      moved: "movió",
      refused: "rechazado",
      revoked: "revoke()",
      live: "El bot está trabajando.",
      gone: "El bot está fuera. Tu dinero se queda donde está.",
      action: "Revocar ahora",
      again: "Delegar otra vez",
      note: "Sin periodo de espera. Nada que deshacer.",
    },
  },
  proof: {
    eyebrow: "Pruebas",
    title: "Sin testimonios. *Con recibos.*",
    receipts: [
      { refused: true, what: "El bot intentó una alberca prestada al 92%" },
      { hash: RECEIPT_HASHES.blend, what: "200 XLM a una alberca real de Blend" },
      { hash: RECEIPT_HASHES.cap, what: "El bot invirtió justo el tope de 40%" },
      { hash: RECEIPT_HASHES.revoke, what: "La dueña revocó al bot" },
      { hash: RECEIPT_HASHES.out, what: "La dueña retiró todo" },
    ],
    noHash: "frenado antes del ledger",
    settled: "En el ledger",
    stopped: "Frenado",
    prev: "Recibo anterior",
    next: "Recibo siguiente",
    spin: "Arrastra para girar.",
    carousel: "carrusel",
    foot: "Lo rechazado no tiene hash: nunca llega a la cadena.",
  },
  cost: {
    eyebrow: "Costo",
    title: "*Nada* de nuestra parte.",
    ours: { price: "0%", label: "Comisión de Covenant" },
    network: { price: "<$0.01", label: "Red de Stellar, por movimiento" },
    ticket: "Lo que te cuesta un movimiento",
    lines: [
      { label: "Comisión de Covenant", value: "$0.00" },
      { label: "Comisión por rendimiento", value: "$0.00" },
      { label: "Comisión por retiro", value: "$0.00" },
      { label: "Red de Stellar", value: "<$0.01" },
    ],
    total: "Total",
    totalValue: "<$0.01",
    keep: "Te quedas con cada punto de rendimiento.",
  },
  faq: {
    eyebrow: "Preguntas",
    title: "Respuestas *cortas*.",
    more: "¿Te quedó duda?",
    moreNote: "Cada respuesta se puede comprobar en el código.",
    code: "Leer el contrato",
    run: "Córrelo en 10 minutos",
    foot: "MIT · 82 pruebas · 17 ataques rechazados",
    items: [
      { q: "¿El bot puede robarme?", a: "No. Solo mueve fondos entre albercas que aprobaste. No puede retirar." },
      { q: "¿Y si Covenant desaparece?", a: "Tu retiro es una llamada al contrato. Funciona sin nosotros." },
      { q: "¿Por qué rechaza una alberca que paga 1,400%?", a: "Porque tiene prestado el 99%. Entrarías y no podrías salir." },
      { q: "¿Es asesoría financiera?", a: "No. Es software experimental en testnet. Sin auditar." },
    ],
  },
  finale: {
    title: "Deja trabajar al bot. *Tú tienes la última palabra.*",
    primary: "Abrir la bóveda",
    secondary: "Ver el código",
  },
  foot: {
    blurb: "Una bóveda en Stellar donde los límites son tuyos y los hace cumplir el contrato.",
    product: "Producto",
    verify: "Verifícalo",
    source: "Código fuente",
    run: "Córrelo tú",
    explorer: "La bóveda en Stellar Expert",
    legal: [
      "**Software experimental en testnet. Sin auditar.** Solo fondos de prueba, sin valor monetario. No es banco, casa de bolsa ni asesor; no es asesoría financiera. Los rendimientos vienen de contratos de terceros y pueden cambiar en cualquier momento.",
      "Hecho para Stellar Hacks: Full Orbit, diciembre de 2026. Publicado bajo licencia MIT.",
    ],
  },
  connect: {
    title: "Conectar una wallet",
    desc: "Solo para actuar. Mirar nunca la necesita.",
    points: [
      "Covenant nunca te va a pedir tu llave secreta ni tu frase de recuperación. Si algo te la pide, ciérralo.",
      "Cada acción abre tu wallet para que firmes algo que puedes leer antes.",
      "Un movimiento que tus reglas rechazarían se frena antes de que tu wallet se abra.",
    ],
    choose: "Elegir wallet",
    later: "Ahora no",
    retry: "Intentar de nuevo",
  },
};

export const COPY: Record<Lang, Copy> = { en, es };
