export function betaAccess(status: {approved?:unknown; version?:unknown}|null,error:{code?:string}|null,closed:boolean){
 if(error?.code==="PT403")return "locked"
 if(error||!status?.version)return "error"
 if(closed && status.approved!==true)return "locked"
 return "ready"
}
