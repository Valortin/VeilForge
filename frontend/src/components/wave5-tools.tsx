"use client";

import { useEffect, useMemo, useState, type ChangeEvent, type ReactNode } from "react";
import { Activity, ArrowRight, BellRing, CheckCircle2, CircleAlert, Download, FileLock2, FileUp, Fingerprint, Globe2, LockKeyhole, MessageSquare, RefreshCcw, ShieldCheck, Sparkles } from "lucide-react";
import type { BacktestResult, Composition, DataSource, RebalanceInstruction, StoredIndex, Theme, Weighting } from "@/lib/types";
import { downloadFile } from "@/lib/imports";
import { rebalancePlan } from "@/lib/engine";
import { assessPortfolio, asActionableInstructions, makeRebalanceCsv } from "@/lib/wave5";
import { decryptReview, encryptReview, type ReviewEnvelope, type ReviewRequest, type ReviewResponse } from "@/lib/collaboration";

type Tool = "insights" | "collaboration" | "chains" | "monitor" | "zk";
type ChainResult = { address: string; checkedAt: string; networks: Array<{ id: string; name: string; symbol: string; balance: string | null; error?: string; explorerUrl?: string }> };
const getError = (value: unknown) => value instanceof Error ? value.message : "Something went wrong.";
const TOOL_LIST: { id: Tool; title: string; icon: typeof Sparkles }[] = [
  { id: "insights", title: "Private Insights", icon: Sparkles },
  { id: "collaboration", title: "Collaboration", icon: MessageSquare },
  { id: "chains", title: "Cross-chain Explorer", icon: Globe2 },
  { id: "monitor", title: "Auto Drift Watch", icon: BellRing },
  { id: "zk", title: "ZK Readiness", icon: Fingerprint }
];
function Panel({ title, children, subtitle }: { title: string; subtitle?: string; children: ReactNode }) {
  return <section className="panel vf5-panel"><div className="vf5-heading"><h3>{title}</h3>{subtitle && <p>{subtitle}</p>}</div>{children}</section>;
}
export default function WaveFiveTools({ composition, currentPct, backtest, portfolioValue, threshold, indexName, theme, weighting, maxWeight, source }: {
  composition: Composition[];
  currentPct: Record<string, number>;
  backtest: BacktestResult | null;
  portfolioValue: number;
  threshold: number;
  indexName: string;
  theme: Theme;
  weighting: Weighting;
  maxWeight: number;
  source: DataSource;
}) {
  const [tool, setTool] = useState<Tool>("insights");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [aiConsent, setAiConsent] = useState(false);
  const [narrative, setNarrative] = useState("");
  const [owner, setOwner] = useState("Portfolio owner");
  const [reviewer, setReviewer] = useState("Reviewer");
  const [passphrase, setPassphrase] = useState("");
  const [reviewDoc, setReviewDoc] = useState<ReviewRequest | null>(null);
  const [responseDoc, setResponseDoc] = useState<ReviewResponse | null>(null);
  const [reviewText, setReviewText] = useState("");
  const [verdict, setVerdict] = useState<ReviewResponse["verdict"]>("comment");
  const [address, setAddress] = useState("");
  const [chainConsent, setChainConsent] = useState(false);
  const [chains, setChains] = useState<ChainResult | null>(null);
  const [watchEnabled, setWatchEnabled] = useState(false);
  const [watchAt, setWatchAt] = useState("");
  const [watchResults, setWatchResults] = useState<RebalanceInstruction[]>([]);
  const [watchError, setWatchError] = useState("");
  const metrics = useMemo(() => {
    try { return composition.length ? assessPortfolio(composition, currentPct, backtest) : null; }
    catch { return null; }
  }, [composition, currentPct, backtest]);

  function ok(text: string) { setNotice(text); setError(""); }
  function fail(text: string) { setError(text); setNotice(""); }

  async function getNarrative() {
    if (!metrics || !aiConsent) { fail("Build an index and opt in to the summarized AI request."); return; }
    setBusy("ai"); setNarrative("");
    try {
      // Only categorical risk levels leave the browser, not symbol names or holdings.
      const res = await fetch("/api/recommendations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(metrics.summary) });
      const body = await res.json() as { narrative?: string; error?: string };
      if (!res.ok || !body.narrative) throw new Error(body.error || "No AI narrative was returned.");
      setNarrative(body.narrative); ok("AI explanation returned. Only risk-category bands were shared.");
    } catch (e) { fail(getError(e)); } finally { setBusy(""); }
  }
  async function createReview() {
    if (composition.length < 2) { fail("Create a portfolio index before sharing it."); return; }
    if (!owner.trim() || !reviewer.trim()) { fail("Enter an owner and reviewer name."); return; }
    setBusy("encrypt");
    try {
      const id = crypto.randomUUID();
      const snapshot: StoredIndex = { id: crypto.randomUUID(), name: indexName, theme, weighting, maxWeight: maxWeight / 100, createdAt: new Date().toISOString(), source, composition };
      const request: ReviewRequest = { kind: "review-request", version: 1, id, owner: owner.trim().slice(0, 80), reviewer: reviewer.trim().slice(0, 80), createdAt: new Date().toISOString(), index: snapshot };
      const sealed = await encryptReview(request, passphrase);
      downloadFile(`veilforge-review-request-${id}.json`, JSON.stringify(sealed, null, 2), "application/json");
      setReviewDoc(request); setResponseDoc(null); ok("Encrypted review request created locally. Share the passphrase separately.");
    } catch (e) { fail(getError(e)); } finally { setBusy(""); }
  }
  async function importReview(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return;
    setBusy("decrypt");
    try {
      if (file.size > 2100000) throw new Error("Encrypted review file is too large.");
      const doc = await decryptReview(JSON.parse(await file.text()) as ReviewEnvelope, passphrase);
      if (doc.kind === "review-request") {
        setReviewDoc(doc); setResponseDoc(null);
        ok("Review request decrypted in the browser. The reviewer can inspect the included snapshot and respond.");
      } else {
        if (!reviewDoc || doc.requestId !== reviewDoc.id) throw new Error("This response does not match the loaded review request. Open the original request first.");
        setResponseDoc(doc); ok("Matched review response decrypted. Reviewer names are self-declared, not cryptographically authenticated.");
      }
    } catch (e) { fail(getError(e)); } finally { setBusy(""); event.target.value = ""; }
  }
  async function sendReview() {
    if (!reviewDoc) { fail("Open a review request first."); return; }
    if (!reviewText.trim() || reviewText.length > 2000) { fail("Enter feedback between 1 and 2,000 characters."); return; }
    setBusy("encrypt");
    try {
      const response: ReviewResponse = { kind: "review-response", version: 1, id: crypto.randomUUID(), requestId: reviewDoc.id, reviewer: reviewer.trim().slice(0, 80) || "Reviewer", createdAt: new Date().toISOString(), verdict, feedback: reviewText.trim() };
      const sealed = await encryptReview(response, passphrase);
      downloadFile(`veilforge-review-response-${response.id}.json`, JSON.stringify(sealed, null, 2), "application/json");
      ok("Encrypted review response created locally. Return it to the owner out-of-band.");
    } catch (e) { fail(getError(e)); } finally { setBusy(""); }
  }
  async function scanChains() {
    if (!chainConsent) { fail("Consent is required before checking a public address through RPC providers."); return; }
    setBusy("chains"); setChains(null);
    try {
      const res = await fetch("/api/chains", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address: address.trim() }) });
      const body = await res.json() as ChainResult & { error?: string };
      if (!res.ok) throw new Error(body.error || "Cross-chain lookup failed.");
      setChains(body); ok("Read-only public native-asset balances fetched from EVM networks.");
    } catch (e) { fail(getError(e)); } finally { setBusy(""); }
  }
  useEffect(() => {
    if (!watchEnabled || composition.length < 2) { setWatchResults([]); setWatchError(""); return; }
    const evaluate = () => {
      try {
        const rows = rebalancePlan(composition, currentPct, portfolioValue, threshold);
        setWatchResults(asActionableInstructions(rows)); setWatchAt(new Date().toISOString()); setWatchError("");
      } catch (e) { setWatchResults([]); setWatchError(getError(e)); }
    };
    evaluate();
    const timer = window.setInterval(evaluate, 60000);
    return () => window.clearInterval(timer);
  }, [watchEnabled, composition, currentPct, portfolioValue, threshold]);

  return <div className="vf5-root">
    <div className="section-heading"><div><div className="eyebrow">VEILFORGE / WAVE 5</div><h1>Privacy and collaboration</h1><p>Real local privacy tools, controlled AI summaries, read-only chain data, and user-approved portfolio reviews.</p></div><span className="chip">No custody · No auto trades</span></div>
    <div className="vf5-tabs" role="tablist" aria-label="Wave 5 tools">{TOOL_LIST.map(item => <button key={item.id} role="tab" aria-selected={tool===item.id} className={`vf5-tab ${tool===item.id ? "vf5-tab-active" : ""}`} onClick={()=>{setTool(item.id);setError("");setNotice("");}}><item.icon size={16}/>{item.title}</button>)}</div>
    {error && <div className="notice notice-error" role="alert"><CircleAlert size={17}/>{error}</div>}
    {notice && <div className="notice notice-good" role="status"><CheckCircle2 size={17}/>{notice}</div>}

    {tool === "insights" && <div className="vf5-grid">
      <Panel title="On-device portfolio insights" subtitle="Calculated locally from the current index. Asset names and holdings are never sent to this feature.">
        {!metrics ? <p className="vf5-empty">Build an index first to unlock actual portfolio analysis.</p> : <div className="vf5-stack">
          <div className="vf5-bands"><span>Concentration: <b>{metrics.summary.concentration}</b></span><span>Allocation drift: <b>{metrics.summary.allocationDrift}</b></span><span>Volatility: <b>{metrics.summary.volatility}</b></span></div>
          {metrics.insights.map(x=><div className="vf5-insight" key={x.title}><span className={`vf5-signal ${x.severity}`}/><div><strong>{x.title}</strong><p>{x.detail}</p></div></div>)}
        </div>}
      </Panel>
      <Panel title="Optional AI explanation" subtitle="Send only five categorical risk labels for a general-language summary.">
        <p className="integration-description">This option uses an external AI service. The request intentionally excludes symbols, wallet addresses, exact weights, balance amounts and strategy files. The service may still receive request metadata.</p>
        <label className="vf5-check"><input type="checkbox" checked={aiConsent} onChange={e=>setAiConsent(e.target.checked)}/> I consent to sharing summary risk categories with the AI provider.</label>
        <button className="full-primary" disabled={!metrics || !aiConsent || busy==="ai"} onClick={()=>void getNarrative()}><Sparkles size={16}/> {busy==="ai" ? "Generating…" : "Explain risk categories with AI"}</button>
        {narrative && <div className="vf5-result"><strong>AI commentary</strong><p>{narrative}</p></div>}
        <p className="subtle-note">Without OPENAI_API_KEY, the local risk report still works. General education only, not personalized investment advice.</p>
      </Panel>
    </div>}

    {tool === "collaboration" && <div className="vf5-grid">
      <Panel title="Encrypted reviewer handoff" subtitle="Create a shareable AES-GCM encrypted snapshot of the current portfolio.">
        <div className="vf5-form"><label>Owner display name<input className="text-input" maxLength={80} value={owner} onChange={e=>setOwner(e.target.value)}/></label><label>Reviewer display name<input className="text-input" maxLength={80} value={reviewer} onChange={e=>setReviewer(e.target.value)}/></label><label>Shared passphrase (12+ characters)<input className="text-input" type="password" autoComplete="off" value={passphrase} onChange={e=>setPassphrase(e.target.value)} placeholder="Share through a separate secure channel"/></label></div>
        <div className="vf5-actions"><button className="primary-button" disabled={composition.length<2 || busy==="encrypt"} onClick={()=>void createReview()}><FileLock2 size={16}/> Export encrypted request</button><label className="file-button"><FileUp size={16}/> Open encrypted file<input hidden type="file" accept=".json,application/json" onChange={e=>void importReview(e)}/></label></div>
        <p className="subtle-note">Encryption and decryption happen in-browser. This is an asynchronous file handoff, not a synchronized multi-user workspace. Anyone with the file and passphrase can see its contents.</p>
      </Panel>
      <Panel title="Review workspace" subtitle="Read an imported review request and return encrypted feedback.">
        {!reviewDoc ? <p className="vf5-empty">Open an encrypted review request to inspect its contents and submit comments.</p> : <>
          <div className="vf5-result"><strong>{reviewDoc.index.name}</strong><p>From {reviewDoc.owner} to {reviewDoc.reviewer} · {reviewDoc.index.composition.length} holdings</p><div className="vf5-tags">{reviewDoc.index.composition.map(c=><span key={c.asset.id}>{c.asset.symbol} {(c.weight*100).toFixed(1)}%</span>)}</div></div>
          <label className="vf5-label">Review outcome<select className="text-input" value={verdict} onChange={e=>setVerdict(e.target.value as ReviewResponse["verdict"])}><option value="comment">Comment only</option><option value="approve">Looks good</option><option value="needs-changes">Needs changes</option></select></label>
          <label className="vf5-label">Reviewer feedback<textarea className="text-area" rows={3} maxLength={2000} value={reviewText} onChange={e=>setReviewText(e.target.value)} placeholder="Explain your observations; no trading permissions are granted."/></label>
          <button className="full-primary" disabled={!passphrase || busy==="encrypt"} onClick={()=>void sendReview()}><Download size={16}/> Export encrypted response</button>
        </>}
        {responseDoc && <div className="vf5-result"><strong>Received feedback: {responseDoc.verdict.replace("-", " ")}</strong><p>{responseDoc.feedback}</p><small>Self-declared reviewer: {responseDoc.reviewer}</small></div>}
        <p className="subtle-note">Reviewer identity is not independently authenticated. The review format does not grant signing or execution authority.</p>
      </Panel>
    </div>}

    {tool === "chains" && <div className="vf5-grid">
      <Panel title="Public EVM balance viewer" subtitle="Read-only native ETH balances on Ethereum, Base, and Arbitrum One.">
        <label className="vf5-label">Public wallet address<input className="text-input" value={address} onChange={e=>{setAddress(e.target.value);setChains(null);}} placeholder="0x…" spellCheck={false} autoComplete="off"/></label>
        <label className="vf5-check"><input type="checkbox" checked={chainConsent} onChange={e=>setChainConsent(e.target.checked)}/> I understand this public address is sent to the server and public RPC providers.</label>
        <button className="full-primary" disabled={!chainConsent || busy==="chains"} onClick={()=>void scanChains()}><Globe2 size={16}/> {busy==="chains" ? "Checking chains…" : "Read balances across chains"}</button>
        <p className="subtle-note">No wallet connection, signatures, tokens, bridging, or trading. Public balances are not Midnight shielded balances.</p>
      </Panel>
      <Panel title="Network results" subtitle="Balance responses depend on independent public RPC availability.">
        {!chains ? <p className="vf5-empty">Enter a public EVM address and request a lookup to see actual on-chain results.</p> : <>
          <div className="vf5-chain-list">{chains.networks.map(net=><div className="vf5-chain" key={net.id}><div><strong>{net.name}</strong><small>{net.error || `Chain ${net.id}`}</small></div><div><strong>{net.balance===null ? "Unavailable" : `${net.balance} ${net.symbol}`}</strong>{net.explorerUrl && <a href={net.explorerUrl} target="_blank" rel="noreferrer">Open explorer <ArrowRight size={12}/></a>}</div></div>)}</div>
          <p className="subtle-note">Checked {new Date(chains.checkedAt).toLocaleString()}. Rates are not cached or converted to USD.</p>
        </>}
      </Panel>
    </div>}

    {tool === "monitor" && <div className="vf5-grid">
      <Panel title="Automatic allocation watch" subtitle="Recomputes allocation drift every 60 seconds while this page remains open.">
        <div className="vf5-bands"><span>Review threshold: <b>{threshold}%</b></span><span>Portfolio value: <b>{Number.isFinite(portfolioValue) ? `$${portfolioValue.toLocaleString()}` : "Invalid"}</b></span></div>
        <label className="vf5-check"><input type="checkbox" checked={watchEnabled} onChange={e=>setWatchEnabled(e.target.checked)}/> Enable in-browser drift monitoring.</label>
        <button className="secondary-button" disabled={!composition.length} onClick={()=>{try { setWatchResults(asActionableInstructions(rebalancePlan(composition, currentPct, portfolioValue, threshold))); setWatchAt(new Date().toISOString()); setWatchError(""); } catch(e) { setWatchError(getError(e)); }}}><RefreshCcw size={16}/> Start a fresh watch cycle</button>
        <p className="subtle-note">Edit allocation values and thresholds on the Rebalancing screen. Monitoring runs only while this page is open; it does not fetch holdings, place orders or send background notifications.</p>
      </Panel>
      <Panel title="Watch results" subtitle="User approval is required for any execution outside this application.">
        {!watchEnabled ? <p className="vf5-empty">Turn on the watch to calculate current drift alerts.</p> : watchError ? <p className="form-error"><CircleAlert size={16}/>{watchError}</p> : <>
          <div className="vf5-bands"><span>Actionable alerts: <b>{watchResults.length}</b></span><span>Last check: <b>{watchAt ? new Date(watchAt).toLocaleTimeString() : "Pending"}</b></span></div>
          {!watchResults.length ? <div className="vf5-result"><ShieldCheck size={16}/><span>No positions exceed the current threshold.</span></div> : <div className="vf5-chain-list">{watchResults.map(row=><div className="vf5-chain" key={row.symbol}><strong>{row.symbol}</strong><span className={row.action==="BUY" ? "positive" : "negative"}>{row.action} ${Math.abs(row.usdChange).toFixed(2)}</span></div>)}</div>}
          <button className="secondary-button" onClick={()=>downloadFile("veilforge-watch-plan.csv", makeRebalanceCsv(watchResults), "text/csv")}><Download size={16}/> Export suggested actions</button>
        </>}
      </Panel>
    </div>}

    {tool === "zk" && <div className="vf5-grid">
      <Panel title="Midnight Compact verification" subtitle="Source-level verification workflow, not a claimed on-chain proof.">
        <div className="vf5-insight"><span className="vf5-signal attention"/><div><strong>Private allocation circuit</strong><p>New fixed-slot allocation contract checks private weights sum to 10,000 basis points and each holding stays below a public cap.</p></div></div>
        <div className="vf5-result"><code>contracts/allocation-policy.compact</code><p>Compile with the Compact 0.36.1 toolchain and run private-state tests before connecting Midnight.js.</p></div>
        <p className="subtle-note">A proof of self-declared allocation inputs does not establish genuine exchange holdings. A live proof requires a compiled contract, prover, wallet connector, and tested network deployment.</p>
      </Panel>
      <Panel title="Security and delivery status" subtitle="Capabilities are labeled according to what they actually do.">
        <div className="vf5-stack"><div className="vf5-status"><LockKeyhole size={17}/><span>Encrypted reviewer exchange</span><b>Local implementation</b></div><div className="vf5-status"><Activity size={17}/><span>Local portfolio risk assessment</span><b>Local implementation</b></div><div className="vf5-status"><Globe2 size={17}/><span>Public EVM native balance reads</span><b>Live RPC when available</b></div><div className="vf5-status"><BellRing size={17}/><span>Drift alerts</span><b>Browser tab only</b></div><div className="vf5-status"><Fingerprint size={17}/><span>Compact proof generation</span><b>Not yet integrated</b></div></div>
        <a href="https://docs.midnight.network/getting-started/installation" target="_blank" rel="noreferrer" className="text-button">Midnight compiler setup <ArrowRight size={14}/></a>
      </Panel>
    </div>}
  </div>;
}
