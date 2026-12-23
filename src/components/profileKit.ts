import {resolvedDnd,type Fields} from './DndRules.ts'
export type Item={id:string;label:string;value:number;max:number}
export type Link={id:string;label:string}
export type Kit={resources:Item[];links:Link[];notes:{id:string;date:string;body:string}[]}
export const kitKey='__profileKitV1'
export function parseKit(fields:Fields):Kit|null{
 if(!fields[kitKey])return {resources:[],links:[],notes:[]}
 try{
 const v=JSON.parse(String(fields[kitKey]))
 if(!Array.isArray(v.resources)||!Array.isArray(v.links)||!Array.isArray(v.notes))return null
 if(!v.resources.every((x:Item)=>typeof x.id==='string'&&typeof x.label==='string'&&Number.isSafeInteger(x.value)&&Number.isSafeInteger(x.max)&&x.max>0))return null
 if(!v.links.every((x:Link)=>typeof x.id==='string'&&typeof x.label==='string'))return null
 if(!v.notes.every((x:Kit['notes'][number])=>typeof x.id==='string'&&typeof x.date==='string'&&typeof x.body==='string'))return null
 return v
 }catch{return null}
}
export function clamp(n:number,max:number){return Math.max(0,Math.min(n,max))}
export function counters(fields:Fields){
 if(fields.__guidedStarter!=='dnd')return []
 const resolved=resolvedDnd(fields)
 const count=(s:string)=>Number(resolved['dnd:'+s])
 const items:Item[]=[]
 function add(label:string,key:string,max:number,initial=0){
 if(!Number.isSafeInteger(max)||max<1)return
 const id='dnd:'+key
 const value=resolved[id]?count(key):initial
 if(Number.isSafeInteger(value))items.push({label,id,max,value})
 }
 const hp=count('Maximum HP')
 add('Hit points','Current HP',hp,hp)
 add('Death save successes','Death save successes',3)
 add('Death save failures','Death save failures',3)
 for(let i=1;i<=9;i++)add('Level '+i+' slots used','Level '+i+' slots used',count('Level '+i+' slots'))
 return items
}
