import {Fragment} from "react"
import {shortStamp,inboxColor} from "./inboxDisplay"
import {requestRoom} from "./requestRouting"
import {ReportMessage} from "./Activity"
import ChannelControls from "./ChannelControls"
import {remember,restoreRoom,splitRooms} from "./roomHistory"
import WorldChannels from "./WorldChannels"
import {worldCall} from "./worldChannelApi"
import type {Room as WorldRoom} from "./worldShareModel"
import {paint} from "./creatorModel";
import { compress } from "./compressArtwork";
import { Counts, total } from "./useUnread";
import { useContext } from "react";
import { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";
import "./conversations.css";
import "./showcase.css";

type Room = {
  owner?: boolean;
  moderator?: boolean;
  cover?: string;
  lanes?: string[];
  pending?: string[];
  id: string;
  title: string;
  format: string;
  activity: string;
  members: {
    pen: string;
    username: string;
    request: string | null;
    mine: boolean;
    owner?: boolean;
    moderator?: boolean;
  }[];
};
const faces=["😂","👍","❤️","🔥","😮","😢","🎉","👏"];
type Reaction={emoji:string;amount:number;mine:boolean};
type Line = {
  hasImage?:boolean;
  reactions?:Reaction[];
  portrait?:string;
  bubbleColor?: string;
  bubbleStyle?: string;
  pinned?: boolean;
  revision: number;
  edited?: string;
  removed: boolean;
  id: string;
  body: string;
  persona?: string;
  pen: string;
  username: string;
  mine: boolean;
  created: string;
  dice?: { values: number[]; total: number; sides: number };
};
type Character = { portrait?:string; id: string; name: string };
const channels = ["OOC", "IC"];
async function chat<T>(task: string, options: object = {}): Promise<T> {
  const { data, error } = await supabase.rpc("alter_chat_api", {
    task,
    options,
  });
  if (error)
    throw Error(
      error.code === "PGRST202"
        ? "Run Alter-10.0.0.sql in Supabase to enable conversations."
        : error.code === "P0001"
          ? error.message
          : "Connection interrupted. Try again.",
    );
  return data as T;
}
const problem = (e: unknown) =>
  e instanceof Error ? e.message : "Unable to load conversations.";
const stamp = (time: string) =>
  new Date(time).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
type Invitation = { id: string; sender: string; title: string };
function GroupPanel({
  room,
  changed,
  leave,
}: {
  room: Room;
  changed: () => void;
  leave: () => void;
}) {
  const [title, name] = useState(room.title);
  const [cover, image] = useState(room.cover);
  const [username, invite] = useState("");
  const [busy, wait] = useState(false);
  const [notice, tell] = useState("");
  const manage = room.owner || room.moderator;
  async function run(task: string, data: object = {}, done?: () => void) {
    wait(true);
    tell("");
    try {
      await chat(task, { room: room.id, ...data });
      tell(task === "invite" ? "Invitation sent." : "Changes saved.");
      done?.();
      changed();
    } catch (e) {
      tell(problem(e));
    } finally {
      wait(false);
    }
  }
  return (
    <>
      {room.cover && <img className="room-cover" src={room.cover} alt="" />}
      <details className="room-members">
        <summary>
          {room.format} · {room.members.length} writers ·{" "}
          {manage ? "Manage group" : "Group details"}
        </summary>
        <fieldset disabled={busy} className="group-tools">
          {room.owner && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run("profile", { name: title, cover: cover || null });
              }}
            >
              <label>
                Group name
                <input
                  value={title}
                  required
                  maxLength={120}
                  onChange={(e) => name(e.target.value)}
                />
              </label>
              <label>
                Cover image
                <input
                  type="file"
                  accept="image/jpeg,image/webp,image/png"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    wait(true);
                    try {
                      image((await compress(file)).thumb);
                      tell("Save group to apply this cover.");
                    } catch {
                      tell("Choose a PNG, JPEG or WebP image under 12 MB.");
                    } finally {
                      wait(false);
                    }
                  }}
                />
              </label>
              {cover && (
                <button type="button" onClick={() => image(undefined)}>
                  Remove cover
                </button>
              )}
              <button className="sc-main" disabled={!title.trim()}>
                Save group
              </button>
            </form>
          )}
          {manage && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(
                    "invite",
                    { username: username.trim().replace(/^@/, "") },
                    () => invite(""),
                  );
                }}
              >
                <label>
                  Invite by username
                  <input
                    placeholder="@username"
                    required
                    value={username}
                    onChange={(e) => invite(e.target.value)}
                  />
                </label>
                <button disabled={!username.trim()}>Send invite</button>
              </form>

            </>
          )}
          {manage && !!room.pending?.length && <ul aria-label="Pending invitations">
            {room.pending.map(user=><li key={user}><span>@{user} · Invited</span>
            <button type="button" onClick={()=>run("revoke",{username:user})}>Cancel invite</button></li>)}
          </ul>}
          <ul>
            {room.members.map((m, i) => (
              <li key={m.username || i}>
                <span>
                  <strong>{m.pen}</strong>
                  {m.username && " @" + m.username}
                  {m.mine && " (you)"}
                  {m.owner ? " · Owner" : m.moderator ? " · Moderator" : ""}
                </span>
                {manage && !m.mine && !m.owner && m.username && (
                  <>
                    {room.owner && (
                      <button
                        type="button"
                        onClick={() =>
                          run(m.moderator ? "demote" : "promote", {
                            username: m.username,
                          })
                        }
                      >
                        {m.moderator ? "Revoke moderator" : "Make moderator"}
                      </button>
                    )}
                    {(room.owner || !m.moderator) && (
                      <button
                        type="button"
                        className="sc-remove"
                        onClick={() => {
                          if (
                            confirm(
                              "Remove @" +
                                m.username +
                                " from this group? Their messages will remain.",
                            )
                          )
                            void run("remove", { username: m.username });
                        }}
                      >
                        Remove
                      </button>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
          {!room.owner && (
            <button
              type="button"
              className="sc-remove"
              onClick={() => {
                if (
                  confirm(
                    "Leave this group? Your messages will remain and you’ll need an invitation to return.",
                  )
                )
                  void run("leave", {}, leave);
              }}
            >
              Leave group
            </button>
          )}
        </fieldset>
        {notice && <p role="status">{notice}</p>}
      </details>
    </>
  );
}

export default function Conversations({
  user="",joined=false,
  characters,
  request,
  initialRoom,
  recent,
}: {
  user?:string;joined?:boolean;
  initialRoom?: string;
  recent?: (id: string) => void;
  characters: Character[];
  request?: string;
}) {
  const [drafts, update] = useState<
    Record<string, { body: string; actor: string }>
  >({});
  const counts = useContext(Counts);
  const [invites, invitations] = useState<Invitation[]>([]);
  const [generation, refreshRooms] = useState(0);
  const [inviteError, inviteFail] = useState("");
  const [joining, join] = useState(false);
  const compact = !!recent;
  const [focused,focus]=useState(false)
  const focusControl=<button type="button" className="mail-focus" aria-pressed={focused} onClick={()=>focus(!focused)}>{focused?"Show list":"Hide list"}</button>
  const [worldDrafts]=useState(()=>new Map<string,Record<string,string>>())
  const [worlds,setWorlds]=useState<WorldRoom[]>([])


  const changed = () => refreshRooms((n) => n + 1);
  async function reply(id: string, accept: boolean) {
    join(true);
    inviteFail("");
    try {
      await chat(accept ? "accept" : "decline", { room: id });
      invitations((old) => old.filter((i) => i.id !== id));
      if (accept) {
        select(id);
        switchTo("OOC");
      }
      changed();
    } catch (e) {
      inviteFail(problem(e));
    } finally {
      join(false);
    }
  }
  const [rooms, set] = useState<Room[]>();
  const [selected, select] = useState(initialRoom);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const keyPins="alter:inbox:pins:"+user
  const [pins,setPins]=useState<string[]>(()=>{
   try{const ids=JSON.parse(localStorage.getItem(keyPins)||"[]");return Array.isArray(ids)?ids:[]}catch{return []}
  })
  function pin(id:string){
   const ids=pins.includes(id)?pins.filter(x=>x!==id):[id,...pins]
   setPins(ids)
   try{localStorage.setItem(keyPins,JSON.stringify(ids))}catch{fail("Pin saved for this session only.")}
  }
  const [error, fail] = useState("");
  const [notesVisible,showNotes]=useState(false);
  const [selectedChannel, switchTo] = useState(
    () => counts.find((x) => x.room === initialRoom && x.channel!=="Notes")?.channel ?? "OOC",
  );
  useEffect(() => {
    let live = true,
      loading = false,
      first = generation === 0;
    async function refresh() {
      if (loading) return;
      loading = true;
      try {
        const [source,joinedList]=await Promise.all([
          chat<Room[]>("list"),
          joined?worldCall<WorldRoom[]>("","inbox"):Promise.resolve([])
        ])
        if(!live)return
        const list=splitRooms(source,joined)
        const eligible=joinedList.filter(w=>w.owner||w.requests.some(r=>r.accepted))
        setWorlds(eligible)
        set(list)
        fail("")
        if(!compact&&first&&generation===0){
          const ids=[...eligible.map(w=>"world:"+w.code),...list.map(r=>r.id)]
          const next=request?requestRoom(list,request):restoreRoom(user,joined,ids,initialRoom)
          select(next)
          switchTo(counts.find(x=>x.room===next&&x.channel!=="Notes")?.channel??"OOC")
        }
        first=false
        if(!compact&&!joined){
          const pending = await chat<Invitation[]>("invites");
          if (live) invitations(pending);
        }
      } catch (e) {
        if (live) fail(problem(e));
      } finally {
        loading = false;
      }
    }
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 15000);
    window.addEventListener("focus", refresh);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [request, generation, compact]);
  const room = rooms?.find((r) => r.id === selected);
  const world=worlds.find(w=>"world:"+w.code===selected)
  const activeId=world?"world:"+world.code:room?.id
  useEffect(()=>{if(activeId&&!compact)remember(user,joined,activeId)},[user,joined,activeId,compact])
  const channel=channels.includes(selectedChannel)||room?.lanes?.includes(selectedChannel)?selectedChannel:"OOC"
  async function manageChannel(action:"create"|"rename"|"delete",name:string,kind:string){
    if(!room)return
    const next=kind+" · "+name
    const lanes=await chat<string[]>(action==="create"?"channel":action+"_channel",{room:room.id,channel:action==="create"?next:channel,name})
    if(!Array.isArray(lanes))throw Error("Apply Alter-10.8.4.sql and refresh the conversation.")
    set(old=>old?.map(r=>r.id===room.id?{...r,lanes}:r))
    if(action!=="create")update(old=>{
     const result={...old},key=room.id+channel
     if(action==="rename"&&old[key])result[room.id+next]=old[key]
     delete result[key]
     return result
    })
    switchTo(action==="delete"?"OOC":next)
    changed()
  }
  const roomTitle=useRef<HTMLHeadingElement>(null);
  const openRoomId=activeId;
  useEffect(()=>{
    if(openRoomId){
      roomTitle.current?.focus({preventScroll:true});
      window.scrollTo(0,0);
      const app=roomTitle.current?.closest<HTMLElement>(".alter-app")??document.querySelector<HTMLElement>(".alter-app:has(.world-inbox)");
      const viewport=window.visualViewport;
      const resize=()=>app?.style.setProperty("--room-height",(viewport?.height??window.innerHeight)+"px");
      resize();
      viewport?.addEventListener("resize",resize);
      return ()=>{viewport?.removeEventListener("resize",resize);app?.style.removeProperty("--room-height")};
    }
  },[openRoomId]);
  const names = (r: Room) =>
    r.members
      .filter((m) => !m.mine)
      .map((m) => m.pen + (m.username ? " @" + m.username : ""))
      .join(", ");
  const matchingWorlds=worlds.filter(w=>["All","World"].includes(filter)&&w.preview.name.toLowerCase().includes(search.trim().toLowerCase()))
  const visible = recent
    ? rooms?.slice(0, 3)
    : rooms?.filter(
        (r) =>
          (filter === "All" || (filter==="Pinned"&&pins.includes(r.id)) ||
            (filter === "Unread"
              ? counts.some((x) => x.room === r.id && x.amount > 0)
              : r.format === filter ||
                (filter === "1x1" && r.format === "Either"))) &&
          [r.title, names(r)]
            .join(" ")
            .toLowerCase()
            .includes(search.trim().toLowerCase()),
      );
  const thread=(lane:string)=>room&&(
          <Thread
            group={["Group", "World"].includes(room.format)}
            manager={!!(room.owner || room.moderator)}
            key={room.id + lane}
            draft={drafts[room.id + lane] ?? { body: "", actor: "" }}
            change={(patch) =>
              update((previous) => {
                const key = room.id + lane;
                const existing = previous[key] ?? { body: "", actor: "" };
                if (
                  patch.body === "" &&
                  patch.sent !== undefined &&
                  patch.sent !== existing.body
                )
                  return previous;
                return {
                  ...previous,
                  [key]: {
                    actor: patch.actor ?? existing.actor,
                    body: patch.body ?? existing.body,
                  },
                };
              })
            }
            room={room.id}
            channel={lane}
            characters={characters}
          />
  );
  const portrait=(r:Room)=>r.cover?<img src={r.cover} alt=""/>:<b aria-hidden="true" style={{background:inboxColor(r.title)}}>{Array.from(r.title)[0]?.toUpperCase()}</b>
  const cards=<>{matchingWorlds.map(w=><button key={w.code} className="chat-room mail-item world-entry" aria-current={world?.code===w.code?"true":undefined} onClick={()=>select("world:"+w.code)}>
    <b aria-hidden="true" style={{background:inboxColor(w.preview.name)}}>{Array.from(w.preview.name)[0]}</b>
    <strong>{w.preview.name}</strong><span>{w.owner?"Creator":"Member"}</span>
   </button>)}{visible?.slice().sort((a,b)=>recent?0:Number(pins.includes(b.id))-Number(pins.includes(a.id))).map(r=>{
    const unread=total(counts.filter(x=>x.room===r.id))
    return <button key={r.id} className={recent?"chat-room":"chat-room mail-item"} aria-current={room?.id===r.id?"true":undefined}
     onClick={()=>{if(recent)return recent(r.id);select(r.id);switchTo(counts.find(x=>x.room===r.id&&x.channel!=="Notes")?.channel??"OOC")}}>
      {recent?<><strong>{r.title} {unread>0&&<b className="msg-count">{unread}</b>}</strong><small>{stamp(r.activity)}</small><span>{r.format} · {names(r)}</span></>:<>
       {portrait(r)}<strong>{pins.includes(r.id)?"★ ":""}{r.title}</strong>
       <time title={stamp(r.activity)}>{shortStamp(r.activity)}</time>
       <span>{r.format==="Group"?"Group · ":""}{names(r)||r.format}</span>
       {unread>0&&<b className="msg-count">{unread}</b>}
      </>}
    </button>
   })}</>
  const tools=<div className="mail-tools">
    <input type="search" aria-label={joined?"Find a world":"Search conversations"} placeholder={joined?"Find a world…":"Search conversations…"} value={search} onChange={e=>setSearch(e.target.value)}/>
    {!joined&&<div>{["All","1x1","Group","Unread","Pinned"].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f==="1x1"?"1×1":f}</button>)}</div>}
  </div>
  if(world)return <div className="world-inbox" data-focus={focused}>
    <aside className="world-menu" aria-label="Switch worlds">{tools}
      {cards}
      {!visible?.length&&!matchingWorlds.length&&<p>No matches</p>}
    </aside>
    <div className="world-pane">
     <button onClick={()=>select(undefined)}>← All worlds</button>
     {focusControl}
     {error&&<p role="alert">{error}</p>}
     <WorldChannels key={world.code} historyKey={"alter:channel:"+user+":"+world.code} room={world} characters={characters} cache={worldDrafts} inline/>
    </div>
  </div>
  return (
    <section className="conversations" data-focus={focused} aria-label={room?.title}>

      {error && <p role="alert">{error}</p>}
      {!rooms && !error && <p role="status">Loading conversations…</p>}
      {!room &&
        !compact &&
        invites.map((i) => (
          <div className="room-invite" key={i.id}>
            <strong>
              @{i.sender} invited you to {i.title}
            </strong>
            <p>
              Joining gives you access to earlier messages and shared notes.
              Members will see your pen name and username.
            </p>
            <button
              className="sc-main"
              disabled={joining}
              onClick={() => reply(i.id, true)}
            >
              Join group
            </button>{" "}
            <button disabled={joining} onClick={() => reply(i.id, false)}>
              Decline
            </button>
          </div>
        ))}
      {inviteError && <p role="alert">{inviteError}</p>}
      {request && rooms && !selected && !requestRoom(rooms,request) && <p role="status">This request’s conversation is unavailable. Check your matches in Roleplay inquiries.</p>}
      {selected && rooms && !room && (
        <p role="status">This conversation is no longer available.</p>
      )}
      {!recent && !room && (!!rooms?.length||!!worlds.length) && (
        <>
          {tools}
          {!visible?.length && !matchingWorlds.length && <p role="status">No matching conversations.</p>}
        </>
      )}
      {rooms?.length === 0 && !worlds.length && !invites.length && (
        <div className="sc-story">
          <h2>{joined?"No joined worlds yet":"No conversations yet"}</h2>
          {joined?<p>Worlds you own or have been accepted into will appear here.</p>:<p>
            Accept a roleplay inquiry or have your request accepted to start
            writing together.
          </p>}
        </div>
      )}
      {room ? (
        <>
          <aside className="moon-rooms" aria-label="Switch conversations">
            {tools}
            {cards}
            {!visible?.length&&!matchingWorlds.length&&<p>No matches</p>}
          </aside>
          <div className="room-heading">
          <div className="mail-title">
            <button className="mail-back" aria-label={joined?"All worlds":"All messages"} title="Back to list" onClick={()=>select(undefined)}>←{invites.length>0&&<b className="msg-count">{invites.length}</b>}</button>
            {portrait(room)}
            <div><h2 ref={roomTitle} tabIndex={-1}>{room.title}</h2>
             <small>{room.format==="1x1"?"1×1":room.format} · {names(room)}</small></div>
            {focusControl}
            {!joined&&<button aria-pressed={pins.includes(room.id)} title="Pin on this device" aria-label="Pin conversation" onClick={()=>pin(room.id)}>{pins.includes(room.id)?"★":"☆"}</button>}
          </div>
          {["Group", "World"].includes(room.format) ? (
            <GroupPanel
              key={room.id}
              room={room}
              changed={changed}
              leave={() => {
                select(undefined);
                set((old) => old?.filter((r) => r.id !== room.id));
              }}
            />
          ) : null}
          {["Group", "World"].includes(room.format) && (
            <small>
              New members can read past messages and shared notes.
            </small>
          )}
          <nav className="sc-tools" aria-label="Conversation channels">
            {[...channels, ...(room.lanes ?? [])].map((c) => (
              <button
                key={c}
                aria-pressed={c === channel}
                onClick={() => switchTo(c)}
              >
                {c === "Notes" ? "Shared notes" : c}{" "}
                {counts
                  .filter((x) => x.room === room.id && x.channel === c)
                  .map((x) => (
                    <b key={c} className="msg-count">
                      {x.amount}
                    </b>
                  ))}
              </button>
            ))}
            <button type="button" aria-expanded={notesVisible} onClick={()=>showNotes(v=>!v)}>Notes {counts.filter(x=>x.room===room.id&&x.channel==="Notes").map(x=><b key={x.channel} className="msg-count">{x.amount}</b>)}</button>
          </nav>
          {(room.owner||room.moderator)&&<ChannelControls key={room.id+channel}
           current={room.owner&&room.lanes?.includes(channel)?{kind:channel.split(" · ")[0],name:channel.slice(channel.indexOf(" · ")+3)}:undefined}
           save={manageChannel}/>}
          </div>
          <div className="room-columns">
            {thread(channel)}
            <aside hidden={!notesVisible} className="room-notes" key={room.id}>
              <section className="shared-paper">
                <h3>Shared notes</h3><p>Everyone in this room</p>
                {thread("Notes")}
              </section>
              <PrivateNote room={room.id}/>
            </aside>
          </div>
        </>
      ) : (
        cards
      )}
    </section>
  );
}
type Scratch={body:string;version:number};
function PrivateNote({room}:{room:string}){
  const [saved,set]=useState<Scratch>();
  const [body,write]=useState("");
  const [error,fail]=useState("");
  const [busy,wait]=useState(false);
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    let live=true;
    void chat<Scratch>("private_read",{room}).then(note=>{
      if(live){set(note);write(note.body);fail("")}
    }).catch(e=>{if(live)fail(problem(e))});
    return ()=>{live=false};
  },[room,attempt]);
  async function save(){
    if(!saved||busy)return;
    wait(true);
    try{
      set(await chat<Scratch>("private_save",{room,body,version:saved.version}));
      fail("");
    }catch(e){fail(problem(e))}
    finally{wait(false)}
  }
  return <section className="scratch">
    <h3>Private note</h3>
    <p>Only you · Saved for this room</p>
    {saved&&<>
      <textarea aria-label="Private note" placeholder="Plot twists, reminders, ideas…" rows={5} maxLength={12000} value={body} readOnly={busy} onChange={e=>write(e.target.value)}/>
      <button type="button" onClick={save} disabled={busy||body===saved.body}>{busy?"Saving…":body===saved.body?"Saved":"Save private note"}</button>
    </>}
    {error&&<><p role="alert">{error}</p><button type="button" onClick={()=>{if(!saved||body===saved.body||confirm("Discard changes and reload the saved note?"))retry(a=>a+1)}}>Reload note</button></>}
  </section>
}

function ChannelSearch({room,channel}:{room:string;channel:string}){
  const modal=useRef<HTMLDialogElement>(null);
  const list=useRef<HTMLDivElement>(null);
  const request=useRef(0);
  const [query,type]=useState("");
  const [results,setResults]=useState<Line[]>();
  const [context,setContext]=useState<Line[]>();
  const [selected,select]=useState("");
  const [more,setMore]=useState(false);
  const [busy,wait]=useState(false);
  const [error,report]=useState("");
  const scroll=useRef(0);
  function reset(){
    request.current++;
    wait(false);report("");setResults(undefined);setContext(undefined);setMore(false);select("");
  }
  async function load(id?:string,append=false){
    const token=++request.current;
    wait(true);report("");
    const before=append?results?.at(-1)?.id:undefined;
    if(id)scroll.current=list.current?.scrollTop??0;
    try{
      const data=await chat<Line[]>(id?"context":"search",{room,channel,...(id?{id}:{query:query.trim(),before})});
      if(token!==request.current)return;
      if(id){
        select(id);setContext(data);
        requestAnimationFrame(()=>{
          const box=list.current, hit=box?.querySelector<HTMLElement>("[aria-current]");
          if(box&&hit)box.scrollTop=Math.max(0,hit.offsetTop-48);
        });
      }else{
        setContext(undefined);setMore(data.length>20);
        setResults([...(append?results??[]:[]),...data.slice(0,20)]);
        if(!append&&list.current)list.current.scrollTop=0;
      }
    }catch(e){
      if(token!==request.current)return;
      reset();
      report(problem(e)==="Unknown action."?"Run Alter-10.5.0.sql in Supabase to enable search.":problem(e));
    }finally{if(token===request.current)wait(false)}
  }
  return <>
    <button type="button" onClick={()=>modal.current?.showModal()}>Search this channel</button>
    <dialog className="sc-modal channel-search" ref={modal} aria-label={"Search "+channel} onClose={()=>{reset();type("")}}>
      <div className="sc-tools"><strong>Search · {channel}</strong>
        <button type="button" onClick={()=>modal.current?.close()}>Close</button>
      </div>
      <form onSubmit={e=>{e.preventDefault();if(!busy&&query.trim())void load()}}>
        <input type="search" aria-label="Message, character or writer" placeholder="Message, character or writer" maxLength={120}
          value={query} onChange={e=>{reset();type(e.target.value)}}/>
        <button className="sc-main" disabled={busy||!query.trim()}>Search</button>
      </form>
      {error&&<p role="alert">{error}</p>}
      {busy&&<p role="status">Searching…</p>}
      {context?<button type="button" onClick={()=>{
        setContext(undefined);
        requestAnimationFrame(()=>{if(list.current)list.current.scrollTop=scroll.current});
      }}>← Back to results</button>:results&&<p role="status">{results.length?results.length+(more?"+":"")+" matches · Select a message to see it in context.":"No matches in this channel."}</p>}
      <div className="channel-hits" ref={list}>
        {(context??results)?.map(m=>{
          const line=<><strong>{m.persona&&m.persona+" · "}{m.pen}</strong> <small>@{m.username} · {stamp(m.created)}</small>
            <span>{m.dice?m.dice.values.length+"d"+m.dice.sides+" · "+m.dice.values.join(" + ")+" = "+m.dice.total:m.body}</span></>;
          return context?<article key={m.id} aria-current={m.id===selected?true:undefined}>{line}</article>
            :<button key={m.id} type="button" disabled={busy} onClick={()=>load(m.id)}>{line}</button>;
        })}
        {more&&!context&&<button type="button" disabled={busy} onClick={()=>load(undefined,true)}>Earlier matches</button>}
      </div>
    </dialog>
  </>;
}

function MessageImage({room,channel,id}:{room:string;channel:string;id:string}){
  const [src,set]=useState("");
  const [error,fail]=useState("");
  const [attempt,retry]=useState(0);
  const box=useRef<HTMLDivElement>(null);
  const viewer=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    let live=true;
    const load=()=>{
      void chat<string>("image",{room,channel,id}).then(url=>{
        if(live)set(url);
      }).catch(e=>{if(live)fail(problem(e))});
    };
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){observer.disconnect();load()}
    },{rootMargin:"240px"});
    if(box.current)observer.observe(box.current);
    return ()=>{live=false;observer.disconnect()};
  },[room,channel,id,attempt]);
  return <div ref={box} className="message-image">
    {src?<><button type="button" aria-label="Expand image" onClick={()=>viewer.current?.showModal()}><img src={src} alt="Message attachment"/></button>
      <dialog className="sc-modal" aria-label="Message image" ref={viewer}>
        <button type="button" onClick={()=>viewer.current?.close()}>Close</button>
        <img src={src} alt="Message attachment"/>
      </dialog></>:error?<button type="button" onClick={()=>{fail("");retry(n=>n+1)}}>{error} Retry</button>:"Loading image…"}
  </div>
}

export function Thread({
  group = false,
  manager = false,
  draft,
  change,
  room,
  channel,
  characters,
}: {
  group?: boolean;
  manager?: boolean;
  draft: { body: string; actor: string };
  change: (patch: { body?: string; actor?: string; sent?: string }) => void;
  room: string;
  channel: string;
  characters: Character[];
}) {
  const [pins, showPins] = useState<Line[]>([]);
  const [expanded, expand] = useState(false);
  async function pin(m: Line, remove: boolean) {
    wait(true);
    fail("");
    try {
      await chat(remove ? "unpin" : "pin", { room, channel, id: m.id });
      expand(true);
      reload((n) => n + 1);
    } catch (e) {
      fail(problem(e));
    } finally {
      wait(false);
    }
  }
  const [rows, set] = useState<Line[]>();
  const [more, older] = useState(false);
  const { body, actor } = draft;
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [connection, status] = useState("");
  const [count, quantity] = useState(1);
  const [sides, die] = useState(20);
  const [version, reload] = useState(0);
  const area = useRef<HTMLDivElement>(null);
  const retry = useRef({ key: "", nonce: "" });
  const jump = useRef(true);
  const follow=useRef(true);
  const fileInput=useRef<HTMLInputElement>(null);
  const [image,attach]=useState("");
  useEffect(()=>{
    const box=area.current;
    if(!box)return;
    const track=()=>{follow.current=box.scrollHeight-box.scrollTop-box.clientHeight<48};
    const observer=new ResizeObserver(()=>{
      if(follow.current)box.scrollTop=box.scrollHeight;
    });
    observer.observe(box);
    if(box.firstElementChild)observer.observe(box.firstElementChild);
    box.addEventListener("scroll",track);
    return ()=>{observer.disconnect();box.removeEventListener("scroll",track)};
  },[]);
  async function addImage(file:File){
    wait(true);fail("");
    try{attach((await compress(file)).image)}
    catch{fail("Choose a supported image up to 12 MB.")}
    finally{wait(false)}
  }
  const [editing, edit] = useState<Line>();
  const last = rows?.at(-1)?.id;
  const seen = useRef("");
  useEffect(() => {
    const box = area.current;
    if (!box || !last) return;
    let pending = false;
    async function check() {
      if (
        !box || !box.getClientRects().length || getComputedStyle(box).visibility==="hidden" ||
        document.hidden ||
        !document.hasFocus() ||
        pending ||
        seen.current === last ||
        !last ||
        box.scrollHeight - box.scrollTop - box.clientHeight > 15
      )
        return;
      const rect = box.getBoundingClientRect();
      if (rect.bottom > window.innerHeight + 10 || rect.bottom < 0) return;
      pending = true;
      try {
        await chat("seen", { room, channel, id: last });
        seen.current = last;
        window.dispatchEvent(new Event("alter-read"));
      } catch {
        /* Retry on focus or the next check. */
      } finally {
        pending = false;
      }
    }
    const timer = setInterval(check, 8000);
    const delay = setTimeout(check, 450);
    box.addEventListener("scroll", check);
    window.addEventListener("scroll", check, true);
    window.addEventListener("focus", check);
    return () => {
      clearTimeout(delay);
      clearInterval(timer);
      box.removeEventListener("scroll", check);
      window.removeEventListener("scroll", check, true);
      window.removeEventListener("focus", check);
    };
  }, [last, room, channel]);
  async function changeLine(action: "edit" | "delete", line: Line) {
    if (
      action === "delete" &&
      !confirm("Delete this message for everyone? This cannot be undone.")
    )
      return;
    wait(true);
    fail("");
    try {
      await chat(action, {
        room,
        channel,
        id: line.id,
        revision: line.revision,
        body: line.body.trim(),
      });
      set((old) =>
        old?.map((x) =>
          x.id === line.id
            ? {
                ...x,
                body: action === "delete" ? "" : line.body.trim(),
                removed: action === "delete",
                edited: new Date().toISOString(),
                revision: x.revision + 1,
              }
            : x,
        ),
      );
      edit(undefined);
      reload((n) => n + 1);
    } catch (e) {
      fail(problem(e));
    } finally {
      wait(false);
    }
  }
  const character=characters.find(c=>c.id===actor);
  const persona=character?.name;
  const [picker,pick]=useState("");
  const [actions,openActions]=useState("");
  const [panel,setPanel]=useState("");
  const input=useRef<HTMLTextAreaElement>(null);
  const togglePanel=(name:string)=>setPanel(panel===name?"":name);
  async function react(line:Line,emoji:string){
    if(busy)return;
    wait(true);fail("");pick("");
    try{
      const reactions=await chat<Reaction[]>("react",{room,channel,id:line.id,emoji,enabled:!line.reactions?.find(r=>r.emoji===emoji)?.mine});
      set(old=>old?.map(x=>x.id===line.id?{...x,reactions}:x));
    }catch(e){fail(problem(e))}
    finally{wait(false)}
  }
  useEffect(() => {
    let live = true,
      loading = false,
      hasLoaded = false;
    async function read() {
      if (loading) return;
      loading = true;
      try {
        const latest = await chat<Line[]>("read", { room, channel });
        if (!live) return;
        if (group && expanded) {
          const pinned = await chat<Line[]>("pins", { room, channel });
          if (!live) return;
          showPins(pinned);
        }
        status("");
        const box = area.current;
        if (box && box.scrollHeight - box.scrollTop - box.clientHeight < 60)
          jump.current = true;
        set((old) => {
          if (!old || latest.length < 50) return latest;
          const start = old.findIndex((x) => x.id === latest[0].id);
          return start > 0 ? [...old.slice(0, start), ...latest] : latest;
        });
        if (latest.length < 50) older(false);
        else if (loading && !hasLoaded) older(true);
        hasLoaded = true;
      } catch (e) {
        if (live) {
          status(problem(e));
          if (problem(e) === "Conversation unavailable.") {
            set([]);
            showPins([]);
          }
        }
      } finally {
        loading = false;
      }
    }
    void read();
    const timer = setInterval(() => {
      if (!document.hidden) void read();
    }, 5000);
    window.addEventListener("focus", read);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", read);
    };
  }, [room, channel, version, group, expanded]);
  useEffect(() => {
    if (area.current && rows && jump.current) {
      follow.current=true;
      area.current.scrollTop = area.current.scrollHeight;
      jump.current = false;
    }
  }, [rows]);
  async function history() {
    if (!rows?.length) return;
    wait(true);
    fail("");
    try {
      const past = await chat<Line[]>("read", {
        room,
        channel,
        before: rows[0].id,
      });
      const box = area.current,
        height = box?.scrollHeight ?? 0;
      follow.current=false;
      jump.current = false;
      set((old) => [...past, ...(old ?? [])]);
      older(past.length === 50);
      if (box)
        requestAnimationFrame(() => {
          box.scrollTop += box.scrollHeight - height;
        });
    } catch (e) {
      fail(problem(e));
    } finally {
      wait(false);
    }
  }
  async function send(task: "send" | "roll") {
    if (busy || (task==="send"&&!canSend)) return;
    const payload =
      task === "roll"
        ? { room, channel, count, sides }
        : { room, channel, persona, body: body.trim(),image:image||undefined };
    const source=task==="send"&&ic?character?.portrait:undefined;
    const key = JSON.stringify([payload,actor]);
    wait(true);
    fail("");
    try {
      if (retry.current.key !== key)
        retry.current = { key, nonce: crypto.randomUUID() };
      let portrait;
      if(source){
        try{portrait=(await compress(source,true)).thumb}
        catch{ /* An unavailable image falls back to the character’s initial. */ }
      }
      await chat(task, { ...payload, portrait, nonce: retry.current.nonce });
      setPanel("");
      retry.current.key = "";
      if (task === "send"){attach("");change({ body: "", sent: body });}
      jump.current = true;
      reload((n) => n + 1);
    } catch (e) {
      fail(problem(e));
    } finally {
      wait(false);
    }
  }
  const notes = channel === "Notes",
    ic = channel === "IC" || channel.startsWith("IC · ");
  const canSend=!busy&&!!(body.trim()||image)&&(!ic||!!persona);
  return (
    <div className={"sc-story "+(notes?"note-thread":ic?"ic-thread":"ooc-thread")}>
      <div className="thread-tools">
      {group && (
        <details
          className="room-pins"
          open={expanded}
          onToggle={(e) => expand(e.currentTarget.open)}
        >
          <summary>Pinned messages &amp; references</summary>
          {!pins.length && <p>No pinned messages in this channel.</p>}
          {pins.map((m) => (
            <article key={m.id}>
              <strong>{m.pen}</strong>
              <p>{m.body}</p>
              {m.hasImage&&<MessageImage room={room} channel={channel} id={m.id}/>}
              {manager && (
                <button disabled={busy} onClick={() => pin(m, true)}>
                  Unpin
                </button>
              )}
            </article>
          ))}
        </details>
      )}
      {rows && !connection && <ChannelSearch room={room} channel={channel}/> }
      {connection && <p role="alert">{connection}</p>}
      </div>
      <div
        ref={area}
        className="chat-log"
        role="log"
        aria-label={channel}
        tabIndex={0}
      >
        <div className="log-content">
        {more&&<button disabled={busy} onClick={history}>Load earlier</button>}
        {!rows && !connection && <p>Opening channel…</p>}
        {rows?.length === 0 && !connection && (
          <p>
            {notes
              ? "Keep plot ideas, timelines and references here for everyone."
              : ic
                ? "Choose a character to start the scene."
                : "Introduce yourself or plan the story out of character."}
          </p>
        )}
        {rows?.map((m,index) => (
          <Fragment key={m.id}>
          {!notes&&(!index||new Date(rows[index-1].created).toDateString()!==new Date(m.created).toDateString())&&<time className="mail-date" dateTime={m.created}>{new Date(m.created).toLocaleDateString(undefined,{dateStyle:"medium"})}</time>}
          <div className="chat-line" data-own={m.mine}>
            <div className="line-avatar" aria-hidden="true">
              {m.portrait ? <img src={m.portrait} alt=""/> : Array.from(m.persona||m.pen||"?")[0]}
            </div>
            <div className="line-main">
            <header><strong>{m.persona||m.pen}</strong> <small>{m.persona&&m.pen+" · "}@{m.username} · {stamp(m.created)}</small></header>
            {!m.removed && editing?.id!==m.id && (
              <>
              <button className="line-more" type="button" aria-label="Show message actions" aria-expanded={actions===m.id} onClick={()=>{openActions(actions===m.id?"":m.id);pick("")}}>•••</button>
              <div className="line-actions" role="group" aria-label="Message actions">
                {!m.mine&&<ReportMessage id={m.id}/>}
                {["😂","👍","❤️"].map(emoji=><button type="button" key={emoji} disabled={busy} aria-label={"React "+emoji} aria-pressed={!!m.reactions?.find(r=>r.emoji===emoji)?.mine} onClick={()=>react(m,emoji)}>{emoji}</button>)}
                <button type="button" aria-label="More reactions" aria-expanded={picker===m.id} onClick={()=>pick(picker===m.id?"":m.id)}>☺</button>
                {m.mine&&!m.dice&&<>
                  <button type="button" title="Edit message" aria-label="Edit message" disabled={busy} onClick={()=>{edit(m);pick("")}}>
                    <svg viewBox="0 0 24 24"><path d="m4 16 13-13 4 4-13 13-5 1zM14 6l4 4"/></svg>
                  </button>
                  <button type="button" title="Delete message" aria-label="Delete message" disabled={busy} onClick={()=>changeLine("delete",m)}>
                    <svg viewBox="0 0 24 24"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg>
                  </button>
                </>}
                {manager&&!m.dice&&<button type="button" disabled={busy} onClick={()=>pin(m,!!m.pinned)}>{m.pinned?"Unpin":"Pin"}</button>}
              </div></>
            )}
            {picker===m.id&&!m.removed&&<div className="line-emoji">{faces.slice(3).map(x=><button type="button" key={x} disabled={busy} onClick={()=>react(m,x)}>{x}</button>)}</div>}
          <article style={ic||notes?undefined:paint(m.bubbleColor,m.bubbleStyle==="Gradient")} data-bubble={!ic&&!notes&&!!m.bubbleColor} className={m.mine ? "chat-mine" : ""}>
            {m.dice ? (
              <p>
                🎲 {m.dice.values.length}d{m.dice.sides} ·{" "}
                {m.dice.values.join(" + ")} = <b>{m.dice.total}</b>
              </p>
            ) : m.removed ? (
              <p>
                <em>Message deleted</em>
              </p>
            ) : editing?.id === m.id ? (
              <div>
                <textarea
                  aria-label="Edit message"
                  maxLength={12000}
                  rows={4}
                  value={editing.body}
                  onChange={(e) => edit({ ...editing, body: e.target.value })}
                />
                <div className="sc-tools">
                  <button
                    disabled={busy || !editing.body.trim()}
                    className="sc-main"
                    onClick={() => changeLine("edit", editing)}
                  >
                    Save changes
                  </button>
                  <button disabled={busy} onClick={() => edit(undefined)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                {m.hasImage&&<MessageImage room={room} channel={channel} id={m.id}/>}
                {m.body&&<p>{m.body}</p>}
                {m.edited && <small>Edited</small>}
              </>
            )}
          </article>
          {!m.removed&&!!m.reactions?.length&&<div className="line-emoji">{m.reactions.map(r=><button key={r.emoji} type="button" aria-pressed={r.mine} disabled={busy} onClick={()=>react(m,r.emoji)}>{r.emoji} {r.amount}</button>)}</div>}
          </div></div></Fragment>
        ))}
        </div>
      </div>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void send("send");
        }}
      >
        {error && <p role="alert">{error}</p>}
        {ic && (
          <label className="mail-persona">
            Write as
            <select
              disabled={busy}
              value={actor}
              onChange={(e) => change({ actor: e.target.value })}
            >
              <option value="">
                {characters.length
                  ? "Choose a character"
                  : "Create a character in Studio first"}
              </option>
              {characters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

          </label>
        )}
        {image&&<div className="pending-image"><img src={image} alt="Unsent attachment"/><button type="button" disabled={busy} onClick={()=>attach("")}>Remove image</button></div>}
        <input ref={fileInput} hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" onChange={e=>{
          const file=e.target.files?.[0];e.target.value="";if(file)void addImage(file);
        }}/>
        <div className="write-bar">
          <button type="button" aria-label="Add image" title="Add image" disabled={busy} onClick={()=>fileInput.current?.click()}>＋</button>
          <textarea
            ref={input}
            readOnly={busy}
            rows={1}
            maxLength={12000}
            aria-label={channel+" message"}
            placeholder={notes?"Add a shared note…":ic?(persona?"Write as "+persona+"…":"Choose a character above…"):channel==="OOC"?"Message out of character…":"Message #"+channel}
            value={body}
            onChange={e=>change({body:e.target.value})}
            onKeyDown={e=>{
              if(e.key!=="Enter"||e.shiftKey||e.nativeEvent.isComposing||e.nativeEvent.keyCode===229)return;
              e.preventDefault();
              if(!e.repeat&&canSend) e.currentTarget.form?.requestSubmit();
            }}
          />
          {!notes&&<button type="button" aria-label="Roll dice" title="Roll dice" aria-expanded={panel==="dice"} onClick={()=>togglePanel("dice")}>
            <svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.1m8 0h.1M12 12h.1M8 16h.1m8 0h.1"/></svg>
          </button>}
          <button type="button" title="Insert emoji" aria-label="Insert emoji" aria-expanded={panel==="emoji"} onClick={()=>togglePanel("emoji")}>
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 14q4 5 8 0M9 9h.1M15 9h.1"/></svg>
          </button>
          <button type="submit" disabled={!canSend} title="Enter to send · Shift+Enter for a new line" aria-label={notes?"Add note":"Send"}>
            <svg viewBox="0 0 24 24"><path d="m3 3 19 9-19 9 3-9zM6 12h15"/></svg>
          </button>
        </div>
        {panel==="emoji"&&<div className="line-emoji">{faces.map(x=><button type="button" key={x} onClick={()=>{
          const el=input.current;
          if(!el)return;
          const pos=el.selectionStart;
          const next=body.slice(0,pos)+x+body.slice(el.selectionEnd);
          if(next.length<=12000)change({body:next});
          setPanel("");
          requestAnimationFrame(()=>{el.focus();el.setSelectionRange(pos+x.length,pos+x.length)});
        }}>{x}</button>)}</div>}
        {!notes&&panel==="dice"&&<>
              <div className="sc-tools">
                <input
                  aria-label="Number of dice"
                  type="number"
                  min={1}
                  max={20}
                  value={count || ""}
                  onChange={(e) => quantity(+e.target.value)}
                />{" "}
                d
                <input
                  aria-label="Sides"
                  type="number"
                  min={2}
                  max={1000}
                  value={sides || ""}
                  onChange={(e) => die(+e.target.value)}
                />
                <button
                  type="button"
                  disabled={
                    busy ||
                    count < 1 ||
                    count > 20 ||
                    sides < 2 ||
                    sides > 1000 ||
                    !Number.isInteger(count) ||
                    !Number.isInteger(sides)
                  }
                  onClick={() => send("roll")}
                >
                  Roll for everyone
                </button>
              </div>
        </>}
      </form>
    </div>
  );
}
