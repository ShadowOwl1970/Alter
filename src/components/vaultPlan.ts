export const stores={world:"alter-worlds:v1:",worldTemplate:"alter-world-templates:v1:",layout:"alter-layout-templates:",questions:"alter:questionnaires:v1:",block:"alter-blocks-v1:"}
export type Kind=keyof typeof stores
export type Stamp={revision:string;hash:string}
export type Remote={kind:Kind;item:string;revision:string;removed:boolean}

export function plan(local:string,base:Stamp|undefined,remote:Remote|undefined,deleting:boolean){
 if(deleting)return !remote||remote.removed?"forget":remote.revision===base?.revision||!base?"delete":"pull"
 if(!remote)return local?"push":"forget"
 if(remote.removed){
  if(!local)return "forget"
  if(base?.revision===remote.revision&&base.hash==="")return "push"
  return base&&base.hash!==local?"conflict":"remove"
 }
 if(!local)return "pull"
 if(!base||base.revision!==remote.revision)return base?.hash===local?"pull":"compare"
 return base.hash===local?"same":"push"
}
export function canonical(value:unknown):string{
 if(Array.isArray(value))return "["+value.map(canonical).join(",")+"]"
 if(value&&typeof value==="object")return "{"+Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>JSON.stringify(k)+":"+canonical(v)).join(",")+"}"
 return JSON.stringify(value)
}
