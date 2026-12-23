import type {Excerpt} from "./worldShareModel"
export type Block={field?:string;group?:string;fill?:string;color?:string;align?:"left"|"center"|"right";half?:boolean;size?:number;page?:number}
export type Detail=Excerpt&{fieldKey?:string;block?:Block}
export type Presentation={background?:string;surface?:string;text?:string;accent?:string;font?:string;layout?:string;blocks?:Block[]}
function color(value?:string){
 return typeof value==="string"&&/^#[a-f0-9]{6}$/i.test(value)?value:undefined
}
function cleanBlock(b?:Block){
 return {fill:color(b?.fill),color:color(b?.color),align:b?.align==="center"||b?.align==="right"?b.align:"left" as const,
  half:b?.half===true,size:typeof b?.size==="number"?Math.min(32,Math.max(14,b.size)):undefined,
  page:typeof b?.page==="number"&&Number.isSafeInteger(b.page)&&b.page>0?b.page:undefined}
}
export function presentation(theme:Presentation={},details:Detail[]=[],selected:number[]=[]){
 const {background,surface,text,accent,font,layout}=theme
 return {background:color(background),surface:color(surface),text:color(text),accent:color(accent),
  font:font&&["Georgia","Arial","Verdana","Garamond","Times New Roman","Courier New","serif","monospace","sans-serif","system-ui"].includes(font)?font:font==="mono"?"monospace":"system-ui",
  layout:layout==="compact"||layout==="immersive"?layout:"classic",
  blocks:details.flatMap((d,i)=>selected.includes(i)?[cleanBlock(d.block)]:[])}
}
export function readPresentation(theme:Presentation={},count:number){
 return {...presentation(theme),blocks:Array.from({length:count},(_,i)=>cleanBlock(theme.blocks?.[i]))}
}
