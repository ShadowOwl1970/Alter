import type {World} from "./worldModel"
export type Bond={id:string;from:string;to:string;label:string;reverse:string;notes:string}
export type Organization={favorite?:boolean;collection?:string;tags?:string;bonds?:Bond[]}
export function validOrganization(w:World,editing:boolean){
 if(w.favorite!==undefined&&typeof w.favorite!=="boolean")return false
 if([w.tags,w.collection].some(s=>s!==undefined&&typeof s!=="string"))return false
 if(w.bonds===undefined)return true
 const ids=new Set<string>()
 return Array.isArray(w.bonds)&&Array.isArray(w.cast)&&w.bonds.every(b=>{
  if(!b||[b.id,b.from,b.to,b.label,b.reverse,b.notes].some(v=>typeof v!=="string")||!b.id||ids.has(b.id)||(!editing&&!b.label.trim())||b.from===b.to||!w.cast.includes(b.from)||!w.cast.includes(b.to))return false
  ids.add(b.id)
  return true
 })
}
export function tags(w:Organization){
 return [...new Set((w.tags||"").split(",").map(s=>s.trim().toLowerCase()).filter(Boolean))]
}
export function keepBonds(bonds:Bond[],cast:string[]){
 return bonds.filter(b=>cast.includes(b.from)&&cast.includes(b.to))
}
export const initialFilters={collection:"",tag:"",favorite:false,sort:"recent"}
export function organize(list:World[],filters:typeof initialFilters){
 return list.filter(w=>(!filters.favorite||w.favorite)&&(!filters.collection||w.collection?.trim()===filters.collection)&&(!filters.tag||tags(w).includes(filters.tag)))
 .sort((a,b)=>filters.sort==="name"?a.name.localeCompare(b.name):filters.sort==="cast"?b.cast.length-a.cast.length:b.updated.localeCompare(a.updated))
}
