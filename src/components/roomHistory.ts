export function splitRooms<T extends {format:string}>(rooms:T[],world:boolean){
 return rooms.filter(room=>(room.format==="World")===world)
}
function key(user:string,world:boolean){
 return "alter:last:"+(world?"worlds:":"messages:")+user
}
export function restoreRoom(user:string,world:boolean,available:string[],target?:string){
 if(target&&available.includes(target))return target
 try{
  const saved=localStorage.getItem(key(user,world))
  if(saved&&available.includes(saved))return saved
 }catch{/* Use the server order when device storage is disabled. */}
 return available[0]
}
export function remember(user:string,world:boolean,id:string){
 if(user)try{localStorage.setItem(key(user,world),id)}catch{/* Session only */}
}
