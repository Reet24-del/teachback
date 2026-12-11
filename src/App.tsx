import { useEffect, useMemo, useRef, useState } from "react";
import { PACKS } from "./lib/packs";
import { analyzeText, loadModel } from "./lib/engine";
import { askedKey, nextQuestion, understanding, T } from "./lib/analyze";
import { parseClass, parsePack } from "./lib/parse";
import { SAMPLE_CLASS } from "./lib/samples";
import type { Analysis, Pack } from "./lib/types";

type View = "teach" | "class" | "build" | "about";
type Turn = { who: "pip" | "you"; text: string; tag?: string; id?: string };
type Log = { pack: string; title: string; when: string; understanding: number; covered: string[]; misconceptions: string[]; text: string };

const store = {
  get<T>(k: string, d: T): T { try { return JSON.parse(localStorage.getItem(k) ?? "") as T; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

export default function App() {
  const [view, setView] = useState<View>("teach");
  const [custom, setCustom] = useState<Pack[]>(() => store.get("tb.custom", []));
  const packs = useMemo(() => [...PACKS, ...custom], [custom]);
  const [packId, setPackId] = useState<string | null>(null);
  const pack = packs.find(p => p.id === packId) ?? null;
  const [modelPct, setModelPct] = useState<number | null>(null);
  const warm = () => { setModelPct(p => p ?? 0); loadModel(setModelPct).then(() => setModelPct(100)).catch(() => setModelPct(null)); };
  const startPack = (id: string) => { setPackId(id); setView("teach"); warm(); };
  const [easy, setEasyS] = useState<boolean>(() => store.get("tb.easy", false));
  const [voice, setVoiceS] = useState<boolean>(() => store.get("tb.voice", false));
  const setEasy = (v: boolean) => { setEasyS(v); store.set("tb.easy", v); };
  const setVoice = (v: boolean) => { setVoiceS(v); store.set("tb.voice", v); if (!v) window.speechSynthesis?.cancel(); };
  useEffect(() => { document.body.classList.toggle("easy", easy); }, [easy]);

  return (
    <div className="app">
      <header className="top">
        <button className="brand" aria-label="TeachBack home" onClick={() => { setPackId(null); setView("teach"); }}><span className="logo" aria-hidden="true">🐣</span> TeachBack <small>learn it by teaching it</small></button>
        <nav aria-label="Main">
          {(["teach", "class", "build", "about"] as View[]).map(v => (
            <button key={v} className={view === v ? "on" : ""} aria-current={view === v ? "page" : undefined} onClick={() => { setView(v); if (v !== "about") warm(); }}>
              {{ teach: "Teach Pip", class: "Class insights", build: "Build a concept", about: "How it works" }[v]}
            </button>))}
          {canSpeak && <button className={"toggle" + (voice ? " on" : "")} aria-pressed={voice} onClick={() => setVoice(!voice)} title="Pip reads its questions aloud">🔊 Pip speaks</button>}
          <button className={"toggle" + (easy ? " on" : "")} aria-pressed={easy} onClick={() => setEasy(!easy)} title="Bigger text, more spacing, softer contrast">Aa Easy reading</button>
        </nav>
      </header>
      {modelPct !== null && modelPct < 100 && <div className="loadbar" role="progressbar" aria-label="Model download" aria-valuemin={0} aria-valuemax={100} aria-valuenow={modelPct}><div style={{ width: modelPct + "%" }} /> <span>Loading Pip's brain on your device (one time, ~45 MB): {modelPct}%</span></div>}
      <main>
        {view === "teach" && !pack && <Home packs={packs} onPick={startPack} />}
        {view === "teach" && pack && <Session key={pack.id} pack={pack} voice={voice} onBack={() => setPackId(null)} />}
        {view === "class" && <ClassView packs={packs} />}
        {view === "build" && <Build onSave={p => { const next = [...custom.filter(c => c.id !== p.id), p]; setCustom(next); store.set("tb.custom", next); startPack(p.id); }} />}
        {view === "about" && <About />}
      </main>
      <footer>Runs entirely in your browser: nothing you type leaves your device. Free and open source (MIT). <a href="https://github.com/Reet24-del/teachback">Source on GitHub</a></footer>
    </div>
  );
}

function Home({ packs, onPick }: { packs: Pack[]; onPick: (id: string) => void }) {
  return (
    <section>
      <div className="hero">
        <h1>Getting the right answer isn't the same as understanding it.</h1>
        <p>Explain a concept to <b>Pip</b>, a curious younger student. Pip listens with an AI model that runs on your device, asks the follow-up questions a good teacher would, and pushes back on the classic misconceptions. At the end you get an <b>understanding map</b>: which key ideas you explained, which you skipped, and which wrong ideas slipped in.</p>
      </div>
      <h2>Pick something to teach</h2>
      <div className="cards">
        {packs.map(p => (
          <button key={p.id} className="card" onClick={() => onPick(p.id)}>
            <span className="emoji">{p.emoji}</span>
            <b>{p.title}</b>
            <span className="meta">{p.subject} · {p.level}</span>
            <span className="meta">{p.ideas.length} key ideas · {p.misconceptions.length} misconceptions to watch for</span>
          </button>))}
      </div>
    </section>
  );
}

const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;
export function speakable(text: string) { return text.replace(/\p{Extended_Pictographic}/gu, "").replace(/\s+/g, " ").trim(); }
function say(text: string) {
  if (!canSpeak) return;
  const u = new SpeechSynthesisUtterance(speakable(text)); u.rate = 0.95; u.lang = "en-IN";
  window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
}

function useSpeech(onText: (t: string) => void) {
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const ref = useRef<any>(null); const [on, setOn] = useState(false);
  const toggle = () => {
    if (!SR) return;
    if (on) { ref.current?.stop(); return; }
    const r = new SR(); r.lang = "en-IN"; r.interimResults = false; r.continuous = true;
    r.onresult = (e: any) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript.trim()); };
    r.onend = () => setOn(false); r.onerror = () => setOn(false);
    ref.current = r; r.start(); setOn(true);
  };
  return { supported: !!SR, on, toggle };
}

function Session({ pack, voice, onBack }: { pack: Pack; voice: boolean; onBack: () => void }) {
  const [turns, setTurns] = useState<Turn[]>([{ who: "pip", text: pack.opener }]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [resolved, setResolved] = useState<Set<string>>(new Set());
  const [asked] = useState(() => new Set<string>());
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");
  const chatEnd = useRef<HTMLDivElement>(null);
  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [turns]);
  // Read Pip's newest line aloud when "Pip speaks" is on (Web Speech API, on-device voices, no upload).
  useEffect(() => { const last = turns[turns.length - 1]; if (voice && last?.who === "pip") say(last.text); }, [turns, voice]);
  const speech = useSpeech(t => setDraft(d => (d ? d + " " : "") + t));
  const said = turns.filter(t => t.who === "you").map(t => t.text);

  // Misconceptions the student dismissed ("that's not what I meant") stop counting.
  const view = useMemo(() => {
    if (!analysis) return null;
    const misc = analysis.misconceptions.map(m => dismissed.has(m.id) || resolved.has(m.id) ? { ...m, flagged: false } : m);
    return { ...analysis, misconceptions: misc, understanding: understanding(pack, analysis.ideas, misc) };
  }, [analysis, dismissed, resolved, pack]);

  async function send() {
    const text = draft.trim(); if (!text || busy) return;
    setBusy(true); setErr("");
    const all = [...said, text];
    setTurns(t => [...t, { who: "you", text }]); setDraft("");
    try {
      const a = await analyzeText(pack, all.join("\n"));
      // Conceptual change: if Pip just challenged a misconception and this reply no longer states it, it counts as corrected.
      const last = [...turns].reverse().find(t => t.who === "pip");
      const nowResolved = new Set(resolved);
      if (last?.tag === "misconception" && last.id) {
        const reply = await analyzeText(pack, text);
        if (!reply.misconceptions.find(m => m.id === last.id)?.flagged) { nowResolved.add(last.id); setResolved(nowResolved); }
      }
      const masked = { ...a, misconceptions: a.misconceptions.map(m => dismissed.has(m.id) || nowResolved.has(m.id) ? { ...m, flagged: false } : m) };
      setAnalysis(a);
      const n = nextQuestion(pack, masked, asked);
      asked.add(askedKey(n));
      const lead = n.kind === "misconception" ? "Hmm, wait. " : n.kind === "transfer" ? "" : a.ideas.some(i => i.status === "covered") && said.length === 0 ? "Ooh, that makes some sense! " : "";
      setTurns(t => [...t, { who: "pip", text: (/^hmm/i.test(n.text) ? lead.replace("Hmm, wait. ", "") : lead) + n.text, tag: n.kind, id: n.id }]);
      if (n.kind === "done") setDone(true);
    } catch (e) { setErr("Pip couldn't load its model: " + (e as Error).message + ". Check your connection and try again."); }
    setBusy(false);
  }

  const covered = view ? view.ideas.filter(i => i.status === "covered").length : 0;
  return (
    <section className="session">
      <div className="crumbs"><button className="link" onClick={onBack}>← All concepts</button> <span>{pack.emoji} {pack.title}</span></div>
      <div className="grid">
        <div className="chat" role="log" aria-live="polite" aria-label="Conversation with Pip">
          {turns.map((t, i) => (
            <div key={i} className={"bubble " + t.who + (t.tag === "misconception" ? " push" : "")}>
              <span className="who">{t.who === "pip" ? "🐣 Pip" : "You"}</span>{t.text}
              {t.who === "pip" && canSpeak && <button className="replay" aria-label="Read this aloud" onClick={() => say(t.text)}>🔊</button>}
            </div>))}
          {busy && <div className="bubble pip thinking"><span className="who">🐣 Pip</span>thinking…</div>}
          <div ref={chatEnd} />
          {!done && <div className="composer">
            <textarea value={draft} onChange={e => setDraft(e.target.value)} placeholder={said.length ? "Answer Pip…" : "Explain it to Pip in your own words. No jargon needed."} rows={4}
              onKeyDown={e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send(); }} aria-label="Your explanation" />
            <div className="row">
              {speech.supported && <button className={"ghost" + (speech.on ? " rec" : "")} aria-pressed={speech.on} onClick={speech.toggle}>{speech.on ? "■ Stop" : "🎤 Speak"}</button>}
              <span className="tip">Ctrl+Enter to send</span>
              <button className="primary" disabled={!draft.trim() || busy} onClick={send}>{said.length ? "Answer Pip" : "Explain to Pip"}</button>
            </div>
          </div>}
          {err && <p className="err">{err}</p>}
          {said.length > 0 && <button className="finish" onClick={() => setDone(true)}>{done ? "Report below ↓" : "Finish and see my understanding map"}</button>}
        </div>
        <aside className="map">
          <h3>Understanding map</h3>
          {!view && <p className="muted">Pip is listening for {pack.ideas.length} key ideas. They stay hidden until you explain them, so the map can't give you the answers.</p>}
          {view && <>
            <div className="meter"><div style={{ width: view.understanding + "%" }} /><span>{view.understanding}% · {covered}/{pack.ideas.length} ideas</span></div>
            <ul className="ideas">
              {pack.ideas.map((idea, i) => { const r = view.ideas[i]; const show = r.status !== "missing" || done; return (
                <li key={idea.id} className={r.status}>
                  <span className="dot">{r.status === "covered" ? "✓" : r.status === "partial" ? "◐" : "○"}</span>
                  <div><b>{show ? idea.label : "Key idea " + (i + 1)}</b>
                    {r.evidence && <q>{r.evidence}</q>}
                    {done && r.status !== "covered" && <p className="hint">{idea.hint}</p>}
                  </div>
                </li>); })}
            </ul>
            {view.misconceptions.some(m => m.flagged) && <h4>Possible misconceptions</h4>}
            <ul className="miscs">
              {pack.misconceptions.map((m, i) => { const r = view.misconceptions[i]; if (!r.flagged) return null; return (
                <li key={m.id}><b>⚠ {m.label}</b><q>{r.evidence}</q>
                  {done && <p className="hint">{m.correction}</p>}
                  <button className="link" onClick={() => setDismissed(d => new Set(d).add(m.id))}>That's not what I meant</button>
                </li>); })}
            </ul>
            {pack.misconceptions.filter(m => resolved.has(m.id)).map(m => <div key={m.id} className="fixed">✓ <b>Corrected after Pip's challenge:</b> <s>{m.label}</s></div>)}
            {analysis && analysis.misconceptions.some(m => dismissed.has(m.id)) && <p className="muted small">You dismissed {analysis.misconceptions.filter(m => dismissed.has(m.id)).length} flag(s). The AI can misread; you have the last word.</p>}
          </>}
        </aside>
      </div>
      {done && view && <Report pack={pack} a={view} said={said} turns={turns} corrected={pack.misconceptions.filter(m => resolved.has(m.id)).map(m => m.label)} />}
    </section>
  );
}

function Report({ pack, a, said, turns, corrected }: { pack: Pack; a: Analysis; said: string[]; turns: Turn[]; corrected: string[] }) {
  const [saved, setSaved] = useState(false);
  const missing = pack.ideas.filter((_, i) => a.ideas[i].status !== "covered");
  const wrong = pack.misconceptions.filter((_, i) => a.misconceptions[i].flagged);
  const md = ["# TeachBack report: " + pack.title, "", "Understanding: " + a.understanding + "%", "",
    "## Ideas you explained", ...pack.ideas.filter((_, i) => a.ideas[i].status === "covered").map(x => "- ✓ " + x.label),
    ...(corrected.length ? ["", "## Misconceptions you corrected during the conversation", ...corrected.map(c => "- " + c)] : []),
    "", "## Review next", ...missing.map(x => "- " + x.label + ": " + x.hint), ...wrong.map(x => "- Misconception (" + x.label + "): " + x.correction),
    "", "## Conversation", ...turns.map(t => (t.who === "pip" ? "**Pip:** " : "**You:** ") + t.text)].join("\n");
  const save = () => {
    const log = store.get<Log[]>("tb.log", []);
    log.push({ pack: pack.id, title: pack.title, when: new Date().toISOString(), understanding: a.understanding,
      covered: a.ideas.filter(i => i.status === "covered").map(i => i.id), misconceptions: a.misconceptions.filter(m => m.flagged).map(m => m.id), text: said.join("\n") });
    store.set("tb.log", log); setSaved(true);
  };
  return (
    <div className="report" id="report">
      <h2>Your understanding map: {a.understanding}%</h2>
      <div className="cols">
        <div><h3>✓ You explained</h3><ul>{pack.ideas.filter((_, i) => a.ideas[i].status === "covered").map(x => <li key={x.id}>{x.label}</li>)}</ul>
          {corrected.length > 0 && <><h3>🔄 You changed your mind</h3><ul>{corrected.map(c => <li key={c}>You started with "<i>{c.toLowerCase()}</i>" and corrected it when Pip pushed back. That's real learning.</li>)}</ul></>}</div>
        <div><h3>📌 Review next</h3><ul>{missing.map(x => <li key={x.id}><b>{x.label}.</b> {x.hint}</li>)}{wrong.map(x => <li key={x.id} className="bad"><b>Misconception: {x.label}.</b> {x.correction}</li>)}</ul>
          {missing.length === 0 && wrong.length === 0 && <p>Nothing! Try explaining it again tomorrow without notes: spaced retrieval locks it in.</p>}</div>
      </div>
      {pack.source && <p className="muted small">Why these misconceptions: {pack.source}</p>}
      <div className="row">
        <button className="ghost" onClick={() => navigator.clipboard?.writeText(md)}>Copy report</button>
        <a className="ghost btn" download={"teachback-" + pack.id + ".md"} href={"data:text/markdown;charset=utf-8," + encodeURIComponent(md)}>Download .md</a>
        <button className="primary" onClick={save} disabled={saved}>{saved ? "Saved to this device's class log" : "Save to class log"}</button>
      </div>
    </div>
  );
}

function ClassView({ packs }: { packs: Pack[] }) {
  const [packId, setPackId] = useState("seasons");
  const pack = packs.find(p => p.id === packId)!;
  const [text, setText] = useState("");
  const [rows, setRows] = useState<{ name: string; a: Analysis }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const log = store.get<Log[]>("tb.log", []).filter(l => l.pack === packId);
  async function run() {
    setBusy(true);
    const students = parseClass(text);
    const out: { name: string; a: Analysis }[] = [];
    for (const s of students) out.push({ name: s.name, a: await analyzeText(pack, s.text) });
    setRows(out); setBusy(false);
  }
  const ideaPct = rows ? pack.ideas.map((_, i) => Math.round(100 * rows.reduce((s, r) => s + (r.a.ideas[i].status === "covered" ? 1 : r.a.ideas[i].status === "partial" ? 0.5 : 0), 0) / rows.length)) : [];
  const miscN = rows ? pack.misconceptions.map((_, i) => rows.filter(r => r.a.misconceptions[i].flagged).length) : [];
  const reteach = rows ? pack.ideas.map((x, i) => ({ x, p: ideaPct[i] })).sort((a, b) => a.p - b.p).slice(0, 2) : [];
  const topMisc = rows ? pack.misconceptions.map((x, i) => ({ x, n: miscN[i] })).filter(m => m.n > 0).sort((a, b) => b.n - a.n) : [];
  return (
    <section>
      <h1>Class insights</h1>
      <p className="lead">A teacher can't listen to forty explanations in a period. Paste your students' written explanations (one per student, separated by a line of <code>---</code>, optional <code>Name:</code> first line) and see, in seconds, which ideas the class has and which misconceptions to tackle tomorrow. All on this device: no student data is uploaded.</p>
      <div className="row">
        <label>Concept <select value={packId} onChange={e => { setPackId(e.target.value); setRows(null); }}>{packs.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
        {SAMPLE_CLASS[packId] && <button className="ghost" onClick={() => setText(SAMPLE_CLASS[packId])}>Load sample class</button>}
        {log.length > 0 && <button className="ghost" onClick={() => setText(log.map((l, i) => "Session " + (i + 1) + ":\n" + l.text).join("\n---\n"))}>Use {log.length} saved session(s)</button>}
      </div>
      <textarea rows={9} value={text} onChange={e => setText(e.target.value)} placeholder={"Asha:\nThe Earth is tilted...\n---\nRavi:\nIt's because we get closer to the Sun..."} aria-label="Class explanations" />
      <button className="primary" disabled={!text.trim() || busy} onClick={run}>{busy ? "Reading explanations…" : "Analyse class"}</button>
      {rows && <div className="classres" id="classres">
        <div className="cols">
          <div className="callout"><h3>Re-teach first</h3><ul>{reteach.map(r => <li key={r.x.id}><b>{r.x.label}</b>: only {r.p}% explained it (◐ counts half). <span className="muted">{r.x.hint}</span></li>)}</ul></div>
          <div className="callout warn"><h3>Misconceptions in the room</h3>{topMisc.length ? <ul>{topMisc.map(m => <li key={m.x.id}><b>{m.n} of {rows.length}</b>: {m.x.label}. <span className="muted">Try asking: "{m.x.probe}"</span></li>)}</ul> : <p>None detected.</p>}</div>
        </div>
        <div className="tablewrap"><table className="heat">
          <thead><tr><th>Student</th>{pack.ideas.map((x, i) => <th key={x.id} title={x.label}>{x.label}<small>{ideaPct[i]}%</small></th>)}<th>Misconceptions</th><th>Score</th></tr></thead>
          <tbody>{rows.map(r => <tr key={r.name}><td>{r.name}</td>{r.a.ideas.map(i => <td key={i.id} className={i.status} title={i.evidence ?? ""}>{i.status === "covered" ? "✓" : i.status === "partial" ? "◐" : ""}</td>)}
            <td className="mc">{r.a.misconceptions.filter(m => m.flagged).map(m => pack.misconceptions.find(x => x.id === m.id)!.label).join("; ")}</td><td>{r.a.understanding}%</td></tr>)}</tbody>
        </table></div>
        <p className="muted small">◐ = partly explained. Hover a cell to see the sentence that earned it. The model is small and can misread; treat this as a triage list, not a grade.</p>
      </div>}
    </section>
  );
}

const TEMPLATE = "# Why is the sky blue?\nSubject: Physics\nOpener: Why is the sky blue? Is it reflecting the ocean?\nIdea: Air scatters sunlight | Molecules in the air scatter sunlight in all directions; Light bounces off air molecules | What happens to sunlight when it hits the air? | Air molecules scatter light (Rayleigh scattering).\nIdea: Blue scatters most | Short wavelengths like blue are scattered much more than red; Blue light is scattered more strongly | Why blue and not red? | Scattering grows sharply as wavelength gets shorter.\nIdea: Sunsets are red | At sunset light travels through more air so the blue is scattered away and red is left | Then why are sunsets red? | Longer path through air removes blue.\nMisconception: The sky reflects the ocean | The sky is blue because it reflects the sea; The ocean makes the sky blue | But the sky is blue over deserts too, isn't it? | It's scattering, not reflection: the sky is blue over deserts and mountains.\nTransfer: What colour would the sky be on a planet with no atmosphere?";

function Build({ onSave }: { onSave: (p: Pack) => void }) {
  const [text, setText] = useState(TEMPLATE);
  const { pack, errors } = parsePack(text);
  return (
    <section>
      <h1>Build a concept</h1>
      <p className="lead">Teachers know the misconceptions their students bring. Write a concept in plain text: key ideas with a few ways students might say them, and misconceptions with the question Pip should ask to challenge them. No code, no account.</p>
      <textarea className="mono" rows={14} value={text} onChange={e => setText(e.target.value)} aria-label="Concept definition" />
      <p className="muted small">Format: <code>Idea: label | statement; statement | Pip's probe question | hint</code> and <code>Misconception: label | statement; statement | probe | correction</code>.</p>
      {errors.length > 0 ? <ul className="err">{errors.map(e => <li key={e}>{e}</li>)}</ul>
        : <div className="row"><span>✓ {pack!.ideas.length} ideas, {pack!.misconceptions.length} misconceptions</span><button className="primary" onClick={() => onSave(pack!)}>Save and teach it to Pip</button></div>}
    </section>
  );
}

function About() {
  return (
    <section className="about">
      <h1>How TeachBack works</h1>
      <h3>The problem</h3>
      <p>Students can score well by pattern-matching answers without understanding them, and the gaps show up later. Explaining a concept to someone else (the <i>protégé effect</i>, the Feynman technique) is one of the best-evidenced ways to find and fix those gaps, but it needs a listener who knows what a full explanation contains and which wrong ideas to listen for. Teachers can't be that listener for every student.</p>
      <h3>What Pip does</h3>
      <ol>
        <li>Each concept is a pack of <b>key ideas</b> and research-documented <b>misconceptions</b>, each with several ways a student might say it.</li>
        <li>Your explanation is split into sentences and clauses and embedded with <b>all-MiniLM-L6-v2</b> running in your browser (Transformers.js, WebAssembly).</li>
        <li>Ideas and misconceptions <b>compete</b> for every clause: a clause only counts toward the claims it matches best. A negation check stops "heavy things <i>don't</i> fall faster" from matching "heavy things fall faster".</li>
        <li>Pip then asks the next question a teacher would: challenge a misconception first, then the most important missing idea, then a half-explained one, then a transfer question.</li>
        <li>Key ideas stay hidden until you explain them, so the map tests recall instead of giving answers away. You can overrule any flag.</li>
      </ol>
      <h3>How well it works</h3>
      <p>On 35 hand-labelled synthetic explanations, with thresholds chosen on three packs and two packs held out: held-out key ideas found with 72% precision and 76% recall, and misconceptions with 86% precision and 100% recall. Full numbers, the method and the failure cases are in <a href="https://github.com/Reet24-del/teachback/blob/main/docs/EVAL.md">docs/EVAL.md</a>. Current thresholds: covered ≥ {T.covered}, misconception ≥ {T.misconception}.</p>
      <h3>Privacy</h3>
      <p>No account, no server, no API key. After the one-time model download, everything runs offline on the device. Saved sessions stay in this browser's local storage.</p>
    </section>
  );
}
