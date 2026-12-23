export const genres=["Fantasy","Romance","Science fiction","Mystery","Horror","Historical","Slice of life","Adventure","Supernatural"]
export const reasons=["Spam","Harassment","Inappropriate content","Stolen work","Other"]
export function parseTags(raw:string){
 const tags=[...new Set(raw.split(",").map(t=>t.trim().replace(/^#+/,"").trim().toLowerCase()).filter(Boolean))]
 if(tags.length>8||tags.some(t=>t.length>32||t.includes("#")))throw Error("Use up to 8 comma-separated tags, each up to 32 characters. Use # only at the start.")
 return tags
}
export function explain(score=0){
 return [score&4?"Favorite genre":"",score&2?"Shared interests":"",score&1?"Following":""].filter(Boolean).join(" · ")
}
