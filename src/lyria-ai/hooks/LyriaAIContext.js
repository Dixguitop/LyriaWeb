import { createContext, useContext } from "react";
export const LyriaAIContext = createContext(null);
export const useLyriaAI = () => useContext(LyriaAIContext);
