import {restoreSheetTheme} from "./publicProfile.ts"
import {createStarter,defaults,designKey,pagesKey,type Character,type Page} from "./creativeModel.ts"
import {readPages} from "./layoutConversion.ts"
import {restoreCanvas} from "./showcaseCanvas.ts"
import type {Post} from "./showcaseModel.ts"
import {blankWorld,section} from "./worldModel.ts"
import {fieldLabels} from "./profileFields.ts"
import {deriveDnd} from "./DndRules.ts"
import {dndGroups} from "./guidedModel.ts"
import {journalTheme} from "./journalFonts.ts"

const header=["name","avatarUrl","bannerUrl","fullBodyUrl"]
const artwork=["avatarUrl","bannerUrl","fullBodyUrl"]
const graphical=["Image","Ellipse","Rectangle","Divider","Ornament","Module","Collection"]
export type Question={key:string;label:string;page:string}
// Older saved examples can lack the layout marker. Only recover a sheet
// from explicit sheet metadata or a distinctive combination of 5e labels.
export function savedCharacter(post:Post):Post{
 const theme=post.presentation
 if(post.canvas||theme?.layout==="dnd"||theme?.layout==="journal"||theme?.layout==="biography")return post
 const headings=new Set(post.entries.map(e=>e.heading))
 const legacy=["Class","Level","Strength","Dexterity","Constitution","Intelligence","Wisdom","Charisma"].every(k=>headings.has(k))
 const keyed=theme?.blocks?.some(b=>b.field?.startsWith("dnd:"))
 if(!legacy&&!keyed&&!theme?.font?.startsWith("sheet1:"))return post
 return {...post,presentation:{...theme,layout:"dnd"}}
}

export function characterCopy(sourcePost:Post){
 const post=savedCharacter(sourcePost)
 const draft:Character={id:crypto.randomUUID(),fields:{name:""},sections:[]}
 const prompts:Question[]=[{key:"name",label:"Character name",page:""}]
 const mode=post.presentation?.layout
 const guided=mode==="journal"||mode==="biography"||mode==="dnd"
 const pages:Page[]=[]
 function custom(label:string){
  const id=crypto.randomUUID()
  draft.sections.push({id,title:label,content:""})
  return "custom:"+id
 }
 if(post.canvas){
  const source=restoreCanvas(post.canvas)
  for(const page of readPages(source.character)){
   const d=page.design
   const design:Page["design"]={...d,order:[],styles:{},kinds:{}}
   for(const old of d.order){
    const kind=d.kinds?.[old]||"Text"
    const label=source.fields.find(f=>f.key===old)?.label??source.character.sections.find(s=>"custom:"+s.id===old)?.title??""
    const key=header.includes(old)?old:custom(label)
    design.order.push(key)
    design.styles![key]=d.styles?.[old]||{}
    design.kinds![key]=kind
    if(!header.includes(key)&&!graphical.includes(kind))prompts.push({key,label:label||kind,page:page.name})
   }
   pages.push({...page,design})
  }
 }else{
  const design:Page["design"]={...defaults,explicitPage:true,order:["name"]}
  if(guided){
   draft.fields.__guidedStarter=mode
   if(mode==="journal")draft.fields.__guidedTheme=journalTheme(post.presentation?.font)
  }
  const allowed=mode==="dnd"?dndGroups.flatMap(g=>g.questions.map(q=>q.key)):Object.keys(fieldLabels)
  const automatic=mode==="dnd"?deriveDnd(Object.fromEntries(post.entries.flatMap((entry,i)=>{
   const key=post.presentation?.blocks?.[i]?.field
   return key&&dndGroups.some(g=>g.questions.some(q=>q.key===key))?[[key,entry.text]]:[]
  }))):{}
  post.entries.forEach(({heading},i)=>{
   const block=post.presentation?.blocks?.[i]
   const field=block?.field
   if(field&&Object.hasOwn(automatic,field))return
   if(guided&&field&&allowed.includes(field)&&!header.includes(field)&&!["writer","faceclaim","dnd:Player name"].includes(field)){
    prompts.push({key:field,page:block?.group||"",label:heading})
   }else{
    const key=custom(heading)
    design.order.push(key)
    prompts.push({key,page:"",label:heading})
   }
  })
  if(!guided)pages.push({id:"first",name:"Profile",design})
 }
 if(pages.length){
  draft.fields[designKey]=JSON.stringify(pages[0].design)
  draft.fields[pagesKey]=JSON.stringify(pages)
 }
 if(!post.canvas&&mode==="dnd"){
  restoreSheetTheme(draft,post.presentation)
  return {draft:createStarter(draft,"biography"),prompts}
 }
 return {draft,prompts}
}
export function fillCharacter(copy:ReturnType<typeof characterCopy>,answers:Record<string,string>){
 const c=structuredClone(copy.draft)
 for(const {key} of copy.prompts){
  const value=(answers[key]||"").trim()
  const s=c.sections.find(s=>"custom:"+s.id===key)
  if(s)s.content=value
  else if(!artwork.includes(key)){
   const multi=dndGroups.some(g=>g.questions.some(q=>q.key===key&&q.multiple))
   c.fields[key]=multi?value.split(",").map(x=>x.trim()).filter(Boolean):value
  }
 }
 return c
}
export function worldCopy(post:Post){
 const world=blankWorld()
 if(post.entries.length)world.sections=post.entries.map(e=>section(e.heading.trim()||"Details"))
 return world
}
