import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { TESTNET, createChain } from "./lib/chain";
import "./ui/styles.css";

// The interface is written against the Chain interface in lib/types and knows
// nothing else. Swap this line for `mockChain` from lib/mock to run it with no
// network at all; nothing above this file changes.
const chain = createChain();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App chain={chain} vault={TESTNET.vault} />
  </StrictMode>,
);
