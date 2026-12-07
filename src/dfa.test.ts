import { describe, expect, it } from "vitest";
import {
  addCon, addCut, addStep, consOf, dfaSig, dropCon, dropInterview, dropStep, emptyDfa, findCon, lastTr, moveCon, overview, patchCon, removeCut, setSituated, setTr,
  startId, toggleCon, unitsOf, unitText, wordStart,
} from "./dfa";

const reps = [
  { role: "i", text: "Що ви відчули?" },
  { role: "p", text: "Спершу страх. Потім порожнечу." },
  { role: "i", text: "А далі?" },
  { role: "p", text: "Далі я чекала Андрія щовечора." },
];

describe("sense units", () => {
  it("a whole description is one unit; the interviewer's replicas are left out", () => {
    const u = unitsOf("iv", reps, []);
    expect(u).toEqual([{ id: startId("iv"), n: 1, parts: [{ rep: 1, s: 0, e: reps[1].text.length }, { rep: 3, s: 0, e: reps[3].text.length }] }]);
  });
  it("boundaries divide it in order; a boundary at a replica's start opens a unit there", () => {
    let d = addCut(emptyDfa(), "iv", 1, 14, reps, "c1", "me");
    d = addCut(d, "iv", 3, 0, reps, "c2", "me");
    d = addCut(d, "iv", 3, 0, reps, "dup", "me"); // not twice in one place
    d = addCut(d, "iv", 0, 3, reps, "no", "me"); // not in the interviewer's words
    const u = unitsOf("iv", reps, d.cuts);
    expect(u.map((x) => [x.id, x.n, unitText(x, reps, [], "iv")])).toEqual([
      ["iv:start", 1, "Спершу страх."], ["c1", 2, "Потім порожнечу."], ["c2", 3, "Далі я чекала Андрія щовечора."],
    ]);
  });
  it("unit text comes with replacements", () => {
    const dict = [{ id: "d", kind: "name", from: ["Андрій"], to: "[чоловік]", caps: true, scope: "all" }] as never;
    expect(unitText(unitsOf("iv", reps, [])[0], reps, dict, "iv")).toContain("чекала [чоловік] щовечора");
  });
  it("a click goes to the start of its word", () => {
    expect(wordStart("Спершу страх. Потім", 9)).toBe(7);
    expect(wordStart("Спершу страх. Потім", 13)).toBe(14); // on a space — the next word
    expect(wordStart("Спершу ", 7)).toBeNull();
  });
  it("removing a boundary joins the unit to the previous one with its transformations", () => {
    let d = addCut(emptyDfa(), "iv", 1, 14, reps, "c1", "me");
    d = addStep(d);
    d = setTr(setTr(d, "iv:start", 0, "Відчуває страх."), "c1", 0, "Потім — порожнечу.");
    d = setTr(d, "c1", 1, "Порожнеча після страху.");
    const r = removeCut(d, "iv", reps, "c1");
    expect(r.cuts).toEqual([]);
    expect(r.tr).toEqual({ "iv:start": ["Відчуває страх.\nПотім — порожнечу.", "Порожнеча після страху."] });
  });
  it("steps: added, and dropped with their column", () => {
    let d = addStep(emptyDfa());
    expect(d.steps).toEqual(["Трансформація 1", "Трансформація 2"]);
    d = setTr(setTr(d, "u", 0, "a"), "u", 1, "b");
    expect(dropStep(d, 0)).toMatchObject({ steps: ["Трансформація 2"], tr: { u: ["b"] } });
  });
});

describe("essential constituents", () => {
  const base = () => {
    let d = addCut(emptyDfa(), "iv", 1, 14, reps, "c1", "me");
    d = addCut(d, "iv", 3, 0, reps, "c2", "me");
    d = addCon(addCon(addCon(d, "k1", "Страх"), "k2", "  Порожнеча "), "k3", "Очікування");
    return d;
  };
  it("names are trimmed and not repeated, whatever the capitals", () => {
    const d = addCon(addCon(base(), "x", "страх"), "y", "  ");
    expect(d.cons!.map((c) => c.name)).toEqual(["Страх", "Порожнеча", "Очікування"]);
    expect(findCon(d, "ПОРОЖНЕЧА")?.id).toBe("k2");
  });
  it("a unit can express several constituents, listed in the constituents' order, or none", () => {
    let d = toggleCon(toggleCon(base(), "c1", "k3"), "c1", "k1");
    expect(consOf(d, "c1")).toEqual(["k1", "k3"]);
    expect(consOf(d, "c2")).toEqual([]);
    d = toggleCon(toggleCon(d, "c1", "k1"), "c1", "k3");
    expect(d.of).toEqual({});
  });
  it("moved, renamed, and removed together with its marks on units", () => {
    let d = toggleCon(toggleCon(base(), "c1", "k1"), "c2", "k2");
    d = patchCon(moveCon(d, "k3", -1), "k3", { name: "Чекання", desc: "Час, що зупинився" });
    expect(d.cons!.map((c) => c.name)).toEqual(["Страх", "Чекання", "Порожнеча"]);
    expect(moveCon(d, "k1", -1)).toBe(d);
    d = dropCon(d, "k1");
    expect(d.cons!.map((c) => c.id)).toEqual(["k3", "k2"]);
    expect(d.of).toEqual({ c2: ["k2"] });
  });
  it("removing a boundary hands the unit's constituents to the previous unit", () => {
    let d = toggleCon(toggleCon(toggleCon(base(), "iv:start", "k1"), "c1", "k1"), "c1", "k2");
    d = removeCut(d, "iv", reps, "c1");
    expect(d.of).toEqual({ "iv:start": ["k1", "k2"] });
  });
  it("the first unit keeps what was written when its boundary goes", () => {
    // The first participant replica became the interviewer's: the unit after the boundary is now the first one.
    const r2 = [reps[0], { role: "i", text: reps[1].text }, reps[2], reps[3]];
    let d = addCut(emptyDfa(), "iv", 3, 0, r2, "c", "me");
    expect(unitsOf("iv", r2, d.cuts).map((u) => u.id)).toEqual(["c"]);
    d = toggleCon(addCon(setTr(d, "c", 0, "Чекає."), "k", "Очікування"), "c", "k");
    const r = removeCut(d, "iv", r2, "c");
    expect(unitsOf("iv", r2, r.cuts).map((u) => u.id)).toEqual(["iv:start"]);
    expect(r.tr).toEqual({ "iv:start": ["Чекає."] });
    expect(r.of).toEqual({ "iv:start": ["k"] });
  });
  it("an interview goes with everything written about it", () => {
    let d = toggleCon(setTr(base(), "c1", 0, "Порожнеча."), "c1", "k2");
    d = setSituated(setSituated(d, "iv", "Для неї…"), "other", "Для нього…");
    d = toggleCon(addCut(d, "other", 0, 3, [{ role: "p", text: "Я не знав." }], "o1", "me"), "o1", "k1");
    const r = dropInterview(d, "iv");
    expect(r.cuts.map((c) => c.id)).toEqual(["o1"]);
    expect(r.tr).toEqual({});
    expect(r.of).toEqual({ o1: ["k1"] });
    expect(r.situated).toEqual({ other: "Для нього…" });
    expect(setSituated(r, "other", "  ").situated).toEqual({});
  });
  it("the overview gathers units under constituents across interviews", () => {
    const other = [{ role: "p", text: "Я не знав, де Андрій." }];
    let d = addStep(base());
    d = setTr(setTr(d, "c1", 0, "Каже про порожнечу."), "c1", 1, "Переживає спустошення.");
    d = toggleCon(toggleCon(toggleCon(d, "c1", "k2"), "c2", "k3"), "other:start", "k2");
    d = { ...d, of: { ...d.of, ghost: ["k2"], c2: [...d.of!.c2, "removed"] } }; // marks left behind are not counted
    const dict = [{ id: "d", kind: "name", from: ["Андрій"], to: "[чоловік]", caps: true, scope: "all" }] as never;
    const o = overview(d, [{ id: "iv" }, { id: "other" }], (iv) => (iv === "iv" ? reps : other), dict);
    expect(o.uses.k1).toEqual([]);
    expect(o.uses.k2.map((u) => [u.iv, u.unit.n, u.text, u.last])).toEqual([
      ["iv", 2, "Потім порожнечу.", "Переживає спустошення."], ["other", 1, "Я не знав, де [чоловік].", ""],
    ]);
    expect(o.uses.k3.map((u) => u.text)).toEqual(["Далі я чекала [чоловік] щовечора."]);
    expect(o.free).toEqual({ iv: 1, other: 0 });
    expect(lastTr(d, "nothing")).toBe("");
  });
  it("the fingerprint changes when the book does", () => {
    const ivs = [{ id: "iv", card: { pseudonym: "Марта" } }];
    const d = base(), a = dfaSig(d, ivs);
    expect(dfaSig(base(), ivs)).toBe(a); // the same content — the same fingerprint, whenever the boundaries were put
    expect(dfaSig(toggleCon(d, "c1", "k1"), ivs)).not.toBe(a);
    expect(dfaSig(setTr(d, "c1", 0, "x"), ivs)).not.toBe(a);
    expect(dfaSig(d, [{ id: "iv", card: { pseudonym: "Віра" } }])).not.toBe(a);
  });
});
