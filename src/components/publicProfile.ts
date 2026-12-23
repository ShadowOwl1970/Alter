import {journalFonts,journalTheme} from "./journalFonts.ts"
import {dndGroups,type Group} from "./guidedModel.ts"
import {resolvedDnd} from "./DndRules.ts"
import type {Character} from "./creativeModel.ts"
import type {Snapshot} from "./showcaseModel.ts"
import {characterExcerpts} from "./showcaseModel.ts"
import {presentation,type Detail,type Presentation} from "./showcaseLayout.ts"

// Persist only the public appearance controls, never the private character record.
const sheetStyles = {
 Theme:Object.keys(journalFonts), ColorMode:["light","dark"], Background:["solid","gradient"],
 Spacing:["compact","spacious"], Corners:["square","rounded"]
}
export function sheetTheme(c:Character):Presentation{
 const parts=Object.entries(sheetStyles).map(([key,allowed])=>{
  const value=c.fields["__guided"+key]
  return typeof value==="string" && allowed.includes(value)?value:""
 })
 const color=(value:unknown)=>typeof value==="string"&&/^#[a-f0-9]{6}$/i.test(value)?value:undefined
 return {font:"sheet1:"+parts.join(":"),accent:color(c.fields.__guidedAccent),surface:color(c.fields.__guidedBackgroundColor)}
}
export function restoreSheetTheme(draft:Character,theme?:Presentation){
 if(typeof theme?.font!=="string"||!theme.font.startsWith("sheet1:"))return
 const parts=theme.font.split(":").slice(1)
 Object.entries(sheetStyles).forEach(([key,allowed],i)=>{
  if(allowed.includes(parts[i]))draft.fields["__guided"+key]=parts[i]
 })
 const safe=presentation(theme)
 if(safe.accent)draft.fields.__guidedAccent=safe.accent
 if(safe.surface)draft.fields.__guidedBackgroundColor=safe.surface
}
export function sharedSheetFields(details:Detail[],post:Snapshot){
 const keys=new Set(post.presentation?.blocks?.map(b=>b.field).filter(Boolean))
 return details.flatMap((d,i)=>d.fieldKey?.startsWith("dnd:")&&keys.has(d.fieldKey)?[i]:[])
}
export function guidedChoices(c:Character,groups:Group[]){
 const fields=groups.flatMap(g=>g.questions)
 const source=c.fields.__guidedStarter==="dnd"?{...c,fields:resolvedDnd(c.fields)}:c
 return characterExcerpts(source,fields).filter(d=>d.fieldKey!=="dnd:Player name").map(d=>{
  const group=groups.find(g=>g.questions.some(q=>q.key===d.fieldKey))
  return {...d,block:{...d.block,group:group?.name,field:d.fieldKey}}
 })
}
export function profilePresentation(theme:Presentation|undefined,details:Detail[],selected:number[],mode?:string):Presentation{
 const base=presentation(theme,details,selected)
 if(!mode||!["journal","biography","dnd"].includes(mode))return base
 const included=details.filter((_,i)=>selected.includes(i))
 return {...base,layout:mode,...(mode==="dnd"&&theme?.font?.startsWith("sheet1:")?{font:theme.font}:{}),...(mode==="journal"?{font:journalTheme(theme?.font)}:{}),blocks:base.blocks.map((b,i)=>({...b,field:included[i].block?.field,group:included[i].block?.group}))}
}
export function publicProfile(post:Snapshot){
 const mode=post.presentation?.layout
 if(post.kind!=="character"||!mode||!["dnd","journal","biography"].includes(mode))return
 const draft:Character={id:"public-profile",fields:{name:post.title,__guidedStarter:mode},sections:[]}
 if(mode==="dnd")restoreSheetTheme(draft,post.presentation)
 if(mode==="journal")draft.fields.__guidedTheme=journalTheme(post.presentation?.font)
 const groups:Group[]=[]
 const extra:Snapshot["entries"]=[]
 post.entries.forEach((item,i)=>{
  const b=post.presentation?.blocks?.[i]
  const key=b?.field
  if(mode==="dnd"){
   const questions=dndGroups.flatMap(g=>g.questions)
   const matches=questions.filter(q=>key?q.key===key:q.label===item.heading)
   const q=key||matches.length===1?matches[0]:undefined
   if(q?.key==="dnd:Player name"||item.heading==="Player name")return
   if(!q||q.key==="name"||q.key.endsWith("Url")){extra.push(item);return}
   draft.fields[q.key]=["dnd:Saving throw proficiencies","dnd:Skill proficiencies","dnd:Expertise"].includes(q.key)?item.text.split(", "):item.text
  }else{
   const id=key&&["age","species","pronouns"].includes(key)?key:"public"+i
   const name=typeof b?.group==="string"?b.group:"More details"
   let group=groups.find(g=>g.name===name)
   if(!group){group={name,questions:[]};groups.push(group)}
   group.questions.push({key:id,label:item.heading,multiline:item.text.length>120})
   draft.fields[id]=item.text
  }
 })
 return {draft,groups:mode==="dnd"?dndGroups:groups,extra}
}
