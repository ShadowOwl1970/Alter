export function requestDestination(kind:string,id:string){
 if(kind==="interest_accepted")return {inboxTab:"Conversations",requestId:id}
 if(kind==="interest_declined")return {inboxTab:"Roleplay inquiries",focusId:id,sent:true}
 if(kind==="interest")return {inboxTab:"Roleplay inquiries",focusId:id}
 return {inboxTab:kind==="invite"?"Conversations":"Review submissions"}
}
export function requestRoom(rooms:{id:string;format:string;members:{request:string|null}[]}[],id:string){
 return rooms.find(r=>(r.format==="1x1"&&r.id===id)||r.members.some(m=>m.request===id))?.id
}
export function prioritizeRequest<T extends {id:string}>(rows:T[],id?:string){
 const index=id?rows.findIndex(row=>row.id===id):-1
 return index>0?[rows[index],...rows.slice(0,index),...rows.slice(index+1)]:rows
}
