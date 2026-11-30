import type { Theme } from "./types";

// Starter lists are editorial presets, not official market-provider classifications.
export const UNIVERSES: Record<Exclude<Theme, "Custom">, string[]> = {
  "AI & Compute": ["TAO", "RENDER", "FET", "NEAR", "AKT", "GRT", "AR"],
  "DeFi": ["UNI", "AAVE", "CRV", "MKR", "LDO", "COMP", "PENDLE"],
  "Layer 1": ["BTC", "ETH", "SOL", "ADA", "AVAX", "DOT", "ATOM"],
  "Infrastructure": ["LINK", "DOT", "ATOM", "AR", "GRT", "FIL", "NEAR"]
};
export const DEFAULT_SYMBOLS = ["BTC", "ETH", "SOL", "LINK", "AVAX", "UNI", "AAVE", "TAO", "NEAR", "RENDER", "DOT", "ATOM"];
export const TONES = ["#9c8cff", "#61dac4", "#f4b567", "#5fa6f5", "#e38fc8", "#b4b9d4", "#71d5e5", "#a4d690", "#fa948f", "#f6d174", "#9486da", "#5d9d9b"];
