import {createContext} from "react"
export const PenName=createContext("")
export const ProfilePhotoSaved=createContext<(src:string,version:number)=>void>(()=>{})
