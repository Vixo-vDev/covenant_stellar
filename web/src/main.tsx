import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { TESTNET, createChain } from "./lib/chain";
import { MOCK_VAULT, mockChain } from "./lib/mock";
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "@fontsource-variable/manrope/index.css";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./ui/styles.css";

// The interface is written against the Chain interface in lib/types and knows
// nothing else. `VITE_MOCK=1 npm run build` swaps in the offline chain from
// lib/mock; the flag is replaced at build time, so the real build carries none
// of the mock.
const MOCK = import.meta.env.VITE_MOCK === "1";
const chain = MOCK ? mockChain : createChain();
const vault = MOCK ? MOCK_VAULT : TESTNET.vault;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App chain={chain} vault={vault} />
  </StrictMode>,
);
