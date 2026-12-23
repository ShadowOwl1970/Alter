export function shortStamp(value:string,now=new Date()){
 const date=new Date(value)
 if(!Number.isFinite(date.getTime()))return ""
 return date.toDateString()===now.toDateString()?date.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}):date.toLocaleDateString([],{month:"short",day:"numeric"})
}
export function inboxColor(name:string){
 const hue=210+Array.from(name).reduce((n,x)=>(n*31+x.charCodeAt(0))%126,0)
 return "linear-gradient(145deg,hsl("+hue+" 60% 55%),hsl("+(hue+38)+" 46% 25%))"
}
