import { supabase } from "../lib/supabase";
export type CloudCharacter = { id: string; fields: Record<string, string | string[]>; sections: { id: string; title: string; content: string }[] };
export type CloudRecord = { character: CloudCharacter; revision: number };
export function isCloudCharacter(value: unknown): value is CloudCharacter {
  if (!value || typeof value !== "object") return false;
  const c = value as Partial<CloudCharacter>;
  return typeof c.id === "string" && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(c.id) && !!c.fields && typeof c.fields === "object" && !Array.isArray(c.fields) && Array.isArray(c.sections);
}
export async function fetchCloudRecords(userId: string): Promise<CloudRecord[]> {
  const { data, error } = await supabase.from("alter_character_backups").select("character_data,revision").eq("owner_id", userId).limit(1000);
  if (error) throw error;
  return (data ?? []).map(row => {
    if (!isCloudCharacter(row.character_data) || typeof row.revision !== "number") throw new Error("Invalid cloud character; local data was not changed.");
    return { character: row.character_data, revision: row.revision };
  });
}
export async function uploadCloudCharacter(_userId: string, character: CloudCharacter, expectedRevision: number): Promise<number> {
  const { data, error } = await supabase.rpc("alter_save_character", { p_character_id: character.id, p_character_data: character, p_expected_revision: expectedRevision });
  if (error) throw Error(error.message);
  if (typeof data !== "number") throw new Error("Cloud did not confirm save revision.");
  return data;
}
export async function deleteCloudCharacter(_userId: string, characterId: string, expectedRevision: number): Promise<void> {
  const { data, error } = await supabase.rpc("alter_delete_character", { p_character_id: characterId, p_expected_revision: expectedRevision });
  if (error) throw error;
  if (data !== true) throw new Error("Cloud did not confirm deletion.");
}
