import {supabase} from "../lib/supabase"

export async function worldCall<T>(code:string,action:string,params:Record<string,unknown>={}):Promise<T>{
 const {data,error}=await supabase.rpc("alter_world_channel",{action_name:action,args:{code,...params}})
 if(error)throw new Error(error.code==="PGRST202"?"Apply the world migrations through Alter-10.8.3.sql to enable world channels.":error.code==="P0001"?error.message:"Unable to connect. Try again.")
 return data
}
