import type {Post} from "./showcaseModel"
export type Creator=Partial<import("./creatorModel").PublicStyle>&{id:string;pen:string;mine:boolean;followers:number;following:boolean;posts:number}
export type Stats={likes:number;liked:boolean;bookmarked:boolean;comments:number;creator:string}
export type Reply={username?:string;mine:boolean;id:string;creator:string;pen:string;body:string;created:string;canDelete:boolean;isAuthor:boolean}
export type Card=Post&Stats&{visual?:boolean;avatar?:string;username?:string;affinity?:number}
export type Thread=Stats&{messages:Reply[]}
export type Full=Post&Thread
export type Feed={cards:Card[];profile:Creator|null}
export const initial={sort:"recent",genre:"",tag:"",templates:false,mine:false,kind:"",offset:0,query:"",following:false,bookmarks:false,creator:null as string|null}
export type Filters=typeof initial
export function selectFeed(key:"following"|"mine"|"bookmarks",filters:Filters){
 return {...filters,creator:null,following:false,mine:false,bookmarks:false,[key]:!filters[key],offset:0}
}
export function commentInput(pen:string,body:string){
 const name=pen.trim(),text=body.trim()
 if(!name||name.length>80||!text||text.length>1000)return null
 return {pen:name,body:text}
}
