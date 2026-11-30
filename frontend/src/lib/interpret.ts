import type { IndexSpec, Theme } from "./types";
import { UNIVERSES } from "./universe";

export function localInterpret(prompt: string, availableSymbols: string[] = []): IndexSpec {
  const p = prompt.toLowerCase();
  let theme: Theme = "AI & Compute";
  if (/defi|yield|lending|decentralized finance|dex/.test(p)) theme = "DeFi";
  else if (/layer.?1|l1|base chain|blockchain network/.test(p)) theme = "Layer 1";
  else if (/infrastructure|oracle|storage|data availability/.test(p)) theme = "Infrastructure";
  else if (/custom|mixed|broad market/.test(p)) theme = "Custom";
  const risk = /conservative|low.risk|safer/.test(p) ? "conservative" : /aggressive|high.risk/.test(p) ? "aggressive" : "moderate";
  const weighting = /equal.weight|equally/.test(p) ? "equal" : /capp?ed|weight.cap|maximum weight/.test(p) ? "capped" : "market-cap";
  const matched = p.match(/(?:max(?:imum)?\s*(?:weight|allocation|position)?\s*(?:of|:)?\s*)(\d{1,2})\s*%/);
  const maxWeight = matched ? Number(matched[1]) / 100 : 0.35;
  const themeSymbols = theme === "Custom" ? availableSymbols : UNIVERSES[theme];
  const permitted = new Set(availableSymbols.map(s => s.toUpperCase()));
  const candidateSymbols = themeSymbols.filter(s => permitted.size === 0 || permitted.has(s));
  return {
    title: `${theme} Index`, theme, risk, weighting, maxWeight,
    candidateSymbols: candidateSymbols.length >= 2 ? candidateSymbols : availableSymbols.slice(0, 8),
    rationale: "Rules-based interpretation (OpenAI key not configured). Starter universes are editorial presets, not official market-provider sector classifications. Review assets before building."
  };
}
