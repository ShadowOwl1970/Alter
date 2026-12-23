import {readPages,traitsFrom,collectionFrom} from "./layoutConversion.ts"
import {defaults,pagesKey,type Character,type Page,type BlockStyle} from "./creativeModel.ts"
import type {SharedArt} from "./showcaseArt"

type Field={key:string;label:string}
export type CanvasSource={character:Character;fields:Field[]}
const headers=["bannerUrl","avatarUrl","name","fullBodyUrl"]
const artKeys=["avatarUrl","bannerUrl","fullBodyUrl"]
const decorations=["Rectangle","Ellipse","Divider","Ornament"]
const props=new Set("motif cropX cropY magnify silhouette caps italic mid stop collectionFormat collectionColumns moduleFormat moduleAccent moduleTrack moduleMax moduleValues moduleGap fillMode fillEnd gradientAngle strokeColor shadowColor shadowBlur shadowX shadowY shadowOn fontFamily letterSpacing lineHeight mask x y w h z fill color size padding radius align half height weight opacity rotation flipX flipY ratio fit border".split(" "))
function token(v:unknown,fallback=""){
 return typeof v==="string"&&/^[\w #.,%'"-]{1,100}$/.test(v)?v:fallback
}
function style(s:BlockStyle={}):BlockStyle{
 return Object.fromEntries(Object.entries(s).filter(([k,v])=>props.has(k)&&(typeof v==="boolean"||typeof v==="number"&&Number.isFinite(v)&&Math.abs(v)<=100000||!!token(v))))
}
type Layer={key:string;kind:string;label:string;value:string|string[];style:BlockStyle;format:string}
type Sheet={name:string;format:string;accent:string;paper:string;ink:string;font:string;height?:number;layers:Layer[]}
export type Publication={pages:Sheet[];thumb:string}
export function canvasPlan({character:c,fields}:CanvasSource){
 const pages=readPages(c)
 const labels=new Map(fields.map(f=>[f.key,f.label]))
 const keys=[...new Set([...headers,...labels.keys()])].filter(k=>!k.startsWith("__")&&!["writer","faceclaim"].includes(k)&&(!/url$/i.test(k)||artKeys.includes(k)))
 return pages.map(({design:d,name},i):Sheet=>{
  const sections=c.sections.filter(s=>!pages.some((p,j)=>i!==j&&p.design.explicitPage&&p.design.order.includes("custom:"+s.id)))
  const implicit=[...keys.filter(k=>String(c.fields[k]||"")), ...sections.map(s=>"custom:"+s.id)]
  const order=d.explicitPage?d.order:[...(d.order.some(k=>headers.includes(k))?[]:headers.slice(0,3)),...d.order,...implicit]
  const layers:Layer[]=[]
  for(const key of new Set(order)){
   if(d.hidden?.includes(key)||d.removed?.includes(key))continue
   const section=c.sections.find(s=>"custom:"+s.id===key)
   if(!section&&!keys.includes(key))continue
   const kind=artKeys.includes(key)?"Image":token(d.kinds?.[key],"Text")
   let value=section?.content??c.fields[key]??""
   if(decorations.includes(kind))value=""
   if(kind==="Collection")value=JSON.stringify(collectionFrom(String(value)))
   if(kind==="Module")value=JSON.stringify(traitsFrom(String(value)))
   const label=section?.title??labels.get(key)??key
   layers.push({key,kind,label,value,style:style(d.styles?.[key]),format:token(c.fields["__guidedFormat:"+key])})
  }
  return {name,format:token(d.format,"Freeform"),accent:token(d.accent,defaults.accent),paper:token(d.paper,defaults.paper),ink:token(d.ink,defaults.ink),font:token(d.font,defaults.font),height:d.canvasHeight,layers}
 })
}
export function layerChoices(plan:Sheet[]){
 return plan.flatMap(page=>page.layers.map(l=>({heading:page.name+" · "+(l.label||l.kind),text:l.kind==="Image"?"Canvas artwork":decorations.includes(l.kind)?l.kind:["Collection","Module"].includes(l.kind)?l.kind:String(l.value)})))
}
export async function publishCanvas(plan:Sheet[],selected:number[],encode:(src:string)=>Promise<SharedArt>):Promise<Publication>{
 let n=0,thumb=""
 const cache=new Map<string,string>()
 const pages:Sheet[]=[]
 for(const page of plan){
  const layers:Layer[]=[]
  for(const layer of page.layers){
   if(!selected.includes(n++))continue
   const copy={...layer}
   if(layer.kind==="Image"&&layer.value){
    const src=String(layer.value)
    if(!cache.has(src)){
     let art:SharedArt
     try{art=await encode(src)}catch{throw Error("Could not copy "+page.name+" · "+layer.label+". Replace or hide this image to continue.")}
     cache.set(src,art.image)
     thumb ||= art.thumb
    }
    copy.value=cache.get(src)!
   }
   // Use public, page-local identifiers for custom blocks.
   if(copy.key.startsWith("custom:"))copy.key="custom:layer"+n
   layers.push(copy)
  }
  pages.push({...page,layers})
 }
 const result={pages,thumb}
 if(new TextEncoder().encode(JSON.stringify(result)).length>11000000)throw Error("Canvas exceeds 11 MB. Reduce image sizes or hide some artwork.")
 return result
}
export function restoreCanvas(data:Publication){
 const character:Character={id:"showcase",fields:{},sections:[]}
 const fields:Field[]=[]
 const pages:Page[]=data.pages.map((p,i)=>{
  const design:Page["design"]={...defaults,order:[],explicitPage:true,styles:{},kinds:{},format:token(p.format,"Freeform"),paper:token(p.paper,defaults.paper),ink:token(p.ink,defaults.ink),accent:token(p.accent,defaults.accent),font:token(p.font,defaults.font),canvasHeight:typeof p.height==="number"?Math.min(100000,p.height):undefined}
  for(const [j,l] of p.layers.entries()){
   const custom=l.key.startsWith("custom:")
   const key=custom?"custom:p"+i+"b"+j:headers.includes(l.key)?l.key:"field"+i+"b"+j
   const kind=token(l.kind,"Text")
   if(typeof l.label!=="string"||!(typeof l.value==="string"||Array.isArray(l.value)&&l.value.every(v=>typeof v==="string")))throw Error()
   if((kind==="Image"||artKeys.includes(key))&&l.value&&!/^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(String(l.value)))throw Error()
   design.order.push(key)
   design.styles![key]=style(l.style)
   design.kinds![key]=kind
   if(custom)character.sections.push({id:key.slice(7),title:l.label,content:String(l.value)})
   else{
    character.fields[key]=l.value
    if(l.format)character.fields["__guidedFormat:"+key]=token(l.format)
    if(!headers.includes(key))fields.push({key,label:l.label})
   }
  }
  return {id:"page"+i,name:typeof p.name==="string"?p.name:"Page "+(i+1),design}
 })
 if(!pages.length)throw Error()
 character.fields[pagesKey]=JSON.stringify(pages)
 return {character,fields}
}
