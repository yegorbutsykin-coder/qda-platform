// Descriptive phenomenological analysis (Giorgi): the participant's description divided into sense units,
// each transformed step by step, then essential constituents and the general structure.
// A boundary between units is a mark on the original text, like a code, so the same remapping keeps it
// on its word when the transcript is edited, split or joined.
import { quote, type App } from "./coding";
import { applyDict, type DictEntry } from "./text";

export type Constituent = { id: string; name: string; desc?: string };
export type Dfa = {
  on?: boolean;
  /** Names of the transformation steps (columns), as many as the researcher wants. */
  steps: string[];
  /** Boundaries: a unit starts at `s` (e = s + 1 only so code remapping keeps it). */
  cuts: App[];
  /** Transformations per unit id, one text per step. */
  tr: Record<string, string[]>;
  /** Essential constituents of the general structure, in the researcher's order. */
  cons?: Constituent[];
  /** Unit id → the constituents it expresses: several, or none. */
  of?: Record<string, string[]>;
  /** The situated structure of each description, by interview id. */
  situated?: Record<string, string>;
  /** The general structure of the experience. */
  structure?: string;
};
export const emptyDfa = (): Dfa => ({ steps: ["Трансформація 1"], cuts: [], tr: {} });
export const CUT = "/";

type Rep = { role: string | null; text: string };
export type Unit = { id: string; n: number; parts: { rep: number; s: number; e: number }[] };
/** The first unit of an interview starts with no boundary. */
export const startId = (iv: string) => `${iv}:start`;

/** Units of one interview, in order: the participant's text from boundary to boundary; the interviewer's replicas are left out. */
export function unitsOf(iv: string, reps: Rep[], cuts: App[]): Unit[] {
  const mine = cuts.filter((c) => c.iv === iv);
  const out: Unit[] = [];
  let cur: Unit = { id: startId(iv), n: 0, parts: [] };
  const close = () => { if (cur.parts.some((p) => reps[p.rep].text.slice(p.s, p.e).trim())) out.push({ ...cur, n: out.length + 1 }); };
  reps.forEach((r, rep) => {
    if (r.role === "i") return;
    let at = 0;
    for (const c of mine.filter((x) => x.rep === rep && x.s < r.text.length).sort((a, b) => a.s - b.s)) {
      if (c.s > at) cur.parts.push({ rep, s: at, e: c.s });
      close();
      cur = { id: c.id, n: 0, parts: [] };
      at = c.s;
    }
    if (r.text.length > at) cur.parts.push({ rep, s: at, e: r.text.length });
  });
  close();
  return out;
}

/** A unit's words as colleagues see them: with replacements from the dictionary. */
export const unitText = (u: Unit, reps: Rep[], dict: DictEntry[], iv: string) =>
  u.parts.map((p) => quote(applyDict(reps[p.rep].text, dict, iv), p.s, p.e).trim()).filter(Boolean).join(" ");

/** A click lands inside a word: the boundary goes before that word (on a space — before the next word). */
export function wordStart(text: string, o: number): number | null {
  let x = Math.max(0, Math.min(o, text.length));
  if (x < text.length && /\s/.test(text[x])) { while (x < text.length && /\s/.test(text[x])) x++; }
  else while (x > 0 && !/\s/.test(text[x - 1])) x--;
  return x < text.length ? x : null;
}

/** A new boundary (not in an interviewer's replica, not twice in one place). */
export function addCut(d: Dfa, iv: string, rep: number, s: number, reps: Rep[], id: string, by: string): Dfa {
  if (reps[rep]?.role === "i" || d.cuts.some((c) => c.iv === iv && c.rep === rep && c.s === s)) return d;
  return { ...d, cuts: [...d.cuts, { id, code: CUT, iv, rep, s, e: s + 1, by, at: Date.now() }] };
}

/**
 * A boundary goes: its unit joins the previous one (the first unit — the interview's start), and so do its
 * transformations and constituents (nothing written is lost).
 */
export function removeCut(d: Dfa, iv: string, reps: Rep[], cutId: string): Dfa {
  const units = unitsOf(iv, reps, d.cuts), i = units.findIndex((u) => u.id === cutId);
  const tr = { ...d.tr }, of = { ...d.of };
  const prev = i > 0 ? units[i - 1].id : startId(iv), mine = tr[cutId];
  if (mine?.some((t) => t.trim())) {
    const p = tr[prev] ?? [];
    tr[prev] = d.steps.map((_, k) => [p[k] ?? "", mine[k] ?? ""].map((t) => t.trim()).filter(Boolean).join("\n"));
  }
  const both = [...new Set([...(of[prev] ?? []), ...(of[cutId] ?? [])])];
  if (both.length) of[prev] = both;
  delete tr[cutId];
  delete of[cutId];
  return { ...d, cuts: d.cuts.filter((c) => c.id !== cutId), tr, of };
}

/** An interview goes with its boundaries, transformations, constituents of its units and its situated structure. */
export function dropInterview(d: Dfa, iv: string): Dfa {
  const gone = new Set([startId(iv), ...d.cuts.filter((c) => c.iv === iv).map((c) => c.id)]);
  const keep = <T>(o: Record<string, T> | undefined) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => !gone.has(k)));
  const situated = Object.fromEntries(Object.entries(d.situated ?? {}).filter(([k]) => k !== iv));
  return { ...d, cuts: d.cuts.filter((c) => c.iv !== iv), tr: keep(d.tr), ...(d.of ? { of: keep(d.of) } : {}), ...(d.situated ? { situated } : {}) };
}

export const setTr = (d: Dfa, unit: string, step: number, text: string): Dfa => {
  const row = [...(d.tr[unit] ?? [])];
  while (row.length < d.steps.length) row.push("");
  row[step] = text;
  return { ...d, tr: { ...d.tr, [unit]: row } };
};
export const addStep = (d: Dfa): Dfa => ({ ...d, steps: [...d.steps, `Трансформація ${d.steps.length + 1}`] });
/** A step (column) goes with what was written in it. */
export const dropStep = (d: Dfa, k: number): Dfa => ({
  ...d, steps: d.steps.filter((_, i) => i !== k),
  tr: Object.fromEntries(Object.entries(d.tr).map(([u, row]) => [u, row.filter((_, i) => i !== k)])),
});
export const stepUsed = (d: Dfa, k: number) => Object.values(d.tr).some((row) => row[k]?.trim());

// ---------- essential constituents and structures ----------

/** Constituents of a unit, in the constituents' own order; ids of removed constituents are left out. */
export const consOf = (d: Dfa, unit: string): string[] => {
  const mine = new Set(d.of?.[unit] ?? []);
  return (d.cons ?? []).filter((c) => mine.has(c.id)).map((c) => c.id);
};
/** A constituent by its name, however it is capitalised or spaced. */
export const findCon = (d: Dfa, name: string) => {
  const key = name.trim().replace(/\s+/g, " ").toLocaleLowerCase("uk");
  return (d.cons ?? []).find((c) => c.name.trim().replace(/\s+/g, " ").toLocaleLowerCase("uk") === key);
};
/** A new constituent at the end of the list; an empty name or one already there changes nothing. */
export function addCon(d: Dfa, id: string, name: string): Dfa {
  const n = name.trim().replace(/\s+/g, " ");
  return !n || findCon(d, n) ? d : { ...d, cons: [...(d.cons ?? []), { id, name: n }] };
}
export const patchCon = (d: Dfa, id: string, p: Partial<Pick<Constituent, "name" | "desc">>): Dfa =>
  ({ ...d, cons: (d.cons ?? []).map((c) => (c.id === id ? { ...c, ...p } : c)) });
/** One place up (-1) or down (1) in the list. */
export function moveCon(d: Dfa, id: string, dir: -1 | 1): Dfa {
  const list = [...(d.cons ?? [])], i = list.findIndex((c) => c.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return d;
  [list[i], list[j]] = [list[j], list[i]];
  return { ...d, cons: list };
}
/** A constituent goes, and no unit points to it any more. */
export function dropCon(d: Dfa, id: string): Dfa {
  const of = Object.fromEntries(Object.entries(d.of ?? {}).map(([u, ids]) => [u, ids.filter((x) => x !== id)] as const).filter(([, ids]) => ids.length));
  return { ...d, cons: (d.cons ?? []).filter((c) => c.id !== id), of };
}
/** Puts a unit under a constituent, or takes it out if it is there. */
export function toggleCon(d: Dfa, unit: string, con: string): Dfa {
  const now = d.of?.[unit] ?? [], of = { ...d.of };
  const next = now.includes(con) ? now.filter((x) => x !== con) : [...now, con];
  if (next.length) of[unit] = next; else delete of[unit];
  return { ...d, of };
}

/** The most transformed expression of a unit: its last filled step. */
export const lastTr = (d: Dfa, unit: string) => [...(d.tr[unit] ?? [])].reverse().find((t) => t?.trim())?.trim() ?? "";

export const setSituated = (d: Dfa, iv: string, text: string): Dfa => {
  const situated = { ...d.situated };
  if (text.trim()) situated[iv] = text; else delete situated[iv];
  return { ...d, situated };
};

/** One unit under a constituent: where it is, the participant's words (with replacements) and the last transformation. */
export type Use = { iv: string; unit: Unit; text: string; last: string };
/**
 * The whole book across descriptions: for every interview its units, and for every constituent the units that
 * express it, in interview and text order. Marks left by removed boundaries or constituents are not counted.
 */
export function overview(d: Dfa, ivs: { id: string }[], repsOf: (iv: string) => Rep[], dict: DictEntry[]): { units: Record<string, Unit[]>; uses: Record<string, Use[]>; free: Record<string, number> } {
  const units: Record<string, Unit[]> = {}, free: Record<string, number> = {};
  const uses: Record<string, Use[]> = Object.fromEntries((d.cons ?? []).map((c) => [c.id, [] as Use[]]));
  for (const { id: iv } of ivs) {
    const reps = repsOf(iv);
    units[iv] = unitsOf(iv, reps, d.cuts);
    free[iv] = 0;
    for (const unit of units[iv]) {
      const mine = consOf(d, unit.id);
      if (!mine.length) { free[iv]++; continue; }
      const use: Use = { iv, unit, text: unitText(unit, reps, dict, iv), last: lastTr(d, unit.id) };
      for (const c of mine) uses[c].push(use);
    }
  }
  return { units, uses, free };
}

/** A short fingerprint of what a table of constituents is made of, to tell when the book changed after it. */
export function dfaSig(d: Dfa | undefined, ivs: { id: string; card: unknown }[]): string {
  const txt = JSON.stringify([d?.cons ?? [], d?.of ?? {}, d?.tr ?? {}, (d?.cuts ?? []).map((c) => [c.id, c.iv, c.rep, c.s]), ivs.map((x) => [x.id, x.card])]);
  let h = 0x811c9dc5;
  for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16);
}
