import StorageSettings from "./StorageSettings"
import Support, { SupportUpdates } from "./Support";
import { useState, useRef, type ReactNode } from "react";
import { Policies, Feedback } from "./Beta";

const groups=[
 ["Account Settings","Account","Content and Social","Data & Privacy"],
 ["App Settings","Appearance","Accessibility","Notifications","Storage & Recovery"],
 ["Support","Help & Feedback","Policies & Credits","Support Dashboard"]
]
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
    (label!=="Support Dashboard"||support.admin)&&(group+" "+label).toLowerCase().includes(query.trim().toLowerCase()))}))
  return <div className="settings-hub alter-settings">
    {active&&<button className="settings-option" onClick={()=>open("")}>← Settings</button>}
    <h2 ref={title} tabIndex={-1}>{active||"Settings"}</h2>
    {!active?<nav aria-label="Settings">
      <input type="search" aria-label="Search settings" placeholder="Search settings…" value={query} onChange={e=>search(e.target.value)}/>
      {choices.map(({group,items})=>items.length>0&&<section key={group}>
        <h3>{group}</h3>
        {items.map(label=><button className="pref-link" key={label} onClick={()=>open(label)}>
          {label}{label==="Help & Feedback"&&support.unread>0&&<b className="msg-count">{support.unread}</b>}<span>›</span>
        </button>)}
      </section>)}
      {!choices.some(g=>g.items.length)&&<p>No matching settings.</p>}
    </nav>:<section className="pref-body">
      {active==="Account"&&<>{account}<h3>Sessions</h3>{session}</>}
      {active==="Content and Social"&&<>{social}<h3>Blocked accounts</h3>{privacy}</>}
      {active==="Data & Privacy"&&<>
       <button className="settings-option" onClick={()=>open("Help & Feedback")}>Request data or account deletion</button>
       <button className="settings-option" onClick={()=>open("Policies & Credits")}>Privacy policy</button>
       <button className="settings-option" onClick={()=>open("Content and Social")}>Manage blocked accounts</button>
      </>}
      {active==="Appearance"&&appearance}
      {active==="Accessibility"&&accessibility}
      {active==="Notifications"&&["Activity badge","Message count","New message banner"].map(name=>
       <button key={name} className="settings-option setting-toggle" role="switch" aria-checked={!alerts.includes(name)} onClick={()=>toggle(name)}>{name}<span>{alerts.includes(name)?"Off":"On"}</span></button>)}
      {active==="Storage & Recovery"&&<StorageSettings user={userId}/>}
      {active==="Help & Feedback"&&<><SupportUpdates/><Feedback/></>}
      {active==="Policies & Credits"&&<><Policies/>{credits}</>}
      {active==="Support Dashboard"&&support.admin&&<Support/>}
    </section>}
  </div>
}
