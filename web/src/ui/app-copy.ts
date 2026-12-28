/**
 * Words inside the app (position, venues, rules, modals), in English and
 * Spanish. Short on purpose: a label, a number, one line at most.
 */

import { createContext, useContext } from "react";
import type { Lang } from "./i18n";
import type { RuleId } from "./rules";

export interface AppCopy {
  common: {
    close: string;
    cancel: string;
    done: string;
    open: string;
    refused: string;
    asking: string;
    live: string;
    test: string;
    offList: string;
    ofVault: string;
    xlm: string;
    ledger: string;
    tryAgain: string;
    readFailed: string;
    reading: string;
    skip: string;
  };
  rule: Record<RuleId, string>;
  /** One short line per refusal, for a card. */
  why: {
    allowlist: string;
    utilisation: (util: string, ceiling: string) => string;
    concentration: (room: string) => string;
    full: string;
    gain: (got: string, need: string) => string;
    cooldown: (wait: string) => string;
    idle: string;
    errors: Record<string, string>;
  };
  tx: {
    simulated: string;
    simulatedLong: string;
    checked: string;
    checkedNote: string;
    refusedNote: (name: string) => string;
    signed: string;
    signedNote: string;
    settled: string;
    settledNote: string;
    notSent: string;
    tx: string;
  };
  position: {
    eyebrow: string;
    total: string;
    deposit: string;
    withdraw: string;
    idle: string;
    working: string;
    cap: string;
    where: string;
    idleSlice: string;
    nothing: string;
    nothingCta: string;
    promise1: string;
    promise2: string;
    tabs: { holdings: string; activity: string };
    details: { contract: string; owner: string; asset: string; router: string; none: string; until: (l: string) => string };
    activity: { empty: string; simulated: string; signed: string; showSims: (n: number) => string; hideSims: string; wouldAllow: (a: string, v: string) => string; wouldRefuse: (a: string, v: string) => string; emptySigned: string };
    yieldShort: string;
    utilShort: string;
    move: {
      depositTitle: string;
      withdrawTitle: string;
      depositNote: string;
      withdrawNote: string;
      amount: string;
      available: (total: string) => string;
      quick: { quarter: string; half: string; idle: string; all: string };
      always: string;
      errEmpty: string;
      errFormat: string;
      errNumber: string;
      done: (a: string) => string;
      errZero: string;
      errOver: (total: string) => string;
      deposited: (a: string) => string;
      withdrew: (a: string) => string;
    };
  };
  venues: {
    title: string;
    closed: (n: number, total: number) => string;
    probe: string;
    probeGo: string;
    probeIdle: string;
    probeErr: string;
    overIdle: (idle: string) => string;
    search: string;
    filter: { all: string; open: string; refused: string };
    sort: { label: string; apy: string; util: string; held: string; name: string };
    yield: string;
    util: string;
    ceiling: (p: string) => string;
    held: string;
    empty: string;
    clear: string;
    allOk: string;
    sheet: {
      putting: (a: string) => string;
      chainSaid: string;
      yes: string;
      no: string;
      roomLeft: string;
      noRoom: string;
      from: (name: string) => string;
      gains: (p: string) => string;
      loses: (p: string) => string;
      moveIn: string;
      checks: {
        allowYes: string;
        allowNo: string;
        exitYes: (u: string, c: string) => string;
        exitNo: (u: string, c: string) => string;
        cap: (after: string, cap: string) => string;
        coolYes: string;
        coolNo: (wait: string) => string;
        expYes: (l: string) => string;
        expNo: string;
        expNone: string;
      };
    };
  };
  rules: {
    title: string;
    sub: string;
    allow: string;
    allowValue: (n: number) => string;
    joining: string;
    leaving: string;
    cap: string;
    exit: string;
    gain: string;
    gainUnit: string;
    gap: string;
    gapUnit: (d: string) => string;
    expiry: string;
    expiryIn: (d: string) => string;
    expired: string;
    noRouter: string;
    editLimits: string;
    editVenues: string;
    router: string;
    routerNone: string;
    changeRouter: string;
    delegate: string;
    lastMove: string;
    never: string;
    ago: (n: number) => string;
    limitsModal: string;
    venuesModal: string;
    routerModal: string;
    fields: {
      cap: string;
      capHint: (x: string) => string;
      exit: string;
      exitHint: string;
      gain: string;
      gainHint: string;
      gap: string;
      gapHint: (d: string) => string;
      router: string;
      routerHint: string;
      expiry: string;
    };
    errs: {
      cap: string;
      capZero: string;
      capMax: string;
      exit: string;
      exitMax: string;
      gain: string;
      gap: string;
      router: string;
      routerFormat: string;
    };
    presets: { hour: string; day: string; week: string };
    review: string;
    reviewN: (n: number) => string;
    nothingToChange: string;
    reviewNote: string;
    looser: string;
    tighter: string;
    loosen: string;
    sign: string;
    next: string;
    save: string;
    holds: (a: string) => string;
    orphan: (names: string) => string;
    selected: (n: number) => string;
    labels: { cap: string; exit: string; gain: string; gap: string; venues: string };
    loosenItem: { cap: string; exit: string; gain: string; gap: string };
    field: {
      eyebrow: string;
      title: string;
      x: string;
      y: string;
      zone: string;
      ceiling: (p: string) => string;
      open: (n: number, total: number) => string;
      legendOpen: string;
      legendRefused: string;
      legendOff: string;
      holds: (name: string, amount: string) => string;
      added: (name: string) => string;
      removed: (name: string) => string;
      unsigned: (n: number) => string;
      undo: string;
      review: string;
      slider: string;
      dotOn: string;
      dotOff: string;
      back: string;
      hint: string;
    };
  };
  revoke: {
    button: string;
    title: (r: string) => string;
    body: string;
    confirm: string;
  };
  standing: { short: (r: string, left: string) => string };
  wallet: { needed: string; noAnswer: string; noWallet: string };
  tryIt: {
    button: string;
    or: string;
    pitch: string;
    title: string;
    desc: string;
    steps: { key: string; fund: string; vault: string; router: string };
    asBot: (amount: string) => string;
    asBotNote: string;
    asBotDone: (amount: string) => string;
    asBotRefused: string;
    venueRefused: string;
    addRouter: string;
    noRouter: string;
    routerFailed: string;
    keyNote: string;
    failFund: string;
    failVault: string;
    retry: string;
    sim: string;
    cancel: string;
    sandboxBar: (owner: string) => string;
    sandboxSub: string;
    yourVault: string;
    simBar: string;
    simSub: string;
    leave: string;
  };
  assistant: {
    open: string;
    title: string;
    sub: string;
    greeting: string;
    placeholder: string;
    send: string;
    close: string;
    clear: string;
    thinking: string;
    suggestions: string[];
    sources: string;
    guides: string;
    guideList: { title: string; file: string }[];
    fromGuide: string;
    error: string;
    tooMany: string;
    disclaimer: string;
    you: string;
    bot: string;
  };
}

const en: AppCopy = {
  common: {
    close: "Close",
    cancel: "Cancel",
    done: "Done",
    open: "Open",
    refused: "Refused",
    asking: "Asking the chain",
    live: "Live pool",
    test: "Test",
    offList: "Not allowed",
    ofVault: "of the vault",
    xlm: "XLM",
    ledger: "Ledger",
    tryAgain: "Try again",
    readFailed: "Couldn't read the vault just now.",
    reading: "Reading the vault",
    skip: "Skip to content",
  },
  rule: {
    allowlist: "Allowlist",
    concentration: "Cap per venue",
    utilisation: "Exit rule",
    gain: "Minimum gain",
    cooldown: "Cooldown",
    expiry: "Expiry",
  },
  why: {
    allowlist: "Not on your list.",
    utilisation: (u, c) => `${u} lent out. Your ceiling is ${c}.`,
    concentration: (r) => `Only ${r} XLM of room left.`,
    full: "Already at your cap.",
    gain: (g, n) => `Gains ${g}. You need ${n}.`,
    cooldown: (w) => `Wait ${w}.`,
    idle: "More than the vault holds free.",
    errors: {
      InsufficientIdle: "More than the vault holds free.",
      InsufficientPosition: "That venue doesn't hold that much.",
      SameVenue: "Same venue on both ends.",
      AmountNotPositive: "The amount has to be above zero.",
      NoDelegation: "No router is set.",
      DelegationExpired: "The router's term has ended.",
      NotRouter: "Only the router can move funds.",
      NotOwner: "Only the owner can do this.",
      BadRules: "Those limits don't fit together, or a venue is listed twice.",
      VenueHasFunds: "That venue still holds money. Move it out before taking it off the list.",
      VenueNotAllowed: "That venue is not on your list.",
      ConcentrationExceeded: "That would put more than your cap into one venue.",
      GainTooSmall: "The move does not earn enough to be worth making.",
      VenueTooUtilised: "That venue is lent out past your exit ceiling.",
      CooldownActive: "A move was made too recently; your gap between moves still runs.",
    },
  },
  tx: {
    simulated: "preview · not on the network",
    simulatedLong: "Simulated in this preview. Nothing was sent to the network, so there is no transaction to open.",
    checked: "Checked against your rules",
    checkedNote: "Run on the network first.",
    refusedNote: (n) => `${n} Nothing signed.`,
    signed: "Signed in your wallet",
    signedNote: "Your keys stay there.",
    settled: "Settled on the ledger",
    settledNote: "About 5 seconds.",
    notSent: "Not sent. Check your wallet.",
    tx: "Transaction",
  },
  position: {
    eyebrow: "Your vault",
    total: "Total",
    deposit: "Deposit",
    withdraw: "Withdraw",
    idle: "Free",
    working: "Working",
    cap: "Cap per venue",
    where: "Where it is",
    idleSlice: "Free in the vault",
    nothing: "Nothing is working yet.",
    nothingCta: "See venues",
    promise1: "Withdrawal always works",
    promise2: "Revoke is instant",
    tabs: { holdings: "Holdings", activity: "Activity" },
    details: {
      contract: "Contract",
      owner: "Owner",
      asset: "Asset",
      router: "Router",
      none: "None",
      until: (l) => `until ledger ${l}`,
    },
    activity: { empty: "Nothing yet. Open Venues and every check lands here.", simulated: "Simulated", signed: "Signed", showSims: (n) => `Show ${n} simulated checks`, hideSims: "Hide simulated checks", wouldAllow: (a, v) => `Would allow ${a} XLM into ${v}`, wouldRefuse: (a, v) => `Would refuse ${a} XLM into ${v}`, emptySigned: "No signed moves yet. Deposits, withdrawals and rule changes appear here." },
    yieldShort: "yield",
    utilShort: "lent",
    move: {
      depositTitle: "Deposit XLM",
      withdrawTitle: "Withdraw XLM",
      depositNote: "Lands free. The bot only moves it within your rules.",
      withdrawNote: "Free funds first, then venues unwind.",
      amount: "Amount",
      available: (t) => `Up to ${t} XLM`,
      quick: { quarter: "25%", half: "50%", idle: "Free only", all: "All" },
      always: "No rule can block a withdrawal.",
      errEmpty: "Enter an amount, like 100",
      errFormat: "Up to 7 decimals",
      errNumber: "Enter a number, like 100",
      done: (a) => `${a} XLM, settled.`,
      errZero: "Must be above zero",
      errOver: (t) => `The vault holds ${t} XLM`,
      deposited: (a) => `Deposited ${a} XLM`,
      withdrew: (a) => `Withdrew ${a} XLM`,
    },
  },
  venues: {
    title: "Venues",
    closed: (n, t) => `${n} of ${t} closed to you right now.`,
    probe: "Test with",
    probeGo: "Ask",
    probeIdle: "All free",
    probeErr: "Enter an amount above zero",
    overIdle: (i) => `More than the ${i} XLM free, so every venue gives the same answer.`,
    search: "Search",
    filter: { all: "All", open: "Open", refused: "Refused" },
    sort: { label: "Sort", apy: "Yield", util: "Lent out", held: "In vault", name: "Name" },
    yield: "Yield",
    util: "Lent out",
    ceiling: (p) => `ceiling ${p}`,
    held: "In vault",
    empty: "No venue matches.",
    clear: "Clear",
    allOk: "Every rule passes.",
    sheet: {
      putting: (a) => `Putting ${a} XLM in`,
      chainSaid: "The chain says",
      yes: "Yes",
      no: "No",
      roomLeft: "Room under cap",
      noRoom: "None",
      from: (n) => `From ${n}`,
      gains: (p) => `Gains ${p}`,
      loses: (p) => `Loses ${p}`,
      moveIn: "Moving money here",
      checks: {
        allowYes: "On your list.",
        allowNo: "Not on your list.",
        exitYes: (u, c) => `${u} lent out, under ${c}.`,
        exitNo: (u, c) => `${u} lent out, over ${c}.`,
        cap: (a, c) => `Would hold ${a} of ${c} XLM allowed.`,
        coolYes: "No wait.",
        coolNo: (w) => `Wait ${w}.`,
        expYes: (l) => `Router valid to ledger ${l}.`,
        expNo: "Router permission expired.",
        expNone: "No router.",
      },
    },
  },
  rules: {
    title: "Your rules",
    sub: "The contract checks every one, on every move.",
    allow: "Allowed venues",
    allowValue: (n) => `${n}`,
    joining: "joins when you sign",
    leaving: "leaves when you sign",
    cap: "Cap per venue",
    exit: "Exit ceiling",
    gain: "Minimum gain",
    gainUnit: "pts",
    gap: "Between moves",
    gapUnit: (d) => `ledgers · ${d}`,
    expiry: "Router expires",
    expiryIn: (d) => `in ${d}`,
    expired: "Expired",
    noRouter: "No router",
    editLimits: "Edit limits",
    editVenues: "Edit venues",
    router: "Router",
    routerNone: "No router can move your money.",
    changeRouter: "Change router",
    delegate: "Delegate a router",
    lastMove: "Last move",
    never: "never",
    ago: (n) => `${n} ledgers ago`,
    limitsModal: "Limits",
    venuesModal: "Allowed venues",
    routerModal: "Router",
    fields: {
      cap: "Cap per venue (%)",
      capHint: (x) => `Today: ${x} XLM`,
      exit: "Exit ceiling (%)",
      exitHint: "Refuse venues lent out past this.",
      gain: "Minimum gain (bps)",
      gainHint: "150 = 1.5 points",
      gap: "Ledgers between moves",
      gapHint: (d) => `≈ ${d}`,
      router: "Router address",
      routerHint: "G… or C…",
      expiry: "Expires after",
    },
    errs: {
      cap: "A percentage, like 40.00",
      capZero: "Can't be zero",
      capMax: "Max 100.00",
      exit: "A percentage, like 90.00",
      exitMax: "Max 100.00",
      gain: "Basis points, like 150",
      gap: "A number of ledgers, like 12",
      router: "Enter an address",
      routerFormat: "56 characters, starts with G or C",
    },
    presets: { hour: "1 hour", day: "1 day", week: "1 week" },
    review: "Review",
    reviewN: (n) => `Review ${n} ${n === 1 ? "change" : "changes"}`,
    nothingToChange: "Nothing to change",
    reviewNote: "Applies from the next move.",
    looser: "Looser: the bot can do more.",
    tighter: "Tighter: the bot can do less.",
    loosen: "Loosen and sign",
    sign: "Sign",
    next: "Review",
    save: "Sign",
    holds: (a) => `${a} XLM`,
    orphan: (n) => `${n} holds money. Withdraw first.`,
    selected: (n) => `${n} selected`,
    labels: { cap: "Cap per venue", exit: "Exit ceiling", gain: "Minimum gain", gap: "Between moves", venues: "Allowed venues" },
    loosenItem: { cap: "cap", exit: "exit ceiling", gain: "minimum gain", gap: "gap" },
    field: {
      eyebrow: "Rule field",
      title: "Drag the line. Tap a venue.",
      x: "Lent out",
      y: "Yield offered",
      zone: "You couldn't get out",
      ceiling: (p) => `Ceiling ${p}`,
      open: (n, t) => `${n} of ${t} venues open under these rules`,
      legendOpen: "Open",
      legendRefused: "Over your ceiling",
      legendOff: "Not on your list",
      holds: (n, x) => `${n} holds ${x} XLM. Move it out before you drop it.`,
      added: (n) => `${n} joins your list.`,
      removed: (n) => `${n} leaves your list.`,
      unsigned: (n) => (n === 1 ? "1 change not signed yet" : `${n} changes not signed yet`),
      undo: "Undo",
      review: "Review and sign",
      slider: "Exit ceiling",
      dotOn: "on your list",
      dotOff: "not on your list",
      back: "Rule field",
      hint: "Nothing changes until you sign.",
    },
  },
  revoke: {
    button: "Revoke",
    title: (r) => `Revoke ${r}?`,
    body: "It loses access on its next try. Your money stays where it is. You can delegate again later.",
    confirm: "Revoke",
  },
  standing: { short: (r, l) => `Router ${r} active · ${l} left` },
  wallet: { needed: "Connect a wallet to sign this.", noAnswer: "The wallet did not answer. Unlock it and try again.", noWallet: "There is no Stellar wallet ready in this browser. Install Freighter, switch it to Testnet, and try again." },
  tryIt: {
    button: "Try it without a wallet",
    or: "No wallet?",
    pitch: "We make you a test wallet and a vault of your own on testnet. Every action is a real transaction.",
    title: "Setting up your test vault",
    desc: "A throwaway wallet and a vault of your own, on Stellar's test network.",
    steps: {
      key: "Creating a test key in this browser",
      fund: "Getting 10,000 test XLM from Friendbot",
      vault: "Deploying your vault with the example rules",
      router: "Creating a test router and delegating it for a week",
    },
    asBot: (a) => `Move ${a} XLM here as the bot`,
    asBotNote: "Signs with this tab's test router. The contract checks every rule before anything moves.",
    asBotDone: (a) => `The bot moved ${a} XLM here.`,
    asBotRefused: "The contract refused it. Nothing was signed.",
    venueRefused: "The venue did not accept the move, for a reason outside your rules. Nothing was signed.",
    addRouter: "Add a test router",
    noRouter: "This test vault has no router yet, so nothing can move your money into a venue.",
    routerFailed: "The test router could not be set up just now.",
    keyNote: "The key lives only in this tab and has no real value. Close the tab and it is gone.",
    failFund: "Friendbot did not answer. It may be busy; try again in a minute.",
    failVault: "The vault could not be deployed just now.",
    retry: "Try again",
    sim: "Use the simulation instead",
    cancel: "Cancel",
    sandboxBar: (o) => `Test wallet ${o} · testnet only`,
    sandboxSub: "Your own vault: every action is a real transaction on the test network. Deposit, then move it as the bot from Venues.",
    yourVault: "Your vault on Stellar Expert",
    simBar: "Simulation",
    simSub: "Nothing is sent to the network.",
    leave: "Leave",
  },
  assistant: {
    open: "Ask the assistant",
    title: "Covenant assistant",
    sub: "Answers from the Covenant guides.",
    greeting: "Hello. I can help you understand Covenant, set up a wallet and find your way around the demo. Where would you like to start?",
    placeholder: "Type your question",
    send: "Send",
    close: "Close the assistant",
    clear: "New conversation",
    thinking: "Looking through the guides",
    suggestions: ["What is Covenant?", "How do I create a wallet?", "What can I do in the demo?", "Can the bot take my money?"],
    sources: "From",
    guides: "The guides, as PDF",
    guideList: [
      { title: "What Covenant is", file: "covenant-01-what-is-covenant.pdf" },
      { title: "Creating and preparing your wallet", file: "covenant-02-create-your-wallet.pdf" },
      { title: "Using the demo", file: "covenant-03-using-the-demo.pdf" },
      { title: "Common questions", file: "covenant-04-common-questions.pdf" },
    ],
    fromGuide: "Quoted from the guides; the assistant could not write an answer just now.",
    error: "I could not answer just now. Please try again in a moment.",
    tooMany: "Too many questions in a row. Please wait a few minutes.",
    disclaimer: "Not financial advice. Never share your recovery phrase.",
    you: "You",
    bot: "Assistant",
  },
};

const es: AppCopy = {
  common: {
    close: "Cerrar",
    cancel: "Cancelar",
    done: "Listo",
    open: "Abierto",
    refused: "Rechazado",
    asking: "Preguntando a la red",
    live: "Alberca real",
    test: "Prueba",
    offList: "No permitido",
    ofVault: "de la bóveda",
    xlm: "XLM",
    ledger: "Ledger",
    tryAgain: "Reintentar",
    readFailed: "No pudimos leer la bóveda.",
    reading: "Leyendo la bóveda",
    skip: "Saltar al contenido",
  },
  rule: {
    allowlist: "Lista permitida",
    concentration: "Tope por venue",
    utilisation: "Regla de salida",
    gain: "Ganancia mínima",
    cooldown: "Espera",
    expiry: "Vencimiento",
  },
  why: {
    allowlist: "No está en tu lista.",
    utilisation: (u, c) => `${u} prestado. Tu techo es ${c}.`,
    concentration: (r) => `Solo quedan ${r} XLM de espacio.`,
    full: "Ya llegó a tu tope.",
    gain: (g, n) => `Gana ${g}. Pides ${n}.`,
    cooldown: (w) => `Espera ${w}.`,
    idle: "Más de lo que hay libre.",
    errors: {
      InsufficientIdle: "Más de lo que hay libre.",
      InsufficientPosition: "Ese venue no tiene tanto.",
      SameVenue: "El mismo venue en ambos lados.",
      AmountNotPositive: "El monto debe ser mayor a cero.",
      NoDelegation: "No hay router asignado.",
      DelegationExpired: "El plazo del router terminó.",
      NotRouter: "Solo el router puede mover fondos.",
      NotOwner: "Solo el dueño puede hacer esto.",
      BadRules: "Esos límites no encajan entre sí, o hay un venue repetido.",
      VenueHasFunds: "Ese venue todavía tiene dinero. Sácalo antes de quitarlo de la lista.",
      VenueNotAllowed: "Ese venue no está en tu lista.",
      ConcentrationExceeded: "Eso pondría más de tu tope en un solo venue.",
      GainTooSmall: "El movimiento no gana lo suficiente para valer la pena.",
      VenueTooUtilised: "Ese venue está prestado arriba de tu techo de salida.",
      CooldownActive: "Hubo un movimiento hace muy poco; tu espera entre movimientos sigue corriendo.",
    },
  },
  tx: {
    simulated: "vista previa · no está en la red",
    simulatedLong: "Simulado en esta vista previa. No se envió nada a la red, así que no hay transacción que abrir.",
    checked: "Revisado contra tus reglas",
    checkedNote: "La red lo corre primero.",
    refusedNote: (n) => `${n} No se firmó nada.`,
    signed: "Firmado en tu wallet",
    signedNote: "Tus llaves no salen de ahí.",
    settled: "Asentado en el ledger",
    settledNote: "Unos 5 segundos.",
    notSent: "No se envió. Revisa tu wallet.",
    tx: "Transacción",
  },
  position: {
    eyebrow: "Tu bóveda",
    total: "Total",
    deposit: "Depositar",
    withdraw: "Retirar",
    idle: "Libre",
    working: "Trabajando",
    cap: "Tope por venue",
    where: "Dónde está",
    idleSlice: "Libre en la bóveda",
    nothing: "Todavía nada está trabajando.",
    nothingCta: "Ver venues",
    promise1: "El retiro siempre funciona",
    promise2: "Revocar es instantáneo",
    tabs: { holdings: "Posición", activity: "Actividad" },
    details: {
      contract: "Contrato",
      owner: "Dueña",
      asset: "Activo",
      router: "Router",
      none: "Ninguno",
      until: (l) => `hasta el ledger ${l}`,
    },
    activity: { empty: "Nada aún. Abre Venues y cada revisión aparece aquí.", simulated: "Simulado", signed: "Firmado", showSims: (n) => `Ver ${n} revisiones simuladas`, hideSims: "Ocultar revisiones simuladas", wouldAllow: (a, v) => `Permitiría ${a} XLM en ${v}`, wouldRefuse: (a, v) => `Rechazaría ${a} XLM en ${v}`, emptySigned: "Aún no hay movimientos firmados. Depósitos, retiros y cambios de reglas aparecen aquí." },
    yieldShort: "rinde",
    utilShort: "prestado",
    move: {
      depositTitle: "Depositar XLM",
      withdrawTitle: "Retirar XLM",
      depositNote: "Llega libre. El bot solo lo mueve dentro de tus reglas.",
      withdrawNote: "Primero lo libre, luego se deshacen venues.",
      amount: "Monto",
      available: (t) => `Hasta ${t} XLM`,
      quick: { quarter: "25%", half: "50%", idle: "Solo libre", all: "Todo" },
      always: "Ninguna regla puede bloquear un retiro.",
      errEmpty: "Escribe un monto, como 100",
      errFormat: "Hasta 7 decimales",
      errNumber: "Escribe un número, como 100",
      done: (a) => `${a} XLM, asentado.`,
      errZero: "Debe ser mayor a cero",
      errOver: (t) => `La bóveda tiene ${t} XLM`,
      deposited: (a) => `Depositaste ${a} XLM`,
      withdrew: (a) => `Retiraste ${a} XLM`,
    },
  },
  venues: {
    title: "Venues",
    closed: (n, t) => `${n} de ${t} cerrados para ti ahora.`,
    probe: "Probar con",
    probeGo: "Preguntar",
    probeIdle: "Todo lo libre",
    probeErr: "Escribe un monto mayor a cero",
    overIdle: (i) => `Más de los ${i} XLM libres, así que todos los venues responden lo mismo.`,
    search: "Buscar",
    filter: { all: "Todos", open: "Abiertos", refused: "Rechazados" },
    sort: { label: "Ordenar", apy: "Rendimiento", util: "Prestado", held: "En bóveda", name: "Nombre" },
    yield: "Rendimiento",
    util: "Prestado",
    ceiling: (p) => `techo ${p}`,
    held: "En bóveda",
    empty: "Ningún venue coincide.",
    clear: "Limpiar",
    allOk: "Pasa todas las reglas.",
    sheet: {
      putting: (a) => `Meter ${a} XLM`,
      chainSaid: "La red dice",
      yes: "Sí",
      no: "No",
      roomLeft: "Espacio bajo el tope",
      noRoom: "Ninguno",
      from: (n) => `Desde ${n}`,
      gains: (p) => `Gana ${p}`,
      loses: (p) => `Pierde ${p}`,
      moveIn: "Mover dinero aquí",
      checks: {
        allowYes: "Está en tu lista.",
        allowNo: "No está en tu lista.",
        exitYes: (u, c) => `${u} prestado, debajo de ${c}.`,
        exitNo: (u, c) => `${u} prestado, arriba de ${c}.`,
        cap: (a, c) => `Tendría ${a} de ${c} XLM permitidos.`,
        coolYes: "Sin espera.",
        coolNo: (w) => `Espera ${w}.`,
        expYes: (l) => `Router vigente hasta el ledger ${l}.`,
        expNo: "El permiso del router venció.",
        expNone: "Sin router.",
      },
    },
  },
  rules: {
    title: "Tus reglas",
    sub: "El contrato revisa cada una, en cada movimiento.",
    allow: "Venues permitidos",
    allowValue: (n) => `${n}`,
    joining: "entra al firmar",
    leaving: "sale al firmar",
    cap: "Tope por venue",
    exit: "Techo de salida",
    gain: "Ganancia mínima",
    gainUnit: "pts",
    gap: "Entre movimientos",
    gapUnit: (d) => `ledgers · ${d}`,
    expiry: "El router vence",
    expiryIn: (d) => `en ${d}`,
    expired: "Vencido",
    noRouter: "Sin router",
    editLimits: "Editar límites",
    editVenues: "Editar venues",
    router: "Router",
    routerNone: "Ningún router puede mover tu dinero.",
    changeRouter: "Cambiar router",
    delegate: "Delegar un router",
    lastMove: "Último movimiento",
    never: "nunca",
    ago: (n) => `hace ${n} ledgers`,
    limitsModal: "Límites",
    venuesModal: "Venues permitidos",
    routerModal: "Router",
    fields: {
      cap: "Tope por venue (%)",
      capHint: (x) => `Hoy: ${x} XLM`,
      exit: "Techo de salida (%)",
      exitHint: "Rechaza venues prestados arriba de esto.",
      gain: "Ganancia mínima (pb)",
      gainHint: "150 = 1.5 puntos",
      gap: "Ledgers entre movimientos",
      gapHint: (d) => `≈ ${d}`,
      router: "Dirección del router",
      routerHint: "G… o C…",
      expiry: "Vence en",
    },
    errs: {
      cap: "Un porcentaje, como 40.00",
      capZero: "No puede ser cero",
      capMax: "Máximo 100.00",
      exit: "Un porcentaje, como 90.00",
      exitMax: "Máximo 100.00",
      gain: "Puntos base, como 150",
      gap: "Un número de ledgers, como 12",
      router: "Escribe una dirección",
      routerFormat: "56 caracteres, empieza con G o C",
    },
    presets: { hour: "1 hora", day: "1 día", week: "1 semana" },
    review: "Revisar",
    reviewN: (n) => `Revisa ${n} ${n === 1 ? "cambio" : "cambios"}`,
    nothingToChange: "Nada que cambiar",
    reviewNote: "Aplica desde el siguiente movimiento.",
    looser: "Más flojo: el bot puede hacer más.",
    tighter: "Más estricto: el bot puede hacer menos.",
    loosen: "Aflojar y firmar",
    sign: "Firmar",
    next: "Revisar",
    save: "Firmar",
    holds: (a) => `${a} XLM`,
    orphan: (n) => `${n} tiene dinero. Retíralo primero.`,
    selected: (n) => `${n} elegidos`,
    labels: { cap: "Tope por venue", exit: "Techo de salida", gain: "Ganancia mínima", gap: "Entre movimientos", venues: "Venues permitidos" },
    loosenItem: { cap: "tope", exit: "techo de salida", gain: "ganancia mínima", gap: "espera" },
    field: {
      eyebrow: "Campo de reglas",
      title: "Arrastra la línea. Toca un venue.",
      x: "Prestado",
      y: "Rendimiento ofrecido",
      zone: "No podrías salir",
      ceiling: (p) => `Techo ${p}`,
      open: (n, t) => `${n} de ${t} venues abiertos con estas reglas`,
      legendOpen: "Abierto",
      legendRefused: "Arriba de tu techo",
      legendOff: "Fuera de tu lista",
      holds: (n, x) => `${n} tiene ${x} XLM. Sácalo antes de quitarlo.`,
      added: (n) => `${n} entra a tu lista.`,
      removed: (n) => `${n} sale de tu lista.`,
      unsigned: (n) => (n === 1 ? "1 cambio sin firmar" : `${n} cambios sin firmar`),
      undo: "Deshacer",
      review: "Revisar y firmar",
      slider: "Techo de salida",
      dotOn: "en tu lista",
      dotOff: "fuera de tu lista",
      back: "Campo de reglas",
      hint: "Nada cambia hasta que firmes.",
    },
  },
  revoke: {
    button: "Revocar",
    title: (r) => `¿Revocar a ${r}?`,
    body: "Pierde el acceso en su siguiente intento. Tu dinero se queda donde está. Puedes delegar otra vez después.",
    confirm: "Revocar",
  },
  standing: { short: (r, l) => `Router ${r} activo · quedan ${l}` },
  wallet: { needed: "Conecta una wallet para firmar esto.", noAnswer: "La wallet no respondió. Desbloquéala e intenta de nuevo.", noWallet: "No hay una wallet de Stellar lista en este navegador. Instala Freighter, cámbiala a Testnet e intenta de nuevo." },
  tryIt: {
    button: "Probar sin wallet",
    or: "¿Sin wallet?",
    pitch: "Le creamos una wallet de prueba y su propia bóveda en testnet. Cada acción es una transacción real.",
    title: "Preparando su bóveda de prueba",
    desc: "Una wallet desechable y una bóveda propia, en la red de pruebas de Stellar.",
    steps: {
      key: "Creando una llave de prueba en este navegador",
      fund: "Pidiendo 10,000 XLM de prueba a Friendbot",
      vault: "Desplegando su bóveda con las reglas de ejemplo",
      router: "Creando un router de prueba y delegándolo por una semana",
    },
    asBot: (a) => `Mover ${a} XLM aquí como el bot`,
    asBotNote: "Firma con el router de prueba de esta pestaña. El contrato revisa cada regla antes de mover algo.",
    asBotDone: (a) => `El bot movió ${a} XLM aquí.`,
    asBotRefused: "El contrato lo rechazó. No se firmó nada.",
    venueRefused: "El venue no aceptó el movimiento, por una razón fuera de sus reglas. No se firmó nada.",
    addRouter: "Agregar un router de prueba",
    noRouter: "Esta bóveda de prueba todavía no tiene router, así que nada puede mover su dinero a un venue.",
    routerFailed: "No se pudo preparar el router de prueba en este momento.",
    keyNote: "La llave vive solo en esta pestaña y no tiene valor real. Al cerrarla, se pierde.",
    failFund: "Friendbot no respondió. Puede estar saturado; intente de nuevo en un minuto.",
    failVault: "No se pudo desplegar la bóveda en este momento.",
    retry: "Reintentar",
    sim: "Usar el modo simulado",
    cancel: "Cancelar",
    sandboxBar: (o) => `Wallet de prueba ${o} · solo testnet`,
    sandboxSub: "Su propia bóveda: cada acción es una transacción real en la red de pruebas. Deposite y luego muévalo como el bot desde Venues.",
    yourVault: "Su bóveda en Stellar Expert",
    simBar: "Modo simulado",
    simSub: "Nada se envía a la red.",
    leave: "Salir",
  },
  assistant: {
    open: "Preguntar al asistente",
    title: "Asistente de Covenant",
    sub: "Responde con las guías de Covenant.",
    greeting: "Hola. Puedo ayudarle a entender Covenant, preparar su wallet y recorrer la demo. ¿Por dónde quiere empezar?",
    placeholder: "Escriba su pregunta",
    send: "Enviar",
    close: "Cerrar el asistente",
    clear: "Nueva conversación",
    thinking: "Buscando en las guías",
    suggestions: ["¿Qué es Covenant?", "¿Cómo creo mi wallet?", "¿Qué puedo hacer en la demo?", "¿El bot puede llevarse mi dinero?"],
    sources: "Fuente",
    guides: "Las guías en PDF",
    guideList: [
      { title: "Qué es Covenant", file: "covenant-01-que-es-covenant.pdf" },
      { title: "Crear y preparar su wallet", file: "covenant-02-crear-tu-wallet.pdf" },
      { title: "Cómo usar la demo", file: "covenant-03-como-usar-la-demo.pdf" },
      { title: "Preguntas frecuentes", file: "covenant-04-preguntas-frecuentes.pdf" },
    ],
    fromGuide: "Tomado de las guías; el asistente no pudo redactar una respuesta en este momento.",
    error: "No pude responder en este momento. Intente de nuevo en un momento.",
    tooMany: "Demasiadas preguntas seguidas. Espere unos minutos.",
    disclaimer: "No es asesoría financiera. Nunca comparta su frase de recuperación.",
    you: "Usted",
    bot: "Asistente",
  },
};

export const APP_COPY: Record<Lang, AppCopy> = { en, es };

/** Who is connected, and a way to ask for a connection from anywhere. */
export const WalletContext = createContext<{ address: string | null; requestConnect: () => void }>({
  address: null,
  requestConnect: () => undefined,
});

export function useWallet() {
  return useContext(WalletContext);
}

export const LangContext = createContext<{ lang: Lang; a: AppCopy }>({ lang: "en", a: en });

export function useA(): AppCopy {
  return useContext(LangContext).a;
}

export function useLangCode(): Lang {
  return useContext(LangContext).lang;
}

/** Venue labels come from a local list in English; this is their Spanish. */
export function venueName(label: string, lang: Lang): string {
  if (lang !== "es") return label;
  return label
    .replace("Test venue", "Venue de prueba")
    .replace("higher paying", "paga más")
    .replace("steady", "estable")
    .replace("illiquid", "sin liquidez")
    .replace("Unlisted pool", "Alberca no listada")
    .replace(/ pool$/, "");
}

/** A refusal's reason in the reader's language, from the contract's error name. */
export function errorWhy(a: AppCopy, r: { errorName?: string; message?: string } | null | undefined): string {
  if (!r) return "";
  return (r.errorName && a.why.errors[r.errorName]) || r.errorName || r.message || "";
}
