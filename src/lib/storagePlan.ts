export const bucket="alter-character-artwork"
export const week=7*24*60*60*1000
export type Asset={path:string;size:number;updated:string;id:string;used:boolean}
export function sizeLabel(bytes:number){
 if(bytes<1024)return bytes+" B"
 return bytes<1048576?(bytes/1024).toFixed(1)+" KB":(bytes/1048576).toFixed(2)+" MB"
}
export function dimensions(w:number,h:number){
 const scale=Math.min(1,2560/Math.max(w,h))
 return [Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale))]
}
export async function optimize(file:File):Promise<File>{
 // Keep GIFs and existing WebP files intact, including animated artwork.
 if(!["image/jpeg","image/png"].includes(file.type)||file.size<256*1024)return file
 let bitmap:ImageBitmap|undefined
 try{
  if(file.type==="image/png"){
   const bytes=new DataView(await file.arrayBuffer())
   for(let pos=8;pos+12<=bytes.byteLength;pos+=12+bytes.getUint32(pos)){
    const chunk=bytes.getUint32(pos+4)
    if(chunk===0x6163544c)return file // acTL
    if(chunk===0x49444154)break // IDAT
   }
  }
  bitmap=await createImageBitmap(file)
  const canvas=document.createElement("canvas")
  const [width,height]=dimensions(bitmap.width,bitmap.height)
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext("2d")
  if(!ctx)return file
  ctx.imageSmoothingQuality="high"
  ctx.drawImage(bitmap,0,0,width,height)
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/webp",0.9))
  if(!blob||blob.type!=="image/webp"||!blob.size||blob.size>file.size*.9)return file
  return new File([blob],"artwork.webp",{type:blob.type})
 }catch{return file}finally{bitmap?.close()}
}
export async function digest(file:Blob){
 const bytes=await crypto.subtle.digest("SHA-256",await file.arrayBuffer())
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,"0")).join("")
}
export function candidate(asset:Asset,user:string,now=Date.now()){
 const [owner,folder,name,...rest]=asset.path.split("/")
 return owner===user && folder!==user && /^[a-f0-9-]{36}$/i.test(folder)&&!rest.length&&
 /^(portrait|fullBody|banner)-[a-f0-9-]{36,64}\.(png|jpg|webp|gif)$/i.test(name)&&
 !!asset.id&&!asset.used&&asset.size>0&&Date.parse(asset.updated)<=now-week
}
export function duplicateGroups(assets:Asset[]){
 const groups=new Map<number,Asset[]>()
 for(const asset of assets){
  const group=groups.get(asset.size)??[]
  group.push(asset);groups.set(asset.size,group)
 }
 return [...groups.values()].filter(group=>group.length>1)
}
