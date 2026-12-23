import "./components/inbox.css"
import {requestDestination} from "./components/requestRouting"
import {useSupport} from "./components/Support"
import SettingsHub from "./components/SettingsHub"
import TemplateSyncStatus from "./components/TemplateSyncStatus"
import {BetaGate} from "./components/Beta"
import Activity from "./components/Activity"
import {Counts,total,useUnread} from "./components/useUnread"
const WorldSharing=lazy(()=>import("./components/WorldSharing"))
const Conversations=lazy(()=>import("./components/Conversations"))
const MatchPage=lazy(()=>import("./components/MatchPage"))
const Roleplays=lazy(()=>import("./components/Roleplays"))
import {latestPhoto,readPhoto,type Photo} from "./components/headerPhoto"
import {PenName,ProfilePhotoSaved} from "./components/penName"
import {defaultPen} from "./components/creatorModel"
import {recentFirst} from "./components/characterRecency"
import { useEffect, useState, lazy, Suspense } from "react";
import type { Session } from "@supabase/supabase-js";

import Onboarding from "./components/Onboarding";
import AuthPanel from "./components/AuthPanel";
import { supabase } from "./lib/supabase";
import "./App.css";

const Blocked=lazy(()=>import("./components/DiscoveryControls").then(m=>({default:m.Blocked})))
const ProfileManager=lazy(()=>import("./components/CreatorProfiles").then(m=>({default:m.ProfileManager})))
const Showcase=lazy(()=>import("./components/Showcase"));
const CharacterStudio=lazy(()=>import("./components/CharacterStudio"));
import {Icon,Navigation,Shelf,useWorldShelf,type Page} from "./components/Moon"
type Screen=Page
type HomeCharacter = { id: string; fields: Record<string, unknown> };
function validHomeCharacter(value: unknown): value is HomeCharacter {
      if (!value || typeof value !== "object") return false;
      const c = value as Partial<HomeCharacter>;
      return typeof c.id === "string" && !!c.fields && typeof c.fields === "object" && !Array.isArray(c.fields);
}
function HomePage({ userId, displayName, navigate }: { userId: string; displayName: string; navigate: (page: Screen, targetId?: string) => void }) {
  const {characters,status}=useLibraryCharacters(userId)
  const field = (c: HomeCharacter, key: string) => typeof c.fields[key] === "string" ? c.fields[key] as string : "";
  const worlds=useWorldShelf(userId)
  return <div className="moon-home">
    <header className="moon-welcome"><span>✦</span><div><h1>Welcome back{displayName&&<>, <em>{displayName}</em></>}!</h1><p>Create · Build · Roleplay · Connect</p></div><details className="moon-sync"><summary>Library sync</summary><TemplateSyncStatus user={userId}/></details></header>
    {status==="offline"&&<p role="status">Cloud unavailable. Showing saved browser previews.</p>}
    <div className="moon-pairs">
     <Shelf kind="Characters" items={recentFirst(characters).map(c=>({id:c.id,name:field(c,"name")||"Unnamed",art:field(c,"avatarUrl")}))} go={navigate}/>
     <Shelf kind="Worlds" items={worlds.map(w=>({id:w.id,name:w.name,art:w.cover?.src||""}))} go={navigate}/>
     <section className="moon-card moon-recent"><h2><Icon name="Messages"/>Recent Messages<button onClick={()=>navigate("Messages")}>View all →</button></h2><div className="sc"><Suspense fallback={<p>Loading conversations…</p>}><Conversations characters={[]} recent={id=>navigate("Messages",id)}/></Suspense></div></section>
     <section className="moon-card moon-match"><h2><Icon name="Match"/>Find Your Next Writing Partner</h2><p>Browse open roleplays and meet writers who share your interests.</p><button onClick={()=>navigate("Match")}>Go to Match →</button><span aria-hidden="true"><Icon name="Match"/></span></section>
    </div>
    <section className="moon-card moon-show"><h2>✦ Community Showcase · For You<button onClick={()=>navigate("Showcase")}>View more →</button></h2><Suspense fallback={<p>Loading community posts…</p>}><Showcase embedded/></Suspense></section>
  </div>;
}

function App({proxyManager}:{proxyManager?:React.ReactNode}={}){
 const [session,setSession]=useState<Session|null>(null)
 const [authLoading,setAuthLoading]=useState(true)
  useEffect(() => {
    let mounted = true;

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (mounted) {

          setSession(nextSession);
          setAuthLoading(false);
        }
      }
    );

    void supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        setSession(data.session);
        setAuthLoading(false);
      }
    }).catch((error: unknown) => {
      console.error("Unable to restore Alter session:", error);
      if (mounted) setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (authLoading) {
    return <div className="alter-auth-shell">Loading Alter...</div>;
  }

  if (!session) {
    return <AuthPanel />;
  }

  return <BetaGate key={session.user.id} user={session.user.id}><Workspace session={session} proxyManager={proxyManager}/></BetaGate>
}
function Workspace({session,proxyManager}:{session:Session;proxyManager?:React.ReactNode}){
 const support=useSupport()
 const [photo,setPhoto]=useState<Photo>()
 const [alerts,saveAlerts]=useState<string[]>(()=>{
  try{const stored=JSON.parse(localStorage.getItem("alter-alerts")??"[]");return Array.isArray(stored)?stored:[]}catch{return []}
 })
 function toggleAlert(key:string){
  const next=alerts.includes(key)?alerts.filter(x=>x!==key):[...alerts,key]
  saveAlerts(next)
  try{localStorage.setItem("alter-alerts",JSON.stringify(next))}catch{/* Session only */}
 }
  const [{page:activePage,characterId,roomId,creatorId,visit,postId,inboxTab,requestId,focusId,sent},setRoute]=useState<{page:Screen;roomId?:string;characterId?:string;visit?:number;creatorId?:string;postId?:string;inboxTab?:string;requestId?:string;focusId?:string;sent?:boolean}>({page:"Home"});
  const [drawer,panel]=useState<"Profile"|"Settings"|"Support"|"Notifications"|null>(null)
  useEffect(()=>{
   const close=(e:KeyboardEvent)=>{if(e.key==="Escape"&&!document.querySelector("dialog[open]"))panel(null)}
   const mine=()=>panel("Profile")
   window.addEventListener("alter-my-profile",mine)
   window.addEventListener("keydown",close)
   return ()=>{window.removeEventListener("keydown",close);window.removeEventListener("alter-my-profile",mine)}
  },[])
  useEffect(()=>{panel(null);window.scrollTo(0,0)},[activePage,characterId,visit,roomId])
  function setActivePage(page:Screen, targetId?:string){
    panel(null)
    setRoute(page==="Messages"?{page,roomId:targetId}:{page,characterId:targetId})
  }
  const controls=['Larger controls','High contrast','Reduce motion']
  const [access,setAccess]=useState<string[]>(()=>{
    try{const saved=JSON.parse(localStorage.getItem('alter-accessibility')||'[]');return Array.isArray(saved)?saved:[]}catch{return []}
  })
  const [appearance, setAppearance] = useState<"light" | "dark">(() => {
    try { return localStorage.getItem("alter-appearance") === "light" ? "light" : "dark"; }
    catch { return "dark"; }
  });
  useEffect(() => {
    try { localStorage.setItem("alter-appearance", appearance); } catch { /* optional preference */ }
  }, [appearance]);

  const [eligibility, setEligibility] = useState<{id:string; state:string} | null>(null);
  const [editingPreferences, setEditingPreferences] = useState<false|"preferences"|"onboarding">(false);
  const uid = session?.user.id;
  const [writer,setWriter]=useState<{id:string;name:string}>()
  useEffect(()=>{
    if(!uid||eligibility?.id!==uid||eligibility.state!=="done")return
    let live=true
    async function refresh(){
      if(!uid)return
      try{
        const next=await readPhoto(uid,async(task,options)=>{
          const {data,error}=await supabase.rpc("alter_creator_api",{task,options})
          if(error)throw error
          return data
        })
        if(live)setPhoto(current=>latestPhoto(current,next))
      }catch{
        if(live)console.warn("Creator photo unavailable. Retrying when Alter regains focus.")
      }
    }
    void refresh()
    window.addEventListener("focus",refresh)
    window.addEventListener("online",refresh)
    return ()=>{live=false;window.removeEventListener("focus",refresh);window.removeEventListener("online",refresh)}
  },[uid,eligibility])
  const unread=useUnread(eligibility?.state==="done"&&uid===eligibility.id?uid:undefined)
  const display=writer?.id===uid?writer?.name??"":""
  useEffect(()=>{
    if(!uid||editingPreferences||eligibility?.state!=="done"||eligibility.id!==uid)return
    let live=true
    void supabase.from("alter_writer_profiles").select("display_name").eq("user_id",uid).maybeSingle().then(({data})=>{
      if(live)setWriter({id:uid,name:defaultPen(data?.display_name,session?.user.user_metadata?.display_name)})
    })
    return ()=>{live=false}
  },[uid,editingPreferences,eligibility,session?.user.user_metadata?.display_name])
  useEffect(() => {
    let live = true;
    if (uid) void (async () => {
      try {
        const {data,error} = await supabase.from("alter_account_details").select("onboarding_completed_at").eq("user_id",uid).maybeSingle();
        if(error) throw error;
        if(live) setEligibility({id:uid,state:data?.onboarding_completed_at ? "done" : "required"});
      } catch { if(live) setEligibility({id:uid,state:"error"}); }
    })();
    return () => {live=false;};
  }, [uid]);
  if (eligibility?.id !== session.user.id || eligibility.state === "error") return <div className="alter-app" data-appearance={appearance}><main className="ob-shell">{eligibility?.state === "error" ? <><p>Unable to check onboarding. Please retry.</p><button onClick={()=>window.location.reload()}>Retry</button><button onClick={()=>void supabase.auth.signOut()}>Sign out</button></> : "Loading your account…"}</main></div>;
  if (eligibility.state !== "done" || editingPreferences) return <div className="alter-app" data-appearance={appearance}><Onboarding key={session.user.id} userId={session.user.id} editing={!!editingPreferences} preferences={editingPreferences==="preferences"} onDone={()=>{setEligibility({id:session.user.id,state:"done"});setEditingPreferences(false);setActivePage("Home");}}/></div>;
  return (
    <Counts.Provider value={unread.items}><ProfilePhotoSaved.Provider value={(src,version)=>setPhoto(current=>current?.id!==session.user.id&&current?current:latestPhoto(current,{id:session.user.id,src,version}))}><PenName.Provider value={display}><div className="alter-app" data-appearance={appearance} data-large={access.includes(controls[0])} data-contrast={access.includes(controls[1])} data-quiet={access.includes(controls[2])}>
      <Navigation user={session.user.id} go={setActivePage} current={activePage} count={alerts.includes("Message count")?0:total(unread.items)} actions={<>
          <Activity opened={drawer==="Notifications"} onOpen={()=>panel(drawer==="Notifications"?null:"Notifications")} messageCount={alerts.includes("Message count")?0:total(unread.items)} openMessages={()=>setRoute({page:"Messages",inboxTab:"Conversations",visit:Date.now()})} supportCount={support.unread} openSupport={()=>panel("Support")} badge={!alerts.includes("Activity badge")} key={session.user.id} visit={(kind,target)=>{
            const visit=Date.now()
            if(kind==="follow")setRoute({page:"Showcase",creatorId:target,visit})
            else if(kind==="like"||kind==="comment")setRoute({page:"Showcase",postId:target,visit})
            else setRoute({page:requestDestination(kind,target).inboxTab==="Review submissions"?"Joined Worlds":"Messages",visit,...requestDestination(kind,target)})
          }}/>
          <button type="button" className="profile-avatar" title="My profile" aria-label="Open my profile" aria-expanded={drawer==="Profile"} onClick={()=>panel(drawer==="Profile"?null:"Profile")}>{photo&&photo.id===uid&&photo.src?<img src={photo.src} alt="" style={{width:38,height:38,objectFit:"cover",borderRadius:"50%"}} onError={()=>setPhoto(undefined)}/>:Array.from(display)[0]?.toUpperCase()||"A"}</button>
          <button type="button" className="profile-avatar" title="Settings" aria-label="Open settings" aria-expanded={drawer==="Settings"||drawer==="Support"} onClick={()=>panel(drawer==="Settings"||drawer==="Support"?null:"Settings")}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/>{Array.from({length:8},(_,i)=><path key={i} transform={`rotate(${45*i} 12 12)`} d="M12 1v4"/>)}</svg>
          </button>
      </>}/>
      {!alerts.includes("New message banner")&&unread.notice&&activePage!=="Messages"&&activePage!=="Joined Worlds"&&<div className="msg-toast" role="status"><button onClick={()=>setActivePage("Messages")}>New activity · {total(unread.items)} unread · Open Messages →</button></div>}
      {support.unread>0&&!drawer&&<div className="msg-toast" role="status"><button onClick={()=>panel("Support")}>Support updates · {support.unread} unread · View →</button></div>}
      <main className="moon-main">
        {activePage==="Root Proxies"&&<section className="sc mail proxy-page">
          <header className="mail-head">
            <Icon name="Root Proxies"/><div><h1>Root Proxies</h1>
              <p>Speak as your characters in Root text channels.</p></div>
            <button onClick={()=>setActivePage("Messages")}><Icon name="Messages"/>Alter Messages</button>
          </header>
          {proxyManager?<div key={session.user.id}>
            <div className="sc-tools"><button onClick={()=>setActivePage("Characters")}>Studio characters →</button>
            <span>Use Import from Root in Characters to link a proxy. Autoproxy only affects Root channels.</span></div>
            {proxyManager}
          </div>:<article className="sc-story">
            <h2>Open Alter in Root to manage proxies</h2>
            <p>In Root, open Alter, switch to Alter 2.0 and choose Root Proxies. Your Root session provides access to your characters, aliases and autoproxy settings.</p>
            <p>For chats here, open Messages and choose a Studio character in the IC tab.</p>
            <button className="sc-main" onClick={()=>setActivePage("Characters")}>Open Characters</button>
          </article>}
        </section>}
        {activePage === "Home" && (
          <HomePage key={session.user.id} userId={session.user.id} displayName={display} navigate={setActivePage} />
        )}

        {["Characters","Templates","Roleplays","Worlds"].includes(activePage) && (
          <div className="content-page">
            <div className="studio-panel">
              <Suspense fallback={<p role="status">Opening Studio…</p>}><CharacterStudio initialShelf={activePage==="Templates"?"Character Templates":activePage} initialId={characterId} key={activePage+(characterId??"")} userId={session.user.id} /></Suspense>
            </div>
          </div>
        )}

        {activePage === "Showcase" && (
          <div className="content-page">
            <div className="dashboard-card">
              <Suspense fallback={<p>Opening Showcase…</p>}><Showcase openChat={id=>setActivePage("Messages",id)} findMatch={()=>setActivePage("Match")} key={session.user.id+(creatorId??"")+visit} initialCreator={creatorId} initialPost={postId}/></Suspense>
            </div>
          </div>
        )}

        {activePage === "Match" && (
          <div className="content-page">
            <Suspense fallback={<p>Opening Match…</p>}>
              <MatchPage key={session.user.id} inbox={()=>setRoute({page:"Messages",inboxTab:"Roleplay inquiries",visit:Date.now()})}
                visit={id=>setRoute({page:"Showcase",creatorId:id})}/>
            </Suspense>
          </div>
        )}

        {(activePage === "Messages"||activePage==="Joined Worlds") && (
          <div className="content-page">
            <Inbox match={()=>setActivePage("Match")} studio={()=>setActivePage("Worlds")} joined={activePage==="Joined Worlds"} initialRoom={roomId} initialTab={inboxTab} requestId={requestId} focusId={focusId} sent={sent} key={session.user.id+activePage+(visit??"")+(roomId??"")} userId={session.user.id} visit={id=>setRoute({page:"Showcase",creatorId:id})}/>
          </div>
        )}</main>
      {drawer&&drawer!=="Notifications"&&<aside className="moon-drawer" aria-label={drawer}>
        {drawer==="Profile"?<MyProfile/>:(
          <SettingsHub userId={session.user.id} key={drawer} social={<><button className="settings-option" onClick={()=>{panel(null);setEditingPreferences("preferences")}}>Creative preferences</button><p>Genres, character interests, writing styles and response habits</p></>} support={support} openUpdates={drawer==="Support"} alerts={alerts} toggle={toggleAlert}
           account={<>
            <h3>Signed in as</h3><p className="settings-email">{session.user.email}</p><button className="settings-option" onClick={()=>{panel(null);setEditingPreferences("onboarding")}}>Onboarding questions</button>
            <h3>Creator profile</h3><p>Change your pen name, artwork, biography, profile style and chat bubbles.</p>
            <div className="sc"><Suspense fallback={<p>Loading…</p>}><ProfileManager key={session.user.id} visit={()=>panel("Profile")}/></Suspense></div>
           </>}
           privacy={<div className="sc"><Suspense fallback={<p>Loading…</p>}><Blocked key={session.user.id}/></Suspense></div>}
           accessibility={<><h3>Reading and interaction</h3><div className="settings-options" role="group" aria-label="Reading and interaction">{controls.map(label=><button type="button" className="settings-option" key={label} aria-pressed={access.includes(label)} onClick={()=>{
                const next=access.includes(label)?access.filter(x=>x!==label):[...access,label]
                setAccess(next)
                try{localStorage.setItem('alter-accessibility',JSON.stringify(next))}catch{/* Keep this session usable. */}
              }}>{label}{access.includes(label)?' ✓':''}</button>)}</div>
              </>} appearance={<>
              <p>Choose how Alter looks on this device.</p>
              <div className="settings-options" role="group" aria-label="Appearance">
                {(["light", "dark"] as const).map(mode => <button key={mode} type="button" className={`settings-option ${appearance === mode ? "selected" : ""}`} aria-pressed={appearance === mode} onClick={() => setAppearance(mode)}>{mode === "light" ? "Light mode" : "Dark mode"}</button>)}
              </div>
            </>}
           credits={<details><summary>5E credits</summary><p>This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.</p><p>Adapted for guided character creation and automatic calculations.</p></details>}
           session={<><p>Switching signs you out on this device. Use the other account’s email and password to sign in.</p><button type="button" className="settings-option" onClick={async()=>{const {error}=await supabase.auth.signOut({scope:"local"});if(error)window.alert(error.message);else setActivePage("Home")}}>Switch account</button><button type="button" className="settings-option" onClick={async () => { const { error } = await supabase.auth.signOut(); if (error) { window.alert(error.message); } else { setActivePage("Home"); } }}>Sign out all sessions</button></>}
          />
        )}</aside>}
    </div></PenName.Provider></ProfilePhotoSaved.Provider></Counts.Provider>
  );
}

export default App;

function useLibraryCharacters(userId:string){
  const [local] = useState<HomeCharacter[]>(() => {
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(`alter-characters-v3:${userId}`) || "[]");
      if (Array.isArray(raw)) return raw.filter(validHomeCharacter);
    } catch { /* Fall back to the cloud library. */ }
    return [];
  });
  const [characters, setCharacters] = useState(local);
  const [status, setStatus] = useState<"loading" | "ready" | "offline">("loading");
  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const { data, error } = await supabase.from("alter_character_backups").select("character_data").eq("owner_id", userId).limit(1000);
        if (error) throw error;
        const remote = (data ?? []).map(row => row.character_data as unknown).filter(validHomeCharacter);
        // Preview only: never modify the Studio cache or cloud records.
        // Prefer the account's local library when present, including pending edits.
        if (active) { setCharacters(local.length ? local : remote); setStatus("ready"); }
      } catch { if (active) setStatus("offline"); }
    })();
    return () => { active = false; };
  }, [userId, local]);
  return {characters,status}
}

function MyProfile(){
 const [id,set]=useState<string>()
 const [attempt,retry]=useState(0)
 useEffect(()=>{
  let live=true
  void (async()=>{
   try{
    const {data,error}=await supabase.rpc("alter_creator_api",{task:"mine",options:{}})
    if(live)set(error?"":data?.[0]?.id??"")
   }catch{if(live)set("")}
  })()
  return ()=>{live=false}
 },[attempt])
 return <div className="profile-reader"><h2>My Profile</h2>
 {id===""?<button className="settings-option" onClick={()=>{set(undefined);retry(n=>n+1)}}>Couldn’t load profile. Retry</button>:id?<Suspense fallback={<p>Loading profile…</p>}><Showcase embedded drawer initialCreator={id}/></Suspense>:<p>Loading profile…</p>}</div>
}

function Inbox({match,studio,userId,visit,initialRoom,initialTab,joined,requestId,focusId,sent}:{match:()=>void;studio:()=>void;requestId?:string;focusId?:string;sent?:boolean;joined:boolean;initialTab?:string;initialRoom?:string;userId:string;visit:(id:string)=>void}){
 const [room,clearRoom]=useState(initialRoom)
 const [tab,select]=useState(initialTab??"Conversations")
 const [request,open]=useState<string|undefined>(requestId)
 const [focus,setFocus]=useState(focusId)
 const {characters}=useLibraryCharacters(userId)
 const categories=joined?["Conversations","Review submissions"]:["Conversations","Roleplay inquiries","Matches"]
 return <section className={"sc mail"+(joined?" mail-world":"")}>
  <header className="mail-head">
    <Icon name={joined?"Worlds":"Messages"}/>
    <div><h1>{joined?"Joined Worlds":"Messages"}</h1>
    <p>{joined?"Explore locations and write together in your worlds.":"Keep your roleplays, plans, and conversations in one place."}</p></div>
    <button onClick={joined?studio:match}><Icon name={joined?"Studio":"Match"}/>{joined?"My worlds":"Find a writing partner"}</button>
  </header>
  <nav className="mail-tabs" aria-label="Inbox sections">
   {categories.map(label=><button key={label} aria-pressed={tab===label} onClick={()=>{
    if(tab===label)return
    clearRoom(undefined);open(undefined);setFocus(undefined);select(label)
   }}><Icon name={label==="Conversations"?(joined?"Worlds":"Messages"):label==="Matches"?"Match":"Roleplays"}/>{label==="Conversations"&&joined?"World chats":label==="Review submissions"?"Submissions":label==="Roleplay inquiries"?"Inquiries":label}</button>)}
  </nav>
  <Suspense fallback={<p role="status">Opening inbox…</p>}>
   {tab==="Conversations"?<Conversations user={userId} joined={joined} initialRoom={room} request={request} characters={characters.map(c=>({id:c.id,name:String(c.fields.name||"Unnamed character"),portrait:typeof c.fields.avatarUrl==="string"?c.fields.avatarUrl:""}))}/>:tab==="Review submissions"?<WorldInbox userId={userId}/>:<Roleplays key={tab} matches={tab==="Matches"} mode="inbox" focusId={focus} sent={!!focus&&sent} visit={visit} openChat={id=>{setFocus(undefined);open(id);select("Conversations")}}/>}
  </Suspense>
 </section>
}
function WorldInbox({userId}:{userId:string}){
 const {characters,status}=useLibraryCharacters(userId)
 return <div className="worlds">
  {status==="offline"&&<p>Showing characters saved on this device.</p>}
  <WorldSharing inbox characters={characters.map(c=>({id:c.id,name:String(c.fields.name||"Unnamed character"),portrait:typeof c.fields.avatarUrl==="string"?c.fields.avatarUrl:""}))}/>
 </div>
}
