export const phases=["Planned","In progress","Complete"] as const
export type Story={id:string;title:string;summary:string;phase:typeof phases[number]}
export type Moment={id:string;title:string;when:string;body:string;story:string;people:string[];places:string[]}
export type Chronicle={stories:Story[];events:Moment[]}
export function emptyChronicle():Chronicle{return {stories:[],events:[]}}
export function newStory():Story{return {id:crypto.randomUUID(),title:"",summary:"",phase:"Planned"}}
export function newMoment(story=""):Moment{
 return {id:crypto.randomUUID(),title:"",when:"",body:"",story,people:[],places:[]}
}
export function validChronicle(c:Chronicle,editing:boolean){
 if(!c||!Array.isArray(c.stories)||!Array.isArray(c.events))return false
 const ids=new Set<string>()
 const named=(v:Story|Moment)=>{
  if(!v||typeof v.id!=="string"||!v.id||ids.has(v.id)||typeof v.title!=="string"||(!editing&&!v.title.trim()))return false
  ids.add(v.id)
  return true
 }
 if(!c.stories.every(s=>named(s)&&typeof s.summary==="string"&&phases.includes(s.phase)))return false
 const stories=new Set(ids)
 const links=(a:string[])=>Array.isArray(a)&&a.every(k=>typeof k==="string")&&a.length===new Set(a).size
 return c.events.every(e=>named(e)&&typeof e.body==="string"&&typeof e.when==="string"&&(e.story===""||stories.has(e.story))&&links(e.people)&&links(e.places))
}
export function detachStory(c:Chronicle,id:string):Chronicle{
 return {stories:c.stories.filter(s=>s.id!==id),events:c.events.map(e=>e.story===id?{...e,story:""}:e)}
}
export function keepLinks(c:Chronicle,cast:string[],lore:string[]):Chronicle{
 return {...c,events:c.events.map(e=>({...e,people:e.people.filter(k=>cast.includes(k)),places:e.places.filter(k=>lore.includes(k))}))}
}
export function shiftEvent(c:Chronicle,id:string,step:number):Chronicle{
 const events=c.events.slice()
 const i=events.findIndex(e=>e.id===id)
 if(i>=0&&i+step>=0&&i+step<events.length)events.splice(i+step,0,...events.splice(i,1))
 return {...c,events}
}
export function storySearch(c:Chronicle,q:string){
 const needle=q.toLowerCase().trim()
 return [...c.stories.map(s=>[s.title,s.summary,s.phase]),...c.events.map(e=>[e.title,e.when,e.body])].some(parts=>parts.join(" ").toLowerCase().includes(needle))
}
