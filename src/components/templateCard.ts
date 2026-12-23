type Rect = {left:number; top:number; right:number; bottom:number}

export function frameContent(width:number,height:number,blocks:Rect[]){
  const visible=blocks.filter(b=>b.right>b.left&&b.bottom>b.top)
  if(!visible.length)return {x:0,y:0,scale:width/800}
  const left=Math.min(...visible.map(b=>b.left))
  const top=Math.min(...visible.map(b=>b.top))
  const right=Math.max(...visible.map(b=>b.right))
  const bottom=Math.max(...visible.map(b=>b.bottom))
  // A long page is a top-aligned crop. A short header keeps its full width.
  const scale=width/(right-left)
  const spare=height-(bottom-top)*scale
  return {scale,x:-left*scale,y:-top*scale+Math.max(0,spare/2)}
}

export function deleteLayout<T extends {id:string;name:string}>(
  key:string,target:T,storage:Pick<Storage,'getItem'|'setItem'>,ask:(message:string)=>boolean
):T[]|undefined{
  if(!ask('Are you sure you want to delete “'+target.name+'” from all synced devices? Existing characters will stay unchanged.'))return
  const current:T[]=JSON.parse(storage.getItem(key)??'[]')
  const remaining=current.filter(item=>item.id!==target.id)
  storage.setItem(key,JSON.stringify(remaining))
  return remaining
}
