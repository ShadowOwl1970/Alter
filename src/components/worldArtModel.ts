export type Illustration={src:string;caption:string}
export function validSource(src:string){
 if(typeof src!=="string"||src.length>4096)return false
 if(/^[a-f0-9-]{36}\/[a-f0-9-]{36}\/[\w.-]+$/i.test(src))return true
 try{
  const u=new URL(src)
  return u.protocol==="https:"&&!u.username&&!u.password&&!u.pathname.includes("/object/sign/")
 }catch{return false}
}
export function validArt(a?:Illustration){
 return a===undefined||!!a&&validSource(a.src)&&typeof a.caption==="string"
}
export function portrait(fields:Record<string,string|string[]>){
 for(const key of ["avatarUrl","fullBodyUrl","bannerUrl"]){
  const value=fields[key]
  if(typeof value==="string"&&value.trim())return value
 }
 return ""
}
