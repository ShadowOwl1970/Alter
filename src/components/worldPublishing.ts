import {categoryLabel,type World} from "./worldModel.ts"
import type {Excerpt} from "./worldShareModel.ts"
import type {Post} from "./showcaseModel.ts"
import type {SharedArt} from "./showcaseArt.ts"

type WriterCharacter={id:string;name:string}
type Choice=Excerpt & {worldKey:string}
type Encoder=(src:string)=>Promise<SharedArt>
type RPC=(task:string,options:object)=>Promise<Post>

export function worldChoices(w:World,characters:WriterCharacter[]):Choice[]{
 const result:Choice[]=[]
 function add(worldKey:string,heading:string,text:string){
  if(text.trim())result.push({worldKey,heading,text})
 }
 add("overview",w.genre||"Overview",w.summary)
 for(const s of w.sections)add("section:"+s.id,s.label,s.text)
 for(const e of w.lore?.entries||[])add("lore:"+e.id,categoryLabel(e.category)+" · "+e.name,e.text)
 for(const s of w.chronicle?.stories||[])add("story:"+s.id,s.title,s.summary)
 for(const e of w.chronicle?.events||[])add("event:"+e.id,[e.when,e.title].filter(Boolean).join(" · "),e.body)
 for(const c of characters)if(w.cast.includes(c.id))add("cast:"+c.id,"Connected character",c.name)
 return result
}

// Publish opaque per-world identifiers only for the entries selected by the author.
export async function worldBlocks(source:string,choices:Excerpt[]){
 return Promise.all(choices.map(async choice=>{
  const key=(choice as Choice).worldKey
  if(!key)return {}
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify([source,key])))
  return {field:"w:"+Array.from(new Uint8Array(bytes).slice(0,16),n=>n.toString(16).padStart(2,"0")).join("")}
 }))
}

function sources(w:World){
 const slots=new Map<string,string>()
 if(w.cover)slots.set("cover",w.cover.src)
 if(w.map)slots.set("map",w.map.src)
 for(const s of w.sections)if(s.image)slots.set("section:"+s.id,s.image.src)
 return slots
}
async function artwork(before:World,after:World,post:Post,encode:Encoder){
 const art=post.art??[]
 if(!art.length)return []
 const old=sources(before),next=sources(after)
 const replacements=new Map<number,SharedArt|null>()
 for(const [slot,src] of old){
  const replacement=next.get(slot)
  if(src===replacement||[...old.values()].filter(v=>v===src).length!==1)continue
  const prior=await encode(src)
  const index=art.findIndex(a=>a.image===prior.image)
  if(index<0)continue
  replacements.set(index,replacement?{...await encode(replacement),caption:art[index].caption}:null)
 }
 return art.flatMap((a,i)=>replacements.has(i)?replacements.get(i)??[]:a)
}

export async function syncPublishedWorld(before:World,after:World,characters:WriterCharacter[],call:RPC,encode:Encoder){
 if(!before.id||before.id!==after.id)return false
 const identity={kind:"world",source:after.id}
 const post=await call("mine",identity)
 if(!post?.id)return false
 if(!post.mine||post.kind!=="world"||!Number.isInteger(post.revision))throw Error("Cannot verify world post.")
 const old=worldChoices(before,characters),next=worldChoices(after,characters)
 const keys=await worldBlocks(before.id,old)
 const allowed=new Set<string>()
 for(const [index,entry] of post.entries.entries()){
  const field=post.presentation?.blocks?.[index]?.field
  const candidates=old.filter((v,i)=>field?.startsWith("w:")?keys[i].field===field:
   v.heading===entry.heading&&v.text===entry.text)
  if(candidates.length!==1)throw Error("Review ambiguous world details.")
  allowed.add(candidates[0].worldKey)
 }
 const shared=next.filter(v=>allowed.has(v.worldKey))
 if(new Set(shared.map(v=>v.worldKey)).size!==shared.length)throw Error("Duplicate world entries.")
 const entries=shared.map(({heading,text})=>({heading,text}))
 const art=await artwork(before,after,post,encode)
 const title=after.name.trim()
 if(title===post.title&&entries.length===post.entries.length&&entries.every((e,i)=>e.heading===post.entries[i].heading&&e.text===post.entries[i].text)&&art.length===(post.art??[]).length&&art.every((a,i)=>a===post.art?.[i]))return false
 await call("publish_layout",{...identity,id:post.id,revision:post.revision,title,byline:post.byline,intro:post.intro,
  entries,art,presentation:{...post.presentation,blocks:await worldBlocks(after.id,shared)}})
 return true
}
