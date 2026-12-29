import type { ReactNode } from "react"
import "./templateTools.css"

type Props = {
  title: string
  preview: ReactNode
  meta: string
  children?: ReactNode
  open: () => void
  copy: () => void
  remove: () => void
}

export default function StudioTemplatePreview({title,preview,meta,children,open,copy,remove}: Props) {
  return <article className="studio-card template-example">
    <button type="button" className="template-image" aria-label={"Preview "+title} onClick={open}>
      {preview || title.slice(0,1)}
    </button>
    <div className="studio-caption">
      <button type="button" onClick={open}>View example</button>
      <small>{meta}</small>
    </div>
    <strong>{title}</strong>
    {children}
    <div className="qb-row">
      <button type="button" onClick={copy}>Copy template</button>
      <button type="button" className="studio-delete" onClick={remove}>Delete</button>
    </div>
  </article>
}

import {NightSky} from "./AuthPanel"

export function TemplateShelves({shelf,choose}:{shelf:string;choose:(name:string)=>void}){
 const groups=["Character","World","Roleplay"]
 return <>
  <header className="folio-head">
   <div className="cast-sky" aria-hidden="true"><NightSky/></div>
   <small>✦ Studio</small><h1>Templates</h1>
   <p>{shelf==="Character Templates"?"Build a character from a Canvas layout or a set of writing prompts.":shelf==="World Templates"?"Give a new setting the structure of a world you love.":"Start your next inquiry from one you saved in Match."}</p>
  </header>
  <nav className="folio-nav" aria-label="Template collections">{groups.map(group=>{
   const label=group+" Templates"
   return <button key={label} type="button" aria-current={shelf===label?"page":undefined} onClick={()=>choose(label)}>{group}s</button>
  })}</nav>
 </>
}
