import {roomFor,full} from "./libraryFile"
import { useState } from "react";
import { fetchCloudRecords, uploadCloudCharacter, isCloudCharacter } from "./CharacterCloudSync";
import type { CloudCharacter } from "./CharacterCloudSync";
import "./CloudBackup.css";
const LEGACY_KEY = "alter-dev-characters-v2";
const storageKey = (userId: string) => `alter-characters-v3:${userId}`;
const revisionKey = (userId: string) => `alter-revisions-v1:${userId}`;
const pendingKey = (userId: string) => `alter-pending-v1:${userId}`;
function readCharacters(key: string): CloudCharacter[] {
  const raw = localStorage.getItem(key);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every(isCloudCharacter)) throw new Error("Character data is not valid. No changes were made.");
  return parsed;
}
function readMap(key: string): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(key) || "{}") as Record<string, number>; } catch { return {}; }
}
export default function CloudBackup({ userId }: { userId: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  async function execute(work: () => Promise<string>) {
    setBusy(true); setMessage(""); setIsError(false);
    try { setMessage(await work()); } catch (e) { setIsError(true); setMessage(e instanceof Error ? e.message : "Operation failed; existing copies were kept."); }
    finally { setBusy(false); }
  }
  async function restore() {
    const cloud = await fetchCloudRecords(userId);
    const local = readCharacters(storageKey(userId));
    const pending = JSON.parse(localStorage.getItem(pendingKey(userId)) || "{}") as Record<string, string>;
    const existing = new Set(local.map(c => c.id));
    const missing = cloud.filter(r => !existing.has(r.character.id) && !pending[r.character.id]);
    if (!missing.length) return "No missing cloud characters. Existing local edits were not overwritten.";
    if (!window.confirm(`Restore ${missing.length} missing cloud character(s)? Existing local characters will not be overwritten.`)) return "Restore cancelled.";
    const revisions = readMap(revisionKey(userId));
    for (const r of missing) revisions[r.character.id] = r.revision;
    localStorage.setItem(storageKey(userId), JSON.stringify([...local, ...missing.map(r => r.character)]));
    localStorage.setItem(revisionKey(userId), JSON.stringify(revisions));
    window.location.reload();
    return `Restored ${missing.length} character(s).`;
  }
  async function backup() {
    const local = readCharacters(storageKey(userId));
    if (!local.length) return "No characters in this account's local library.";
    if (!window.confirm(`Back up ${local.length} character(s)? Existing cloud versions will NEVER be overwritten if their revisions differ.`)) return "Backup cancelled.";
    const revisions = readMap(revisionKey(userId));
    let count = 0;
    for (const character of local) {
      try {
        revisions[character.id] = await uploadCloudCharacter(userId, character, revisions[character.id] ?? 0);
        localStorage.setItem(revisionKey(userId), JSON.stringify(revisions));
        const pending=JSON.parse(localStorage.getItem(pendingKey(userId))||"{}")
        if(pending[character.id]==="save"&&JSON.stringify(readCharacters(storageKey(userId)).find(c=>c.id===character.id))===JSON.stringify(character)){
          delete pending[character.id]
          localStorage.setItem(pendingKey(userId),JSON.stringify(pending))
        }
        count++;
      } catch (e) { throw new Error(`${count} of ${local.length} backed up. ${e instanceof Error ? e.message : "Cloud conflict"}`, {cause:e}); }
    }

    return `Backed up ${count} character(s).`;
  }
  async function importLegacy() {
    const legacy = readCharacters(LEGACY_KEY);
    if (!legacy.length) return "No legacy browser characters found.";
    const local = readCharacters(storageKey(userId));
    const existing = new Set(local.map(c => c.id));
    const missing = legacy.filter(c => !existing.has(c.id));
    if(!roomFor("character",local.length,missing.length))throw Error(full("character"))
    if (!missing.length) return "All legacy characters already exist in this account's local library.";
    if (!window.confirm(`Import ${missing.length} legacy character(s) into this signed-in account's local library? Make sure this is YOUR original library. The legacy data will not be deleted. Cloud upload is a separate step.`)) return "Import cancelled.";
    localStorage.setItem(storageKey(userId), JSON.stringify([...local, ...missing]));
    window.location.reload();
    return `Imported ${missing.length} character(s).`;
  }
  return <section className="alter-cloud-backup" aria-label="Character cloud backup">
    <p className="alter-cloud-info">Your characters are stored separately for this account. Conflicting cloud versions are never silently replaced. If a cloud operation fails, your local copy remains.</p>
    <div className="alter-cloud-actions">
      <button type="button" disabled={busy} onClick={() => void execute(restore)}>{busy ? "Please wait…" : "Restore Missing Characters"}</button>
      <button type="button" disabled={busy} onClick={() => void execute(backup)}>Back Up Characters</button>
      <button type="button" disabled={busy} onClick={() => void execute(importLegacy)}>Import Old Browser Characters</button>
    </div>
    {message && <p role={isError ? "alert" : "status"} className={isError ? "alter-cloud-error" : "alter-cloud-status"}>{message}</p>}
  </section>;
}
