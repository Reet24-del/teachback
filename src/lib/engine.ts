import { createEmbedder } from "./embedder";
import { analyze, embedPack, splitClauses, type PackVectors } from "./analyze";
import type { Analysis, Embedder, Pack } from "./types";

let emb: Promise<Embedder> | null = null;
const cache = new Map<string, Promise<PackVectors>>();

export function loadModel(onProgress?: (pct: number) => void): Promise<Embedder> {
  if (!emb) {
    const seen: Record<string, [number, number]> = {};
    emb = createEmbedder(p => {
      if ((p as any).loaded && (p as any).total && p.file) { seen[p.file] = [(p as any).loaded, (p as any).total]; const v = Object.values(seen); onProgress?.(Math.round(100 * v.reduce((a, x) => a + x[0], 0) / v.reduce((a, x) => a + x[1], 0))); }
    });
    emb.catch(() => { emb = null; });
  }
  return emb;
}

export async function analyzeText(pack: Pack, text: string): Promise<Analysis> {
  const e = await loadModel();
  if (!cache.has(pack.id)) cache.set(pack.id, embedPack(pack, e));
  const pv = await cache.get(pack.id)!;
  const clauses = splitClauses(text);
  if (clauses.length === 0) return analyze(pack, [], [], pv);
  return analyze(pack, clauses, await e.embed(clauses), pv);
}
