import {supabase} from "../lib/supabase"
import type {Post} from "./showcaseModel"
export async function showcase<T>(task:string,options:object):Promise<T>{
 const {data,error}=await supabase.rpc("alter_showcase_api",{task,options})
 if(error)throw Error(error.code==="PGRST202"?"Run Alter-7.0.0.sql in Supabase to enable Showcase.":error.code==="P0001"?error.message:"Showcase could not be reached. Check your connection and database setup.")
 return data as T
}
export async function unpublish(post:Post){
 if(!window.confirm(post.kind==="creative"?"Delete this creative post and its comments permanently?":"Remove “"+post.title+"” from Showcase? The original stays in Studio."))return false
 await showcase("remove",{id:post.id,revision:post.revision})
 return true
}
export const problem=(e:unknown)=>e instanceof Error?e.message:"Please try again."

export async function social<T>(task:string,options:object):Promise<T>{
 const {data,error}=await supabase.rpc("alter_social_api",{task,options})
 if(error)throw Error(error.code==="PGRST202"?"Apply Alter-7.4.0.sql and then Alter-7.5.0.sql in Supabase.":error.code==="P0001"?error.message:"Community request failed · "+(error.code && /^[A-Z0-9_]{1,20}$/.test(error.code)?error.code:"connection")+" · "+task+". Please try again.")
 return data as T
}
