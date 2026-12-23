import {getCharacterArtworkUrl} from "../lib/characterArtwork"
import type {SharedArt} from "./showcaseArt"
export async function compress(input:string|File,chat=false):Promise<SharedArt>{
 let file:Blob
 if(typeof input==="string"){
  const src=/^[a-f0-9-]{36}\//i.test(input)?await getCharacterArtworkUrl(input):input
  if(!/^(https?:\/\/|data:image\/|blob:)/i.test(src))throw Error()
  const response=await fetch(src,{credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(15000)})
  if(!response.ok)throw Error()
  file=await response.blob()
 }else file=input
 if(file.size>12*1024*1024||!/^image\/(png|jpeg|webp|gif|avif)$/i.test(file.type))throw Error()
 const bitmap=await createImageBitmap(file)
 try{
  const encode=(size:number,limit:number)=>{
   const canvas=document.createElement("canvas")
   const ctx=canvas.getContext("2d")
   if(!ctx)throw Error()
   let ratio=Math.min(1,size/Math.max(bitmap.width,bitmap.height))
   for(let i=0;i<8;i++){
    canvas.width=Math.max(1,Math.round(bitmap.width*ratio))
    canvas.height=Math.max(1,Math.round(bitmap.height*ratio))
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
    let result=canvas.toDataURL("image/webp",.87)
    if(!result.startsWith("data:image/webp;"))result=canvas.toDataURL("image/jpeg",.85)
    if(result.length<=limit)return result
    ratio*=.8
   }
   throw Error()
  }
  return {image:chat?"":encode(1600,600000),thumb:chat?encode(96,12000):encode(480,45000),caption:""}
 }finally{bitmap.close()}
}

