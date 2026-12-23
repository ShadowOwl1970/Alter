import {prioritizeRequest} from "./requestRouting"
import StudioHeader from "./StudioHeader"
import { createPortal } from "react-dom";
import { useRef, useContext, useEffect, useState } from "react";
import { PenName } from "./penName";
import { supabase } from "../lib/supabase";
import { problem, social } from "./showcaseApi";
import type { Full } from "./social";
import Article from "./ShowcaseArticle";
import "./showcase.css";
import "./roleplays.css";

import {groups} from "./writingChoices";
const formats = groups.rp_formats;
type Traits = Record<string,string[]>;
const statuses:Record<string,string>={open:"🟢 OPEN",discussing:"🟡 DISCUSSING",closed:"🔴 CLOSED"}
const ratings:Record<string,string>={General:"🟢 General",Teen:"🟡 Teen",Mature:"🔴 Mature"}
const looking=["1x1","Group","Either"]
function describe(tags?:Traits){return Object.values(tags??{}).flat().join(" · ")}
export function Inquiry({item:i}:{item:Draft}){
 const d=i.details??{}, t=i.traits??{}
 const fields=[
  ["Looking For",i.format==="1x1"?"1×1":i.format],["Type",d.type],["Fandom",t.fandoms?.join(", ")],
  ["Genre(s)",[...(t.genres??[]),i.genre].filter(Boolean).join(", ")],["Rating",ratings[d.rating]],
  ["Writing Style",t.writing_styles?.join(", ")],["Perspective",t.perspectives?.join(", ")],
  ["Character interests",t.character_types?.join(", ")],["Content Warnings",d.warnings],["Characters",d.characters],
  ["Plot / Idea",i.pitch],["What I'm Looking For in a Partner",i.preferences],["Other Notes",d.notes]]
 return <dl className="rp-fields">{fields.map(([key,v])=>v?.trim()?<div key={key}><dt>{key}</dt><dd>{v}</dd></div>:null)}</dl>
}
export function InquiryForm({item,edit,saved,status,setStatus,choices=[]}:{choices?:Choice[];item:Draft;edit:(v:Draft)=>void;saved:Traits;status:string;setStatus:(v:string)=>void}){
 const linked=item.linked??[]
 const available=choices.filter(c=>c.kind==="character"&&!linked.some(l=>l.id===c.id))
 const d=item.details??{}, t=item.traits??{}
 const [fandom,write]=useState((t.fandoms??[]).join(", "))
 function detail(key:string,v:string){edit({...item,details:{...d,[key]:v}})}
 function tags(key:string,values:string[]){edit({...item,traits:{...t,[key]:values}})}
 function chips(key:string,label:string){
  const selected=t[key]??[]
  return <fieldset><legend>{label}</legend><div className="sc-tools">
   {[...new Set([...groups[key],...selected])].map(v=><button type="button" key={v} aria-pressed={selected.includes(v)} onClick={()=>tags(key,selected.includes(v)?selected.filter(x=>x!==v):[...selected,v])}>{saved[key]?.includes(v)?"★ ":""}{v}</button>)}
  </div></fieldset>
 }
 function text(key:string,label:string,hint:string){
  return <label>{label}<textarea rows={3} maxLength={2000} value={d[key]??""} placeholder={hint} onChange={e=>detail(key,e.target.value)}/></label>
 }
 return <div className="rp-form">
 <label>Title<input placeholder="Give your idea a short name." maxLength={120} value={item.title} onChange={e=>edit({...item,title:e.target.value})}/></label>
 <div className="rp-pair">
 <label>Looking For<select disabled={item.state!=="draft"} value={item.format} onChange={e=>edit({...item,format:e.target.value})}>
 {(item.format==="World"?[...looking,"World"]:looking).map(v=><option key={v} value={v}>{v==="1x1"?"1×1":v}</option>)}</select></label>
 <label>Type<select value={d.type??""} onChange={e=>{const type=e.target.value;edit({...item,details:{...d,type},traits:{...t,fandoms:type==="Fandom"?fandom.split(",").map(x=>x.trim()).filter(Boolean):[]}})}}><option disabled value="">Choose type</option><option>Original</option><option>Fandom</option></select></label>
 </div>
 {(d.type==="Fandom"||!!t.fandoms?.length)&&<label>Fandoms<input value={fandom} placeholder="Separate names with commas" onChange={e=>{write(e.target.value);tags("fandoms",e.target.value.split(",").map(x=>x.trim()).filter(Boolean))}}/></label>}
 <small>★ marks your onboarding choices. Select all that apply to this story.</small>
 {chips("genres","Genre(s)")}
 <input aria-label="Other genres" placeholder="Other genres (optional)" maxLength={60} value={item.genre} onChange={e=>edit({...item,genre:e.target.value})}/>
 <label>Rating<select value={d.rating??""} onChange={e=>detail("rating",e.target.value)}><option disabled value="">Choose rating</option>{Object.entries(ratings).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
 {chips("writing_styles","Writing Style")}
 {text("characters","Characters","Who would you like to play? Who should your partner play?")}
 <div className="rp-links">
 <label>Link characters (optional)
 <select value="" disabled={!available.length} onChange={e=>{
 const selected=available.find(c=>c.id===e.target.value)
 if(selected)edit({...item,linked:[...linked,{id:selected.id,title:selected.title}]})
 }}>
 <option value="">{available.length?"＋ Choose a published character":linked.length?"No more characters to link":"No published characters available"}</option>
 {available.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}
 </select></label>
 <small>Only characters you share to Showcase can be linked. Unpublishing removes the link.</small>
 {linked.map(c=><div className="sc-tools" key={c.id}><strong>{c.title}</strong>
 <button type="button" className="sc-remove" aria-label={"Remove link to "+c.title} onClick={()=>edit({...item,linked:linked.filter(v=>v.id!==c.id)})}>Remove link</button></div>)}
 </div>
 <label>Plot / Idea<textarea rows={6} maxLength={4000} value={item.pitch} placeholder="Tell us about the story you want to create." onChange={e=>edit({...item,pitch:e.target.value})}/></label>
 <label>What I'm Looking For in a Partner<textarea rows={3} maxLength={1200} value={item.preferences} placeholder="Response expectations, collaboration style, activity preferences…" onChange={e=>edit({...item,preferences:e.target.value})}/></label>
 {text("warnings","Content Warnings","List potentially sensitive themes in the premise.")}
 {text("notes","Other Notes","Anything else potential partners should know.")}
 <details><summary>Additional matching preferences</summary>{chips("perspectives","Perspectives")}{chips("character_types","Character interests")}</details>
 <label>Status<select value={status} onChange={e=>setStatus(e.target.value)}>
 <option value="open">🟢 OPEN — Looking for partners</option>
 <option value="discussing">🟡 DISCUSSING — Talking with potential partners</option>
 <option value="closed">🔴 CLOSED — No longer looking</option>
 </select></label>
 {status==="discussing"&&<p>Visible in Match. New requests are paused while you review existing ones.</p>}
 </div>
}
const blank = {
  details:{} as Record<string,string>,
  traits:{} as Traits,
  title: "",
  format: "1x1",
  genre: "",
  pitch: "",
  preferences: "",
  post: "",
  copyable: false,
  state: "draft",
};
type Draft = typeof blank & {linked?:{id:string;title:string}[]; id?: string; revision?: number };
export type Item = Draft & {
  id: string;
  pen: string;
  username: string;
  creator: string;
  reasons?:Traits;
  response?: string;
  incoming?: boolean;
  characterRequest?: boolean;
  available?: boolean;
  note?: string;
};
export type Choice = { id: string; title: string; kind: string };
export async function api<T>(task: string, options: object = {}): Promise<T> {
  const { data, error } = await supabase.rpc("alter_rp_api", { task, options });
  if (error)
    throw Error(
      error.code === "PGRST202"
        ? "Apply Alter-9.0.5.sql after 9.0.0 in Supabase."
        : error.code === "23505"
          ? "You already sent interest. Refresh to see its status."
          : error.code === "P0001"
            ? error.message
            : "Could not complete the request. Check your connection and retry.",
    );
  return data as T;
}
export function Work({ id, title }: { id: string; title?: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      {title ? "View " + title : "View linked work"}
    </button>
    {open && createPortal(
      <LinkedPreview key={id} id={id} title={title} close={() => setOpen(false)} />,
      document.body
    )}
  </>;
}

function LinkedPreview({id, title, close}: {id:string; title?:string; close:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [post, set] = useState<Full>();
  const [error, fail] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    let live = true;
    social<Full>("read", {id})
      .then(data => { if (live) set(data); })
      .catch(e => { if (live) fail(problem(e)); });
    return () => { live = false; };
  }, [id, attempt]);
  return <dialog ref={dialog} className="sc sc-modal rp-preview"
    aria-label={(post?.title || title || "Linked work") + " preview"}
    onClose={e => { if (e.target === dialog.current && !e.currentTarget.open) close(); }}>
    <header>
      <span>{post?.kind === "world" ? "World preview" : title || post?.kind === "character" ? "Character preview" : "Preview"}</span>
      <button type="button" onClick={() => dialog.current?.close()}>Close</button>
    </header>
    {post ? <Article post={post}/> : error ? <>
      <p role="alert">{error}</p>
      <button type="button" onClick={() => { fail(""); retry(n => n + 1); }}>Try again</button>
    </> : <p role="status">Opening preview…</p>}
  </dialog>;
}
export default function Roleplays({
  mode,
  visit,openChat,focusId,sent,matches,
}: {
  mode: "studio" | "templates" | "match" | "inbox";
  matches?:boolean;focusId?:string;sent?:boolean;
  openChat?:(id:string)=>void;
  visit?: (id: string) => void;
}) {
  const pen = useContext(PenName);
  const [target,highlight]=useState(focusId);
  const [tab, select] = useState(matches?"Matches":mode==="inbox"?(sent?"Sent":"Received"):"Browse");
  const [format, filter] = useState("");
  const [query, search] = useState("");
  const [error, fail] = useState("");
  const [sort,rank]=useState("personal")
  const [status,setStatus]=useState("open")
  const [saved,remember]=useState<Traits>({})
  useEffect(()=>{
    if(mode!=="studio"&&mode!=="templates")return
    let live=true
    api<Traits>("suggest").then(v=>{if(live)remember(v)}).catch(()=>{if(live)fail("Could not load onboarding suggestions. Check that Alter-9.0.5.sql is installed.")})
    return ()=>{live=false}
  },[mode])
  const [offset, page] = useState(0);
  const [version, reload] = useState(0);
  const [items, set] = useState<Item[]>();
  const [choices, choose] = useState<Choice[]>([]);
  const [draft, edit] = useState<Draft>();
  const [asking, ask] = useState<Item>();
  const [confirmId, setConfirmId] = useState<string>();
  const [busy, wait] = useState(false);
  const [notice, notify] = useState("");
  const task =
    mode === "studio" || tab === "My posts"
      ? "mine"
      : mode === "templates"
        ? "templates"
        : tab === "Browse"
          ? "browse"
          : "requests";
  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      () => {
        api<Item[]>(task, { format, query, sort, offset })
          .then((rows) => {
            if (live) set(rows);
          })
          .catch((e) => {
            if (live) fail(problem(e));
          });
      },
      query ? 200 : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [task, format, query, sort, offset, version]);
  function refresh() {
    setConfirmId(undefined);
    set(undefined);
    fail("");
    reload((n) => n + 1);
  }
  const editing = !!draft;
  useEffect(() => {
    if (!editing) return;
    let live = true;
    api<Choice[]>("choices").then(list => {
      if (live) choose(list);
    }).catch(() => {
      if (live) fail("Published work could not load. You can still write your inquiry or message.");
    });
    return () => { live = false };
  }, [editing]);
  function start(item: Draft, request?: Item) {
    fail("");
    notify("");
    choose([]);
    setStatus(item.state==="draft"?"open":item.state)
    edit(item===blank&&!request&&saved.rp_formats?.length===1&&saved.rp_formats[0]!=="World"?{...item,format:saved.rp_formats[0]}:item);
    ask(request);
  }
  function close() {
    edit(undefined);
    ask(undefined);
    fail("");
  }
  async function send(action: string, data: object, message: string) {
    wait(true);
    fail("");
    notify("");
    try {
      await api(action, data);
      close();
      notify(message);
      refresh();
    } catch (e) {
      fail(problem(e));
    } finally {
      wait(false);
    }
  }
  const rows = (items ?? []).filter(
    (i) =>
      tab==="My posts" ? i.state!=="draft" : task !== "requests" ||
      (tab === "Matches"
        ? i.state === "accepted"
        : tab === "Received"
          ? i.incoming
          : !i.incoming),
  );
  const link = draft && (draft.post || choices.some(c => c.kind === (asking?"character":"world"))) && (
    <label>
      {asking ? "Published character" : "Published world"}{" "}
      (optional)
      <select
        value={draft.post ?? ""}
        onChange={(e) => edit({ ...draft, post: e.target.value })}
      >
        <option value="">No link</option>
        {draft.post && !choices.some(c=>c.id===draft.post) && <option value={draft.post}>Current link</option>}
        {choices
          .filter((c) => c.kind === (asking?"character":"world"))
          .map((c) => (
            <option key={c.id} value={c.id}>
              {c.title} · {c.kind}
            </option>
          ))}
      </select>
    </label>
  );
  const actions = (
!draft && (
          <>
            {(mode==="match"||mode==="inbox"||error)&&<button
              disabled={busy}
              onClick={() => {
                notify("");
                refresh();
              }}
            >
              Refresh
            </button>}
            {mode === "studio" && (
              <button
                className="sc-main alter-primary"
                disabled={busy}
                onClick={() => start(blank)}
              >
                + Create Roleplay
              </button>
            )}
          </>
        )
  );
  return (
    <section className="sc rp">
      {mode === "studio" || mode === "templates" ? (
        <StudioHeader title={mode === "studio" ? "Roleplays" : "Roleplay Templates"}>
          {actions && (mode === "studio" || error) && <div className="alter-library-actions">{actions}</div>}
        </StudioHeader>
      ) : (
        <div className="sc-tools"><h2>{matches?"Matches":"Roleplay inquiries"}</h2>{actions}</div>
      )}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <fieldset disabled={busy}>
        {draft ? (
          <div className="sc-story">
            <h3>
              {asking
                ? "Send interest in " + asking.title
                : draft.id
                  ? "Edit inquiry"
                  : "New inquiry"}{" "}
              · {pen}
            </h3>
            {asking ? (
              <>
                <Inquiry item={asking}/>
                <label>
                  Message
                  <textarea
                    maxLength={1000}
                    rows={4}
                    value={draft.pitch}
                    onChange={(e) => edit({ ...draft, pitch: e.target.value })}
                  />
                </label>
              </>
            ) : (
              <>
                <InquiryForm choices={choices} item={draft} edit={edit} saved={saved} status={status} setStatus={setStatus}/>
                <label>
                  <input
                    type="checkbox"
                    checked={draft.copyable}
                    onChange={(e) =>
                      edit({ ...draft, copyable: e.target.checked })
                    }
                  />{" "}
                  Allow writers to save a private template of this text, even
                  after the inquiry closes.
                </label>
              </>
            )}
            {link}
            <div className="sc-tools">
              {asking ? (
                <button
                  className="sc-main"
                  disabled={!draft.pitch.trim()}
                  onClick={() =>
                    send(
                      "apply",
                      {
                        id: asking.id,
                        revision: asking.revision,
                        note: draft.pitch,
                        post: draft.post,
                      },
                      "Interest sent. Check Messages → Roleplay inquiries → Sent for updates.",
                    )
                  }
                >
                  Send interest
                </button>
              ) : (
                <>
                  <button className="sc-main" disabled={!draft.title.trim()||(!draft.pitch.trim()&&status!=="closed")} onClick={()=>send("save",{...draft,state:status},status==="closed"?"Inquiry closed.":"Saved in Match.")}>
                   {status==="closed"?"Save closed":draft.state==="draft"?"Publish to Match":"Save changes"}
                  </button>
                  {draft.state==="draft"&&<button disabled={!draft.title.trim()} onClick={()=>send("save",draft,"Draft saved in Studio.")}>Save draft</button>}
                </>
              )}
              <button onClick={close}>Cancel</button>
            </div>
          </div>
        ) : (
          <>
            {mode === "inbox" && (
              <div className="sc-tools">
                {(matches?[]:["Received", "Sent", "My posts"]).map((t) => (
                  <button
                    key={t}
                    aria-pressed={tab === t}
                    onClick={() => {
                      highlight(undefined);select(t);
                      page(0);
                      notify("");
                      refresh();
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
            {task === "browse" && (
              <>
                <div className="sc-tools">
                  {["personal","newest"].map(order=><button key={order} aria-pressed={sort===order} onClick={()=>{rank(order);page(0);refresh()}}>{order==="personal"?"For you":"Newest"}</button>)}
                </div>
                {sort==="personal"&&<p>Shared preferences come first. Update yours in Settings → Creative preferences.</p>}
                <div className="sc-tools">
                  <input
                    type="search"
                    aria-label="Search roleplays"
                    placeholder="Search stories, genres or writers"
                    value={query}
                    onChange={(e) => {
                      search(e.target.value);
                      page(0);
                      refresh();
                    }}
                  />
                  {["", ...formats].map((f) => (
                    <button
                      key={f}
                      aria-pressed={format === f}
                      onClick={() => {
                        filter(f);
                        page(0);
                        refresh();
                      }}
                    >
                      {f || "All"}
                    </button>
                  ))}
                </div>
              </>
            )}
            {!items && !error && <p role="status">Loading…</p>}
            {items && !rows.length && (
              <p>
                {task === "mine"
                  ? mode === "studio" ? "No roleplays yet. Choose Create Roleplay to write your first inquiry." : "Create and publish an inquiry in Studio → Roleplays."
                  : task === "templates"
                    ? "Save a template from a shareable inquiry in Match."
                    : task === "browse"
                      ? "No open inquiries found."
                      : tab === "Matches"
                        ? "Accepted requests will appear here."
                        : "No requests yet."}
              </p>
            )}
            {target&&items&&!error&&!rows.some(i=>i.id===target)&&<p role="status">The selected request is no longer available.</p>}
            <div className="rp-grid">
              {prioritizeRequest(rows,target).slice(0, task === "browse" ? 24 : rows.length).map((i) => (
                <article className="sc-story" key={i.id} style={target===i.id?{outline:"2px solid var(--purple)"}:undefined}>
                  {target===i.id&&<small style={{display:"block"}}>From your notifications</small>}
                  <small>
                    {[i.characterRequest&&"Showcase",i.note&&i.format,task!=="templates"&&(statuses[i.state]??i.state)]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                  <h3>{i.title}</h3>
                  {visit && (
                    <button
                      className="so-link"
                      onClick={() => visit(i.creator)}
                    >
                      {i.pen} {i.username && "@" + i.username}
                    </button>
                  )}
                  {task==="browse"&&describe(i.reasons)&&<p><strong>In common</strong> · {describe(i.reasons)}</p>}
                  {i.note?<p>{i.note}</p>:<Inquiry item={i}/>}
                  {!!i.linked?.length&&<div><strong>{i.characterRequest?"Requested character":"Linked characters"}</strong>{i.linked.map(c=><div key={c.id} className="sc-tools"><Work id={c.id} title={c.title}/></div>)}</div>}
                  {i.post && <Work key={i.post} id={i.post} title={i.characterRequest?(i.incoming?"writer’s character":"your attached character"):undefined} />}
                  <div className="sc-tools">
                    {mode === "studio" && (
                      <>
                        <button onClick={() => start(i)}>Edit</button>
                        <button
                          className="sc-remove"
                          onClick={() =>
                            confirm(
                              "Delete this inquiry and its requests? Existing conversations will stay in Messages.",
                            ) && send("delete", i, "Inquiry deleted.")
                          }
                        >
                          Delete
                        </button>
                      </>
                    )}
                    {task === "browse" && (
                      <>
                        {i.state==="discussing"&&!i.response?<span>Interest paused</span>:i.response ? (
                          <strong>Interest · {i.response}</strong>
                        ) : (
                          <button
                            className="sc-main"
                            onClick={() => start(blank, i)}
                          >
                            Send interest
                          </button>
                        )}
                        {i.copyable && (
                          <button
                            onClick={() =>
                              send(
                                "copy",
                                i,
                                "Saved in Studio → Roleplay Templates.",
                              )
                            }
                          >
                            Save template
                          </button>
                        )}
                      </>
                    )}
                    {task === "templates" && (
                      <>
                        <button
                          className="sc-main"
                          onClick={() =>
                            start({
                              ...blank,
                              title: i.title,
                              genre: i.genre,
                              details:i.details??{},
                              traits:i.traits??{},
                              format: i.format,
                              pitch: i.pitch,
                              preferences: i.preferences,
                            })
                          }
                        >
                          Copy template
                        </button>
                        <button
                          className="sc-remove"
                          onClick={() =>
                            confirm("Remove this saved template?") &&
                            send("remove", i, "Template removed.")
                          }
                        >
                          Remove
                        </button>
                      </>
                    )}
                    {openChat&&i.state==="accepted"&&<button className="sc-main" onClick={()=>openChat(i.id)}>Open conversation</button>}
                    {task === "requests" &&
                      i.state === "pending" &&
                      (i.incoming ? (
                        i.available ? (
                          <>
                            {["Group","World"].includes(i.format)&&<small>Accepting gives this writer access to the shared room and its history.</small>}
                            {i.format === "1x1" && confirmId === i.id ? (
                              <div role="group" aria-label="Confirm acceptance" style={{width:"100%"}}>
                                <p>{i.characterRequest
                                  ? "Accept this request and open a private chat?"
                                  : "Accept this writer, close the inquiry and decline other pending requests?"}</p>
                                {error && <p role="alert">{error}</p>}
                                <div className="sc-tools">
                                  <button type="button" className="sc-main" disabled={busy}
                                    onClick={() => send("respond", { id: i.id, state: "accepted" }, "Accepted. Open the conversation in Messages.")}>
                                    {busy ? "Accepting…" : "Confirm accept"}
                                  </button>
                                  <button type="button" disabled={busy} onClick={() => setConfirmId(undefined)}>Cancel</button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <button type="button" className="sc-main" disabled={busy}
                                  onClick={() => {
                                    if (i.format === "1x1") {
                                      fail("");
                                      notify("");
                                      setConfirmId(i.id);
                                    } else {
                                      void send("respond", { id: i.id, state: "accepted" }, "Accepted. Open the conversation in Messages.");
                                    }
                                  }}>Accept</button>
                                <button type="button" disabled={busy}
                                  onClick={() => send("respond", { id: i.id, state: "declined" }, "Declined.")}>Decline</button>
                              </>
                            )}
                          </>
                        ) : (
                          <span>Inquiry closed</span>
                        )
                      ) : (
                        <button
                          onClick={() => send("withdraw", i, "Withdrawn.")}
                        >
                          Withdraw
                        </button>
                      ))}
                  </div>
                </article>
              ))}
            </div>
            {task === "browse" && (
              <div className="sc-tools">
                {offset > 0 && (
                  <button
                    onClick={() => {
                      page(offset - 24);
                      refresh();
                    }}
                  >
                    Previous
                  </button>
                )}
                {rows.length > 24 && (
                  <button
                    onClick={() => {
                      page(offset + 24);
                      refresh();
                    }}
                  >
                    Next
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </fieldset>
    </section>
  );
}
