import {useId} from 'react'
import type {BlockStyle} from './creativeModel'
const motifs=['Crescent','Sunburst','Sparkles','Orbit','Diamond','Arch','Twin frame','Corner frame','Dot grid','Lattice','Waves','Star field']
export function Decoration({name,color}:{name:string;color:string}){
 const id=useId()
 const ray=<path d="M0 -20 Q2 -2 14 0 Q2 2 0 20 Q-2 2 -14 0 Q-2 -2 0 -20" fill="currentColor" stroke="none"/>
 const pattern=motifs.indexOf(name)>=8
 return <svg className="alt-motif" style={{color}} viewBox="0 0 120 100" preserveAspectRatio={pattern||name.includes('frame')?'none':'xMidYMid meet'} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
 {pattern?<><defs><pattern id={id} width="24" height="20" patternUnits="userSpaceOnUse">
 {name==='Dot grid'?<circle cx="12" cy="10" r="2" fill="currentColor"/>:name==='Lattice'?<path d="M0 10L12 0L24 10L12 20Z" strokeWidth="1"/>:name==='Waves'?<path d="M0 10Q6 0 12 10T24 10"/>:<g transform="translate(12 10) scale(.36)">{ray}</g>}
 </pattern></defs><rect width="120" height="100" stroke="none" fill={'url(#'+id+')'}/></>:
 name==='Crescent'?<><path d="M73 7A44 44 0 1 0 101 72A39 39 0 0 1 73 7Z" fill="currentColor"/><g transform="translate(84 33) scale(.75)">{ray}</g></>:
 name==='Sunburst'?<><circle cx="60" cy="50" r="24"/>{Array.from({length:24},(_,i)=><path key={i} transform={'rotate('+i*15+' 60 50)'} d={i%2?'M60 13V21':'M60 3V21'}/>)}</>:
 name==='Sparkles'?<>{[[45,53,2],[87,25,1],[87,76,.65]].map(([x,y,k])=><g key={y} transform={'translate('+x+' '+y+') scale('+k+')'}>{ray}</g>)}</>:
 name==='Orbit'?<g transform="rotate(-24 60 50)"><circle cx="60" cy="50" r="31"/><ellipse cx="60" cy="50" rx="60" ry="12"/><circle cx="102" cy="15" r="4"/></g>:
 name==='Diamond'?<path d="M60 3L98 50L60 97L22 50ZM60 18L85 50L60 82L35 50Z"/>:
 name==='Arch'?<path d="M20 95V45A40 40 0 0 1 100 45V95ZM27 95V45A33 33 0 0 1 93 45V95"/>:
 name==='Twin frame'?<path d="M2 2H118V98H2ZM6 6H114V94H6Z"/>:
 <path d="M1 30V2H31M89 2H119V30M119 70V98H89M31 98H1V70M7 18V8H17M103 8H113V18M113 82V92H103M17 92H7V82"/>}
 </svg>
}
export function Motifs({add,color}:{add:(name:string)=>void;color:string}){
 return <details className="alt-motifs"><summary>Celestial, frames & patterns</summary><div>{motifs.map(name=><div key={name}><button type="button" onClick={()=>add(name)}><Decoration name={name} color={color}/>{name}</button><button className="alt-export" type="button" aria-label={'Export '+name+' SVG'} onClick={e=>{const svg=e.currentTarget.parentElement?.querySelector('svg');if(svg)exportMotif(svg,name)}}>SVG</button></div>)}</div></details>
}
export function ArtControls({bs,style,art}:{bs:BlockStyle;style:(v:BlockStyle)=>void;art:boolean}){
 return <details className="ce-inspector-section"><summary>{art?'Crop & focal point':'Surface & lettering'}</summary>
 {art?<>{(['cropX','cropY','magnify'] as const).map((k,i)=><label key={k}>{['Horizontal focus','Vertical focus','Crop zoom'][i]} · {bs[k]??(i===2?100:50)}%
 <input type="range" min={i===2?100:0} max={i===2?300:100} value={bs[k]??(i===2?100:50)} onChange={e=>style({[k]:Number(e.target.value),fit:'cover'})}/></label>)}
 <label>Silhouette<select value={bs.silhouette||''} onChange={e=>style({silhouette:e.target.value})}><option value="">Use mask</option><option>Arch</option><option>Diamond</option><option>Hexagon</option></select></label>
 <button type="button" onClick={()=>style({cropX:50,cropY:50,magnify:100,silhouette:'',fit:'contain'})}>Reset crop</button></>:<>
 <label>Letter case<select value={bs.caps||'none'} onChange={e=>style({caps:e.target.value as BlockStyle['caps']})}><option value="none">Original</option><option value="uppercase">Uppercase</option><option value="capitalize">Capitalize</option></select></label>
 <label><input type="checkbox" checked={!!bs.italic} onChange={e=>style({italic:e.target.checked})}/> Italic</label>
 <label><input type="checkbox" checked={!!bs.mid} onChange={e=>style({mid:e.target.checked?'#8269ba':undefined,fillMode:'linear'})}/> Three-color gradient</label>
 {bs.mid&&<><label>Middle color<input type="color" value={bs.mid} onChange={e=>style({mid:e.target.value})}/></label><label>Middle stop · {bs.stop??50}%<input type="range" min={1} max={99} value={bs.stop??50} onChange={e=>style({stop:+e.target.value})}/></label></>}
 </>}
 </details>
}

function exportMotif(node:SVGSVGElement,name:string){
 const copy=node.cloneNode(true) as SVGSVGElement
 copy.setAttribute('xmlns','http://www.w3.org/2000/svg')
 copy.setAttribute('width','600')
 copy.setAttribute('height','500')
 copy.removeAttribute('class')
 const href=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'}))
 const link=document.createElement('a')
 link.download='Alter-'+name+'.svg';link.href=href;link.click();setTimeout(()=>URL.revokeObjectURL(href),2000)
}
