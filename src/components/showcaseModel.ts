import type {Detail,Presentation} from "./showcaseLayout"
import {readPages} from "./layoutConversion.ts"
import {fieldLabels,fieldsBySection} from "./profileFields.ts"
import type {SharedArt} from "./showcaseArt"
import type {Character} from "./creativeModel"
import type {Excerpt} from "./worldShareModel"
export type Kind="world"|"character"
export type Snapshot={genre?:string;tags?:string[];canvas?:import("./showcaseCanvas").Publication;presentation?:Presentation;art?:SharedArt[];title:string;byline:string;intro:string;kind:Kind|"creative";entries:Excerpt[]}
export type Post=Snapshot&{allowCopy?:boolean;thumbnail?:string;id:string;revision:number;updated:string;mine:boolean}
export function characterExcerpts(c:Character,fields:{key:string;label:string}[]=[],hidden:string[]=[],order:string[]=[]):Detail[]{
 const excluded=new Set(hidden.flatMap(id=>fieldsBySection[id]??[id]))
 const pages=readPages(c)
 for(const {design:d} of pages){
  for(const key of [...(d.hidden??[]),...(d.removed??[])]){
   if(!pages.some(({design:v})=>v.order.includes(key)&&!v.hidden?.includes(key)&&!v.removed?.includes(key)))excluded.add(key)
  }
 }
 const choices=[...fields,...Object.entries(fieldLabels).map(([key,label])=>({key,label}))]
 const used=new Set<string>()
 const result:(Detail&{rank:number})[]=[]
 function add(key:string,heading:string,text:string){
  const page=pages.findIndex(({design:d})=>d.order.includes(key)&&!d.hidden?.includes(key)&&!d.removed?.includes(key))
  const d=pages[page]?.design
  const style=d?.styles?.[key]
  const group=Object.keys(fieldsBySection).find(id=>fieldsBySection[id].includes(key))||key
  const rank=d?page*100000+d.order.indexOf(key):order.includes(group)?order.indexOf(group):Infinity
  result.push({fieldKey:key.startsWith("custom:")?undefined:key,heading:d?.names?.[key]||heading,text,rank,block:{page:page>=0&&pages.length>1?page+1:undefined,
    fill:style?.fill,color:style?.color,align:style?.align,half:style?.half,size:style?.size}})
 }
 for(const {key,label} of choices){
  if(excluded.has(key)||used.has(key)||key.startsWith("__")||/url$/i.test(key)||["name","writer","faceclaim"].includes(key))continue
  used.add(key)
  const raw=c.fields[key]
  const text=Array.isArray(raw)?raw.join(", "):raw
  if(typeof text==="string"&&text.trim())add(key,label,text)
 }
 for(const s of c.sections){
  if(pages.some(({design:d})=>d.kinds?.["custom:"+s.id]==="Image")||excluded.has("custom:"+s.id)||!s.content.trim()||/^(?:\s*(?:https?:|data:|blob:|\[|\{)|[\da-f-]{36}\/)/i.test(s.content))continue
  add("custom:"+s.id,s.title||"Details",s.content)
 }
 return result.sort((a,b)=>a.rank-b.rank).map(({heading,text,block,fieldKey})=>({heading,text,block,fieldKey}))
}
export function canvasTheme(c:Character):Presentation{
 const {paper,ink,accent,font}=readPages(c)[0].design
 return {background:paper,text:ink,accent,font}
}
export function snapshot(kind:Kind,title:string,byline:string,intro:string,choices:Excerpt[],selected:number[]):Snapshot{
 return {kind,title:title.trim(),byline:byline.trim(),intro:intro.trim(),entries:choices.flatMap(({heading,text},i)=>selected.includes(i)?[{heading,text}]:[])}
}
export function restoreSelection(choices:Excerpt[],post:Post){
 return choices.flatMap((f,i)=>post.entries.some(e=>e.heading===f.heading&&e.text===f.text)?[i]:[])
}

export function initialSelection(kind:Kind,choices:Excerpt[],post?:Post){
 if(post?.id)return restoreSelection(choices,post)
 return kind==="character"?choices.map((_,i)=>i):[]
}
