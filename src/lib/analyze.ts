import type { Analysis, Embedder, IdeaResult, MiscResult, Pack } from "./types";

/** Thresholds on cosine similarity (all-MiniLM-L6-v2, normalised). Chosen by grid search on the seasons, photosynthesis and
 * falling packs only (scripts/eval.ts); circuits and recursion are held out. See docs/EVAL.md. */
export const T = { covered: 0.55, partial: 0.45, misconception: 0.75, polarityPenalty: 0.2, margin: 0.04 };

const NEG = /\b(not|no|never|none|nothing|neither|nor|cannot|without|isn't|aren't|doesn't|don't|didn't|won't|wasn't|can't|couldn't|shouldn't|wouldn't|hardly|barely|doesnt|dont|isnt|arent|wont|cant|didnt|wasnt)\b|n't\b/i;
// "without air resistance" is a condition, not a negation of the claim
const CONDITION = /\b(without|in the absence of|if there'?s no|if there is no|there'?s no)\s+(air|air resistance|friction|drag)\b/i;
export function hasNegation(s: string): boolean {
  const t = s.replace(CONDITION, "");
  return NEG.test(t);
}

const SUBJ = "(?:the|it|its|it's|they|their|this|that|that's|we|our|a|an|each|every|most|all|plants?|leaves|roots|oxygen|water|days|gravity|current|energy|electrons?|charges?|voltage|heavier|lighter|both|things|objects?|you|when|if)";
const JOIN = new RegExp("\\s+(?:and|so|because|which means|then|while)\\s+(?=" + SUBJ + "\\b)", "i");

/** Splits an explanation into sentences and, inside each sentence, into clauses joined by "and/so/because + subject".
 * Both granularities are kept: a whole sentence can carry one claim and its clauses others. */
export function splitClauses(text: string): string[] {
  const sentences = text.replace(/\s+/g, " ")
    .split(/(?<=[.!?;])\s+|\n+|,?\s+(?:but|however|whereas|although)\s+/i)
    .map(s => s.trim()).filter(s => s.split(" ").length >= 3);
  const out: string[] = [];
  for (const s of sentences) {
    out.push(s);
    const parts = s.split(/,\s+/).flatMap(p => p.split(JOIN)).map(p => p.trim()).filter(p => p.split(" ").length >= 3);
    if (parts.length > 1) for (const p of parts) if (!out.includes(p)) out.push(p);
  }
  return out;
}

export function cosine(a: Float32Array, b: Float32Array): number {
  let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s;
}

export interface PackVectors { ideas: Float32Array[][]; misconceptions: Float32Array[][] }

export async function embedPack(pack: Pack, emb: Embedder): Promise<PackVectors> {
  const all = [...pack.ideas.flatMap(i => i.statements), ...pack.misconceptions.flatMap(m => m.statements)];
  const v = await emb.embed(all);
  let k = 0;
  const ideas = pack.ideas.map(i => i.statements.map(() => v[k++]));
  const misconceptions = pack.misconceptions.map(m => m.statements.map(() => v[k++]));
  return { ideas, misconceptions };
}

/**
 * Claims compete for each clause. Every clause is compared with every key idea and misconception (best statement of
 * each, minus a penalty when exactly one side is negated). A clause only supports the claims within T.margin of its
 * best match. Without this competition a small embedding model credits every on-topic sentence with every idea:
 * "the bulb uses up the current" is close to "the current is the same everywhere" too, but closer to the
 * current-is-used-up misconception, so only the misconception gets it.
 */
export function analyze(pack: Pack, clauses: string[], cv: Float32Array[], pv: PackVectors): Analysis {
  const claims = [...pack.ideas.map((x, i) => ({ st: x.statements, sv: pv.ideas[i] })), ...pack.misconceptions.map((x, i) => ({ st: x.statements, sv: pv.misconceptions[i] }))];
  const nIdeas = pack.ideas.length;
  const best = claims.map(() => ({ score: -1, evidence: null as string | null }));
  clauses.forEach((cl, ci) => {
    const cn = hasNegation(cl);
    const row = claims.map(c => {
      let b = -1;
      c.st.forEach((s, si) => { let x = cosine(cv[ci], c.sv[si]); if (cn !== hasNegation(s)) x -= T.polarityPenalty; if (x > b) b = x; });
      return b;
    });
    const top = Math.max(...row);
    row.forEach((x, j) => { if (x >= top - T.margin && x > best[j].score) best[j] = { score: x, evidence: cl }; });
  });
  const ideas: IdeaResult[] = pack.ideas.map((idea, i) => {
    const b = best[i];
    const status = b.score >= T.covered ? "covered" : b.score >= T.partial ? "partial" : "missing";
    return { id: idea.id, status, score: round(b.score), evidence: status === "missing" ? null : b.evidence };
  });
  const misconceptions: MiscResult[] = pack.misconceptions.map((m, i) => {
    const b = best[nIdeas + i]; const flagged = b.score >= T.misconception;
    return { id: m.id, score: round(b.score), evidence: flagged ? b.evidence : null, flagged };
  });
  return { ideas, misconceptions, understanding: understanding(pack, ideas, misconceptions), sentences: clauses };
}

/** 0–100: weighted share of key ideas (partial = half), minus 12 per active misconception. */
export function understanding(pack: Pack, ideas: IdeaResult[], misc: MiscResult[]): number {
  let got = 0, total = 0;
  pack.ideas.forEach((idea, i) => { const w = idea.weight ?? 1; total += w; got += w * (ideas[i].status === "covered" ? 1 : ideas[i].status === "partial" ? 0.5 : 0); });
  const raw = (got / total) * 100 - 12 * misc.filter(m => m.flagged).length;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

export type Next = { kind: "misconception" | "missing" | "partial" | "transfer" | "done"; id?: string; text: string };

/** What Pip asks next: challenge a misconception first, then the most important missing idea, then a partial one,
 * then one transfer question. Never asks the same thing twice. */
export function nextQuestion(pack: Pack, a: Analysis, asked: Set<string>): Next {
  const m = a.misconceptions.filter(x => x.flagged && !asked.has("m:" + x.id)).sort((x, y) => y.score - x.score)[0];
  if (m) return { kind: "misconception", id: m.id, text: pack.misconceptions.find(x => x.id === m.id)!.probe };
  const byWeight = (s: "missing" | "partial") => a.ideas
    .map((r, i) => ({ r, idea: pack.ideas[i] }))
    .filter(x => x.r.status === s && !asked.has("i:" + x.idea.id))
    .sort((x, y) => (y.idea.weight ?? 1) - (x.idea.weight ?? 1))[0];
  const miss = byWeight("missing");
  if (miss) return { kind: "missing", id: miss.idea.id, text: miss.idea.probe };
  const part = byWeight("partial");
  if (part) return { kind: "partial", id: part.idea.id, text: part.idea.probe };
  if (!asked.has("transfer")) return { kind: "transfer", text: pack.transfer };
  return { kind: "done", text: "Thank you! I think I really understand it now. You'd make a great teacher." };
}

export const askedKey = (n: Next) => n.kind === "misconception" ? "m:" + n.id : n.kind === "transfer" ? "transfer" : n.kind === "done" ? "done" : "i:" + n.id;

const round = (x: number) => Math.round(x * 1000) / 1000;
