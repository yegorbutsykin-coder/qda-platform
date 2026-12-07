// The experience book of descriptive phenomenological analysis (Giorgi): sense units and their transformations,
// the constituents each unit expresses, the situated structure of every description and the general structure.
// In the floating window (one interview) and as a full view with two tabs: descriptions, and constituents with the structure.
import { Fragment, useState } from "react";
import { consOf, findCon, unitText, type Dfa, type Unit, type Use } from "./dfa";
import type { DictEntry } from "./text";
import type { Interview } from "./model";

type Rep = { role: string | null; text: string };
export type BookProps = {
  dfa: Dfa; units: Unit[]; reps: Rep[]; dict: DictEntry[]; iv: string; ro: boolean;
  focus: string | null; pick: (unit: string | null) => void; setTr: (unit: string, step: number, text: string) => void; toText: (u: Unit) => void;
  /** Puts the unit under a constituent or takes it out; a name not in the list yet makes a new constituent first. */
  toggleCon: (unit: string, con: string) => void; newCon: (name: string, unit?: string) => void;
};
export type BookTab = "units" | "structure";

const cell = (d: Dfa, u: string, k: number) => d.tr[u]?.[k] ?? "";
const short = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1) + "…" : t);
const pad = (n: number) => String(n).padStart(2, "0");

/** One step's field; saved when the cursor leaves it. */
function StepField(p: { d: Dfa; u: string; k: number; ro: boolean; rows: number; label?: string; setTr: BookProps["setTr"] }) {
  const v = cell(p.d, p.u, p.k);
  return (
    <textarea key={p.u + p.k + v} className="input" rows={p.rows} defaultValue={v} readOnly={p.ro} aria-label={p.label ?? p.d.steps[p.k]}
      onBlur={(e) => e.target.value !== v && p.setTr(p.u, p.k, e.target.value)} />
  );
}

/** A longer text of the book (a structure, a constituent's description); saved when the cursor leaves it. */
function Saved(p: { id: string; value: string; ro: boolean; rows: number; label: string; placeholder?: string; save: (text: string) => void }) {
  return (
    <textarea key={p.id + p.value} className="input" rows={p.rows} defaultValue={p.value} readOnly={p.ro} aria-label={p.label} placeholder={p.ro ? undefined : p.placeholder}
      onBlur={(e) => e.target.value !== p.value && p.save(e.target.value)} />
  );
}

/** The constituents of one unit: tags, and a list to tick or add to. A unit may express several, or none. */
function ConPicker(p: { d: Dfa; unit: string; n: number; ro: boolean; toggle: BookProps["toggleCon"]; create: BookProps["newCon"] }) {
  const [open, setOpen] = useState(false), [name, setName] = useState("");
  const all = p.d.cons ?? [], mine = consOf(p.d, p.unit);
  const add = () => { if (name.trim()) { p.create(name, p.unit); setName(""); } };
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row" style={{ gap: 4 }}>
        {mine.map((id) => {
          const c = all.find((x) => x.id === id)!;
          return (
            <span key={id} className="contag">{c.name}
              {!p.ro && <button onClick={() => p.toggle(p.unit, id)} aria-label={`Одиниця ${p.n}: зняти складник «${c.name}»`}>×</button>}</span>
          );
        })}
        {!mine.length && <span className="small">{p.ro || open ? "без складника" : ""}</span>}
        {!p.ro && <button className="link conadd" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Готово" : mine.length ? "Змінити" : "+ Складник"}</button>}
      </div>
      {open && !p.ro && (
        <div className="stack conlist" role="group" aria-label={`Складники одиниці ${p.n}`}>
          {all.map((c) => (
            <label key={c.id} className="check"><input type="checkbox" checked={mine.includes(c.id)} onChange={() => p.toggle(p.unit, c.id)} /><span>{c.name}</span></label>
          ))}
          <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
            <input className="input grow" value={name} placeholder="Новий складник" aria-label={`Одиниця ${p.n}: назва нового складника`}
              onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
            <button className="btn sm" disabled={!name.trim()} onClick={add}>{findCon(p.d, name) ? "Позначити" : "Додати"}</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** In the floating window: this interview's units; the one clicked opens its steps and constituents right under it. */
export function UnitList(p: BookProps & { openTable: () => void }) {
  if (!p.units.length) return <span className="small">У цьому інтерв'ю ще немає тексту учасника(ці): позначте мовців у «Редагувати текст».</span>;
  return (
    <>
      <span className="small">Одиниць: {p.units.length}. Межа — клік на слово в транскрипті; клік на одиницю — її трансформації й складники.</span>
      {p.units.map((u) => {
        const t = unitText(u, p.reps, p.dict, p.iv), on = p.focus === u.id;
        const done = p.dfa.steps.filter((_, k) => cell(p.dfa, u.id, k).trim()).length, cons = consOf(p.dfa, u.id).length;
        return (
          <Fragment key={u.id}>
            <button className={"coderow" + (on ? " on" : "")} aria-pressed={on} aria-expanded={on} onClick={() => p.pick(on ? null : u.id)}>
              <span className="unitno static" aria-hidden="true">{u.n}</span>
              <span className="grow">{short(t, 90)}</span>
              <span className="mono small" title={`Заповнено кроків трансформації: ${done} з ${p.dfa.steps.length}${cons ? `; складників: ${cons}` : ""}`}>{done}/{p.dfa.steps.length}{cons ? ` · ${cons}` : ""}</span>
            </button>
            {on && (
              <div className="cbcard">
                <p className="mono" style={{ fontSize: 12, lineHeight: 1.6, margin: 0 }}>«{t}»</p>
                {p.dfa.steps.map((name, k) => (
                  <label key={k} className="field"><span className="label">{name}</span>
                    <StepField d={p.dfa} u={u.id} k={k} ro={p.ro} rows={3} setTr={p.setTr} /></label>
                ))}
                <div className="field"><span className="label">Складники</span>
                  <ConPicker d={p.dfa} unit={u.id} n={u.n} ro={p.ro} toggle={p.toggleCon} create={p.newCon} /></div>
                <div className="row" style={{ gap: 8 }}>
                  <button className="link" style={{ fontSize: 12 }} onClick={() => p.toText(u)}>У тексті →</button>
                  <button className="btn sm" onClick={p.openTable}>Таблиця трансформацій →</button>
                </div>
              </div>
            )}
          </Fragment>
        );
      })}
    </>
  );
}

export type StructureProps = {
  /** All interviews in order, with the units under every constituent and how many units have none. */
  uses: Record<string, Use[]>; free: Record<string, number>; total: Record<string, number>;
  patchCon: (id: string, p: { name?: string; desc?: string }) => void; moveCon: (id: string, dir: -1 | 1) => void; dropCon: (id: string) => void;
  setStructure: (text: string) => void; toUnit: (iv: string, u: Unit) => void; toArticle: () => void;
};

/** Constituents with their units across all descriptions, and the general structure written beside them. */
function Structure(p: BookProps & StructureProps & { interviews: Interview[]; openIv: (id: string) => void }) {
  const [name, setName] = useState("");
  const d = p.dfa, cons = d.cons ?? [], ivs = p.interviews, who = (x: Interview) => `${pad(x.n)} · ${x.card.pseudonym}`;
  const add = () => { if (name.trim()) { p.newCon(name); setName(""); } };
  const free = ivs.filter((x) => p.free[x.id] > 0), written = ivs.filter((x) => d.situated?.[x.id]?.trim());
  return (
    <div className="dfastruct">
      <div className="stack" style={{ gap: 12, minWidth: 0 }}>
        <span className="small">Складник — те, без чого цей досвід не був би собою. Одиницю відносять до складника на вкладці «Описи учасників(ць)» або в досвідній книзі біля транскрипту; тут видно, чим кожен складник
          підкріплено в кожному описі. Перевіряйте уявною варіацією: якщо без складника феномен лишається тим самим, складник не сутнісний.</span>
        {!cons.length && <span className="small">Складників ще немає.{p.ro ? "" : " Назвіть перший нижче або додайте його просто біля сенсової одиниці."}</span>}
        {cons.map((c, i) => {
          const uses = p.uses[c.id] ?? [], has = ivs.filter((x) => uses.some((u) => u.iv === x.id)), lacks = ivs.filter((x) => !has.includes(x));
          return (
            <section key={c.id} className="panel stack con" aria-label={`Складник «${c.name}»`}>
              <div className="row" style={{ gap: 8, flexWrap: "nowrap", alignItems: "flex-start" }}>
                {!p.ro && (
                  <div className="stack" style={{ gap: 0 }}>
                    <button className="link conmove" disabled={i === 0} onClick={() => p.moveCon(c.id, -1)} aria-label={`Вище: ${c.name}`}>↑</button>
                    <button className="link conmove" disabled={i === cons.length - 1} onClick={() => p.moveCon(c.id, 1)} aria-label={`Нижче: ${c.name}`}>↓</button>
                  </div>
                )}
                <div className="stack grow" style={{ gap: 6, minWidth: 0 }}>
                  <input key={c.id + c.name} className="input conname" defaultValue={c.name} readOnly={p.ro} aria-label="Назва складника"
                    onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                    onBlur={(e) => { const v = e.target.value.trim().replace(/\s+/g, " "), same = findCon(d, v); if (v && v !== c.name && (!same || same.id === c.id)) p.patchCon(c.id, { name: v }); else e.target.value = c.name; }} />
                  {(!p.ro || c.desc?.trim()) && <Saved id={c.id} value={c.desc ?? ""} ro={p.ro} rows={2} label={`Опис складника «${c.name}»`} placeholder="Що це за складник і як він пов'язаний з іншими"
                    save={(t) => p.patchCon(c.id, { desc: t })} />}
                </div>
                {!p.ro && <button className="link danger" onClick={() => p.dropCon(c.id)}>Видалити</button>}
              </div>
              <span className="small">
                {uses.length ? <>Є в {has.length} з {ivs.length} описів · одиниць: {uses.length}.</> : "Жодної одиниці ще не віднесено."}
                {uses.length > 0 && lacks.length > 0 && <> Немає в описах: {lacks.map(who).join(", ")} — складник не є спільним для всіх, або його ще не позначено там.</>}
              </span>
              {uses.length > 0 && (
                <details className="conuses" open={uses.length <= 6}>
                  <summary>Одиниці складника</summary>
                  {has.map((x) => (
                    <div key={x.id} className="stack" style={{ gap: 6, marginTop: 8 }}>
                      <span className="label">{who(x)}</span>
                      {uses.filter((u) => u.iv === x.id).map((u) => (
                        <div key={u.unit.id} className="conuse">
                          <span className="unitno static" aria-hidden="true">{u.unit.n}</span>
                          <div className="stack grow" style={{ gap: 2, minWidth: 0 }}>
                            {u.last ? <span>{u.last}</span> : <span className="small">Ще не трансформовано.</span>}
                            <span className="mono small">«{short(u.text, 240)}»</span>
                          </div>
                          <button className="link" style={{ fontSize: 12, flex: "none" }} onClick={() => p.toUnit(u.iv, u.unit)} aria-label={`Одиниця ${u.unit.n}, ${who(x)}: у тексті`}>У тексті →</button>
                        </div>
                      ))}
                    </div>
                  ))}
                </details>
              )}
            </section>
          );
        })}
        {!p.ro && (
          <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
            <input className="input grow" value={name} placeholder="Новий складник: напр., «Час, що зупинився»" aria-label="Назва нового складника"
              onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
            <button className="btn sm" disabled={!name.trim() || !!findCon(d, name)} onClick={add}>+ Складник</button>
          </div>
        )}
        {name.trim() && findCon(d, name) && <span className="small accent">Такий складник уже є.</span>}
        {cons.length > 0 && free.length > 0 && (
          <span className="small">Одиниць без складника: {free.map((x, i) => (
            <Fragment key={x.id}>{i ? "; " : ""}<button className="link inline" onClick={() => p.openIv(x.id)}>{who(x)}</button> — {p.free[x.id]} з {p.total[x.id]}</Fragment>
          ))}. Не кожна одиниця мусить належати до складника.</span>
        )}
      </div>

      <aside className="stack" style={{ gap: 12, minWidth: 0 }}>
        <label className="field"><span>Загальна структура досвіду</span>
          <Saved id="structure" value={d.structure ?? ""} ro={p.ro} rows={14} label="Загальна структура досвіду"
            placeholder="Один-два абзаци мовою дослідника(ці): що є суттєвим для цього досвіду в усіх описах і як складники тримаються разом." save={p.setStructure} /></label>
        <span className="small">{p.ro ? "" : "Зберігається, коли курсор виходить із поля. "}У статті формату «Дескр.» це розділ «Загальна структура досвіду»: спершу структура, далі складники з прикладами.</span>
        <details className="conuses">
          <summary>Ситуативні структури · написано {written.length} з {ivs.length}</summary>
          {ivs.map((x) => (
            <div key={x.id} className="stack" style={{ gap: 4, marginTop: 8 }}>
              <span className="row" style={{ gap: 8 }}><span className="label grow">{who(x)}</span>
                <button className="link" style={{ fontSize: 12, minHeight: 0 }} onClick={() => p.openIv(x.id)}>До опису →</button></span>
              {d.situated?.[x.id]?.trim() ? <p className="sitread">{d.situated[x.id]}</p> : <span className="small">Ще не написано.</span>}
            </div>
          ))}
        </details>
        <div className="row" style={{ gap: 10, flexWrap: "nowrap", alignItems: "flex-start" }}>
          <span className="small grow">Таблицю складників для статті — варіації за учасниками(цями), цитати або присутність — вставляють на вкладці «Стаття»: «↳ Вставити таблицю складників».</span>
          <button className="btn sm" style={{ flex: "none" }} onClick={p.toArticle}>До статті →</button>
        </div>
      </aside>
    </div>
  );
}

/**
 * The whole book. «Описи учасників(ць)»: one interview — unit → step 1 → step 2 → … → constituents, and its situated
 * structure; steps are added, renamed and removed here. «Складники й загальна структура»: across all interviews.
 */
export function DfaTable(p: BookProps & StructureProps & {
  interviews: Interview[]; setIv: (id: string) => void; onBack: () => void; tab: BookTab; setTab: (t: BookTab) => void;
  renameStep: (k: number, name: string) => void; addStep: () => void; dropStep: (k: number) => void; setSituated: (text: string) => void;
}) {
  const ivs = [...p.interviews].sort((a, b) => a.n - b.n), cur = ivs.find((x) => x.id === p.iv);
  return (
    <section className="stack" style={{ gap: 14 }} aria-label="Досвідна книга">
      <div className="row" style={{ gap: 12 }}>
        <span className="title grow">Досвідна книга</span>
        <button className="btn sm" onClick={p.onBack}>← До транскрипту</button>
      </div>
      <div className="seg" role="group" aria-label="Розділ досвідної книги">
        <button aria-pressed={p.tab === "units"} onClick={() => p.setTab("units")}>Описи учасників(ць)</button>
        <button aria-pressed={p.tab === "structure"} onClick={() => p.setTab("structure")}>Складники й загальна структура{p.dfa.cons?.length ? ` · ${p.dfa.cons.length}` : ""}</button>
      </div>
      {p.tab === "structure" ? <Structure {...p} interviews={ivs} openIv={(id) => { p.setIv(id); p.setTab("units"); }} /> : <>
        <span className="small">Дескриптивний феноменологічний аналіз: сенсові одиниці кожного опису, їхня феноменологічна трансформація крок за кроком і складники, які одиниця виражає. Кроки — це колонки: додайте стільки, скільки потрібно, і назвіть їх (напр., «Мовою дослідника(ці)», «Психологічний сенс»). Поле зберігається, коли курсор виходить із нього.</span>
        <div className="seg" role="group" aria-label="Інтерв'ю" style={{ flexWrap: "wrap" }}>
          {ivs.map((x) => <button key={x.id} aria-pressed={x.id === p.iv} onClick={() => p.setIv(x.id)}>{pad(x.n)} · {x.card.pseudonym}</button>)}
        </div>
        {!p.units.length ? <span className="small">У цьому інтерв'ю ще немає тексту учасника(ці).</span> : (
          <div className="dfawrap">
            <table className="dfatable">
              <thead>
                <tr>
                  <th style={{ width: 36 }}>№</th>
                  <th>Сенсова одиниця</th>
                  {p.dfa.steps.map((name, k) => (
                    <th key={k}>
                      <div className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
                        <input key={name} className="input stepname" defaultValue={name} readOnly={p.ro} aria-label={`Назва кроку ${k + 1}`}
                          onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== name) p.renameStep(k, v); else e.target.value = name; }}
                          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
                        {!p.ro && p.dfa.steps.length > 1 && <button className="x" onClick={() => p.dropStep(k)} aria-label={`Прибрати крок «${name}»`}>×</button>}
                      </div>
                    </th>
                  ))}
                  <th className="concol">Складники</th>
                  {!p.ro && <th style={{ width: 90 }}><button className="btn sm" onClick={p.addStep}>+ Крок</button></th>}
                </tr>
              </thead>
              <tbody>
                {p.units.map((u) => (
                  <tr key={u.id} className={p.focus === u.id ? "on" : ""}>
                    <td className="mono">{u.n}</td>
                    <td className="mono unitcell">
                      {unitText(u, p.reps, p.dict, p.iv)}
                      <button className="link" style={{ fontSize: 12, display: "block", marginTop: 4 }} onClick={() => p.toText(u)}>У тексті →</button>
                    </td>
                    {p.dfa.steps.map((name, k) => (
                      <td key={k}><StepField d={p.dfa} u={u.id} k={k} ro={p.ro} rows={4} setTr={p.setTr} label={`Одиниця ${u.n}: ${name}`} /></td>
                    ))}
                    <td className="concol"><ConPicker d={p.dfa} unit={u.id} n={u.n} ro={p.ro} toggle={p.toggleCon} create={p.newCon} /></td>
                    {!p.ro && <td />}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {cur && (
          <label className="field sitfield"><span>Ситуативна структура · {pad(cur.n)} · {cur.card.pseudonym}</span>
            <Saved id={`sit-${cur.id}`} value={p.dfa.situated?.[cur.id] ?? ""} ro={p.ro} rows={7} label={`Ситуативна структура: інтерв'ю ${pad(cur.n)}`}
              placeholder="Структура досвіду цього(ї) учасника(ці) мовою дослідника(ці): що в ньому суттєве і як воно пов'язане." save={p.setSituated} />
            <span className="small">Пишеться з трансформованих одиниць цього опису, зі збереженням його конкретної ситуації. Із ситуативних структур виростає загальна — на вкладці «Складники й загальна структура».</span></label>
        )}
      </>}
    </section>
  );
}
