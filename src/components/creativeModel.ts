export type Value = string | string[];
export type Character = {id:string;fields:Record<string,Value>;sections:{id:string;title:string;content:string}[]};
export const designKey='__creativeDesignV1';
export type BlockStyle={motif?:string;cropX?:number;cropY?:number;magnify?:number;silhouette?:string;caps?:'none'|'uppercase'|'capitalize';italic?:boolean;mid?:string;stop?:number;collectionFormat?:CollectionFormat;collectionColumns?:number;moduleFormat?:ModuleFormat;moduleAccent?:string;moduleTrack?:string;moduleMax?:number;moduleValues?:boolean;moduleGap?:number;fillMode?:"solid"|"none"|"linear"|"radial";fillEnd?:string;gradientAngle?:number;strokeColor?:string;shadowColor?:string;shadowBlur?:number;shadowX?:number;shadowY?:number;shadowOn?:boolean;fontFamily?:string;letterSpacing?:number;lineHeight?:number;mask?:"none"|"circle"|"rounded";x?:number;y?:number;w?:number;h?:number;z?:number;fill?:string;color?:string;size?:number;padding?:number;radius?:number;align?:"left"|"center"|"right";half?:boolean;height?:number;weight?:number;opacity?:number;rotation?:number;flipX?:boolean;flipY?:boolean;ratio?:boolean;fit?:"cover"|"contain"|"fill";border?:number};
export type Design={explicitPage?:boolean;groups?:Record<string,string>;groupNames?:Record<string,string>;removed?:string[];locked?:string[];names?:Record<string,string>;canvasHeight?:number;kinds?:Record<string,string>;styles?:Record<string,BlockStyle>;order:string[];accent:string;paper:string;ink:string;font:string;format:string;hidden:string[]};
export const defaults:Design={order:[],accent:'#9272bc',paper:'#24232b',ink:'#f2eef5',font:'Georgia',format:'Biography',hidden:[]};
export type ModuleFormat='dots'|'bars'|'sliders'|'rings'|'text'|'spectrum';
export type CollectionFormat='tags'|'outline'|'plain'|'grid'|'list'|'cards'|'palette'|'squares'|'strip'|'timeline'|'table';
export function hasCreativeDesign(c:Character):boolean { try { const v=JSON.parse(String(c.fields[designKey]||"null")); return !!v && typeof v === "object" && Array.isArray(v.order); } catch { return false; } }
export type Page = {id:string;name:string;design:Design};
export const pagesKey='__creativePagesV1';
export const starterChoices = [
 {id:'canvas',name:'Canvas',description:'A blank page. Build anything.'},
 {id:'journal',name:'Journal',description:'A multipage character journal.'},
 {id:'biography',name:'Biography',description:'A structured character introduction.'},
 {id:'gallery',name:'Gallery',description:'An artwork-first character showcase.'}
] as const;
export function createStarter(character:Character, choice:string):Character {
 const page=(name:string, entries:[string,number,number,number,number][],paper=defaults.paper,ink=defaults.ink):Page=>({id:crypto.randomUUID(),name,design:{...defaults,paper,ink,format:'Freeform',explicitPage:true,order:entries.map(e=>e[0]),styles:Object.fromEntries(entries.map(([key,x,y,w,h],i)=>[key,{x,y,w,h,z:i+1,fillMode:'none',...(key==='name'?{size:32,weight:700}:{})}]))}});
 let pages:Page[];
 switch(choice){
 case 'journal': pages=[page('Introduction',[['name',5,20,90,65],['avatarUrl',5,100,38,250],['age',48,100,47,65],['species',48,175,47,65],['pronouns',48,250,47,65]],'#eee5d3','#382d28'),page('Personality',[['personalityOverview',5,20,90,200],['traits',5,240,90,110],['likes',5,370,43,150],['dislikes',52,370,43,150]],'#eee5d3','#382d28'),page('History',[['background',5,20,90,430]],'#eee5d3','#382d28'),page('Relationships',[['family',5,20,90,130],['friends',5,170,90,130],['romantic',5,320,90,130]],'#eee5d3','#382d28')];break;
 case 'biography': pages=[page('Biography',[['bannerUrl',4,20,92,140],['avatarUrl',4,180,34,230],['name',42,180,54,65],['age',42,255,54,65],['species',42,330,54,65],['personalityOverview',4,430,92,160],['background',4,610,92,220]])];break;
 case 'gallery': pages=[page('Gallery',[['name',4,20,92,65],['avatarUrl',4,100,44,310],['fullBodyUrl',52,100,44,310],['bannerUrl',4,430,92,170],['artCredit',4,620,92,65]])];break;
 default: pages=[page('Page 1',[])];
 }
 return {...character,fields:{...character.fields,[designKey]:JSON.stringify(pages[0].design),[pagesKey]:JSON.stringify(pages)}};
}
