import { describe, it, expect } from "vitest";
import { splitClauses, hasNegation, analyze, nextQuestion, askedKey, understanding, T } from "../src/lib/analyze";
import { parsePack, parseClass } from "../src/lib/parse";
import { PACKS } from "../src/lib/packs";
import type { Pack } from "../src/lib/types";

const unit = (i: number, n = 8) => { const v = new Float32Array(n); v[i] = 1; return v; };
const mix = (a: number, b: number, w: number, n = 8) => { const v = new Float32Array(n); v[a] = Math.sqrt(1 - w * w); v[b] = w; return v; };
const pack: Pack = { id: "t", title: "T", subject: "", level: "", emoji: "", opener: "?", transfer: "transfer?",
  ideas: [ { id: "a", label: "A", statements: ["a is true."], probe: "pa", hint: "ha", weight: 2 }, { id: "b", label: "B", statements: ["b is true."], probe: "pb", hint: "hb" } ],
  misconceptions: [ { id: "m", label: "M", statements: ["m is true."], probe: "pm", correction: "cm" } ] };
const pv = { ideas: [[unit(0)], [unit(1)]], misconceptions: [[unit(2)]] };

describe("splitClauses", () => {
  it("keeps sentences and adds clauses joined by and/so + subject", () => {
    const c = splitClauses("Leaves take in carbon dioxide and the roots take in water. Oxygen is released.");
    expect(c).toContain("Leaves take in carbon dioxide and the roots take in water.");
    expect(c).toContain("Leaves take in carbon dioxide");
    expect(c).toContain("the roots take in water.");
    expect(c).toContain("Oxygen is released.");
  });
  it("splits on but/however and drops fragments under three words", () => {
    expect(splitClauses("Ok. It is very hot.")).toEqual(["It is very hot."]);
    expect(splitClauses("Gravity pulls harder on it but it has more mass.")).toEqual(["Gravity pulls harder on it", "it has more mass."]);
  });
});

describe("hasNegation", () => {
  it("detects negations including missing apostrophes", () => {
    expect(hasNegation("Heavier objects don't fall faster.")).toBe(true);
    expect(hasNegation("distance doesnt really change")).toBe(true);
    expect(hasNegation("Heavier objects fall faster.")).toBe(false);
  });
  it("treats 'without air resistance' as a condition, not a negation", () => {
    expect(hasNegation("Without air resistance all objects fall with the same acceleration.")).toBe(false);
  });
});

describe("analyze", () => {
  it("credits a clause only to the claims that win it", () => {
    const a = analyze(pack, ["clause"], [mix(2, 0, 0.6)], pv); // mostly the misconception, somewhat idea a
    expect(a.misconceptions[0].flagged).toBe(true);
    expect(a.ideas[0].status).toBe("missing");
  });
  it("marks partial and covered by threshold", () => {
    const a = analyze(pack, ["x", "y"], [unit(0), mix(3, 1, (T.covered + T.partial) / 2)], pv);
    expect(a.ideas[0].status).toBe("covered");
    expect(a.ideas[1].status).toBe("partial");
    expect(a.ideas[0].evidence).toBe("x");
  });
  it("penalises a negated clause matching an affirmative statement", () => {
    const a = analyze(pack, ["m is not true."], [mix(3, 2, 0.9)], pv);
    expect(a.misconceptions[0].flagged).toBe(false);
    expect(analyze(pack, ["m is true."], [mix(3, 2, 0.9)], pv).misconceptions[0].flagged).toBe(true);
  });
});

describe("understanding + nextQuestion", () => {
  it("weights ideas and subtracts for misconceptions", () => {
    expect(understanding(pack, [{ id: "a", status: "covered", score: 1, evidence: "" }, { id: "b", status: "missing", score: 0, evidence: null }], [{ id: "m", score: 0, evidence: null, flagged: false }])).toBe(67);
    expect(understanding(pack, [{ id: "a", status: "covered", score: 1, evidence: "" }, { id: "b", status: "partial", score: 0, evidence: null }], [{ id: "m", score: 1, evidence: "", flagged: true }])).toBe(71);
  });
  it("asks about misconceptions first, then heaviest missing idea, then transfer, never repeating", () => {
    const asked = new Set<string>();
    let a = analyze(pack, ["c"], [unit(2)], pv);
    let n = nextQuestion(pack, a, asked); expect(n.text).toBe("pm"); asked.add(askedKey(n));
    n = nextQuestion(pack, a, asked); expect(n.text).toBe("pa"); asked.add(askedKey(n));
    n = nextQuestion(pack, a, asked); expect(n.text).toBe("pb"); asked.add(askedKey(n));
    n = nextQuestion(pack, a, asked); expect(n.kind).toBe("transfer"); asked.add(askedKey(n));
    expect(nextQuestion(pack, a, asked).kind).toBe("done");
  });
});

describe("packs", () => {
  it("every built-in pack is complete and ids are unique", () => {
    for (const p of PACKS) {
      expect(p.ideas.length).toBeGreaterThanOrEqual(5);
      expect(p.misconceptions.length).toBeGreaterThanOrEqual(2);
      const ids = [...p.ideas, ...p.misconceptions].map(x => x.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const x of [...p.ideas, ...p.misconceptions]) { expect(x.statements.length).toBeGreaterThan(0); expect(x.probe.length).toBeGreaterThan(10); }
    }
  });
});

describe("parsePack", () => {
  it("parses a teacher pack", () => {
    const { pack, errors } = parsePack("# Why is the sky blue?\nSubject: Physics\nIdea: Scattering | Air molecules scatter sunlight; Light bounces off air | What happens to light in air? | Rayleigh\nIdea: Blue scatters more | Short wavelengths scatter more\nMisconception: Reflects the ocean | The sky is blue because it reflects the sea | But deserts have blue skies? | Not reflection");
    expect(errors).toEqual([]);
    expect(pack!.ideas).toHaveLength(2);
    expect(pack!.ideas[0].statements).toHaveLength(2);
    expect(pack!.misconceptions[0].correction).toBe("Not reflection");
    expect(pack!.ideas[1].probe).toMatch(/blue scatters more/i);
  });
  it("reports helpful errors", () => {
    const { pack, errors } = parsePack("Idea: only one | x\nrandom line");
    expect(pack).toBeNull();
    expect(errors.join(" ")).toMatch(/title/);
    expect(errors.join(" ")).toMatch(/Line 2/);
    expect(errors.join(" ")).toMatch(/two Idea/);
  });
});

describe("parseClass", () => {
  it("splits on dashes and reads optional names", () => {
    const c = parseClass("Asha:\nThe earth is tilted.\n---\nIt gets closer to the sun.\n----\nRavi: Days are longer.");
    expect(c.map(x => x.name)).toEqual(["Asha", "Student 2", "Ravi"]);
    expect(c[2].text).toBe("Days are longer.");
  });
});

import { readFileSync } from "node:fs";
describe("installable offline app", () => {
  it("has a manifest with icons and a service worker that caches the app shell", () => {
    const m = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
    expect(m.display).toBe("standalone");
    expect(m.icons).toHaveLength(2);
    expect(readFileSync("public/sw.js", "utf8")).toContain("./index.html");
    expect(readFileSync("index.html", "utf8")).toContain('rel="manifest"');
  });
});
