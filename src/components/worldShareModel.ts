import {categoryLabel} from "./worldModel.ts"
import type {World} from "./worldModel"
export const parts=["Overview","Sections","Lore","Stories","Timeline"] as const
export type Part=typeof parts[number]
export type Excerpt={heading:string;text:string}
export type Preview={name:string;entries:Excerpt[]}
export function makePreview(w:World,selected:Part[]):Preview{
 const entries:Excerpt[]=[]
 function add(heading:string,text:string){entries.push({heading,text})}
 if(selected.includes("Overview"))add(w.genre||"Overview",w.summary)
 if(selected.includes("Sections"))for(const s of w.sections)add(s.label,s.text)
 if(selected.includes("Lore"))for(const e of w.lore?.entries||[])add(categoryLabel(e.category)+" · "+e.name,e.text)
 if(selected.includes("Stories"))for(const s of w.chronicle?.stories||[])add(s.title,s.summary)
 if(selected.includes("Timeline"))for(const e of w.chronicle?.events||[])add([e.when,e.title].filter(Boolean).join(" · "),e.body)
 return {name:w.name,entries}
}
export function validPreview(p:Preview){
 return !!p&&typeof p.name==="string"&&Array.isArray(p.entries)&&p.entries.every(e=>e&&typeof e.heading==="string"&&typeof e.text==="string")
}
export const states={pending:"◷ Pending",changes:"↻ Changes requested",approved:"✓ Approved",declined:"× Declined"}
export type Submission={id:string;character:string|null;name:string;pitch:string;state:keyof typeof states;feedback:string;accepted:{name:string;pitch:string}|null;revision:number}
export type Room={code:string;preview:Preview;interactive:boolean;owner:boolean;requests:Submission[]}
export type Index={rooms:{code:string;name:string;world:string;interactive:boolean}[];sent:{code:string;name:string;character:string;state:keyof typeof states}[]}
