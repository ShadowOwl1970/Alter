import type { CloudCharacter } from "./CharacterCloudSync";
export type Source = {
  owner: string;
  characters: { name: string; avatar: string; studioSeed?: string }[];
};
export let readRootCharacters: (() => Promise<Source>) | undefined;
export function registerRootReader(reader: () => Promise<Source>) {
  readRootCharacters = reader;
}
const normalize = (value: string) =>
  value.trim().normalize("NFC").toLowerCase();

// Legacy records have no immutable ID. Root enforces unique names per owner.
export async function importId(user: string, owner: string, name: string) {
  const bytes = new TextEncoder().encode(
    JSON.stringify(["alter-root-v1", user, owner, normalize(name)]),
  );
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  hash[6] = (hash[6] & 15) | 128;
  hash[8] = (hash[8] & 63) | 128;
  const hex = Array.from(hash.slice(0, 16), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}
function portrait(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : "";
  } catch {
    return "";
  }
}
export async function planImport(
  user: string,
  source: Source,
  existing: CloudCharacter[],
  pending: Record<string, unknown>,
) {
  if (!user || !source.owner?.trim()) throw Error("Missing account");
  const ids = new Set(existing.map((c) => c.id));
  const names = new Set(
    existing.map((c) => normalize(String(c.fields.name || ""))),
  );
  const result = [];
  for (const entry of source.characters) {
    const name = entry.name.trim();
    if (!name) continue;
    const id = await importId(user, source.owner, entry.studioSeed || name);
    const avatarUrl = portrait(entry.avatar);
    const reason = pending[id]
      ? "Pending sync"
      : ids.has(id)
        ? "Already imported"
        : names.has(normalize(name))
          ? "Name already in Studio"
          : "";
    result.push({
      id,
      name,
      avatarUrl,
      missingArt: !!entry.avatar && !avatarUrl,
      reason,
    });
    names.add(normalize(name));
  }
  return result;
}
export type Candidate = Awaited<ReturnType<typeof planImport>>[number];
export function toStudio(
  row: Candidate,
  defaults: Record<string, string>,
): CloudCharacter {
  if (row.reason) throw Error("Blocked import");
  return {
    id: row.id,
    fields: { ...defaults, name: row.name, avatarUrl: row.avatarUrl },
    sections: [],
  };
}
