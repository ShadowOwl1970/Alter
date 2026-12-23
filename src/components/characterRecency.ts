type Card = {id:string;fields:Record<string,unknown>}

export function stampEdit<T extends Card>(character:T, now=Date.now()){
  return {...character,fields:{...character.fields,__editedAt:new Date(now).toISOString()}}
}

function editedAt(c:Card){
  const stamp=c.fields.__editedAt
  return typeof stamp==="string" ? Date.parse(stamp)||0 : 0
}

export function recentFirst<T extends Card>(characters:readonly T[]){
  return [...characters].sort((a,b)=>editedAt(b)-editedAt(a))
}

export function homeCards<T extends Card>(characters:readonly T[]){
  return recentFirst(characters).slice(0,5)
}
