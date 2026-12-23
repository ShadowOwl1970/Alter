import {validOrganization,type Organization} from "./worldOrganization.ts"
import {validArt,type Illustration} from "./worldArtModel.ts"
import {validChronicle,keepLinks,storySearch,type Chronicle} from "./storyModel.ts"
export type WorldSection={image?:Illustration;id:string;label:string;text:string}
export type World=Organization & {cover?:Illustration;map?:Illustration;chronicle?:Chronicle;lore?:Lore;id:string;name:string;genre:string;summary:string;sections:WorldSection[];cast:string[];updated:string}
export function validWorld(value:unknown,editing=false):value is World{
 if(!value||typeof value!=="object")return false
 const w=value as World
 return validOrganization(w,editing)&&validArt(w.cover)&&validArt(w.map)&&(w.chronicle===undefined||validChronicle(w.chronicle,editing))&&(w.lore===undefined||validLore(w.lore,editing))&&typeof w.id==="string"&&!!w.id&&typeof w.name==="string"&&!!w.name.trim()&&typeof w.genre==="string"&&
 typeof w.summary==="string"&&typeof w.updated==="string"&&Array.isArray(w.cast)&&w.cast.every(v=>typeof v==="string")&&
 Array.isArray(w.sections)&&w.sections.every(s=>s&&validArt(s.image)&&typeof s.id==="string"&&typeof s.label==="string"&&!!s.label.trim()&&typeof s.text==="string")
}
export const section=(label:string):WorldSection=>({id:crypto.randomUUID(),label,text:""})
export function blankWorld(source?:World):World{
 const labels=source?source.sections.map(s=>s.label):["Setting","History","Locations","Factions","Story hooks"]
 return {lore:emptyLore(source?.lore?.categories),id:crypto.randomUUID(),name:"",genre:"",summary:"",cast:[],updated:"",sections:labels.map(section)}
}
export function saveExample(w:World):World{
 const copy=structuredClone(w)
 delete copy.bonds;delete copy.favorite;delete copy.tags;delete copy.collection
 if(copy.chronicle)copy.chronicle=keepLinks(copy.chronicle,[],copy.lore?.entries.map(e=>e.id)||[])
 return {...copy,id:crypto.randomUUID(),cast:[],updated:new Date().toISOString()}
}
export function moveSection(sections:WorldSection[],i:number,delta:number){
 const list=sections.slice()
 if(i>=0&&i<list.length&&i+delta>=0&&i+delta<list.length)list.splice(i+delta,0,...list.splice(i,1))
 return list
}
export function searchWorld(w:World,q:string){
 return !!(w.chronicle&&storySearch(w.chronicle,q))||!!(w.lore&&loreMatches(w.lore,q).length)||[w.name,w.genre,w.summary,w.collection,w.tags,...(w.bonds||[]).flatMap(b=>[b.label,b.reverse,b.notes]),...w.sections.flatMap(s=>[s.label,s.text])].join(" ").toLowerCase().includes(q.trim().toLowerCase())
}

export type LoreEntry={images?:Illustration[];id:string;name:string;category:string;text:string}
export type LoreLink={from:string;to:string;label:string}
export type Lore={categories:string[];entries:LoreEntry[];links:LoreLink[]}
export const defaultCategories=["Locations & Regions","NPCs","Species & Races","Factions & Organizations","Magic & Power Systems","Cultures & Religions","World History"]
export const categoryLabel=(value:string)=>defaultCategories.find(c=>c.toLowerCase()===value.toLowerCase())??value
export function emptyLore(categories=defaultCategories):Lore{
 return {categories:[...categories],entries:[],links:[]}
}
export function validLore(lore:Lore,editing=false){
 if(!lore||!Array.isArray(lore.categories)||!Array.isArray(lore.entries)||!Array.isArray(lore.links))return false
 if(!lore.categories.length||lore.categories.some(c=>typeof c!=="string"||!c.trim())||new Set(lore.categories.map(c=>c.trim().toLowerCase())).size!==lore.categories.length)return false
 const ids=new Set<string>()
 for(const e of lore.entries){
  if(!e||(e.images!==undefined&&(!Array.isArray(e.images)||!e.images.every(a=>a&&validArt(a))))||typeof e.id!=="string"||!e.id||ids.has(e.id)||typeof e.name!=="string"||(!editing&&!e.name.trim())||typeof e.text!=="string"||!lore.categories.includes(e.category))return false
  ids.add(e.id)
 }
 const pairs=new Set<string>()
 for(const link of lore.links){
  if(!link||!ids.has(link.from)||!ids.has(link.to)||link.from===link.to||typeof link.label!=="string")return false
  const pair=JSON.stringify([link.from,link.to].sort())
  if(pairs.has(pair))return false
  pairs.add(pair)
 }
 return true
}
export function renameCategory(lore:Lore,old:string,name:string):Lore{
 return {...lore,categories:lore.categories.map(c=>c===old?name:c),entries:lore.entries.map(e=>e.category===old?{...e,category:name}:e)}
}
export function removeEntry(lore:Lore,id:string):Lore{
 return {...lore,entries:lore.entries.filter(e=>e.id!==id),links:lore.links.filter(l=>l.from!==id&&l.to!==id)}
}
export function loreMatches(lore:Lore,query:string,category=""){
 const q=query.toLowerCase().trim()
 return lore.entries.filter(e=>(!category||e.category===category)&&
 [e.category,e.name,e.text,...lore.links.filter(l=>l.from===e.id||l.to===e.id).map(l=>l.label)].some(v=>v.toLowerCase().includes(q)))
}
