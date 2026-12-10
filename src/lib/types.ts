export interface Embedder { embed(texts: string[], onProgress?: (done: number, total: number) => void): Promise<Float32Array[]> }

/** A key idea a good explanation of the concept should contain. */
export interface Idea { id: string; label: string; statements: string[]; probe: string; hint: string; weight?: number }
/** A known, research-documented misconception about the concept. */
export interface Misconception { id: string; label: string; statements: string[]; probe: string; correction: string }
export interface Pack {
  id: string; title: string; subject: string; level: string; emoji: string;
  /** What Pip asks to open the session. */
  opener: string;
  ideas: Idea[]; misconceptions: Misconception[];
  /** Asked once every idea is covered: can the student apply it to a new case? */
  transfer: string;
  source?: string;
}

export type IdeaStatus = "covered" | "partial" | "missing";
export interface IdeaResult { id: string; status: IdeaStatus; score: number; evidence: string | null }
export interface MiscResult { id: string; score: number; evidence: string | null; flagged: boolean }
export interface Analysis { ideas: IdeaResult[]; misconceptions: MiscResult[]; understanding: number; sentences: string[] }
