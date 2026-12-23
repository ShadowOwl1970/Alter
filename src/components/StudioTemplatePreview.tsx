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
