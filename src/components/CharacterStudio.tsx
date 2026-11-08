import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import "./CharacterStudio.css";
import ProfilePage from "./ProfilePage";
import CloudBackup from "./CloudBackup";
import { ArtworkImage, useArtworkUrl } from "./CloudArtwork";
import { uploadCharacterArtwork } from "../lib/characterArtwork";
import { fetchCloudRecords, uploadCloudCharacter, deleteCloudCharacter } from "./CharacterCloudSync";

type SectionName = "Identity" | "Appearance" | "Personality" | "Background" | "Abilities" | "Relationships" | "RP Information" | "Custom Sections";
type FieldValue = string | string[];
type CustomSection = { id: string; title: string; content: string };
type Character = { id: string; fields: Record<string, FieldValue>; sections: CustomSection[] };
const storageKey = (userId: string) => `alter-characters-v3:${userId}`;
const draftKey = (userId: string) => `alter-draft-v2:${userId}`;
const revisionKey = (userId: string) => `alter-revisions-v1:${userId}`;
const pendingKey = (userId: string) => `alter-pending-v1:${userId}`;
function readRevisions(userId: string): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(revisionKey(userId)) || "{}") as Record<string, number>; } catch { return {}; }
}
function setRevision(userId: string, id: string, revision: number) {
  const map = readRevisions(userId); map[id] = revision;
  localStorage.setItem(revisionKey(userId), JSON.stringify(map));
}
function readPending(userId: string): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(pendingKey(userId)) || "{}") as Record<string, string>; } catch { return {}; }
}
function setPending(userId: string, id: string, action: "save" | "delete" | null) {
  const map = readPending(userId);
  if (action) map[id] = action; else delete map[id];
  localStorage.setItem(pendingKey(userId), JSON.stringify(map));
}

const categories: SectionName[] = ["Identity", "Appearance", "Personality", "Background", "Abilities", "Relationships", "RP Information", "Custom Sections"];
const defaults: Record<string, string> = {
  availability: "Ask First", shipping: "Selective", rpType: "Both", universeType: "Original",
};
const textFields: Record<string, { label: string; key: string; placeholder?: string; multiline?: boolean }[]> = {
  Identity: [
    { label: "Name", key: "name", placeholder: "Character name" },
    { label: "Nicknames", key: "nicknames" },
    { label: "Age", key: "age" },
    { label: "Writer", key: "writer", placeholder: "@username" },
    { label: "Universe / Fandom Name", key: "universeName", placeholder: "Name your setting" },
  ],
  Appearance: [
    { label: "Height", key: "height" },
    { label: "Distinguishing Features", key: "features", multiline: true },
    { label: "Portrait Image URL", key: "avatarUrl", placeholder: "https://..." },
    { label: "Full-body Image URL", key: "fullBodyUrl", placeholder: "https://..." },
    { label: "Banner Image URL", key: "bannerUrl", placeholder: "https://..." },
    { label: "Faceclaim / Reference", key: "faceclaim" },
    { label: "Artwork Credit", key: "artCredit" },
  ],
  Personality: [{ label: "Personality Overview", key: "personalityOverview", multiline: true }],
  Background: [{ label: "Character History", key: "background", multiline: true }],
  Abilities: [{ label: "Abilities Details", key: "abilities", multiline: true }],
  Relationships: [
    { label: "Romantic", key: "romantic", multiline: true },
    { label: "Friends", key: "friends", multiline: true },
    { label: "Family", key: "family", multiline: true },
    { label: "Rivals / Enemies", key: "rivals", multiline: true },
  ],
  "RP Information": [{ label: "Content Notes", key: "contentNotes", multiline: true }],
};
const choices: Record<string, { label: string; key: string; values: string[]; multiple?: boolean }[]> = {
  Identity: [
    { label: "Pronouns", key: "pronouns", values: ["She/Her", "He/Him", "They/Them", "Any"] },
    { label: "Species", key: "species", values: ["Human", "Elf", "Vampire", "Werewolf", "Demon", "Angel", "Dragon", "Alien", "Other"] },
    { label: "Universe Type", key: "universeType", values: ["Original", "Fandom"] },
  ],
  Appearance: [
    { label: "Build", key: "build", values: ["Slim", "Athletic", "Average", "Muscular", "Stocky", "Curvy"] },
    { label: "Hair", key: "hair", values: ["Black", "Brown", "Blonde", "Red", "White", "Gray", "Dyed", "Bald"] },
    { label: "Eyes", key: "eyes", values: ["Brown", "Blue", "Green", "Hazel", "Gray", "Amber", "Red", "Violet"] },
  ],
  Personality: [
    { label: "Traits", key: "traits", values: ["Kind", "Reserved", "Bold", "Curious", "Loyal", "Sarcastic", "Patient", "Impulsive", "Ambitious", "Protective"], multiple: true },
    { label: "Likes", key: "likes", values: ["Nature", "Music", "Art", "Reading", "Travel", "Animals", "Cooking", "Adventure"], multiple: true },
    { label: "Dislikes", key: "dislikes", values: ["Dishonesty", "Crowds", "Conflict", "Authority", "Noise", "Routine"], multiple: true },
    { label: "Fears", key: "fears", values: ["Failure", "Loss", "Isolation", "Heights", "Darkness", "Betrayal"], multiple: true },
    { label: "Strengths", key: "strengths", values: ["Empathy", "Courage", "Intelligence", "Creativity", "Leadership", "Resilience"], multiple: true },
    { label: "Flaws", key: "flaws", values: ["Stubborn", "Jealous", "Reckless", "Distrustful", "Proud", "Secretive"], multiple: true },
  ],
  Abilities: [
    { label: "Ability Categories", key: "abilityCategories", values: ["Magic", "Powers", "Combat", "Weapons", "Crafting", "Healing", "Technology", "Profession", "Other"], multiple: true },
  ],
  "RP Information": [
    { label: "Genres", key: "genres", values: ["Fantasy", "Romance", "Sci-Fi", "Modern", "Horror", "Mystery", "Adventure", "Slice of Life", "Historical", "Supernatural"], multiple: true },
    { label: "Available for RP", key: "availability", values: ["Yes", "Ask First", "No"] },
    { label: "Shipping", key: "shipping", values: ["Open", "Selective", "Closed"] },
    { label: "Preferred RP Types", key: "rpType", values: ["1×1", "Group", "Both"] },
    { label: "Content Note Tags", key: "contentTags", values: ["Violence", "Horror", "Grief", "Romance", "Trauma", "Conflict"], multiple: true },
  ],
};
function makeCharacter(): Character {
  return { id: crypto.randomUUID(), fields: { ...defaults }, sections: [] };
}
function readCharacters(userId: string): Character[] {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item): Character[] => {
      if (!item || typeof item !== "object") return [];
      const value = item as Record<string, unknown>;
      if (typeof value.id !== "string") return [];
      // Import the character records from the earlier Character Studio prototype.
      if (!value.fields && typeof value.name === "string") {
        const oldSections = Array.isArray(value.sections) ? value.sections : [];
        return [{
          id: value.id,
          fields: {
            ...defaults,
            name: value.name,
            avatarUrl: typeof value.avatarUrl === "string" ? value.avatarUrl : "",
            bannerUrl: typeof value.bannerUrl === "string" ? value.bannerUrl : "",
            background: typeof value.biography === "string" ? value.biography : "",
          },
          sections: oldSections.filter((s): s is CustomSection => Boolean(s && typeof s.id === "string" && typeof s.title === "string" && typeof s.content === "string")),
        }];
      }
      if (!value.fields || typeof value.fields !== "object" || Array.isArray(value.fields)) return [];
      const fields: Record<string, FieldValue> = { ...defaults };
      for (const [key, field] of Object.entries(value.fields)) {
        if (typeof field === "string") fields[key] = field;
        else if (Array.isArray(field) && field.every((v) => typeof v === "string")) fields[key] = field;
      }
      const sections = Array.isArray(value.sections) ? value.sections.filter((s): s is CustomSection => Boolean(s && typeof s.id === "string" && typeof s.title === "string" && typeof s.content === "string")) : [];
      return [{ id: value.id, fields, sections }];
    });
  } catch { return []; }
}
function getText(character: Character, key: string): string {
  const value = character.fields[key];
  return typeof value === "string" ? value : "";
}
function getArray(character: Character, key: string): string[] {
  const value = character.fields[key];
  return Array.isArray(value) ? value : [];
}
function displayValue(value: FieldValue | undefined): string {
  return Array.isArray(value) ? value.join(", ") : value || "";
}
function readDraft(userId: string): Character | null {
  try {
    const raw = localStorage.getItem(draftKey(userId));
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return null;
    const item = value as Record<string, unknown>;
    if (typeof item.id !== "string" || !item.fields || typeof item.fields !== "object" || Array.isArray(item.fields) || !Array.isArray(item.sections)) return null;
    const fields: Record<string, FieldValue> = { ...defaults };
    for (const [key, field] of Object.entries(item.fields)) {
      if (typeof field === "string") fields[key] = field;
      else if (Array.isArray(field) && field.every((v) => typeof v === "string")) fields[key] = field;
    }
    const sections: CustomSection[] = item.sections.filter((s): s is CustomSection => Boolean(s && typeof s.id === "string" && typeof s.title === "string" && typeof s.content === "string"));
    return { id: item.id, fields, sections };
  } catch { return null; }
}

export default function CharacterStudio({ userId }: { userId: string }) {
  const [showCloud, setShowCloud] = useState(false);
  const [cloudStatus, setCloudStatus] = useState("Loading cloud characters…");
  const [characters, setCharacters] = useState<Character[]>(() => readCharacters(userId));
  const [draft, setDraft] = useState<Character | null>(null);
  const [savedDraft, setSavedDraft] = useState<Character | null>(() => readDraft(userId));
  const [draftStatus, setDraftStatus] = useState("");
  const [category, setCategory] = useState<SectionName>("Identity");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [imageMode, setImageMode] = useState<"Portrait" | "Full Body">("Portrait");
  const [error, setError] = useState("");
  const [artworkBusy, setArtworkBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const selected = characters.find((c) => c.id === selectedId);

  useEffect(() => {
    let cancelled = false;
    setCharacters(readCharacters(userId));
    setSavedDraft(readDraft(userId));
    setDraft(null);
    setSelectedId(null);
    setCloudStatus("Loading cloud characters…");
    async function loadCloud() {
      try {
        const records = await fetchCloudRecords(userId);
        if (cancelled) return;
        const local = readCharacters(userId);
        const pending = readPending(userId);
        const existing = new Set(local.map(c => c.id));
        const missing = records.filter(r => !existing.has(r.character.id) && !pending[r.character.id]);
        for (const record of records) {
          if (!existing.has(record.character.id) && !pending[record.character.id]) setRevision(userId, record.character.id, record.revision);
        }
        if (missing.length) {
          const merged = [...local, ...missing.map(r => r.character)];
          localStorage.setItem(storageKey(userId), JSON.stringify(merged));
          setCharacters(merged);
        }
        const pendingCount = Object.keys(pending).length;
        setCloudStatus(pendingCount ? `${pendingCount} local change(s) need attention · local copies safe` : missing.length ? `Loaded ${missing.length} character(s) from cloud` : "Cloud connected");
      } catch (e) {
        if (!cancelled) setCloudStatus(`Cloud unavailable · local copies safe (${e instanceof Error ? e.message : "unknown error"})`);
      }
    }
    void loadCloud();
    return () => { cancelled = true; };
  }, [userId]);

  // Keep unfinished work separately from saved characters.
  useEffect(() => {
    if (!draft) return;
    const timeout = window.setTimeout(() => {
      try {
        localStorage.setItem(draftKey(userId), JSON.stringify(draft));
        setSavedDraft(draft);
        setDraftStatus("Draft saved on this device");
      } catch {
        setDraftStatus("Draft could not be saved. Try smaller artwork images.");
      }
    }, 450);
    return () => window.clearTimeout(timeout);
  }, [draft]);

  function closeEditor() {
    if (draft) {
      try {
        localStorage.setItem(draftKey(userId), JSON.stringify(draft));
        setSavedDraft(draft);
      } catch {
        setError("Draft could not be saved. Try smaller artwork images.");
        return;
      }
    }
    setDraft(null);
    setError("");
  }

  function discardDraft() {
    if (!window.confirm("Discard your unfinished character draft?")) return;
    localStorage.removeItem(draftKey(userId));
    setSavedDraft(null);
    setDraft(null);
    setDraftStatus("");
    setError("");
  }

  function updateField(key: string, value: FieldValue) {
    setDraft((current) => current ? { ...current, fields: { ...current.fields, [key]: value } } : null);
  }
  function toggleField(key: string, value: string) {
    if (!draft) return;
    const existing = getArray(draft, key);
    updateField(key, existing.includes(value) ? existing.filter((v) => v !== value) : [...existing, value]);
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || artworkBusy) return;
    if (!draft || !getText(draft, "name").trim()) {
      setCategory("Identity");
      setError("Please give your character a name before saving.");
      return;
    }
    setSaving(true);
    let updated = { ...draft, fields: { ...draft.fields, name: getText(draft, "name").trim() } };
    // Convert legacy embedded artwork only when this character is saved.
    // If an upload fails, leave the editor and its original data URLs intact.
    try {
      for (const [key, kind] of [["avatarUrl", "portrait"], ["fullBodyUrl", "fullBody"], ["bannerUrl", "banner"]] as const) {
        const old = getText(updated, key);
        if (!old.startsWith("data:image/")) continue;
        const response = await fetch(old);
        const blob = await response.blob();
        const mime = blob.type === "image/png" || blob.type === "image/webp" ? blob.type : "image/jpeg";
        const file = new File([blob], `${kind}.${mime.split("/")[1]}`, { type: mime });
        const path = await uploadCharacterArtwork(updated.id, kind, file);
        updated = { ...updated, fields: { ...updated.fields, [key]: path } };
      }
    } catch (e) {
      setError(`Artwork migration failed; original artwork is safe. ${e instanceof Error ? e.message : "Try again."}`);
      setSaving(false);
      return;
    }
    const next = characters.some((c) => c.id === updated.id)
      ? characters.map((c) => c.id === updated.id ? updated : c)
      : [...characters, updated];
    try {
      localStorage.setItem(storageKey(userId), JSON.stringify(next));
      setPending(userId, updated.id, "save");
      setCharacters(next);
      setCloudStatus("Saving character to cloud…");
      const expectedRevision = readRevisions(userId)[updated.id] ?? 0;
      void uploadCloudCharacter(userId, updated, expectedRevision)
        .then(revision => { setRevision(userId, updated.id, revision); setPending(userId, updated.id, null); setCloudStatus("Character saved to cloud"); })
        .catch((e: unknown) => setCloudStatus(`Saved locally; cloud needs attention: ${e instanceof Error ? e.message : "unknown error"}`));
      setSelectedId(updated.id);
      setDraft(null);
      localStorage.removeItem(draftKey(userId));
      setSavedDraft(null);
      setDraftStatus("");
      setError("");
    } catch { setError("Could not save. Browser storage may be full."); }
    finally { setSaving(false); }
  }
  function remove(character: Character) {
    if (!window.confirm(`Delete ${getText(character, "name")}? This cannot be undone.`)) return;
    const next = characters.filter((c) => c.id !== character.id);
    try {
      localStorage.setItem(storageKey(userId), JSON.stringify(next));
      setPending(userId, character.id, "delete");
      setCharacters(next);
      setCloudStatus("Removing character from cloud…");
      const expectedRevision = readRevisions(userId)[character.id] ?? 0;
      void deleteCloudCharacter(userId, character.id, expectedRevision)
        .then(() => { setPending(userId, character.id, null); setCloudStatus("Character removed from cloud"); })
        .catch((e: unknown) => setCloudStatus(`Removed locally; cloud deletion needs attention: ${e instanceof Error ? e.message : "unknown error"}`));
      setSelectedId(null);
      setError("");
    } catch { setError("Unable to delete character from browser storage."); }
  }
  function updateSection(id: string, changes: Partial<CustomSection>) {
    setDraft((current) => current ? {
      ...current,
      sections: current.sections.map((s) => s.id === id ? { ...s, ...changes } : s),
    } : null);
  }
  function moveSection(index: number, offset: number) {
    if (!draft) return;
    const target = index + offset;
    if (target < 0 || target >= draft.sections.length) return;
    const sections = [...draft.sections];
    [sections[index], sections[target]] = [sections[target], sections[index]];
    setDraft({ ...draft, sections });
  }
  async function uploadArtwork(file: File | undefined, key: "avatarUrl" | "fullBodyUrl" | "bannerUrl") {
    if (!file || !draft || artworkBusy || saving) return;
    setArtworkBusy(true);
    setError("");
    try {
      const kind = key === "avatarUrl" ? "portrait" : key === "fullBodyUrl" ? "fullBody" : "banner";
      const path = await uploadCharacterArtwork(draft.id, kind, file);
      // Save only a private storage path, never an expiring signed URL.
      updateField(key, path);
      setDraftStatus("Artwork uploaded privately · save your character to keep the change");
    } catch (e) {
      setError(`Artwork upload failed. Existing artwork was not changed. ${e instanceof Error ? e.message : "Try again."}`);
    } finally { setArtworkBusy(false); }
  }

  const imageUrl = draft ? getText(draft, imageMode === "Portrait" ? "avatarUrl" : "fullBodyUrl") : "";
  const previewBanner = useArtworkUrl(draft ? getText(draft, "bannerUrl") : "");

  if (draft) return (
    <form className="alter-creator" onSubmit={save}>
      <div className="alter-creator-top">
        <div><span className="alter-eyebrow">ALTER / CHARACTER STUDIO</span><h2>{characters.some((c) => c.id === draft.id) ? "Edit Character" : "Create Character"}</h2></div>
        <div className="alter-creator-actions"><button type="button" onClick={closeEditor}>Back to Library</button><button type="button" onClick={discardDraft}>Discard Draft</button><button className="alter-primary" type="submit" disabled={saving || artworkBusy}>{saving ? "Saving…" : artworkBusy ? "Uploading artwork…" : "Save Character"}</button></div>
      </div>
      {error && <p className="alter-error" role="alert">{error}</p>}
      {draftStatus && <p className="alter-draft-status" role="status">{draftStatus}</p>}
      <div className="alter-creator-layout">
        <nav className="alter-creator-nav" aria-label="Character creation categories">
          <span className="alter-eyebrow">CUSTOMIZE</span>
          {categories.map((item, index) => <button type="button" key={item} className={category === item ? "alter-category active" : "alter-category"} onClick={() => setCategory(item)}><span>{String(index + 1).padStart(2, "0")}</span>{item}</button>)}
        </nav>
        <div className="alter-creator-main">
          <div className="alter-preview" style={previewBanner ? { backgroundImage: `linear-gradient(180deg, rgba(15,12,27,.3), rgba(15,12,27,.85)), url(${JSON.stringify(previewBanner)})` } : undefined}>
            <div className="alter-preview-switch"><button type="button" className={imageMode === "Portrait" ? "active" : ""} onClick={() => setImageMode("Portrait")}>Portrait</button><button type="button" className={imageMode === "Full Body" ? "active" : ""} onClick={() => setImageMode("Full Body")}>Full Body</button></div>
            {imageUrl ? <ArtworkImage source={imageUrl} alt="Character artwork preview" /> : <div className="alter-preview-empty"><span>✦</span><strong>YOUR CHARACTER</strong><small>Upload artwork or add an image URL under Appearance</small></div>}
            <div className="alter-preview-name">{getText(draft, "name") || "Unnamed Character"}</div>
          </div>
          <section className="alter-fields">
            <div className="alter-fields-heading"><span className="alter-eyebrow">CUSTOMIZATION</span><h3>{category}</h3></div>
            {(choices[category] || []).map((group) => <div className="alter-field-group" key={group.key}><label>{group.label}</label><div className="alter-choice-list">{group.values.map((value) => {
              const active = group.multiple ? getArray(draft, group.key).includes(value) : getText(draft, group.key) === value;
              return <button key={value} type="button" className={active ? "alter-choice active" : "alter-choice"} aria-pressed={active} onClick={() => group.multiple ? toggleField(group.key, value) : updateField(group.key, value)}>{value}</button>;
            })}</div><input className="alter-input" aria-label={`Custom ${group.label}`} placeholder={group.multiple ? `Add custom ${group.label.toLowerCase()} (press Enter)` : `Or enter custom ${group.label.toLowerCase()}`} defaultValue={group.multiple ? "" : undefined} value={group.multiple ? undefined : (group.values.includes(getText(draft, group.key)) ? "" : getText(draft, group.key))} onChange={(event) => { if (!group.multiple) updateField(group.key, event.target.value); }} onKeyDown={(event) => { if (group.multiple && event.key === "Enter") { event.preventDefault(); const input = event.currentTarget; const value = input.value.trim(); if (value && !getArray(draft, group.key).includes(value)) toggleField(group.key, value); input.value = ""; } }} />{group.multiple && getArray(draft, group.key).filter((v) => !group.values.includes(v)).map((v) => <button className="alter-custom-tag" type="button" key={v} onClick={() => toggleField(group.key, v)}>{v} ×</button>)}</div>)}
            {category === "Appearance" && (
              <div className="alter-upload-grid">
                {([ ["Portrait", "avatarUrl"], ["Full-body artwork", "fullBodyUrl"], ["Profile banner", "bannerUrl"] ] as const).map(([label, key]) => (
                  <div className="alter-upload-card" key={key}>
                    <span className="alter-upload-title">{label}</span>
                    <label className="alter-upload-button" htmlFor={`alter-upload-${key}`}>
                      <span aria-hidden="true" className="alter-upload-icon">＋</span>
                      <span>{getText(draft, key) ? "Change Image" : "Upload Image"}</span>
                      <input
                        id={`alter-upload-${key}`}
                        className="alter-upload-input"
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={(event) => {
                          void uploadArtwork(event.currentTarget.files?.[0], key);
                          event.currentTarget.value = "";
                        }}
                      />
                    </label>
                    {getText(draft, key) && <>
                      <span className="alter-upload-status">Image selected</span>
                      <button className="alter-upload-remove" type="button" onClick={() => updateField(key, "")}>Remove image</button>
                    </>}
                  </div>
                ))}
                <p className="alter-upload-note">Uploads are stored privately in Supabase. Existing embedded images migrate when you save their character. Keep a copy of your originals.</p>
              </div>
            )}
            {(textFields[category] || []).map((field) => <div className="alter-field-group" key={field.key}><label htmlFor={`alter-${field.key}`}>{field.label}{field.key === "name" ? " *" : ""}</label>{field.multiline ? <textarea className="alter-input" id={`alter-${field.key}`} rows={5} value={getText(draft, field.key)} placeholder={field.placeholder} onChange={(event) => updateField(field.key, event.target.value)} /> : <input className="alter-input" id={`alter-${field.key}`} value={getText(draft, field.key)} placeholder={field.placeholder} onChange={(event) => updateField(field.key, event.target.value)} />}</div>)}
            {category === "Custom Sections" && <><button type="button" className="alter-choice" onClick={() => setDraft({ ...draft, sections: [...draft.sections, { id: crypto.randomUUID(), title: "New Section", content: "" }] })}>+ Add Custom Section</button>{draft.sections.map((section, index) => <div className="alter-custom-section" key={section.id}><input className="alter-input" aria-label="Section title" value={section.title} onChange={(event) => updateSection(section.id, { title: event.target.value })} /><textarea className="alter-input" aria-label="Section content" rows={4} value={section.content} onChange={(event) => updateSection(section.id, { content: event.target.value })} /><div className="alter-creator-actions"><button type="button" disabled={index === 0} onClick={() => moveSection(index, -1)}>↑</button><button type="button" disabled={index === draft.sections.length - 1} onClick={() => moveSection(index, 1)}>↓</button><button type="button" onClick={() => setDraft({ ...draft, sections: draft.sections.filter((s) => s.id !== section.id) })}>Remove</button></div></div>)}</>}
          </section>
        </div>
        <aside className="alter-summary"><span className="alter-eyebrow">CHARACTER PROFILE</span><h3>{getText(draft, "name") || "Unnamed"}</h3><p>{getText(draft, "species") || "Species not specified"}</p><div className="alter-summary-line"><span>Pronouns</span><strong>{getText(draft, "pronouns") || "—"}</strong></div><div className="alter-summary-line"><span>Universe</span><strong>{getText(draft, "universeName") || getText(draft, "universeType")}</strong></div><div className="alter-summary-line"><span>Writer</span><strong>{getText(draft, "writer") || "—"}</strong></div><div className="alter-summary-line"><span>Available for RP</span><strong>{getText(draft, "availability")}</strong></div><div className="alter-summary-line"><span>Shipping</span><strong>{getText(draft, "shipping")}</strong></div><div className="alter-summary-line"><span>RP Type</span><strong>{getText(draft, "rpType")}</strong></div><div className="alter-summary-block"><span>Genres</span><p>{displayValue(draft.fields.genres) || "Not selected"}</p></div><div className="alter-summary-block"><span>Traits</span><p>{displayValue(draft.fields.traits) || "Not selected"}</p></div><p className="alter-summary-hint">Changes update this preview immediately. Only the name is required to save.</p></aside>
      </div>
    </form>
  );

  if (selected) return <ProfilePage
    character={selected}
    onBack={() => setSelectedId(null)}
    onEdit={() => {
      if (savedDraft && savedDraft.id !== selected.id && !window.confirm("You have another unfinished draft. Replace it with this character edit?")) return;
      setDraft(structuredClone(selected));
      setCategory("Identity");
      setDraftStatus("");
    }}
    onDelete={() => remove(selected)}
  />;

  return <div className="alter-studio"><div className="alter-studio-header"><div><span className="alter-eyebrow">ALTER / STUDIO</span><h2>Character Library</h2><p>{characters.length} characters created</p><p className="alter-cloud-sync-status" role="status">{cloudStatus}</p></div><div className="alter-library-actions"><button type="button" className="alter-load-button" onClick={() => setShowCloud(true)}>☁ Load Characters</button><button type="button" className="alter-primary" onClick={() => { if (savedDraft && !window.confirm("Start a new character? Your unfinished draft will be replaced.")) return; setDraft(makeCharacter()); setCategory("Identity"); setImageMode("Portrait"); setDraftStatus(""); setError(""); }}>+ Create Character</button></div></div>{showCloud && <div className="alter-cloud-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCloud(false); }}><section className="alter-cloud-dialog" role="dialog" aria-modal="true" aria-label="Load characters"><div className="alter-cloud-dialog-head"><div><h3>Load Characters</h3><p>Restore characters from your private cloud backup, or save a backup of your local library.</p></div><button type="button" aria-label="Close" onClick={() => setShowCloud(false)}>✕</button></div><CloudBackup userId={userId} /></section></div>}{savedDraft && <div className="alter-draft-banner"><div><strong>Unfinished character draft</strong><p>{getText(savedDraft, "name") || "Unnamed Character"} — continue where you left off.</p></div><div className="alter-creator-actions"><button type="button" className="alter-primary" onClick={() => { setDraft(structuredClone(savedDraft)); setCategory("Identity"); setDraftStatus("Draft restored"); setError(""); }}>Continue Draft</button><button type="button" onClick={discardDraft}>Discard Draft</button></div></div>}{characters.length === 0 ? <div className="alter-empty">Your character library is empty. Create your first character to begin.</div> : <div className="alter-library-grid">{characters.map((c) => <button className="alter-library-card" type="button" key={c.id} onClick={() => setSelectedId(c.id)}><div className="alter-library-art">{getText(c, "avatarUrl") ? <ArtworkImage source={getText(c, "avatarUrl")} alt="" /> : <span>✦</span>}</div><div className="alter-library-info"><h3>{getText(c, "name") || "Unnamed"}</h3><p>{getText(c, "species") || getText(c, "universeName") || "Original Character"}</p></div></button>)}</div>}</div>;
}
