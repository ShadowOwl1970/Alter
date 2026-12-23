export function galleryTags(f:Record<string,unknown>){
 const values=(key:string)=>[f[key]].flat().filter((v):v is string=>typeof v==="string").map(v=>v.trim()).filter(Boolean)
 const seen=new Set<string>()
 return (["genres","species","dnd:Class","traits"] as const).flatMap(key=>{
  const text=values(key).find(v=>!seen.has(v.toLowerCase()))
  if(!text)return []
  seen.add(text.toLowerCase())
  return [{key,text}]
 }).slice(0,3)
}
