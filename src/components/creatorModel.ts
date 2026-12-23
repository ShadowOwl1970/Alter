export type Identity={id:string;pen:string}
export type Work={id:string;title:string;kind:"world"|"character"|"creative";thumbnail?:string}
export type PublicStyle=Appearance&{username?:string;bio:string;pronouns:string;headline:string;avatar:string;banner:string;accent:string;featured:Work[]}
export type Editable=Identity&PublicStyle&{version:number;choices:Work[]}
export function defaultPen(display:unknown,metadata:unknown=""){
 for(const name of [display,metadata]){
  if(typeof name==="string"&&name.trim()&&name.trim().length<=80)return name.trim()
 }
 return ""
}
export function penValue(override:string|null,display:string){
 return override??display
}
export function profilePayload(d:Editable){
 return {id:d.id,version:d.version,headline:d.headline.trim(),bio:d.bio.trim(),pronouns:d.pronouns.trim(),
  profileColor:d.profileColor,bubbleColor:d.bubbleColor,bubbleStyle:d.bubbleStyle,profileFont:d.profileFont,penFont:d.penFont,
  accent:d.accent,avatar:d.avatar,banner:d.banner,featured:d.featured.map(p=>p.id)}
}
export function toggleWork(list:Work[],item:Work){
 if(list.some(p=>p.id===item.id))return list.filter(p=>p.id!==item.id)
 return list.length<6?[...list,item]:list
}

export type Appearance={
 profileColor?:string; bubbleColor?:string; bubbleStyle?:string
 profileFont?:string; penFont?:string
}
export const fonts={
 Default:"inherit", Classic:"Georgia, 'Times New Roman', serif",
 Modern:"'Trebuchet MS', Arial, sans-serif", Book:"Palatino, 'Palatino Linotype', Georgia, serif",
 Script:"'Segoe Script', 'Brush Script MT', 'Snell Roundhand', cursive",
 Rounded:"ui-rounded, 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif",
 Typewriter:"'Courier New', monospace"
}
export function fontFamily(key?:string){
 return key&&Object.hasOwn(fonts,key)?fonts[key as keyof typeof fonts]:"inherit"
}
export function paint(hex?:string,gradient=false){
 if(!hex||!/^#[a-f0-9]{6}$/i.test(hex))return {}
 const [r,g,b]=[1,3,5].map(i=>{
  const v=parseInt(hex.slice(i,i+2),16)/255
  return v<=.04045?v/12.92:((v+.055)/1.055)**2.4
 })
 const light=.2126*r+.7152*g+.0722*b>.179
 const color=light?"#000000":"#ffffff"
 const end=light?"#ffffff38":"#00000045"
 return {background:gradient?'linear-gradient(125deg,transparent,'+end+'),'+hex:hex,color}
}
