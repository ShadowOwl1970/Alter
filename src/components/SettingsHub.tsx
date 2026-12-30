import StorageSettings from "./StorageSettings"
import Support, { SupportUpdates } from "./Support";
import { useState, useRef, type ReactNode } from "react";
import { Policies, Feedback } from "./Beta";

const groups=[
 ["Your account","Account","Creative preferences","Data & Privacy"],
 ["On this device","Appearance","Accessibility","Notifications"],
 ["Library","Storage & Recovery"],
 ["Support","Help & Feedback","Policies & Credits","Support Dashboard"]
]
const entries:Record<string,[string,string,string]>={
 Account:["Profile, onboarding and sessions","email switch sign out pen name bio avatar banner username","M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"],
 "Creative preferences":["Genres, interests and writing habits","social match roleplay style fandom characters","M4 20l5-1 12-12-4-4L5 15Z M14 6l4 4"],
 "Data & Privacy":["Blocked accounts and data requests","delete deletion privacy policy unblock safety","M12 2l8 3v6q0 7-8 11-8-4-8-11V5Z M8 11l3 3 5-5"],
 Appearance:["Light and dark themes","color mode","M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z"],
 Accessibility:["Contrast, motion and control size","reduce larger high reading","M3 8h18M12 8v6m-5 7 5-7 5 7M14 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z"],
 Notifications:["Badges, counts and banners","alerts messages activity","M4 17h16l-2-4V9a6 6 0 0 0-12 0v4Z M10 20q2 3 4 0"],
 "Storage & Recovery":["Cloud usage, backups and sync","restore duplicates artwork worlds characters templates files","M7 18a5 5 0 0 1-1-10 7 7 0 0 1 13 2 4 4 0 0 1-1 8Z M12 9v6m-3-3 3 3 3-3"],
 "Help & Feedback":["Send feedback or check replies","support issue bug report","M3 4h18v13H9l-6 4Z M7 9h10M7 13h6"],
 "Policies & Credits":["Privacy, terms and attribution","legal 5e license","M6 3h8l4 4v14H6Z M9 11h6M9 15h5"],
 "Support Dashboard":["Review support requests","admin tickets","M4 4h16v16H4ZM4 10h16M11 10v10"]
}
const notices:Record<string,string>={
 "Activity badge":"Show the badge on Notifications.",
 "Message count":"Show unread totals beside Messages.",
 "New message banner":"Show an in-app alert outside chats."
}
export default function SettingsHub({
  userId,
  support,
  openUpdates,social,accessibility,
  account,
  privacy,
  appearance,
  session,
  credits,
  alerts,
  toggle,
}: {
  userId: string;
  support: { admin: boolean; unread: number };
  openUpdates?: boolean;social:ReactNode;accessibility:ReactNode;
  account: ReactNode;
  privacy: ReactNode;
  appearance: ReactNode;
  session: ReactNode;
  credits: ReactNode;
  alerts: string[];
  toggle: (name: string) => void;
}) {
  const [active,go]=useState(openUpdates?"Help & Feedback":"")
  const [query,search]=useState("")
  const title=useRef<HTMLHeadingElement>(null)
  function open(label:string){
    go(label)
    title.current?.closest("aside")?.scrollTo(0,0)
    requestAnimationFrame(()=>title.current?.focus())
  }
  const choices=groups.map(([group,...labels])=>({group,items:labels.filter(label=>
    (label!=="Support Dashboard"||support.admin)&&query.toLowerCase().trim().split(/\s+/).every(word=>[group,label,...entries[label].slice(0,2)].join(" ").toLowerCase().includes(word)))}))
  return <div className="settings-hub alter-settings prefs">
    {active&&<button className="settings-option" onClick={()=>open("")}>← Settings</button>}
    {!active&&<div className="prefs-kicker">✦　Alter</div>}
    <h2 ref={title} tabIndex={-1}>{active||"Settings"}</h2>
    {active&&<p className="prefs-scope">{groups[1].includes(active)?"Saved on this device":active==="Creative preferences"?"Saved to your account":entries[active][0]}</p>}
    {!active?<nav aria-label="Settings">
      <input type="search" aria-label="Search settings" placeholder="Search settings…" value={query} onChange={e=>search(e.target.value)}/>
      {choices.map(({group,items})=>items.length>0&&<section key={group}>
        <h3>{group}</h3>
        {items.map(label=><button className="pref-link" key={label} onClick={()=>open(label)}>
          <i aria-hidden="true"><svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={entries[label][2]}/></svg></i>
          <div>{label}<small>{entries[label][0]}</small></div>{label==="Help & Feedback"&&support.unread>0&&<b className="msg-count">{support.unread}</b>}<span aria-hidden="true">›</span>
        </button>)}
      </section>)}
      {!choices.some(g=>g.items.length)&&<p>No matching settings. <button className="settings-option" onClick={()=>search("")}>Clear search</button></p>}
    </nav>:<section className="pref-body">
      {active==="Account"&&<>{account}<h3>Sessions</h3>{session}</>}
      {active==="Creative preferences"&&social}
      {active==="Data & Privacy"&&<>
       <button className="settings-option" onClick={()=>open("Help & Feedback")}>Request data or account deletion</button>
       <button className="settings-option" onClick={()=>open("Policies & Credits")}>Privacy policy</button>
       <h3>Blocked accounts</h3>{privacy}
      </>}
      {active==="Appearance"&&appearance}
      {active==="Accessibility"&&accessibility}
      {active==="Notifications"&&["Activity badge","Message count","New message banner"].map(name=>
       <button key={name} className="settings-option setting-toggle" role="switch" aria-checked={!alerts.includes(name)} onClick={()=>toggle(name)}><div>{name}<small>{notices[name]}</small></div><span aria-hidden="true"/></button>)}
      {active==="Storage & Recovery"&&<StorageSettings user={userId}/>}
      {active==="Help & Feedback"&&<><SupportUpdates/><Feedback/></>}
      {active==="Policies & Credits"&&<><Policies/>{credits}</>}
      {active==="Support Dashboard"&&support.admin&&<Support/>}
    </section>}
  </div>
}
