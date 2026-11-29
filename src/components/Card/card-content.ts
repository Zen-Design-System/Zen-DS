import { createContext, useContext } from "react";
import type { CardContent } from "./model";

/* The content family a Solid card's fill asks for: the type and cardContentOf live in model.ts (the web core). */
export { cardContentOf, type CardContent } from "./model";

export const CardContentContext = createContext<CardContent | null>(null);

/** What the nearest Solid card asks its parts to draw (Metric-Trend, Metric-Tile's Dock-Icon); null outside one. */
export const useCardContent = () => useContext(CardContentContext);
