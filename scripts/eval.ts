// Measures how well the on-device matcher finds key ideas and misconceptions in labelled student explanations.
// Run: npm run eval   (downloads all-MiniLM-L6-v2 once, ~23 MB quantised / ~45 MB fp16, then runs offline)
import { PACKS } from "../src/lib/packs.ts";
import { EVALSET, TUNE_PACKS } from "../src/lib/evalset.ts";
import { analyze, embedPack, splitClauses, T } from "../src/lib/analyze.ts";
import { createEmbedder } from "../src/lib/embedder.ts";

if (process.env.T) Object.assign(T, JSON.parse(process.env.T));
const emb = await createEmbedder(undefined, (process.env.DTYPE as "fp16" | "fp32") ?? "fp16");
const vec: Record<string, any> = {};
for (const p of PACKS) vec[p.id] = await embedPack(p, emb);
const sets = { tune: EVALSET.filter(e => TUNE_PACKS.includes(e.pack)), heldout: EVALSET.filter(e => !TUNE_PACKS.includes(e.pack)) };
const report: string[] = [];
for (const [name, items] of Object.entries(sets)) {
  const c = { itp: 0, ifp: 0, ifn: 0, mtp: 0, mfp: 0, mfn: 0, strictTp: 0 };
  const misses: string[] = [];
  for (const it of items) {
    const pack = PACKS.find(p => p.id === it.pack)!;
    const clauses = splitClauses(it.text);
    const a = analyze(pack, clauses, await emb.embed(clauses), vec[it.pack]);
    for (const r of a.ideas) {
      const found = r.status !== "missing", truth = it.ideas.includes(r.id);
      if (found && truth) c.itp++; else if (found) { c.ifp++; misses.push("FP idea " + it.pack + "/" + r.id + " " + r.score + " ← " + r.evidence); } else if (truth) { c.ifn++; misses.push("FN idea " + it.pack + "/" + r.id + " " + r.score + " in: " + it.text.slice(0, 70)); }
      if (truth && r.status === "covered") c.strictTp++;
    }
    for (const m of a.misconceptions) {
      const truth = it.misc.includes(m.id);
      if (m.flagged && truth) c.mtp++; else if (m.flagged) { c.mfp++; misses.push("FP misc " + it.pack + "/" + m.id + " " + m.score + " ← " + m.evidence); } else if (truth) { c.mfn++; misses.push("FN misc " + it.pack + "/" + m.id + " " + m.score); }
    }
  }
  const pr = (tp: number, fp: number) => tp + fp ? (100 * tp / (tp + fp)).toFixed(0) + "%" : "n/a";
  const line = name + " (" + items.length + " explanations): key ideas precision " + pr(c.itp, c.ifp) + ", recall " + pr(c.itp, c.ifn) +
    " (credited as fully covered: " + c.strictTp + "/" + (c.itp + c.ifn) + "); misconceptions precision " + pr(c.mtp, c.mfp) + ", recall " + pr(c.mtp, c.mfn);
  console.log(line); report.push(line);
  if (process.env.V) misses.forEach(m => console.log("   " + m));
}
console.log("thresholds", JSON.stringify(T));
if (process.env.WRITE) (await import("node:fs")).writeFileSync("docs/eval-results.txt", report.join("\n") + "\nthresholds " + JSON.stringify(T) + "\n");
