import type {Character} from "./creativeModel.ts"
import type {Detail, Presentation} from "./showcaseLayout.ts"
import type {Post} from "./showcaseModel.ts"
import {profilePresentation} from "./publicProfile.ts"
import {canvasPlan,publishCanvas} from "./showcaseCanvas.ts"
import {readPages} from "./layoutConversion.ts"
import type {SharedArt} from "./showcaseArt.ts"

type Encoder=(src:string)=>Promise<SharedArt>
type Fields={key:string;label:string}[]
type Projection={details:Detail[];theme?:Presentation}
type Options={
 before:Character; after:Character; fields:Fields
 project:(c:Character)=>Projection
 encode:Encoder
}
type RPC=(task:string,options:object)=>Promise<Post>
function unique<T>(values:T[]){
 return values.length===1?values[0]:undefined
}

// Public Canvas custom keys are anonymized. Resolve them against the pre-edit
// page, then follow the original private section ID, never a new row by index.
async function refreshCanvas(post:Post,{before,after,fields,encode}:Options){
 const old=canvasPlan({character:before,fields})
 const next=canvasPlan({character:after,fields})
 const ids=readPages(before).map(p=>p.id)
 const nextIds=readPages(after).map(p=>p.id)
 const pages=post.canvas!.pages.flatMap(page=>{
  const source=unique(old.filter(p=>p.name===page.name))
  if(!source)throw Error("Review renamed or duplicate Canvas pages in Share to Showcase.")
  const target=next[nextIds.indexOf(ids[old.indexOf(source)])]
  if(!target)return []
  const allowed=new Set<string>()
  for(const layer of page.layers){
   const original=layer.key.startsWith("custom:")
    ? unique(source.layers.filter(l=>l.key.startsWith("custom:")&&l.kind===layer.kind&&l.label===layer.label&&
      (l.kind==="Image"||JSON.stringify(l.value)===JSON.stringify(layer.value))))
    : source.layers.find(l=>l.key===layer.key&&l.kind===layer.kind)
   if(!original)throw Error("Review unmatched Canvas layers in Share to Showcase.")
   const replacement=target.layers.find(l=>l.key===original.key&&l.kind===original.kind)
   if(replacement)allowed.add(replacement.key)
  }
  return [{...target,layers:target.layers.filter(l=>allowed.has(l.key))}]
 })
 if(!pages.some(p=>p.layers.length))throw Error("Review the empty Canvas or unpublish it.")
 pages.sort((a,b)=>next.findIndex(p=>p.name===a.name)-next.findIndex(p=>p.name===b.name))
 return publishCanvas(pages,pages.flatMap(p=>p.layers).map((_,i)=>i),encode)
}

function refreshDetails(post:Post,{before,after,project}:Options){
 const old=project(before).details
 const {details,theme}=project(after)
 const allowed=new Set<Detail>()
 post.entries.forEach((entry,i)=>{
  const field=post.presentation?.blocks?.[i]?.field
  const original=field?unique(old.filter(d=>d.fieldKey===field)):
    unique(old.filter(d=>d.heading===entry.heading&&d.text===entry.text))
  if(!original)throw Error("Review unmatched published fields in Share to Showcase.")
  let replacement:Detail|undefined
  if(original.fieldKey)replacement=unique(details.filter(d=>d.fieldKey===original.fieldKey))
  else {
   const section=unique(before.sections.filter(s=>s.content===original.text&&(s.title||"Details")===original.heading))
   if(!section)throw Error("Check the shared custom sections.")
   const changed=after.sections.find(s=>s.id===section.id)
   if(changed)replacement=unique(details.filter(d=>!d.fieldKey&&d.text===changed.content&&d.heading===(changed.title||"Details")))
  }
  if(replacement)allowed.add(replacement)
 })
 const visible=details.filter(d=>allowed.has(d))
 return {
  entries:visible.map(({heading,text})=>({heading,text})),
  presentation:profilePresentation(theme,visible,visible.map((_,i)=>i),String(after.fields.__guidedStarter||""))
 }
}

async function refreshArt(post:Post,{before,after,encode}:Options){
 const art=[...(post.art??[])]
 if(!art.length)return art
 const keys=["avatarUrl","fullBodyUrl","bannerUrl"]
 for(const key of keys){
  const src=before.fields[key],replacement=after.fields[key]
  if(!src||typeof src!=="string"||src===replacement||keys.some(k=>k!==key&&before.fields[k]===src))continue
  const previous=await encode(src)
  const index=art.findIndex(a=>a.image===previous.image)
  if(index<0)continue
  if(typeof replacement==="string"&&replacement)art[index]={...await encode(replacement),caption:art[index].caption}
  else art.splice(index,1)
 }
 return art
}

// Only update an existing post. A stale revision or an unpublish must never
// fall back to creating a second post.
export async function syncPublishedCharacter(options:Options,call:RPC){
 const {after,before}=options
 if(!after.id||before.id!==after.id)return false
 const identity={kind:"character",source:after.id}
 const post=await call("mine",identity)
 if(!post?.id)return false
 if(!post.mine||post.kind!=="character"||!Number.isInteger(post.revision))throw Error("Could not verify published character.")
 const media=post.canvas?{canvas:await refreshCanvas(post,options),entries:[],presentation:post.presentation??{}}:refreshDetails(post,options)
 const art=await refreshArt(post,options)
 const title=String(after.fields.name||"").trim()
 await call(post.canvas?"publish_canvas":"publish_layout",{
  ...identity,id:post.id,revision:post.revision,title,byline:post.byline,intro:post.intro,
  art,...media
 })
 return true
}
