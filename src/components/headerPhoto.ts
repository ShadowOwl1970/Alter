export type Photo = {id:string; src:string; version:number}
type Read = (task:"mine"|"edit",options:Record<string,string>)=>Promise<unknown>
export async function readPhoto(id:string,read:Read):Promise<Photo>{
 const profiles=await read("mine",{})
 const creator=Array.isArray(profiles)?profiles[0]?.id:null
 if(!creator)throw Error("Creator unavailable")
 const data=await read("edit",{id:creator}) as {id:string;avatar:string;version:number}
 if(data?.id!==creator||typeof data.avatar!=="string")throw Error("Missing profile image data")
 return {id,src:data.avatar,version:data.version}
}
export function latestPhoto(current:Photo|undefined,next:Photo){
 return current?.id===next.id&&current.version>next.version?current:next
}
