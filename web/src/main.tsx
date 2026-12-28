import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { TESTNET, createChain } from "./lib/chain";
import { MOCK_VAULT, mockChain } from "./lib/mock";
import { SandboxWallet, currentMode, loadSandbox } from "./lib/chain/sandbox";
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "@fontsource-variable/manrope/index.css";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./ui/styles.css";

// The interface is written against the Chain interface in lib/types and knows
// nothing else. `VITE_MOCK=1 npm run build` swaps in the offline chain from
// lib/mock for the whole build; a visitor can also switch one tab to it.
const MOCK = import.meta.env.VITE_MOCK === "1";
// A visitor without a wallet can run this tab on a test wallet and a vault of
// its own (sandbox), or on the simulation when the network will not have one.
const mode = MOCK ? null : currentMode();
const sandbox = mode === "sandbox" ? loadSandbox() : null;
const chain = MOCK || mode === "sim" ? mockChain : sandbox ? createChain({ wallet: new SandboxWallet(sandbox) }) : createChain();
const vault = MOCK || mode === "sim" ? MOCK_VAULT : (sandbox?.vault ?? TESTNET.vault);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App chain={chain} vault={vault} />
  </StrictMode>,
);
