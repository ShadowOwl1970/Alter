import "./templateTools.css";
import {noteChange,watchLibrary} from "./templateSync"
import {savePreview,loadPreview,removePreview,imageFields} from "./previewArchive"
import {frameContent,deleteLayout} from "./templateCard"
import {CreativeProfile} from "./CreativeEditor";
import { convertLayout } from "./layoutConversion";
import { useEffect,useState,useRef,useLayoutEffect } from "react";
import {
  type Character,
  type Page,
  designKey,
  pagesKey,
} from "./creativeModel";

type Layout = {
  example?:Record<string,string>;
  snapshot?:string;
  id: string;
  name: string;
  pages: Page[];
  sections: Character["sections"];
};
type Field = {
  key: string;
  label: string;
  multiple?: boolean;
  multiline?: boolean;
};
type Question = Field & { page: string };
const art = ["avatarUrl", "fullBodyUrl", "bannerUrl"];
function prompts(t: Layout, fields: Field[]) {
  const result: Question[] = [
    { key: "name", label: "Character name", page: "" },
  ];
  const seen = new Set(["name", ...art]);
  for (const page of t.pages) {
    const d = page.design;
    for (const key of d.order) {
      if (seen.has(key) || d.hidden.includes(key) || d.removed?.includes(key))
        continue;
      const section = t.sections.find((s) => "custom:" + s.id === key);
      const field = fields.find((f) => f.key === key);
      const kind = d.kinds?.[key] || "Text";
      if (
        !field &&
        (!section || !["Text", "Heading", "Quote", "Paragraph"].includes(kind))
      )
        continue;
      seen.add(key);
      const label =
        d.names?.[key]?.trim() ||
        field?.label ||
        section?.title.trim() ||
        "Text";
      result.push({
        multiline: !!section && kind !== "Heading",
        ...field,
        key,
        label,
        page: page.name,
      });
    }
  }
  return result;
}

function portable(t:Layout){
 const example:Record<string,string>={}
 for(const p of t.pages)for(const key of p.design.order){
  const v=t.example?.[key]
  if(typeof v!=="string"||p.design.hidden.includes(key)||p.design.removed?.includes(key)||key.startsWith("__"))continue
  const image=art.includes(key)||p.design.kinds?.[key]==="Image"
  if(image&&(!/^https:\/\//i.test(v)||v.includes("?")||v.includes("/object/sign/")))continue
  example[key]=v
 }
 return example
}
function CardPreview({t,fields,owner}:{t:Layout;fields:Field[];owner:string}){
 const [archive,setArchive]=useState<Record<string,string>|null>(null)
 useEffect(()=>{
   let active=true
   loadPreview(owner,t.snapshot||t.id).then(v=>{if(active)setArchive(v)}).catch(()=>{if(active)setArchive({})})
   return ()=>{active=false}
 },[owner,t])

 const [page,turn]=useState(0)
 const thumb=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
   const el=thumb.current
   if(!el)return
   const preview=el.querySelector<HTMLElement>(".ce-profile-pages")
   if(!preview)return
   const blocks=Array.from(preview.querySelectorAll<HTMLElement>(".ce-block"))
   function fit(){
     if(!preview||!el||!el.clientWidth)return
     // Measure unscaled blocks, including rotations and offsets on the page.
     preview.style.transform="none"
     const origin=preview.getBoundingClientRect()
     const bounds=blocks.map(block=>{
       const r=block.getBoundingClientRect()
       return {left:r.left-origin.left,right:r.right-origin.left,top:r.top-origin.top,bottom:r.bottom-origin.top}
     })
     const {x,y,scale}=frameContent(el.clientWidth,el.clientHeight,bounds)
     preview.style.transform="translate("+x+"px,"+y+"px) scale("+scale+")"
   }
   const observer=new ResizeObserver(fit)
   for(const node of [el,preview,...blocks])observer.observe(node)
   fit()
   return ()=>observer.disconnect()
 },[page,t])
 const [large,expand]=useState(false)
 const p=t.pages[page]
 const values={...t.example,...archive}
 const character:Character={id:t.id+"-"+page,fields:{...values,[designKey]:JSON.stringify(p.design),[pagesKey]:JSON.stringify([p])},
 sections:t.sections.map(s=>({...s,content:values["custom:"+s.id]||s.content}))}
 return <>
  <div className="studio-print" ref={thumb} style={{backgroundColor:p.design.paper}} inert>
    <CreativeProfile character={character} fields={fields}/>
  </div>
  {archive&&imageFields(t).some(k=>!archive[k])&&<small>Some images still use their original links.</small>}
  <div className="studio-caption">
   <button type="button" onClick={()=>expand(true)}>View {Object.keys(values).length?"example":"layout"}</button>
   <small>{t.pages.length} {t.pages.length===1?"page":"pages"}</small>
  </div>
  {large&&<dialog className="studio-example" ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={()=>expand(false)}>
    <div className="studio-caption"><strong>{t.name}</strong><button type="button" onClick={()=>expand(false)}>Close example</button></div>
    {t.pages.length>1&&<div className="qb-row">{t.pages.map((v,i)=><button key={i} type="button" aria-pressed={i===page} onClick={()=>turn(i)}>{v.name}</button>)}</div>}
    <div className="studio-full"><CreativeProfile key={page} character={character} fields={fields}/></div>
  </dialog>}
 </>
}

// Only accept layout files. Never treat incoming content as a character or artwork URL.
function unpack(raw: string, fields: Field[]): Layout {
  const file = JSON.parse(raw, (k, v) => {
    if (["__proto__", "prototype", "constructor"].includes(k)) throw Error();
    if (
      typeof v === "string" &&
      (/url\s*\(|image-set\s*\(/i.test(v) || v.includes("\\"))
    )
      throw Error();
    return v;
  });
  const t: Layout = file.layout;
  if (
    file.format !== "alter-layout-v1" ||
    !t.name.trim() ||
    !Array.isArray(t.pages) ||
    !t.pages.length ||
    t.pages.length > 100 ||
    !Array.isArray(t.sections) ||
    t.sections.length > 1000
  )
    throw Error();
  const keys = new Set([...art, ...fields.map((f) => f.key)]);
  for (const s of t.sections) {
    if (
      typeof s.title !== "string" ||
      !/^[-\w]+$/.test(s.id) ||
      keys.has("custom:" + s.id)
    )
      throw Error();
    keys.add("custom:" + s.id);
  }
  for (const p of t.pages) {
    const d = p.design;
    if (
      typeof p.name !== "string" ||
      typeof p.id !== "string" ||
      !Array.isArray(d.order) ||
      !Array.isArray(d.hidden) ||
      d.order.some((k) => !keys.has(k)) ||
      [d.removed, d.locked].some((a) => a && !Array.isArray(a))
    )
      throw Error();
    for (const v of [
      d.paper,
      d.ink,
      d.accent,
      d.format,
      d.font,
      ...Object.values(d.names || {}),
      ...Object.values(d.kinds || {}),
    ]) {
      if (typeof v !== "string") throw Error();
    }
    for (const style of Object.values(d.styles || {})) {
      if (
        !style ||
        typeof style !== "object" ||
        Object.values(style).some(
          (v) => !["boolean", "string", "number"].includes(typeof v),
        )
      )
        throw Error();
    }
  }
  return {
    name: t.name.trim(),
    example:portable(t),
    id: crypto.randomUUID(),
    pages: t.pages,
    sections: t.sections.map(({ id, title, content }) => {
      const kinds = t.pages
        .map((p) => p.design.kinds?.["custom:" + id])
        .filter(Boolean);
      const structured =
        kinds.length &&
        kinds.every((k) => k === "Collection" || k === "Module");
      return {
        id,
        title,
        content: structured && typeof content === "string" ? content : "",
      };
    }),
  };
}

export default function LayoutLibrary({
  userId,
  fields,
  start,
  sources,
  query="",
  questionTools,
}: {
  query?:string;
  questionTools?: React.ReactNode;
  sources: Character[];
  userId: string;
  fields: Field[];
  start: (c: Character) => void;
}) {
  const key = "alter-layout-templates:" + userId;
  const [items, setItems] = useState<Layout[] | null>(() => {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(value) ? value : null;
    } catch {
      return null;
    }
  });
  useEffect(()=>watchLibrary(key,()=>setItems(JSON.parse(localStorage.getItem(key)||"[]"))),[key])
  const [busy,setBusy]=useState(false)
  const [chosen, choose] = useState<Layout>();
  const [answers, set] = useState<Record<string, string>>({});
  const [tool, showTool] = useState("");
  const upload = useRef<HTMLInputElement>(null);
  const [source, pick] = useState("");
  const [name, rename] = useState("");
  const [error, report] = useState("");
  if (!items)
    return (
      <p role="alert">Saved layouts could not be opened on this device.</p>
    );
  async function persistPreview(t:Layout,list:Layout[],previous?:Layout){
    setBusy(true)
    report("Saving preview…")
    const id=t.snapshot||t.id
    try{
      const warning=await savePreview(userId,{...t,id})
      const current:Layout[]=JSON.parse(localStorage.getItem(key)||"[]")
      if(previous&&!current.some(v=>v.id===previous.id&&v.snapshot===previous.snapshot))throw Error("Template changed")
      const updated=previous?current.map(v=>v.id===t.id?t:v):[list[0],...current]
      localStorage.setItem(key,JSON.stringify(updated))
      setItems(updated)
      noteChange(userId,"layout",current,updated)
      if(previous)void removePreview(userId,previous.snapshot||previous.id)
      if (!previous) {
        showTool("");
        pick("");
        rename("");
      }
      report(warning)
    }catch{
      void removePreview(userId,id)
      report("Could not save the preview. Check browser storage.")
    }finally{setBusy(false)}
  }
  if (chosen) {
    const list = prompts(chosen, fields);
    function finish(t: Layout) {
      const pages = structuredClone(t.pages);
      const values: Character["fields"] = {
        [pagesKey]: JSON.stringify(pages),
        [designKey]: JSON.stringify(pages[0].design),
      };
      for (const q of list) {
        if (q.key.startsWith("custom:")) continue;
        const answer = (answers[q.key] || "").trim();
        values[q.key] = q.multiple
          ? answer
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : answer;
      }
      const sections = t.sections.map((s) => ({
        ...s,
        content: answers["custom:" + s.id] ?? s.content,
      }));
      start({ id: crypto.randomUUID(), fields: values, sections });
    }
    return (
      <form
        className="qb-question"
        onSubmit={(e) => {
          e.preventDefault();
          finish(chosen);
        }}
      >
        <h3>{chosen.name}</h3>
        <p>
          Fill in the details you know. You can edit the layout and add artwork
          before saving.
        </p>
        {list.map((q, i) => {
          const props = {
            value: answers[q.key] || "",
            onChange: (
              e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
            ) => set({ ...answers, [q.key]: e.target.value }),
          };
          return (
            <div key={q.key}>
              {q.page && q.page !== list[i - 1]?.page && <h4>{q.page}</h4>}
              <label>
                {q.label}
                {q.multiple ? " (separate with commas)" : ""}
                {q.multiline ? (
                  <textarea rows={3} {...props} />
                ) : (
                  <input required={!i} {...props} />
                )}
              </label>
            </div>
          );
        })}
        <div className="qb-row">
          <button type="submit" disabled={!answers.name?.trim()}>
            Create character
          </button>
          <button type="button" onClick={() => choose(undefined)}>
            Back to templates
          </button>
        </div>
      </form>
    );
  }
  return (
    <>
      <div className="template-bar">
        <span>Copy a template to create a character.</span>
        <button type="button" disabled={busy} aria-expanded={!!tool}
          onClick={() => {report(""); showTool(tool ? "" : sources.length ? "From Canvas" : "Import layout")}}>
          {tool ? "Close" : "+ Add template"}
        </button>
      </div>
      {tool && <div className="template-tools">
        <div role="group" aria-label="Template source">
          {["From Canvas","Import layout",...(questionTools ? ["Questionnaires"] : [])].map(option =>
            <button type="button" key={option} disabled={busy} aria-pressed={tool===option}
              onClick={()=>{report("");showTool(option)}}>{option}</button>)}
        </div>
        {tool==="Questionnaires" && questionTools}
        {tool==="From Canvas" && (!sources.length ? <p>Create a Canvas character first to reuse its layout.</p> : <>
          <p>
            Save a private example. Canvas text fields become questions with blank answers.
          </p>
          <label>
            Source character
            <select value={source} disabled={busy} onChange={(e) => {
              const id = e.target.value;
              pick(id);
              const character = sources.find(c=>c.id===id);
              rename(character ? (character.fields.name || "Character") + " layout" : "");
            }}>
              <option value="">Choose character</option>
              {sources.map((c) => (
                <option key={c.id} value={c.id}>
                  {String(c.fields.name)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Template name
            <input disabled={busy} value={name} onChange={(e) => rename(e.target.value)} />
          </label>
          <button
            type="button"
            disabled={busy||!source || !name.trim()}
            onClick={async () => {
              const c = sources.find((c) => c.id === source);
              if (!c) return;
              try {
                const next = [convertLayout(c, fields, name), ...items];
                await persistPreview(next[0],next);

              } catch {
                report("Unable to save the template. Check device storage.");
              }
            }}
          >
            Save to library
          </button>
        </>)}
        {tool==="Import layout" && <>
          <p>Choose an Alter layout file (.json, up to 2 MB).</p>
          <button type="button" disabled={busy} onClick={()=>upload.current?.click()}>Choose layout file</button>
          <input
            type="file" ref={upload} style={{display:"none"}}
            disabled={busy} accept=".json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                if (file.size > 2000000) throw Error();
                const next = [unpack(await file.text(), fields), ...items];
                await persistPreview(next[0],next);
              } catch {
                report(
                  "Could not save this layout. Choose an Alter layout under 2 MB and check device storage.",
                );
              }
            }}
          />
        </>}
      </div>}
      {error && <p role="alert">{error}</p>}
      {items.length>0&&<h3>Canvas layouts</h3>}
      {items.length>0&&!items.some(t=>t.name.toLowerCase().includes(query))&&<p>No matching layouts.</p>}
      <div className="studio-grid">{items.filter(t=>t.name.toLowerCase().includes(query)).map((t) => (
        <div className="qb-question studio-card" key={t.id}>
          <CardPreview key={t.snapshot||t.id} owner={userId} t={t} fields={fields}/>
          <strong>{t.name}</strong>
          <details>
            <summary>Preview questions · {prompts(t, fields).length}</summary>
            <ol>
              {prompts(t, fields).map((q) => (
                <li key={q.key}>{q.label}</li>
              ))}
            </ol>
          </details>
          {sources.length>0&&<details>
            <summary>{t.example&&Object.keys(t.example).length?"Refresh preview":"Add preview"}</summary>
            <p>Choose the original Canvas character to capture its current visible content. The template fields stay the same.</p>
            <form onSubmit={e=>{
              e.preventDefault()
              const id=new FormData(e.currentTarget).get("character")
              const c=sources.find(v=>v.id===id)
              if(!c||busy)return
              const sample=convertLayout(c,fields,t.name)
              const example:Record<string,string>={}
              for(const {design:d} of t.pages)for(const k of d.order){
                if(!d.hidden.includes(k)&&!d.removed?.includes(k)&&sample.example[k])example[k]=sample.example[k]
              }
              if(!Object.keys(example).length)return report("No matching visible fields. Choose the original character.")
              if(Object.keys(t.example||{}).length&&!window.confirm("Replace the saved preview with this character’s current appearance?"))return
              const updated={...t,example,snapshot:crypto.randomUUID()}
              void persistPreview(updated,items.map(v=>v.id===t.id?updated:v),t)
            }}>
            <select required name="character" aria-label="Preview character" defaultValue="">
              <option value="">Choose character</option>
              {sources.map(c=><option key={c.id} value={c.id}>{String(c.fields.name)}</option>)}
            </select>
            <button disabled={busy} type="submit">Save preview</button>
            </form>
          </details>}
          <div className="qb-row">
            <button
              type="button"
              onClick={() => {
                set({});
                choose(t);
                report("");
              }}
            >
              Copy template
            </button>
            <button
              type="button"
              onClick={() => {
                const include=Object.keys(t.example||{}).length&&window.confirm("Include the visible example text and public image links in this file? Cancel exports the blank layout only.")
                const a = document.createElement("a");
                a.href = URL.createObjectURL(
                  new Blob(
                    [JSON.stringify({ format: "alter-layout-v1", layout: {...t,snapshot:undefined,example:include?portable(t):undefined} })],
                    { type: "application/json" },
                  ),
                );
                a.download = t.name + ".json";
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 1000);
              }}
            >
              Export layout
            </button>
            <button type="button" disabled={busy} className="studio-delete" onClick={()=>{
              try{
                const next=deleteLayout(key,t,localStorage,message=>window.confirm(message))
                if(next){noteChange(userId,"layout",[t],next);void removePreview(userId,t.snapshot||t.id);setItems(next);report("")}
              }catch{report("Could not delete this template. Check browser storage and try again.")}
            }}>Delete</button>
          </div>
        </div>
      ))}
      </div>
    </>
  );
}
