export type Action="draft"|"skip"|"clear"|"send"
export function swipe(x:number,y:number,width:number){
 if(Math.abs(x)<Math.min(115,Math.max(64,width*.22))||Math.abs(x)<Math.abs(y)*1.6)return
 return x>0?"draft":"skip"
}
export function matchOptions(item:{id:string;revision?:number;token?:string|null},action:Action,note="",post=""){
 const base={id:item.id,revision:item.revision,token:item.token??null}
 if(action==="clear"||action==="skip")return base
 if(action==="send"&&!note.trim())throw Error("Write a message first.")
 if(note.length>1000)throw Error("Keep your message to 1,000 characters.")
 return {...base,note:action==="send"?note.trim():note,post:post||null}
}
