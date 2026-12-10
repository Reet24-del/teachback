import type { Pack } from "./types";

/**
 * Teacher-authored concept packs in plain text:
 *   # Title
 *   Subject: Chemistry          (optional)
 *   Opener: question Pip asks   (optional)
 *   Idea: label | statement; statement | probe question | hint
 *   Misconception: label | statement; statement | probe question | correction
 *   Transfer: question asked at the end (optional)
 */
export function parsePack(text: string): { pack: Pack | null; errors: string[] } {
  const errors: string[] = [];
  let title = "", subject = "Custom", opener = "", transfer = "";
  const ideas: Pack["ideas"] = [], misconceptions: Pack["misconceptions"] = [];
  text.split(/\r?\n/).forEach((raw, n) => {
    const line = raw.trim(); if (!line) return;
    if (line.startsWith("#")) { title = line.replace(/^#+\s*/, ""); return; }
    const m = line.match(/^(idea|misconception|subject|opener|transfer)\s*:\s*(.*)$/i);
    if (!m) { errors.push("Line " + (n + 1) + ": start it with Idea:, Misconception:, Subject:, Opener: or Transfer:"); return; }
    const key = m[1].toLowerCase(), rest = m[2].trim();
    if (key === "subject") { subject = rest; return; }
    if (key === "opener") { opener = rest; return; }
    if (key === "transfer") { transfer = rest; return; }
    const parts = rest.split("|").map(s => s.trim());
    const label = parts[0], statements = (parts[1] ?? "").split(";").map(s => s.trim()).filter(Boolean);
    if (!label || statements.length === 0) { errors.push("Line " + (n + 1) + ": needs a label and at least one statement, like  " + m[1] + ": label | statement; statement"); return; }
    const id = slug(label) + "-" + (ideas.length + misconceptions.length);
    if (key === "idea") ideas.push({ id, label, statements, probe: parts[2] || "Can you tell me more about " + label.toLowerCase() + "?", hint: parts[3] || statements[0] });
    else misconceptions.push({ id, label, statements, probe: parts[2] || "Are you sure? Some people think " + statements[0].replace(/\.$/, "").toLowerCase() + ".", correction: parts[3] || "This is a common misconception." });
  });
  if (!title) errors.push("Add a title line starting with #");
  if (ideas.length < 2) errors.push("Add at least two Idea: lines");
  if (errors.length) return { pack: null, errors };
  return { errors, pack: { id: "custom-" + slug(title), title, subject, level: "Custom", emoji: "✏️", opener: opener || "Can you explain " + title.replace(/\?$/, "").toLowerCase() + " to me?", ideas, misconceptions, transfer: transfer || "Can you give me a new example where this idea applies?" } };
}

/** Class insights input: explanations separated by lines of three or more dashes; an optional "Name:" first line. */
export function parseClass(text: string): { name: string; text: string }[] {
  return text.split(/\n\s*-{3,}\s*\n/).map(s => s.trim()).filter(Boolean).map((s, i) => {
    const m = s.match(/^([A-Za-z][\w .'-]{0,40}):\s*\n?([\s\S]*)$/);
    return m && m[2].trim() ? { name: m[1].trim(), text: m[2].trim() } : { name: "Student " + (i + 1), text: s };
  });
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);
