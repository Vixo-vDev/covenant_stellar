import { createContext, useContext } from "react";
import type { Chain } from "../lib/types";

export const ChainContext = createContext<Chain | null>(null);

export function useChain(): Chain {
  const chain = useContext(ChainContext);
  if (!chain) throw new Error("ChainContext is missing a Chain implementation");
  return chain;
}
