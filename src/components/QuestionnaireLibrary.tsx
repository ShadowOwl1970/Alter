import {noteChange,watchLibrary} from "./templateSync"
import LayoutLibrary from "./LayoutLibrary";
import CommunityKits from "./CommunityKits";
import { useState,useEffect,useRef } from "react";
import {
  blank,
  decode,
  formats,
  prompt,
  validate,
  type Template,
} from "./questionnaire";
import "./batch.css";

export default function QuestionnaireLibrary({
  userId,
  start,
  saved,
  sources,
  fields,
  startLayout,
  libraryOnly,
}: {
  userId: string;
  start: (t: Template) => void;
  saved: string[];
  libraryOnly: boolean;
  sources: React.ComponentProps<typeof LayoutLibrary>["sources"];
  fields: React.ComponentProps<typeof LayoutLibrary>["fields"];
  startLayout: React.ComponentProps<typeof LayoutLibrary>["start"];
}) {
  const [search,find]=useState("")
  const query=search.trim().toLowerCase()
  const key = "alter:questionnaires:v1:" + userId;
  const [items, setItems] = useState<Template[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || "[]").filter(
        (t: Template) => !validate(t),
      );
    } catch {
      return [];
    }
  });
  useEffect(()=>watchLibrary(key,()=>setItems(JSON.parse(localStorage.getItem(key)||"[]"))),[key])
  const original=useRef("")
  const [draft, set] = useState<Template | null>(null);
  const [index, select] = useState(-1);
  const [message, report] = useState("");
  function edit(t: Template, i = -1) {
    original.current=i<0?"":JSON.stringify(t)
    select(i);
    set(structuredClone(t));
    report("");
  }
  function persist(next: Template[]) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setItems(next);
      noteChange(userId,"questions",items,next);
      set(null);
      report("Library updated. Check Studio for sync status.");
    } catch {
      report("Storage unavailable. Export your template before closing.");
    }
  }
  function save(t: Template) {
    if(index>=0&&JSON.stringify(items[index])!==original.current)return report("This template changed on another device. Reopen it before editing.")
    const error = validate(t);
    if (error) return report(error);
    if (!decode(JSON.stringify(t)))
      return report(
        "This template exceeds the size limit. Shorten the questions.",
      );
    if (
      items.some(
        (v, i) =>
          i !== index &&
          v.name.trim().toLowerCase() === t.name.trim().toLowerCase(),
      )
    )
      return report("Choose a different template name.");
    persist(
      index < 0 ? [...items, t] : items.map((v, i) => (i === index ? t : v)),
    );
  }
  function mutate(change: (t: Template) => void) {
    if (!draft) return;
    const t = structuredClone(draft);
    change(t);
    set(t);
    report("");
  }
  function download(t: Template) {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(t, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "Alter-questionnaire.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const recovered = [...new Set(saved)]
    .map(decode)
    .filter(
      (t): t is Template =>
        !!t && !items.some((v) => JSON.stringify(v) === JSON.stringify(t)),
    );
  function move<T>(list: T[], i: number, delta: number) {
    list.splice(i + delta, 0, ...list.splice(i, 1));
  }
  return (
    <div className="qb">
      {!libraryOnly && <h3>Saved templates</h3>}
      {!draft ? (
        <>
          {libraryOnly&&<div className="folio-search"><h2>My templates</h2><input type="search" aria-label="Search personal character templates" placeholder="Search layouts and questionnaires…" value={search} onChange={e=>find(e.target.value)}/></div>}
          <LayoutLibrary query={query}
            sources={sources}
            fields={fields}
            userId={userId}
            start={startLayout}
            questionTools={<>
            <div className="qb-row">
              <button type="button" onClick={() => edit(blank())}>
                New questionnaire
              </button>
              <label>
                Import questionnaire (.json)
                <input
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    try {
                      const t = f.size < 400000 && decode(await f.text());
                      if (!t)
                        return report(
                          "Select a valid Alter questionnaire JSON file.",
                        );
                      edit(t);
                    } catch {
                      report("Unable to read this file.");
                    }
                  }}
                />
              </label>
            </div>
            <CommunityKits items={items} edit={edit} start={start} />
            </>}
          />
          {items.length>0&&<h3>Questionnaires</h3>}
          {items.length>0&&!items.some(t=>t.name.toLowerCase().includes(query))&&<p>No matching questionnaires.</p>}
          <div className="studio-grid">{items.map((t, i) => t.name.toLowerCase().includes(query)&&(
            <article className="studio-card folio-form" key={t.name}>
              <header><small>✧ Writing prompts · {t.sections.reduce((n,s)=>n+s.prompts.length,0)}</small>
              <h3>{t.name}</h3><p>{t.sections[0]?.prompts[0]?.label}</p></header>
              <details><summary>Preview questions</summary>{t.sections.map((s,j)=><section key={j}><strong>{s.name}</strong><ol>{s.prompts.map((q,k)=><li key={k}>{q.label} {q.required&&<small>· Required</small>}</li>)}</ol></section>)}</details>
              <div className="qb-row">
              <button type="button" onClick={() => start(t)}>
                Copy template
              </button>
              <button type="button" onClick={() => edit(t, i)}>
                Edit
              </button>
              <button
                type="button"
                onClick={() => edit({ ...t, name: t.name + " copy" })}
              >
                Duplicate
              </button>
              <button type="button" onClick={() => download(t)}>
                Export
              </button>
              <button className="studio-delete"
                type="button"
                onClick={() => {
                  if (
                    confirm(
                      "Are you sure you want to delete “" + t.name + "” from all synced devices? Existing characters stay unchanged.",
                    )
                  )
                    persist(items.filter((_, j) => j !== i));
                }}
              >
                Delete
              </button>
            </div></article>
          ))}</div>
          {recovered.length > 0 && (
            <details>
              <summary>Recover from saved characters</summary>
              {recovered.map((t, i) => (
                <button key={i} type="button" onClick={() => edit(t)}>
                  Copy {t.name}
                </button>
              ))}
            </details>
          )}
        </>
      ) : (
        <>
          <label>
            Template name
            <input
              maxLength={80}
              value={draft.name}
              onChange={(e) => mutate((t) => (t.name = e.target.value))}
            />
          </label>
          {draft.sections.map((s, i) => (
            <fieldset key={i}>
              <legend>Section {i + 1}</legend>
              <label>
                Section name
                <input
                  value={s.name}
                  onChange={(e) =>
                    mutate((t) => (t.sections[i].name = e.target.value))
                  }
                />
              </label>
              <div className="qb-row">
                <button
                  type="button"
                  disabled={!i}
                  onClick={() => mutate((t) => move(t.sections, i, -1))}
                >
                  Section up
                </button>
                <button
                  type="button"
                  disabled={i === draft.sections.length - 1}
                  onClick={() => mutate((t) => move(t.sections, i, 1))}
                >
                  Section down
                </button>
                <button
                  type="button"
                  disabled={draft.sections.length === 1}
                  onClick={() => mutate((t) => t.sections.splice(i, 1))}
                >
                  Remove section
                </button>
              </div>
              {s.prompts.map((q, j) => (
                <div className="qb-question" key={j}>
                  <label>
                    Question label
                    <input
                      value={q.label}
                      onChange={(e) =>
                        mutate(
                          (t) =>
                            (t.sections[i].prompts[j].label = e.target.value),
                        )
                      }
                    />
                  </label>
                  <label>
                    Answer format
                    <select
                      value={q.format}
                      onChange={(e) =>
                        mutate(
                          (t) =>
                            (t.sections[i].prompts[j].format =
                              formats[e.target.selectedIndex]),
                        )
                      }
                    >
                      {formats.map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </select>
                  </label>
                  {q.format.endsWith("choice") && (
                    <label>
                      Choices separated by commas
                      <input
                        value={q.options}
                        onChange={(e) =>
                          mutate(
                            (t) =>
                              (t.sections[i].prompts[j].options =
                                e.target.value),
                          )
                        }
                      />
                    </label>
                  )}
                  <div className="qb-row">
                    <label>
                      <input
                        type="checkbox"
                        checked={q.required}
                        onChange={(e) =>
                          mutate(
                            (t) =>
                              (t.sections[i].prompts[j].required =
                                e.target.checked),
                          )
                        }
                      />{" "}
                      Required
                    </label>
                    <button
                      type="button"
                      disabled={!j}
                      onClick={() =>
                        mutate((t) => move(t.sections[i].prompts, j, -1))
                      }
                    >
                      Up
                    </button>
                    <button
                      type="button"
                      disabled={j === s.prompts.length - 1}
                      onClick={() =>
                        mutate((t) => move(t.sections[i].prompts, j, 1))
                      }
                    >
                      Down
                    </button>
                    <button
                      type="button"
                      disabled={s.prompts.length === 1}
                      onClick={() =>
                        mutate((t) => t.sections[i].prompts.splice(j, 1))
                      }
                    >
                      Remove question
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  mutate((t) => t.sections[i].prompts.push(prompt()))
                }
              >
                Add question
              </button>
            </fieldset>
          ))}
          <div className="qb-row">
            <button
              type="button"
              onClick={() =>
                mutate((t) =>
                  t.sections.push({ name: "", prompts: [prompt()] }),
                )
              }
            >
              Add section
            </button>
            <button type="button" onClick={() => save(draft)}>
              Save template
            </button>
            <button type="button" onClick={() => download(draft)}>
              Export draft
            </button>
            <button type="button" onClick={() => set(null)}>
              Cancel
            </button>
          </div>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
