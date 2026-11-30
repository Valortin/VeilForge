"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import {
  Activity, ArrowRight, ArrowUpRight, BarChart3, BookOpen, Check,
  CircleAlert, CloudDownload, Database, Download, ExternalLink,
  FileSpreadsheet, FileUp, Gauge, Layers3, LayoutDashboard, Loader2, Menu,
  Plus, RefreshCcw, Save, Search, Settings2, ShieldCheck, SlidersHorizontal,
  Sparkles, Target, Trash2, TrendingUp, Wallet, WandSparkles, X
} from "lucide-react";
import {
  Area, AreaChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis
} from "recharts";
import type { Asset, BacktestResult, BenchmarkPoint, Candle, Composition, DataSource, IndexSpec, StoredIndex, Theme, Weighting } from "@/lib/types";
import { buildComposition, rebalancePlan, runBacktest } from "@/lib/engine";
import { csvEncode, downloadFile, importAssets, importHistory } from "@/lib/imports";
import { DEFAULT_SYMBOLS, TONES, UNIVERSES } from "@/lib/universe";

type Section = "overview" | "builder" | "backtest" | "rebalance" | "benchmarks" | "saved" | "data";
type Status = { marketConfigured: boolean; aiConfigured: boolean; historyDaysMax: number };
const NAV = [
  { section: "overview" as Section, title: "Overview", icon: LayoutDashboard },
  { section: "builder" as Section, title: "AI Index Builder", icon: WandSparkles },
  { section: "backtest" as Section, title: "Backtesting", icon: BarChart3 },
  { section: "rebalance" as Section, title: "Rebalancing", icon: SlidersHorizontal },
  { section: "benchmarks" as Section, title: "SSI Benchmarks", icon: Layers3 },
  { section: "saved" as Section, title: "Saved Indexes", icon: BookOpen },
  { section: "data" as Section, title: "Data Center", icon: Database }
];
const THEMES: Theme[] = ["AI & Compute", "DeFi", "Layer 1", "Infrastructure", "Custom"];
const CURRENCY = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const money = (v: number | null | undefined) => v === null || v === undefined ? "—" : CURRENCY.format(v);
const perc = (v: number, digits = 1) => `${(v * 100).toFixed(digits)}%`;
const niceNum = (v: number | null) => v === null ? "—" : `$${compact.format(v)}`;
const getError = (e: unknown) => e instanceof Error ? e.message : "Something went wrong.";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const payload: unknown = await res.json();
  const obj = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
  if (!res.ok) throw new Error(typeof obj.error === "string" ? obj.error : `Request failed (${res.status}).`);
  return payload as T;
}
function Card({ children, className = "", title, aside }: { children: ReactNode; className?: string; title?: string; aside?: ReactNode }) {
  return <section className={`panel ${className}`}>{title && <div className="panel-heading"><h3>{title}</h3>{aside}</div>}{children}</section>;
}
function Empty({ icon, title, desc, action }: { icon?: ReactNode; title: string; desc: string; action?: ReactNode }) {
  return <div className="empty-state"><div className="empty-icon">{icon || <Database size={24}/>}</div><h3>{title}</h3><p>{desc}</p>{action}</div>;
}
function Brand() {
  return <div className="brand"><div className="brand-symbol"><span/><span/><span/><ArrowUpRight size={19} strokeWidth={3}/></div><div className="brand-type">indexforge<span>AI</span><small>PORTFOLIO INTELLIGENCE</small></div></div>;
}
function AllocDonut({ composition }: { composition: Composition[] }) {
  const rows = composition.map((c, i) => ({ name: c.asset.symbol, weight: Number((c.weight * 100).toFixed(4)), fill: TONES[i % TONES.length] }));
  return <div className="donut-layout"><div className="donut-wrap"><ResponsiveContainer width="100%" height={236}>
    <PieChart><Pie data={rows} dataKey="weight" innerRadius={69} outerRadius={98} paddingAngle={3} stroke="none" isAnimationActive={false}>
      {rows.map((c, i) => <Cell key={`${c.name}:${i}`} fill={c.fill}/>)}</Pie><Tooltip formatter={(value) => `${Number(value).toFixed(2)}%`}/>
    </PieChart></ResponsiveContainer><div className="donut-center"><span>{composition.length}</span><small>ASSETS</small></div></div>
    <div className="donut-legend">{composition.map((c, i) => <div className="legend-row" key={c.asset.id}><span className="legend-dot" style={{background: TONES[i % TONES.length]}}/><span>{c.asset.symbol}</span><strong>{perc(c.weight, 2)}</strong></div>)}</div>
  </div>;
}
function Stat({ label, value, foot, icon }: { label: string; value: string; foot?: string; icon: ReactNode }) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><div className="stat-icon">{icon}</div></div><div className="stat-value">{value}</div><div className="stat-foot">{foot || "—"}</div></div>;
}
function GrowthChart({ result, benchmark }: { result: BacktestResult; benchmark?: BenchmarkPoint[] }) {
  const benchmarkMap = new Map((benchmark || []).map(p => [p.date, p.close]));
  const overlap = result.points.filter(p => benchmarkMap.has(p.date));
  const startBenchmark = overlap.length >= 2 ? (benchmarkMap.get(overlap[0].date) || 1) : 1;
  const firstPortfolio = overlap.length >= 2 ? overlap[0].value : result.initialValue;
  const chartData = result.points.map(p => ({
    date: p.date.slice(5),
    portfolio: p.value / firstPortfolio * 100,
    ...(benchmarkMap.has(p.date) ? { benchmark: (benchmarkMap.get(p.date) as number) / startBenchmark * 100 } : {})
  }));
  return <div className="chart-box"><ResponsiveContainer width="100%" height={288}>
    <AreaChart data={chartData} margin={{top: 8, right: 4, left: -22, bottom: 4}}>
      <defs><linearGradient id="chartGlow" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#9d8cff" stopOpacity={0.27}/><stop offset="100%" stopColor="#9d8cff" stopOpacity={0}/></linearGradient></defs>
      <CartesianGrid stroke="#263242" vertical={false} strokeDasharray="4 6" />
      <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: "#8e9baa", fontSize: 11 }} minTickGap={28}/>
      <YAxis tickLine={false} axisLine={false} tick={{ fill: "#8e9baa", fontSize: 11 }} domain={["auto", "auto"]}/>
      <Tooltip contentStyle={{ background: "#172333", border: "1px solid #344154", borderRadius: 10, color: "#f3f5fc" }} formatter={(value) => Number(value).toFixed(2)}/>
      <Area name="IndexForge · normalized" type="monotone" dataKey="portfolio" stroke="#a597ff" strokeWidth={2.8} fill="url(#chartGlow)" dot={false} isAnimationActive={false}/>
      {overlap.length >= 2 && <Line name="SoSoValue SSI · normalized" type="monotone" dataKey="benchmark" stroke="#62dbc4" strokeWidth={2.1} strokeDasharray="6 4" dot={false} connectNulls={false} isAnimationActive={false}/>} 
    </AreaChart>
  </ResponsiveContainer></div>;
}
export default function IndexForgeApp() {
  const initialized = useRef(false);
  const [section, setSection] = useState<Section>("overview");
  const [menuOpen, setMenuOpen] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [source, setSource] = useState<DataSource>("none");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [composition, setComposition] = useState<Composition[]>([]);
  const [saved, setSaved] = useState<StoredIndex[]>([]);
  const [name, setName] = useState("My Crypto Index");
  const [theme, setTheme] = useState<Theme>("AI & Compute");
  const [weighting, setWeighting] = useState<Weighting>("equal");
  const [maxWeight, setMaxWeight] = useState(35);
  const [prompt, setPrompt] = useState("Build a diversified AI and infrastructure crypto index with moderate risk and capped weights.");
  const [interpretMode, setInterpretMode] = useState<"none" | "rules" | "ai">("none");
  const [explanation, setExplanation] = useState("");
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [benchmarkTickers, setBenchmarkTickers] = useState<string[]>([]);
  const [benchmarkTicker, setBenchmarkTicker] = useState("");
  const [benchmark, setBenchmark] = useState<BenchmarkPoint[]>([]);
  const [constituents, setConstituents] = useState<{ symbol: string; weight: number }[]>([]);
  const [portfolioValue, setPortfolioValue] = useState(10000);
  const [rebalanceDays, setRebalanceDays] = useState(30);
  const [feeBps, setFeeBps] = useState(10);
  const [threshold, setThreshold] = useState(2);
  const [currentPct, setCurrentPct] = useState<Record<string, number>>({});
  const [message, setMessage] = useState("");
  const [warning, setWarning] = useState("");
  const [busy, setBusy] = useState("");
  const [search, setSearch] = useState("");
  const [snapshotAt, setSnapshotAt] = useState("");
  const [tickerInput, setTickerInput] = useState(DEFAULT_SYMBOLS.join(", "));

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    try {
      const local = JSON.parse(window.localStorage.getItem("indexforge:indexes:v1") || "[]") as unknown;
      if (Array.isArray(local)) setSaved(local.filter(x => x && typeof x === "object" && "composition" in x) as StoredIndex[]);
    } catch { /* malformed browser data: start with empty saved list */ }
    void api<Status>("/api/status").then(s => {setStatus(s); if (s.marketConfigured) void fetchLive(); }).catch(e => setWarning(getError(e)));
    // Only bootstrap on mount; refresh is an explicit user action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function flash(text: string) { setMessage(text); setWarning(""); }
  function problem(text: string) { setWarning(text); setMessage(""); }
  function persist(items: StoredIndex[]) { window.localStorage.setItem("indexforge:indexes:v1", JSON.stringify(items)); setSaved(items); }
  const selectedAssets = useMemo(() => assets.filter(a => selected.includes(a.id)), [assets, selected]);
  const filteredAssets = useMemo(() => assets.filter(a => `${a.name} ${a.symbol}`.toLowerCase().includes(search.toLowerCase())), [assets, search]);
  const cumulative = useMemo(() => composition.reduce((s, c) => s + c.weight, 0), [composition]);
  const rebalance = useMemo(() => {
    if (!composition.length) return null;
    try { return { rows: rebalancePlan(composition, currentPct, portfolioValue, threshold), error: "" }; }
    catch (e) { return { rows: [], error: getError(e) }; }
  }, [composition, currentPct, portfolioValue, threshold]);

  async function fetchLive(symbols = DEFAULT_SYMBOLS) {
    setBusy("market"); setWarning("");
    try {
      const data = await api<{ assets: Asset[]; warnings: string[]; timestamp: string }>(`/api/market?symbols=${encodeURIComponent(symbols.join(","))}`);
      if (!data.assets.length) throw new Error(data.warnings.join(" ") || "No SoSoValue market prices were returned.");
      setAssets(data.assets); setSource("sosovalue"); setSnapshotAt(data.timestamp);
      const first = data.assets.filter(a => symbols.some(s => [s, a.name.toUpperCase()].includes(a.symbol))).slice(0, 6);
      setSelected((first.length >= 2 ? first : data.assets.slice(0, 6)).map(a => a.id));
      setCandles([]); setResult(null); setComposition([]); setCurrentPct({});
      if (data.warnings.length) setWarning(data.warnings.join(" "));
      else flash(`${data.assets.length} live market snapshots loaded from SoSoValue.`);
    } catch (e) { problem(getError(e)); }
    finally { setBusy(""); }
  }
  async function handleCSV(event: ChangeEvent<HTMLInputElement>, type: "snapshot" | "history") {
    const file = event.target.files?.[0]; if (!file) return;
    setBusy(type);
    try {
      const text = await file.text();
      if (type === "snapshot") {
        const list = importAssets(text);
        setAssets(list); setSelected(list.slice(0, 7).map(a => a.id)); setSource("csv");
        setSnapshotAt(""); setCandles([]); setComposition([]); setResult(null);
        flash(`${list.length} assets loaded from ${file.name}. Prices are user-provided, not verified live quotes.`);
      } else {
        const list = importHistory(text, assets);
        setCandles(list); setResult(null); flash(`${list.length} historical price rows imported from ${file.name}.`);
      }
    } catch(e) { problem(getError(e)); }
    finally { setBusy(""); event.target.value = ""; }
  }
  function applyTheme(t: Theme) {
    setTheme(t);
    if (t === "Custom") return;
    const symbols = UNIVERSES[t];
    const pool = assets.filter(a => symbols.some(s => a.symbol === s || a.name.toUpperCase() === s));
    if (pool.length >= 2) setSelected(pool.slice(0, 8).map(a => a.id));
    else if (assets.length) problem("This preset has fewer than two matches in your loaded data. Select assets manually, or load another theme from SoSoValue.");
  }
  async function interpret() {
    setBusy("interpret"); setWarning("");
    try {
      const data = await api<{ mode: "rules" | "ai"; spec: IndexSpec }>("/api/interpret", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt, availableSymbols: assets.map(a => a.symbol) }) });
      const s = data.spec;
      setInterpretMode(data.mode); setName(s.title); setTheme(s.theme); setWeighting(s.weighting); setMaxWeight(Math.round(s.maxWeight * 100)); setExplanation(s.rationale);
      const matching = assets.filter(a => s.candidateSymbols.includes(a.symbol));
      if (matching.length >= 2) setSelected(matching.map(a => a.id));
      flash(data.mode === "ai" ? "OpenAI interpreted your idea. Review the assets and rules before building." : "Rules-based parser applied. Add an OpenAI API key for AI interpretation.");
    } catch (e) { problem(getError(e)); }
    finally { setBusy(""); }
  }
  function createIndex() {
    try {
      const built = buildComposition(selectedAssets, weighting, maxWeight / 100);
      setComposition(built); setCurrentPct(Object.fromEntries(built.map(c => [c.asset.id, Number((c.weight * 100).toFixed(5))])));
      setResult(null); setSection("builder"); flash("Index built using transparent deterministic weighting rules.");
    } catch(e) { problem(getError(e)); }
  }
  function saveIndex() {
    if (!composition.length) { problem("Build an index before saving it."); return; }
    const item: StoredIndex = {
      id: globalThis.crypto?.randomUUID?.() || `${Date.now()}`,
      name: name.trim() || "Untitled Index", theme, weighting, maxWeight: maxWeight / 100,
      createdAt: new Date().toISOString(), source, composition
    };
    try { persist([item, ...saved]); flash("Saved to this browser. Export JSON for a portable backup."); }
    catch (e) { problem(`Could not save locally: ${getError(e)}`); }
  }
  function openSaved(item: StoredIndex) {
    setName(item.name); setTheme(item.theme); setWeighting(item.weighting); setMaxWeight(Math.round(item.maxWeight * 100));
    setAssets(item.composition.map(c => c.asset)); setSelected(item.composition.map(c => c.asset.id));
    setComposition(item.composition); setCurrentPct(Object.fromEntries(item.composition.map(c => [c.asset.id, c.weight * 100])));
    setSource("saved"); setCandles([]); setResult(null); setSnapshotAt(""); setSection("builder");
    flash("Saved composition loaded. Prices are historical snapshots, not live; refresh or import data to update.");
  }
  async function fetchHistory() {
    if (source !== "sosovalue" || composition.length < 2) { problem("Build an index from live SoSoValue assets to request provider history, or import history CSV."); return; }
    setBusy("history");
    try {
      const payload = await api<{ candles: Candle[]; warnings: string[] }>("/api/history", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: composition.map(c => c.asset.id) }) });
      setCandles(payload.candles); setResult(null);
      if (payload.warnings.length) setWarning(payload.warnings.join(" "));
      else flash(`${payload.candles.length} daily prices loaded; run the backtest to calculate results.`);
    } catch (e) { problem(getError(e)); }
    finally { setBusy(""); }
  }
  function performBacktest() {
    try { const r = runBacktest(composition, candles, { startingValue: portfolioValue, rebalanceDays, feeBps }); setResult(r); flash(`Backtest calculated across ${r.observationCount} overlapping observations.`); }
    catch(e) { problem(getError(e)); }
  }
  async function loadBenchmarks() {
    setBusy("benchmarks");
    try {
      const data = await api<{ tickers: string[] }>("/api/indices");
      setBenchmarkTickers(data.tickers);
      if (data.tickers.length && !benchmarkTicker) setBenchmarkTicker(data.tickers[0]);
      flash(`${data.tickers.length} SSI tickers loaded.`);
    } catch(e) { problem(getError(e)); }
    finally { setBusy(""); }
  }
  async function loadBenchmark() {
    if (!benchmarkTicker) { problem("Select or enter an SSI ticker first."); return; }
    setBusy("benchmark");
    try {
      const data = await api<{ ticker: string; points: BenchmarkPoint[]; constituents: { symbol: string; weight: number }[] }>(`/api/indices?ticker=${encodeURIComponent(benchmarkTicker)}`);
      setBenchmark(data.points); setConstituents(data.constituents);
      flash(`${data.ticker.toUpperCase()} loaded from SoSoValue with ${data.points.length} historical observations.`);
    } catch(e) { problem(getError(e)); }
    finally { setBusy(""); }
  }
  function navigate(to: Section) { setSection(to); setMenuOpen(false); setMessage(""); }
  const sourceLabel = source === "sosovalue" ? "SoSoValue live" : source === "csv" ? "Imported CSV" : source === "saved" ? "Saved snapshot" : "No market data";
  const activeNav = NAV.find(n => n.section === section) || NAV[0];

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
      <div className="sidebar-head"><Brand/><button className="mobile-close icon-button" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={19}/></button></div>
      <div className="sidebar-caption">WORKSPACE</div>
      <nav className="sidebar-nav" aria-label="Main navigation">
        {NAV.slice(0, 4).map(n => <button key={n.section} className={`nav-item ${section === n.section ? "active" : ""}`} onClick={() => navigate(n.section)}><n.icon size={18}/><span>{n.title}</span>{section === n.section && <span className="nav-active-dot"/>}</button>)}
      </nav>
      <div className="sidebar-caption sidebar-caption-later">RESEARCH & TOOLS</div>
      <nav className="sidebar-nav">
        {NAV.slice(4).map(n => <button key={n.section} className={`nav-item ${section === n.section ? "active" : ""}`} onClick={() => navigate(n.section)}><n.icon size={18}/><span>{n.title}</span>{n.section === "saved" && saved.length > 0 && <small className="count">{saved.length}</small>}</button>)}
      </nav>
      <div className="sidebar-bottom"><div className="sidebar-note"><div className="note-icon"><ShieldCheck size={17}/></div><strong>Research, not trading.</strong><p>Transparent index calculations. No wallet custody or live order execution.</p></div><div className="sidebar-version"><span className="pulse-dot"/> Wave 3 · Functional MVP <span>v0.1</span></div></div>
    </aside>
    {menuOpen && <button className="mobile-overlay" onClick={() => setMenuOpen(false)} aria-label="Close sidebar"/>}
    <div className="workarea"><header className="topbar"><div className="topbar-left"><button className="mobile-menu icon-button" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={20}/></button><span className="crumb">Workspace</span><span className="slash">/</span><span className="crumb-active">{activeNav.title}</span></div>
      <div className="topbar-right"><span className={`source-indicator ${source === "sosovalue" ? "source-live" : ""}`}><span className="pulse-dot"/> {sourceLabel}</span><button className="topbar-action" onClick={() => navigate("data")}><Settings2 size={16}/><span>Data settings</span></button><div className="avatar">IF</div></div>
    </header>
    <main className="main-content">
      {(warning || message) && <div role="status" className={`notice ${warning ? "notice-error" : "notice-good"}`}><div>{warning ? <CircleAlert size={18}/> : <Check size={18}/>}<span>{warning || message}</span></div><button onClick={() => {setWarning(""); setMessage("");}} aria-label="Dismiss notification"><X size={17}/></button></div>}

      {section === "overview" && <>
        <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot"/> YOUR INVESTMENT WORKSPACE</div><h1>Build conviction.<br/><span className="gradient-text">Not just a portfolio.</span></h1><p>Design transparent crypto indexes, test ideas against history, and keep allocations in balance — with data you can verify.</p><div className="hero-actions"><button className="primary-button" onClick={() => navigate("builder")}><Plus size={17}/> Create new index <ArrowRight size={17}/></button><button className="secondary-button" onClick={() => navigate("data")}><Database size={17}/> Connect market data</button></div></div><div className="hero-art" aria-hidden="true"><div className="art-orbit orbit-a"/><div className="art-orbit orbit-b"/><div className="art-core"><Layers3 size={62} strokeWidth={1.3}/></div><span className="art-chip art-chip-top">01 / DESIGN</span><span className="art-chip art-chip-bottom">02 / ANALYZE</span></div></div>
        <div className="stats-grid"><Stat label="Saved indexes" value={String(saved.length)} foot="Stored in your browser" icon={<Layers3 size={20}/>}/><Stat label="Loaded assets" value={String(assets.length)} foot={sourceLabel} icon={<Wallet size={20}/>}/><Stat label="Current index" value={composition.length ? `${composition.length} assets` : "Not built"} foot={composition.length ? `${perc(cumulative, 0)} allocated` : "Create one to begin"} icon={<Target size={20}/>}/><Stat label="Last backtest" value={result ? perc(result.totalReturn) : "Not run"} foot={result ? `${result.observationCount} observations` : "Requires actual price history"} icon={<Activity size={20}/>}/></div>
        <div className="overview-grid"><Card title="Portfolio composition" aside={composition.length ? <button className="text-button" onClick={() => navigate("builder")}>View builder <ArrowRight size={15}/></button> : <span className="muted tiny">Rules-based allocations</span>}>{composition.length ? <AllocDonut composition={composition}/> : <Empty icon={<Layers3 size={24}/>} title="Your first index starts here" desc="Select assets, choose a weighting method and calculate a real allocation — no placeholder percentages." action={<button className="small-primary" onClick={() => navigate("builder")}>Open index builder <ArrowRight size={15}/></button>}/>}</Card>
          <Card title="Performance research" aside={<span className="chip">Historical simulation</span>}>{result ? <><GrowthChart result={result} benchmark={benchmark}/><div className="inline-metrics"><div><span>Total return</span><strong className={result.totalReturn >= 0 ? "positive" : "negative"}>{perc(result.totalReturn)}</strong></div><div><span>Max drawdown</span><strong>{perc(result.maxDrawdown)}</strong></div></div></> : <Empty icon={<TrendingUp size={24}/>} title="No performance invented" desc="Backtesting activates when you load daily closing prices for the assets in your index." action={<button className="small-primary" onClick={() => navigate("backtest")}>Go to backtesting <ArrowRight size={15}/></button>}/>}</Card></div>
        <Card title="Market universe" aside={<button className="text-button" onClick={() => navigate("data")}>Manage data <ArrowRight size={15}/></button>}>
          {assets.length ? <div className="table-overflow"><table className="data-table"><thead><tr><th>Asset</th><th>Price (USD)</th><th>Market cap</th><th>24h volume</th><th>Source</th></tr></thead><tbody>{assets.slice(0, 7).map((a, i) => <tr key={a.id}><td><div className="asset-name"><div className="asset-avatar" style={{ background: `${TONES[i%TONES.length]}25`, color: TONES[i%TONES.length] }}>{a.symbol.slice(0, 2)}</div><span><strong>{a.name}</strong><small>{a.symbol}</small></span></div></td><td>{money(a.price)}</td><td>{niceNum(a.marketCap)}</td><td>{niceNum(a.volume24h)}</td><td><span className="small-chip">{source === "sosovalue" ? "SoSoValue" : "Imported"}</span></td></tr>)}</tbody></table></div> : <Empty icon={<Database size={24}/>} title="Connect data to unlock the workspace" desc="Add a SoSoValue API key or upload your own CSV of actual asset prices to begin." action={<button className="small-primary" onClick={() => navigate("data")}>Set up data <ArrowRight size={15}/></button>}/>}
        </Card>
      </>}

      {section === "builder" && <>
        <div className="section-heading"><div><div className="eyebrow">INDEX STUDIO / 01</div><h1>AI Index Builder</h1><p>Translate an investment idea into auditable, rules-based allocations.</p></div><div className="heading-actions"><button className="secondary-button" onClick={() => navigate("data")}><Database size={16}/> Data source</button><button className="primary-button" onClick={saveIndex} disabled={!composition.length}><Save size={17}/> Save index</button></div></div>
        <div className="builder-grid"><div className="builder-left">
          <Card className="prompt-card"><div className="panel-heading"><h3><Sparkles size={18} className="violet-icon"/> Describe your investment idea</h3><span className="chip">{status?.aiConfigured ? "OpenAI available" : "Rules parser available"}</span></div><label className="field-label" htmlFor="idea">Your strategy prompt</label><textarea id="idea" className="text-area" rows={4} value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Example: Build an equal-weighted DeFi index with moderate risk..."/><div className="prompt-bottom"><span>AI interprets intent; the math engine decides the weights.</span><button className="primary-button" onClick={() => void interpret()} disabled={busy === "interpret"}>{busy === "interpret" ? <Loader2 className="spin" size={17}/> : <Sparkles size={17}/>} Interpret idea</button></div>{interpretMode !== "none" && <div className="interpret-box"><strong>{interpretMode === "ai" ? "AI-assisted interpretation" : "Rules-based interpretation"}</strong><p>{explanation}</p></div>}</Card>
          <Card title="Index configuration"><div className="form-grid"><div className="form-field full"><label className="field-label" htmlFor="index-name">Index name</label><input id="index-name" className="text-input" value={name} onChange={e => setName(e.target.value)} maxLength={70}/></div><div className="form-field full"><span className="field-label">Investment theme</span><div className="theme-pills">{THEMES.map(t => <button key={t} className={`theme-pill ${theme===t ? "theme-active" : ""}`} onClick={() => applyTheme(t)}>{t}</button>)}</div>{theme !== "Custom" && <button className="text-button" style={{marginTop:9}} disabled={!status?.marketConfigured || busy === "market"} onClick={() => void fetchLive(UNIVERSES[theme])}><RefreshCcw size={14}/> Load this theme from SoSoValue</button>}</div><div className="form-field"><label className="field-label" htmlFor="weighting">Weighting method</label><select id="weighting" className="text-input" value={weighting} onChange={e => setWeighting(e.target.value as Weighting)}><option value="equal">Equal weight</option><option value="market-cap">Market-cap weighted</option><option value="capped">Capped market cap</option></select></div><div className="form-field"><label className="field-label" htmlFor="max-weight">Maximum allocation (%)</label><input id="max-weight" className="text-input" type="number" min="10" max="100" step="1" value={maxWeight} onChange={e => setMaxWeight(Number(e.target.value))} disabled={weighting!=="capped"}/></div></div><p className="subtle-note"><ShieldCheck size={15}/> Preset themes are editorial starter lists, not official provider sector membership. Verify eligibility and liquidity for your own strategy.</p></Card>
          <Card title="Choose eligible assets" aside={<span className="chip">{selectedAssets.length} selected</span>}><div className="search-input"><Search size={17}/><input placeholder="Search loaded assets..." value={search} onChange={e => setSearch(e.target.value)}/></div>{!assets.length ? <Empty title="No assets available" desc="Connect SoSoValue or import a snapshot CSV to populate the asset selector." action={<button className="small-primary" onClick={() => navigate("data")}>Load asset data <ArrowRight size={15}/></button>}/> : <div className="asset-picker">{filteredAssets.map((a,i) => <label key={a.id} className="asset-picker-row"><input type="checkbox" checked={selected.includes(a.id)} onChange={e => setSelected(old => e.target.checked ? [...old,a.id] : old.filter(id=>id!==a.id))}/><span className="asset-avatar small" style={{background:`${TONES[i%TONES.length]}24`,color:TONES[i%TONES.length]}}>{a.symbol.slice(0,2)}</span><span className="asset-picker-name"><strong>{a.symbol}</strong><small>{a.name}</small></span><span className="asset-price">{money(a.price)}</span></label>)}{!filteredAssets.length && <p className="muted">No assets match this search.</p>}</div>}<button className="full-primary" onClick={createIndex} disabled={selectedAssets.length<2}><WandSparkles size={17}/> Calculate index allocation <ArrowRight size={17}/></button></Card>
        </div><div className="builder-right"><Card title="Your index preview" aside={composition.length ? <span className="status-ready"><Check size={14}/> Calculated</span> : <span className="chip">Awaiting calculation</span>}>{composition.length ? <><div className="index-identity"><div className="index-logo"><Layers3 size={25}/></div><div><strong>{name}</strong><span>{theme} · {weighting.replace("-", " ")}</span></div></div><AllocDonut composition={composition}/><div className="index-summary"><div><span>Constituents</span><strong>{composition.length}</strong></div><div><span>Allocation total</span><strong>{perc(cumulative, 2)}</strong></div><div><span>Risk approach</span><strong>Rules-based</strong></div></div><button className="full-secondary" onClick={() => navigate("backtest")}>Continue to backtesting <ArrowRight size={16}/></button></> : <Empty icon={<Target size={24}/>} title="An index worth explaining" desc="Choose assets and a weighting methodology, then build an index to see calculated weights and exposures."/>}</Card>
          <Card title="Construction rules"><div className="rules-list"><div><div className="rule-icon"><Check size={16}/></div><span><strong>Deterministic allocations</strong><small>Weights always sum to 100% within floating-point tolerance.</small></span></div><div><div className="rule-icon"><Check size={16}/></div><span><strong>Market-cap validation</strong><small>No invented market cap for missing values.</small></span></div><div><div className="rule-icon"><Check size={16}/></div><span><strong>Execution stays off</strong><small>Recommendations and simulation only; no trading permissions.</small></span></div></div></Card>
        </div></div>
      </>}

      {section === "backtest" && <>
        <div className="section-heading"><div><div className="eyebrow">RESEARCH LAB / 02</div><h1>Historical backtesting</h1><p>Calculate simulated outcomes using observed daily closing prices, not predicted performance.</p></div><button className="secondary-button" onClick={() => navigate("data")}><FileUp size={16}/> Import price history</button></div>
        <Card className="backtest-config"><div className="config-row"><div className="form-field"><label className="field-label">Starting capital ($)</label><input className="text-input" type="number" min="1" value={portfolioValue} onChange={e=>setPortfolioValue(Number(e.target.value))}/></div><div className="form-field"><label className="field-label">Rebalance every (days)</label><select className="text-input" value={rebalanceDays} onChange={e=>setRebalanceDays(Number(e.target.value))}><option value={7}>7 days</option><option value={30}>30 days</option><option value={60}>60 days</option><option value={90}>90 days</option></select></div><div className="form-field"><label className="field-label">Trading cost (bps)</label><input className="text-input" type="number" min="0" max="1000" value={feeBps} onChange={e=>setFeeBps(Number(e.target.value))}/></div><div className="config-actions"><button className="secondary-button" onClick={() => void fetchHistory()} disabled={busy === "history" || source!=="sosovalue" || !composition.length}>{busy === "history" ? <Loader2 className="spin" size={16}/> : <CloudDownload size={16}/>} Fetch history</button><button className="primary-button" onClick={performBacktest} disabled={!composition.length || !candles.length}><Activity size={16}/> Run backtest</button></div></div><p className="subtle-note">{candles.length} daily price observations loaded · {composition.length} assets in current index. Backtest uses fixed current constituents, historical daily returns and simulated rebalancing fees; it may have survivorship bias.</p></Card>
        {result ? <><div className="stats-grid"><Stat label="Total return" value={perc(result.totalReturn)} foot={`${result.from} to ${result.to}`} icon={<TrendingUp size={20}/>}/><Stat label="Ending value" value={money(result.finalValue)} foot={`Starting at ${money(result.initialValue)}`} icon={<Wallet size={20}/>}/><Stat label="Annualized volatility" value={perc(result.annualVolatility)} foot="Daily sample standard deviation × √365" icon={<Gauge size={20}/>}/><Stat label="Maximum drawdown" value={perc(result.maxDrawdown)} foot={`${result.observationCount} overlapping days`} icon={<Activity size={20}/>}/></div><Card title="Normalized performance chart" aside={<div className="chart-keys"><span><i className="line-key violet-line"/> IndexForge</span>{benchmark.length>0&&<span><i className="line-key green-line"/> SSI benchmark</span>}</div>}><GrowthChart result={result} benchmark={benchmark}/><button className="text-button" onClick={() => downloadFile("indexforge-backtest.csv", csvEncode(result.points.map(p=>({date:p.date,value:p.value,drawdown_pct:100*p.drawdown}))), "text/csv") }><Download size={15}/> Export daily results</button></Card></> : <Card title="Simulation report"><Empty icon={<BarChart3 size={25}/>} title="Ready when your prices are" desc="Build an index, fetch up to 90 days of SoSoValue history or import historical CSV, then run a cost-aware simulation." action={<button className="small-primary" onClick={() => navigate(composition.length ? "data" : "builder")}>{composition.length ? "Import history" : "Build an index"} <ArrowRight size={15}/></button>}/></Card>}
        <div className="disclosure"><CircleAlert size={19}/><p><strong>Backtesting limitations:</strong> historical results are not forecasts. The simulation selects today's constituents retrospectively, excludes delisted assets, ignores taxes and assumes daily closing-price fills. SoSoValue historical API access currently covers approximately three months. Neither results nor comparisons imply guaranteed returns.</p></div>
      </>}

      {section === "rebalance" && <>
        <div className="section-heading"><div><div className="eyebrow">PORTFOLIO TOOLS / 03</div><h1>Rebalancing studio</h1><p>Measure drift between your current holdings and target index weights.</p></div></div>
        {!composition.length ? <Card><Empty icon={<SlidersHorizontal size={25}/>} title="Build an index first" desc="Rebalancing requires a target composition to compare against existing holdings." action={<button className="small-primary" onClick={() => navigate("builder")}>Open builder <ArrowRight size={16}/></button>}/></Card> : <><Card title="Portfolio settings"><div className="config-row"><div className="form-field"><label className="field-label">Portfolio value ($)</label><input className="text-input" type="number" min="1" value={portfolioValue} onChange={e=>setPortfolioValue(Number(e.target.value))}/></div><div className="form-field"><label className="field-label">Minimum drift for action (%)</label><input className="text-input" type="number" min="0" max="100" step="0.5" value={threshold} onChange={e=>setThreshold(Number(e.target.value))}/></div><div className="config-actions"><button className="secondary-button" onClick={()=>setCurrentPct(Object.fromEntries(composition.map(c=>[c.asset.id,c.weight*100])))}><RefreshCcw size={16}/> Reset to target</button></div></div></Card><Card title="Current vs. target allocations" aside={<span className="chip">Edit your current %</span>}><div className="table-overflow"><table className="data-table"><thead><tr><th>Asset</th><th>Target</th><th>Current %</th><th>Drift</th><th>Suggested adjustment</th></tr></thead><tbody>{composition.map((c,i)=>{const row=rebalance?.rows.find(r=>r.symbol===c.asset.symbol);return <tr key={c.asset.id}><td><div className="asset-name"><div className="asset-avatar" style={{background:`${TONES[i%TONES.length]}25`,color:TONES[i%TONES.length]}}>{c.asset.symbol.slice(0,2)}</div><strong>{c.asset.symbol}</strong></div></td><td>{perc(c.weight,2)}</td><td><input className="table-input" aria-label={`Current percentage for ${c.asset.symbol}`} type="number" min="0" max="100" step="0.1" value={currentPct[c.asset.id] ?? 0} onChange={e=>setCurrentPct(prev=>({...prev,[c.asset.id]:Number(e.target.value)}))}/></td><td>{row?perc(row.drift,2):"—"}</td><td>{row ? <span className={`action-label action-${row.action.toLowerCase()}`}>{row.action} {row.action === "HOLD" ? "" : money(Math.abs(row.usdChange))}</span> : "—"}</td></tr>})}</tbody></table></div>{rebalance?.error ? <p className="form-error"><CircleAlert size={16}/>{rebalance.error}</p> : <><div className="allocation-note"><ShieldCheck size={17}/> Validated to 100% current allocation. Suggestions are hypothetical, not trade instructions or orders.</div><button className="secondary-button" onClick={()=>downloadFile("indexforge-rebalance.csv",csvEncode((rebalance?.rows||[]).map(r=>({symbol:r.symbol,target_pct:r.target*100,current_pct:r.current*100,drift_pct:r.drift*100,usd_change:r.usdChange,action:r.action}))),"text/csv")}><Download size={16}/> Export rebalance plan</button></>}</Card></>}
      </>}

      {section === "benchmarks" && <>
        <div className="section-heading"><div><div className="eyebrow">SOSOVALUE INDICES / 04</div><h1>SSI benchmark explorer</h1><p>Inspect official SoSoValue index constituents and historical daily closes.</p></div><button className="secondary-button" onClick={()=>void loadBenchmarks()} disabled={busy==="benchmarks"}><RefreshCcw size={16} className={busy==="benchmarks"?"spin":""}/> Load SSI list</button></div>
        <Card title="Choose a SoSoValue index"><div className="config-row"><div className="form-field wide"><label className="field-label" htmlFor="ticker">SSI ticker</label><div className="ticker-control"><input id="ticker" className="text-input" list="ssi-options" placeholder="e.g. ssimag7" value={benchmarkTicker} onChange={e=>setBenchmarkTicker(e.target.value.toLowerCase())}/><datalist id="ssi-options">{benchmarkTickers.map(t=><option key={t} value={t}/>)}</datalist></div></div><div className="config-actions"><button className="primary-button" onClick={()=>void loadBenchmark()} disabled={!benchmarkTicker || busy==="benchmark"}>{busy==="benchmark"?<Loader2 size={16} className="spin"/>:<Search size={16}/>} Analyze benchmark</button></div></div><p className="subtle-note">Official benchmark information is requested live from SoSoValue. No benchmark or weights appear until a successful response.</p></Card>
        {benchmark.length ? <div className="benchmark-grid"><Card title={`${benchmarkTicker.toUpperCase()} · daily close history`}><div className="chart-box"><ResponsiveContainer width="100%" height={276}><LineChart data={benchmark.map(p=>({date:p.date.slice(5),value:p.close}))} margin={{top:10,right:12,bottom:3,left:-15}}><CartesianGrid stroke="#263242" vertical={false} strokeDasharray="4 5"/><XAxis dataKey="date" tick={{fill:"#8e9baa",fontSize:11}} tickLine={false} axisLine={false} minTickGap={25}/><YAxis tick={{fill:"#8e9baa",fontSize:11}} axisLine={false} tickLine={false} domain={["auto","auto"]}/><Tooltip contentStyle={{background:"#172333",border:"1px solid #344154",borderRadius:10}}/><Line type="monotone" dataKey="value" stroke="#61dac4" strokeWidth={3} dot={false} isAnimationActive={false}/></LineChart></ResponsiveContainer></div><p className="subtle-note">{benchmark.length} observations · latest date {benchmark[benchmark.length-1].date}</p></Card><Card title="Official constituents"><div className="constituent-list">{constituents.map((c,i)=><div key={`${c.symbol}-${i}`} className="constituent-row"><span><span className="legend-dot" style={{background:TONES[i%TONES.length]}}/>{c.symbol.toUpperCase()}</span><strong>{perc(c.weight,2)}</strong></div>)}</div></Card></div> : <Card><Empty icon={<Layers3 size={24}/>} title="Explore official SSI data" desc="Enter an index ticker such as ssimag7 and analyze it to load provider-reported constituents, weights and price history." action={<button className="small-primary" onClick={()=>{setBenchmarkTicker("ssimag7");}}>Use ssimag7 <ArrowRight size={15}/></button>}/></Card>}
        <div className="disclosure"><ExternalLink size={18}/><p>Source: <a href="https://sosovalue.com/developer/data/index" target="_blank" rel="noopener noreferrer">SoSoValue Index API</a>. IndexForge custom portfolios are independently constructed; they are not official SSI products.</p></div>
      </>}

      {section === "saved" && <><div className="section-heading"><div><div className="eyebrow">YOUR LIBRARY / 05</div><h1>Saved indexes</h1><p>Keep the strategies you develop, export them, and resume research.</p></div><button className="primary-button" onClick={()=>navigate("builder")}><Plus size={17}/> New index</button></div>{saved.length ? <div className="saved-grid">{saved.map((s,i)=><Card key={s.id} className="saved-card"><div className="saved-icon" style={{background:`${TONES[i%TONES.length]}1e`,color:TONES[i%TONES.length]}}><Layers3 size={23}/></div><h3>{s.name}</h3><p>{s.theme} · {s.weighting.replace("-"," ")}</p><div className="saved-meta"><span>{s.composition.length} assets</span><span>{new Date(s.createdAt).toLocaleDateString()}</span></div><div className="saved-buttons"><button className="small-primary" onClick={()=>openSaved(s)}>Open <ArrowRight size={15}/></button><button className="icon-button outline" title="Export JSON" aria-label={`Export ${s.name}`} onClick={()=>downloadFile(`indexforge-${s.id}.json`,JSON.stringify(s,null,2),"application/json")}><Download size={16}/></button><button className="icon-button outline danger" title="Delete index" aria-label={`Delete ${s.name}`} onClick={()=>{if(window.confirm(`Delete ${s.name} from this browser?`)) persist(saved.filter(x=>x.id!==s.id));}}><Trash2 size={16}/></button></div></Card>)}</div> : <Card><Empty icon={<BookOpen size={24}/>} title="Your library is empty" desc="Build an index and select Save. Strategies are stored only in this browser until you export them." action={<button className="small-primary" onClick={()=>navigate("builder")}>Create an index <ArrowRight size={15}/></button>}/></Card>}</>}

      {section === "data" && <><div className="section-heading"><div><div className="eyebrow">DATA INFRASTRUCTURE / 06</div><h1>Data center</h1><p>Choose transparent live market data or import your own asset snapshots and price history.</p></div></div>
        <div className="data-grid"><Card title="SoSoValue API"><div className="integration-title"><div className="integration-logo"><Database size={24}/></div><div><strong>SoSoValue Market Intelligence</strong><p>Server-side API integration</p></div><span className={`integration-badge ${status?.marketConfigured?"connected":"unconfigured"}`}>{status?.marketConfigured?"Configured":"Not configured"}</span></div><p className="integration-description">Market snapshots, daily price history and SSI index information are retrieved through protected Next.js API routes. Your key is never sent to the browser.</p><div className="integration-meta"><span><Check size={15}/> Official v1 endpoints</span><span><ShieldCheck size={15}/> Private server key</span></div><div className="form-field" style={{marginBottom:13}}><label className="field-label" htmlFor="tickers">Asset tickers (up to 12)</label><input id="tickers" className="text-input" value={tickerInput} onChange={e=>setTickerInput(e.target.value)} placeholder="BTC, ETH, SOL, LINK" /></div><button className="full-primary" disabled={busy==="market"||!status?.marketConfigured} onClick={()=>void fetchLive(tickerInput.split(",").map(s=>s.trim().toUpperCase()).filter(Boolean))}>{busy==="market"?<Loader2 className="spin" size={17}/>:<RefreshCcw size={17}/>} {status?.marketConfigured?"Refresh live market data":"Add SOSOVALUE_API_KEY to .env.local"}</button><a className="integration-link" href="https://sosovalue.com/developer/docs" target="_blank" rel="noopener noreferrer">API documentation <ExternalLink size={14}/></a></Card>
          <Card title="Import your own dataset"><div className="import-tile"><div className="import-icon"><FileSpreadsheet size={23}/></div><div><strong>Market snapshot CSV</strong><p>symbol, name, price, marketCap, volume24h</p></div><label className="file-button"><FileUp size={16}/> Upload<input type="file" accept=".csv,text/csv" onChange={e=>void handleCSV(e,"snapshot")} hidden/></label></div><div className="import-tile"><div className="import-icon"><BarChart3 size={23}/></div><div><strong>Historical daily CSV</strong><p>date, symbol, close · import after assets</p></div><label className={`file-button ${!assets.length?"disabled":""}`}><FileUp size={16}/> Upload<input disabled={!assets.length} type="file" accept=".csv,text/csv" onChange={e=>void handleCSV(e,"history")} hidden/></label></div><div className="template-links"><button className="text-button" onClick={()=>downloadFile("indexforge-market-template.csv","symbol,name,price,marketCap,volume24h\n","text/csv")}><Download size={15}/> Market template</button><button className="text-button" onClick={()=>downloadFile("indexforge-history-template.csv","date,symbol,close\n","text/csv")}><Download size={15}/> History template</button></div><p className="subtle-note">No sample prices are prefilled. Import real values you own and have permission to use.</p></Card></div>
        <Card title="Data health and configuration"><div className="health-grid"><div><span>Active source</span><strong>{sourceLabel}</strong></div><div><span>Assets available</span><strong>{assets.length}</strong></div><div><span>History rows</span><strong>{candles.length}</strong></div><div><span>OpenAI API</span><strong>{status?.aiConfigured?"Configured":"Rules parser only"}</strong></div><div><span>Last provider snapshot</span><strong>{snapshotAt?new Date(snapshotAt).toLocaleString():"Not available"}</strong></div><div><span>Saved index storage</span><strong>Local browser</strong></div></div></Card>
        <div className="disclosure"><ShieldCheck size={19}/><p><strong>Environment setup:</strong> Create <code>frontend/.env.local</code> with <code>SOSOVALUE_API_KEY=...</code> and optionally <code>OPENAI_API_KEY=...</code>, then restart the development server. Never use <code>NEXT_PUBLIC_</code> for secret keys. With no key, CSV import still enables index construction, historical simulation and rebalance calculations.</p></div>
      </>}
    </main><footer className="footer"><span>© IndexForge AI · Transparent crypto index research</span><span>Built with SoSoValue integration · No live trading</span></footer></div>
  </div>;
}
