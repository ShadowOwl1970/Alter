import {digest,optimize} from "./storagePlan"
import { supabase } from "./supabase";

const BUCKET = "alter-character-artwork";
export type ArtworkKind = "portrait" | "fullBody" | "banner";

function extensionFor(type: string): string {
  if (type === "image/jpeg") return "jpg";
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  if (type === "image/gif") return "gif";
  throw new Error("Please choose a JPEG, PNG, WebP, or GIF image.");
}

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("Please sign in to upload artwork.");
  return data.user.id;
}

/** Upload artwork to private storage. Store the returned PATH in character data, not the signed URL. */
export async function uploadCharacterArtwork(characterId: string, kind: ArtworkKind, file: File): Promise<string> {
  if (!/^[0-9a-f-]{36}$/i.test(characterId)) throw new Error("Invalid character ID.");
  extensionFor(file.type);
  if (file.size > 12 * 1024 * 1024) throw new Error("Artwork must be 12 MB or smaller.");
  const userId = await currentUserId();
  const optimized=await optimize(file)
  const fingerprint=await digest(optimized)
  const path = userId+"/"+characterId+"/"+kind+"-"+fingerprint+"."+extensionFor(optimized.type)
  const storage=supabase.storage.from(BUCKET)
  const {error}=await storage.upload(path,optimized,{contentType:optimized.type,cacheControl:"3600",upsert:false})
  if(error){
    // Confirm actual bytes before reusing a collision. Never overwrite an existing object.
    if(!/duplicate|already exists|conflict/i.test(error.message)&&String((error as {statusCode?:string}).statusCode)!=="409")throw error
    const existing=await storage.download(path)
    if(!existing.data||await digest(existing.data)!==fingerprint)throw error
  }
  return path;
}

const loading = new Map<string,Promise<string>>()
async function loadPrivateImage(path:string){
  const {data,error}=await supabase.storage.from(BUCKET).download(path)
  if(error||!data)throw error??Error("Artwork unavailable")
  if(!/^image\/(png|jpeg|webp|gif)$/i.test(data.type))throw Error("Unsupported image format")
  return new Promise<string>((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(String(reader.result))
    reader.onerror=()=>reject(Error("Artwork could not be read"))
    reader.readAsDataURL(data)
  })
}

/** Signed URLs expire. Generate a fresh one when a private image needs to be displayed. */
export async function getCharacterArtworkUrl(path: string): Promise<string> {
  const userId = "alterRootFetch" in window ? (await supabase.auth.getSession()).data.session?.user.id : await currentUserId();
  if (!userId || !path.startsWith(`${userId}/`)) throw new Error("This artwork belongs to another account.");
  if("alterRootFetch" in window){
    let pending=loading.get(path)
    if(!pending){
      pending=loadPrivateImage(path).finally(()=>loading.delete(path))
      loading.set(path,pending)
    }
    return pending
  }
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) throw error ?? new Error("Could not load artwork.");
  return data.signedUrl;
}

/** Delete only paths owned by the signed-in user. Call after confirming references are no longer needed. */
export async function deleteCharacterArtwork(path: string): Promise<void> {
  const userId = await currentUserId();
  if (!path.startsWith(`${userId}/`)) throw new Error("This artwork belongs to another account.");
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw error;
}
