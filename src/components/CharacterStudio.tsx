import {galleryTags} from "./galleryTags"
import {Card,GalleryHead,Mark,useGallery} from "./Gallery"
import {LibraryFiles} from "./LibraryFiles"
import {full,roomFor} from "./libraryFile"
import {syncProxy} from "./rootSync"
import {readRootCharacters} from "./rootImport"
import RootImport from "./RootImport.tsx"
import StudioHeader from "./StudioHeader"
import Roleplays from "./Roleplays"
import CommunityCopies from "./CommunityCopies"
import {recentFirst,stampEdit} from "./characterRecency"
import {characterArt} from "./showcaseArt"
import {Publish} from "./Showcase"
import {guidedChoices,sheetTheme} from "./publicProfile"
import {canvasTheme,characterExcerpts} from "./showcaseModel"
import {portrait} from "./worldArtModel"
import WorldLibrary from "./WorldLibrary"
import TemplateSyncStatus from "./TemplateSyncStatus"
import ProfileTools from './ProfileTools'
import './studioNext.css'
import QuestionnaireLibrary from "./QuestionnaireLibrary";
import { decode, questions, missing } from "./questionnaire";
import {
  hasCreativeDesign,
  createStarter,
  starterChoices,
} from "./creativeModel";
import { dndGroups } from "./guidedModel";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import "./CharacterStudio.css";
import CreativeEditor, { CreativeProfile } from "./CreativeEditor";
import GuidedCharacter, { GuidedProfile } from "./GuidedCharacter";
import {syncPublishedCharacter} from "./characterPublishing"
import {compress} from "./compressArtwork"
import {showcase,problem} from "./showcaseApi"
import {loadPreferences} from "./profilePreferences"
import ProfilePage from "./ProfilePage";
import CloudBackup from "./CloudBackup";
import { useArtworkUrl } from "./useArtworkUrl";
import { ArtworkImage } from "./CloudArtwork";
import { uploadCharacterArtwork } from "../lib/characterArtwork";
import {
  fetchCloudRecords,
  uploadCloudCharacter,
  deleteCloudCharacter,
} from "./CharacterCloudSync";

type SectionName =
  | "Identity"
  | "Appearance"
  | "Personality"
  | "Background"
  | "Abilities"
  | "Relationships"
  | "RP Information"
  | "Custom Sections";
type FieldValue = string | string[];
type CustomSection = { id: string; title: string; content: string };
type Character = {
  id: string;
  fields: Record<string, FieldValue>;
  sections: CustomSection[];
};
const storageKey = (userId: string) => `alter-characters-v3:${userId}`;
const draftKey = (userId: string) => `alter-draft-v2:${userId}`;
const revisionKey = (userId: string) => `alter-revisions-v1:${userId}`;
const pendingKey = (userId: string) => `alter-pending-v1:${userId}`;
function readRevisions(userId: string): Record<string, number> {
  try {
    return JSON.parse(
      localStorage.getItem(revisionKey(userId)) || "{}",
    ) as Record<string, number>;
  } catch {
    return {};
  }
}
function setRevision(userId: string, id: string, revision: number) {
  const map = readRevisions(userId);
  map[id] = revision;
  localStorage.setItem(revisionKey(userId), JSON.stringify(map));
}
function readPending(userId: string): Record<string, string> {
  try {
    return JSON.parse(
      localStorage.getItem(pendingKey(userId)) || "{}",
    ) as Record<string, string>;
  } catch {
    return {};
  }
}
function setPending(
  userId: string,
  id: string,
  action: "save" | "delete" | null,
) {
  const map = readPending(userId);
  if (action) map[id] = action;
  else delete map[id];
  localStorage.setItem(pendingKey(userId), JSON.stringify(map));
}

const categories: SectionName[] = [
  "Identity",
  "Appearance",
  "Personality",
  "Background",
  "Abilities",
  "Relationships",
  "RP Information",
  "Custom Sections",
];
const defaults: Record<string, string> = {
  availability: "Ask First",
  shipping: "Selective",
  rpType: "Both",
  universeType: "Original",
};
const textFields: Record<
  string,
  { label: string; key: string; placeholder?: string; multiline?: boolean }[]
> = {
  Identity: [
    { label: "Name", key: "name", placeholder: "Character name" },
    { label: "Nicknames", key: "nicknames" },
    { label: "Age", key: "age" },
    { label: "Writer", key: "writer", placeholder: "@username" },
    {
      label: "Universe / Fandom Name",
      key: "universeName",
      placeholder: "Name your setting",
    },
  ],
  Appearance: [
    { label: "Height", key: "height" },
    { label: "Distinguishing Features", key: "features", multiline: true },
    { label: "Portrait", key: "avatarUrl", placeholder: "https://..." },
    {
      label: "Full-body artwork",
      key: "fullBodyUrl",
      placeholder: "https://...",
    },
    { label: "Banner", key: "bannerUrl", placeholder: "https://..." },
    { label: "Faceclaim / Reference", key: "faceclaim" },
    { label: "Artwork Credit", key: "artCredit" },
  ],
  Personality: [
    {
      label: "Personality Overview",
      key: "personalityOverview",
      multiline: true,
    },
  ],
  Background: [{ label: "Backstory", key: "background", multiline: true }],
  Abilities: [{ label: "Abilities", key: "abilities", multiline: true }],
  Relationships: [
    { label: "Romantic", key: "romantic", multiline: true },
    { label: "Friends", key: "friends", multiline: true },
    { label: "Family", key: "family", multiline: true },
    { label: "Rivals / Enemies", key: "rivals", multiline: true },
  ],
  "RP Information": [
    { label: "Content Notes", key: "contentNotes", multiline: true },
  ],
};
const choices: Record<
  string,
  { label: string; key: string; values: string[]; multiple?: boolean }[]
> = {
  Identity: [
    {
      label: "Pronouns",
      key: "pronouns",
      values: ["She/Her", "He/Him", "They/Them", "Any"],
    },
    {
      label: "Species",
      key: "species",
      values: [
        "Human",
        "Elf",
        "Vampire",
        "Werewolf",
        "Demon",
        "Angel",
        "Dragon",
        "Alien",
        "Other",
      ],
    },
    {
      label: "Universe Type",
      key: "universeType",
      values: ["Original", "Fandom"],
    },
  ],
  Appearance: [
    {
      label: "Build",
      key: "build",
      values: ["Slim", "Athletic", "Average", "Muscular", "Stocky", "Curvy"],
    },
    {
      label: "Hair",
      key: "hair",
      values: [
        "Black",
        "Brown",
        "Blonde",
        "Red",
        "White",
        "Gray",
        "Dyed",
        "Bald",
      ],
    },
    {
      label: "Eyes",
      key: "eyes",
      values: [
        "Brown",
        "Blue",
        "Green",
        "Hazel",
        "Gray",
        "Amber",
        "Red",
        "Violet",
      ],
    },
  ],
  Personality: [
    {
      label: "Traits",
      key: "traits",
      values: [
        "Kind",
        "Reserved",
        "Bold",
        "Curious",
        "Loyal",
        "Sarcastic",
        "Patient",
        "Impulsive",
        "Ambitious",
        "Protective",
        "Observant",
        "Compassionate",
        "Independent",
        "Playful",
        "Guarded",
        "Optimistic",
        "Cunning",
        "Anxious",
        "Pragmatic",
        "Idealistic",
      ],
      multiple: true,
    },
    {
      label: "Likes",
      key: "likes",
      values: [
        "Nature",
        "Music",
        "Art",
        "Reading",
        "Travel",
        "Animals",
        "Cooking",
        "Adventure",
      ],
      multiple: true,
    },
    {
      label: "Dislikes",
      key: "dislikes",
      values: [
        "Dishonesty",
        "Crowds",
        "Conflict",
        "Authority",
        "Noise",
        "Routine",
      ],
      multiple: true,
    },
    {
      label: "Fears",
      key: "fears",
      values: [
        "Failure",
        "Loss",
        "Isolation",
        "Heights",
        "Darkness",
        "Betrayal",
      ],
      multiple: true,
    },
    {
      label: "Strengths",
      key: "strengths",
      values: [
        "Empathy",
        "Courage",
        "Intelligence",
        "Creativity",
        "Leadership",
        "Resilience",
      ],
      multiple: true,
    },
    {
      label: "Flaws",
      key: "flaws",
      values: [
        "Stubborn",
        "Jealous",
        "Reckless",
        "Distrustful",
        "Proud",
        "Secretive",
      ],
      multiple: true,
    },
  ],
  Abilities: [
    {
      label: "Ability Categories",
      key: "abilityCategories",
      values: [
        "Magic",
        "Powers",
        "Combat",
        "Weapons",
        "Crafting",
        "Healing",
        "Technology",
        "Profession",
        "Other",
      ],
      multiple: true,
    },
  ],
  "RP Information": [
    {
      label: "Genres",
      key: "genres",
      values: [
        "Fantasy",
        "Romance",
        "Sci-Fi",
        "Modern",
        "Horror",
        "Mystery",
        "Adventure",
        "Slice of Life",
        "Historical",
        "Supernatural",
      ],
      multiple: true,
    },
    {
      label: "Available for RP",
      key: "availability",
      values: ["Yes", "Ask First", "No"],
    },
    {
      label: "Shipping",
      key: "shipping",
      values: ["Open", "Selective", "Closed"],
    },
    {
      label: "Preferred RP Types",
      key: "rpType",
      values: ["1×1", "Group", "Both"],
    },
    {
      label: "Content Note Tags",
      key: "contentTags",
      values: ["Violence", "Horror", "Grief", "Romance", "Trauma", "Conflict"],
      multiple: true,
    },
  ],
};
function guidedGroups(mode: string, character: Character) {
  const schema = decode(character.fields.__questionnaire);
  if (mode === "questionnaire" && schema) return questions(schema);

  if (mode === "dnd") return dndGroups;

  const groupNames =
    mode === "gallery"
      ? ["Identity", "Appearance", "Relationships"]
      : [
          "Identity",
          "Appearance",
          "Personality",
          "Background",
          "Abilities",
          "Relationships",
        ];
  return groupNames.map((name) => ({
    name,
    questions: [...(textFields[name] || []), ...(choices[name] || [])].filter(
      (q) =>
        !["writer", "universeName", "universeType", "faceclaim"].includes(
          q.key,
        ),
    ),
  }));
}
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
        return [
          {
            id: value.id,
            fields: {
              ...defaults,
              name: value.name,
              avatarUrl:
                typeof value.avatarUrl === "string" ? value.avatarUrl : "",
              bannerUrl:
                typeof value.bannerUrl === "string" ? value.bannerUrl : "",
              background:
                typeof value.biography === "string" ? value.biography : "",
            },
            sections: oldSections.filter((s): s is CustomSection =>
              Boolean(
                s &&
                typeof s.id === "string" &&
                typeof s.title === "string" &&
                typeof s.content === "string",
              ),
            ),
          },
        ];
      }
      if (
        !value.fields ||
        typeof value.fields !== "object" ||
        Array.isArray(value.fields)
      )
        return [];
      const fields: Record<string, FieldValue> = { ...defaults };
      for (const [key, field] of Object.entries(value.fields)) {
        if (typeof field === "string") fields[key] = field;
        else if (
          Array.isArray(field) &&
          field.every((v) => typeof v === "string")
        )
          fields[key] = field;
      }
      const sections = Array.isArray(value.sections)
        ? value.sections.filter((s): s is CustomSection =>
            Boolean(
              s &&
              typeof s.id === "string" &&
              typeof s.title === "string" &&
              typeof s.content === "string",
            ),
          )
        : [];
      return [{ id: value.id, fields, sections }];
    });
  } catch {
    return [];
  }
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
    if (
      typeof item.id !== "string" ||
      !item.fields ||
      typeof item.fields !== "object" ||
      Array.isArray(item.fields) ||
      !Array.isArray(item.sections)
    )
      return null;
    const fields: Record<string, FieldValue> = { ...defaults };
    for (const [key, field] of Object.entries(item.fields)) {
      if (typeof field === "string") fields[key] = field;
      else if (
        Array.isArray(field) &&
        field.every((v) => typeof v === "string")
      )
        fields[key] = field;
    }
    const sections: CustomSection[] = item.sections.filter(
      (s): s is CustomSection =>
        Boolean(
          s &&
          typeof s.id === "string" &&
          typeof s.title === "string" &&
          typeof s.content === "string",
        ),
    );
    return { id: item.id, fields, sections };
  } catch {
    return null;
  }
}

type StudioProps={userId:string;initialId?:string;initialShelf?:string;overview?:boolean}
export default function CharacterStudio({userId,...props}:StudioProps){return <><TemplateSyncStatus user={userId}/><StudioContent userId={userId} {...props}/></>}
function StudioContent({ userId,initialId,initialShelf="Characters",overview }:StudioProps) {
  const [legacyEditor, setLegacyEditor] = useState(false);
  const [shelf,setShelf]=useState(initialShelf);
  const libraryOnly=shelf==="Character Templates";
  const [chooseStarter, setChooseStarter] = useState(initialShelf==="Characters"&&initialId==="new");
  const [showCloud, setShowCloud] = useState(false);
  const [proxyStatus,setProxyStatus]=useState("")
  const [proxyId,setProxyId]=useState("")
  const [cloudStatus, setCloudStatus] = useState("Loading cloud characters…");
  const [characters, setCharacters] = useState<Character[]>(() =>
    readCharacters(userId),
  );
  const [draft, setDraft] = useState<Character | null>(null);
  const [savedDraft, setSavedDraft] = useState<Character | null>(() =>
    readDraft(userId),
  );
  const [draftStatus, setDraftStatus] = useState("");
  const [category, setCategory] = useState<SectionName>("Identity");
  const [selectedId, setSelectedId] = useState<string | null>(initialShelf==="Characters"&&initialId!=="new"?initialId??null:null);
  const [imageMode, setImageMode] = useState<"Portrait" | "Full Body">(
    "Portrait",
  );
  const [error, setError] = useState("");
  const [artworkBusy, setArtworkBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [query,filter]=useState('')
  const [kind,chooseKind]=useState('All')
  const [favoritesOnly,showFavorites]=useState(false)
  const [sorted,sort]=useState(false)
  const [syncing,setSyncing]=useState(false)
  const layout=(c:Character)=>getText(c,'__guidedStarter')||(hasCreativeDesign(c)?'canvas':'classic')
  const gallery=useGallery(userId,"characters")
  const [tag,chooseTag]=useState("")
  function labels(c:Character){
    return [...new Set([...getArray(c,"genres"),getText(c,"species"),...getArray(c,"traits"),getText(c,"dnd:Class")].map(v=>v.trim()).filter(Boolean))]
  }
  const results=recentFirst(characters).filter(c=>(!tag||labels(c).includes(tag))&&(!favoritesOnly||c.fields.__favorite==='1')&&(kind==='All'||layout(c)===kind)&&['name','species','universeName','dnd:Class'].some(k=>getText(c,k).toLowerCase().includes(query.trim().toLowerCase())))
  if(sorted)results.sort((a,b)=>getText(a,'name').localeCompare(getText(b,'name')))
  const selected = characters.find((c) => c.id === selectedId);

  useEffect(() => {
    let cancelled = false;
    async function loadCloud() {
      try {
        const records = await fetchCloudRecords(userId);
        if (cancelled) return;
        const local = readCharacters(userId);
        const pending = readPending(userId);
        const existing = new Set(local.map((c) => c.id));
        const missing = records.filter(
          (r) => !existing.has(r.character.id) && !pending[r.character.id],
        );
        for (const record of records) {
          if (
            !existing.has(record.character.id) &&
            !pending[record.character.id]
          )
            setRevision(userId, record.character.id, record.revision);
        }
        if (missing.length) {
          const merged = [...local, ...missing.map((r) => r.character)];
          localStorage.setItem(storageKey(userId), JSON.stringify(merged));
          setCharacters(merged);
        }
        const pendingCount = Object.keys(pending).length;
        setCloudStatus(
          pendingCount
            ? `${pendingCount} local change(s) need attention · local copies safe`
            : missing.length
              ? `Loaded ${missing.length} character(s) from cloud`
              : "Cloud connected",
        );
      } catch (e) {
        if (!cancelled)
          setCloudStatus(
            `Cloud unavailable · local copies safe (${e instanceof Error ? e.message : "unknown error"})`,
          );
      }
    }
    void loadCloud();
    return () => {
      cancelled = true;
    };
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
  }, [draft, userId]);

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
    setDraft((current) =>
      current
        ? { ...current, fields: { ...current.fields, [key]: value } }
        : null,
    );
  }
  function toggleField(key: string, value: string) {
    if (!draft) return;
    const existing = getArray(draft, key);
    updateField(
      key,
      existing.includes(value)
        ? existing.filter((v) => v !== value)
        : [...existing, value],
    );
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || artworkBusy) return;
    if(syncing){setError('Wait for the previous cloud save to finish.');return}
    if (!draft || !getText(draft, "name").trim()) {
      setCategory("Identity");
      setError("Please give your character a name before saving.");
      return;
    }
    if (getText(draft, "__guidedStarter") === "questionnaire") {
      const schema = decode(draft.fields.__questionnaire);
      if (!schema) {
        setError(
          "The questionnaire could not be read. Your original character is unchanged.",
        );
        return;
      }
      const required = missing(schema, draft.fields);
      if (required.length) {
        setError("Complete required fields: " + required.join(", "));
        return;
      }
    }
    if(!characters.some(c=>c.id===draft.id)&&!roomFor("character",characters.length)){setError(full("character"));return}
    setSaving(true);
    let updated = {
      ...draft,
      fields: { ...draft.fields, name: getText(draft, "name").trim() },
    };
    // Convert legacy embedded artwork only when this character is saved.
    // If an upload fails, leave the editor and its original data URLs intact.
    try {
      for (const [key, kind] of [
        ["avatarUrl", "portrait"],
        ["fullBodyUrl", "fullBody"],
        ["bannerUrl", "banner"],
      ] as const) {
        const old = getText(updated, key);
        if (!old.startsWith("data:image/")) continue;
        const response = await fetch(old);
        const blob = await response.blob();
        const mime =
          blob.type === "image/png" || blob.type === "image/webp"
            ? blob.type
            : "image/jpeg";
        const file = new File([blob], `${kind}.${mime.split("/")[1]}`, {
          type: mime,
        });
        const path = await uploadCharacterArtwork(updated.id, kind, file);
        updated = { ...updated, fields: { ...updated.fields, [key]: path } };
      }
    } catch (e) {
      setError(
        `Artwork migration failed; original artwork is safe. ${e instanceof Error ? e.message : "Try again."}`,
      );
      setSaving(false);
      return;
    }
    try {
      if(!persistCharacter(updated)){setError('Unable to save in this browser. Check local storage.');return}
      filter('');chooseKind('All');showFavorites(false)
      setSelectedId(updated.id);
      setDraft(null);
      localStorage.removeItem(draftKey(userId));
      setSavedDraft(null);
      setDraftStatus("");
      setError("");
    } catch {
      setError("Could not save. Browser storage may be full.");
    } finally {
      setSaving(false);
    }
  }
  function favoriteButton(c:Character,card=false){
    const starred=c.fields.__favorite==="1";
    const label="Favorite "+(getText(c,"name")||"Unnamed character");
    return <button type="button" className={card?"character-star":"character-favorite"}
      aria-label={label} title={starred?"Remove from favorites":"Add to favorites"}
      aria-pressed={starred} disabled={syncing}
      onClick={()=>{
        const fields={...c.fields};
        if(starred)delete fields.__favorite;
        else fields.__favorite="1";
        if(!persistCharacter({...c,fields},true))setCloudStatus("Could not save favorites. Check browser storage.");
      }}>{starred?"★":"☆"}{!card&&" Favorite"}</button>
  }
  function persistCharacter(character: Character, favoriteOnly=false, library=characters){
    if(!library.some(c=>c.id===character.id)&&!roomFor("character",library.length))return false
    const updated=favoriteOnly?character:stampEdit(character);
    // An older draft should never undo a library favorite or copy it to a new character.
    if(!favoriteOnly){
      const current=library.find(c=>c.id===character.id);
      if(current?.fields.__favorite==="1")updated.fields.__favorite="1";
      else delete updated.fields.__favorite;
    }
    const next = library.some((c) => c.id === updated.id)
      ? library.map((c) => (c.id === updated.id ? updated : c))
      : [...library, updated];
    try {
      localStorage.setItem(storageKey(userId), JSON.stringify(next));
      setPending(userId, updated.id, "save");
      setCharacters(next);
      setCloudStatus("Saving character to cloud…");
      const expectedRevision = readRevisions(userId)[updated.id] ?? 0;
      setSyncing(true);
      void uploadCloudCharacter(userId, updated, expectedRevision)
        .then(async (revision) => {
          setRevision(userId, updated.id, revision);
          setPending(userId, updated.id, null);
          const before=characters.find(c=>c.id===updated.id);
          if(favoriteOnly||!before){setCloudStatus("Character saved to cloud");return}
          setProxyStatus("")
          const proxyResult=syncProxy(userId,updated,before)
          setCloudStatus("Character saved. Checking Showcase…");
          try{
            const synced=await syncPublishedCharacter({
              before,after:updated,encode:compress,
              fields:[...Object.values(textFields).flat(),...Object.values(choices).flat()],
              project:c=>{
                const mode=getText(c,"__guidedStarter")
                if(!hasCreativeDesign(c)&&!mode){
                  const prefs=loadPreferences(c.id)
                  return {details:characterExcerpts(c,[],prefs.hidden,prefs.order),theme:{...prefs.theme,layout:prefs.layout}}
                }
                return {details:guidedChoices(c,guidedGroups(mode,c)),
                  theme:mode==="dnd"?sheetTheme(c):mode==="journal"?{font:getText(c,"__guidedTheme")}:canvasTheme(c)}
              }
            },showcase)
            setCloudStatus(synced?"Character saved · Showcase and linked inquiries updated":"Character saved to cloud")
          }catch(error){
            setCloudStatus("Character saved. Showcase was not updated. "+problem(error)+" Open Share to Showcase to review.")
          }
          setProxyStatus(await proxyResult)
        })
        .catch((e: unknown) =>
          setCloudStatus(
            `Saved locally; cloud needs attention: ${e instanceof Error ? e.message : "unknown error"}`,
          ),
        ).finally(()=>setSyncing(false));
      return true
    }catch{return false}
  }
  function remove(character: Character) {
    if (
      !window.confirm(
        `Delete ${getText(character, "name")}? This cannot be undone.`,
      )
    )
      return;
    const next = characters.filter((c) => c.id !== character.id);
    try {
      localStorage.setItem(storageKey(userId), JSON.stringify(next));
      setPending(userId, character.id, "delete");
      setCharacters(next);
      setCloudStatus("Removing character from cloud…");
      const expectedRevision = readRevisions(userId)[character.id] ?? 0;
      void deleteCloudCharacter(userId, character.id, expectedRevision)
        .then(() => {
          setPending(userId, character.id, null);
          setCloudStatus("Character removed from cloud");
        })
        .catch((e: unknown) =>
          setCloudStatus(
            `Removed locally; cloud deletion needs attention: ${e instanceof Error ? e.message : "unknown error"}`,
          ),
        );
      setSelectedId(null);
      setError("");
    } catch {
      setError("Unable to delete character from browser storage.");
    }
  }
  function updateSection(id: string, changes: Partial<CustomSection>) {
    setDraft((current) =>
      current
        ? {
            ...current,
            sections: current.sections.map((s) =>
              s.id === id ? { ...s, ...changes } : s,
            ),
          }
        : null,
    );
  }
  function moveSection(index: number, offset: number) {
    if (!draft) return;
    const target = index + offset;
    if (target < 0 || target >= draft.sections.length) return;
    const sections = [...draft.sections];
    [sections[index], sections[target]] = [sections[target], sections[index]];
    setDraft({ ...draft, sections });
  }
  async function uploadArtwork(
    file: File | undefined,
    key: "avatarUrl" | "fullBodyUrl" | "bannerUrl",
  ) {
    if (!file || !draft || artworkBusy || saving) return;
    setArtworkBusy(true);
    setError("");
    try {
      const kind =
        key === "avatarUrl"
          ? "portrait"
          : key === "fullBodyUrl"
            ? "fullBody"
            : "banner";
      const path = await uploadCharacterArtwork(draft.id, kind, file);
      // Save only a private storage path, never an expiring signed URL.
      updateField(key, path);
      setDraftStatus(
        "Artwork uploaded privately · save your character to keep the change",
      );
    } catch (e) {
      setError(
        `Artwork upload failed. Existing artwork was not changed. ${e instanceof Error ? e.message : "Try again."}`,
      );
    } finally {
      setArtworkBusy(false);
    }
  }

  const imageUrl = draft
    ? getText(draft, imageMode === "Portrait" ? "avatarUrl" : "fullBodyUrl")
    : "";
  const previewBanner = useArtworkUrl(draft ? getText(draft, "bannerUrl") : "");

  if (
    draft &&
    ["journal", "biography", "gallery", "dnd", "questionnaire"].includes(
      getText(draft, "__guidedStarter"),
    )
  ) {
    const mode = getText(draft, "__guidedStarter");
    const groups = guidedGroups(mode, draft);
    return (
      <form className="alter-creator" onSubmit={save}>
        <div className="alter-creator-top">
          <div>
            <span className="alter-eyebrow">ALTER / CHARACTER STUDIO</span>
            <h2>
              {mode === "questionnaire"
                ? decode(draft.fields.__questionnaire)?.name
                : mode === "dnd"
                  ? "D&D 5e"
                  : mode[0].toUpperCase() + mode.slice(1)}{" "}
              builder
            </h2>
          </div>
          <div className="alter-creator-actions">
            <button type="button" onClick={closeEditor}>
              Back to Library
            </button>
            <button type="button" onClick={discardDraft}>
              Discard Draft
            </button>
            <button
              type="submit"
              className="alter-primary"
              disabled={saving || artworkBusy}
            >
              Save Character
            </button>
          </div>
        </div>
        {error && <p role="alert">{error}</p>}
        {draftStatus && <p role="status">{draftStatus}</p>}
        <GuidedCharacter
          key={draft.id}
          draft={draft}
          groups={groups}
          update={updateField}
          upload={uploadArtwork}
          busy={artworkBusy || saving}
          openCanvas={(blank) => {
            if (
              blank &&
              !window.confirm(
                "Start with a blank layout? Your answers will be retained.",
              )
            )
              return;
            setDraft((current) => {
              if (!current) return null;
              const next = blank ? createStarter(current, "canvas") : current;
              return {
                ...next,
                fields: { ...next.fields, __guidedStarter: "" },
              };
            });
          }}
        />
      </form>
    );
  }

  if (draft && (!legacyEditor || hasCreativeDesign(draft)))
    return (
      <form className="alter-creator" onSubmit={save}>
        <div className="alter-creator-top">
          <div>
            <span className="alter-eyebrow">ALTER / CREATIVE STUDIO</span>
            <h2>Character canvas</h2>
            <input
              className="alter-input"
              aria-label="Character name"
              placeholder="Character name"
              value={getText(draft, "name")}
              onChange={(e) => updateField("name", e.target.value)}
            />
          </div>
          <div className="alter-creator-actions">
            <button type="button" onClick={closeEditor}>
              Back to Library
            </button>
            {!hasCreativeDesign(draft) && (
              <button type="button" onClick={() => setLegacyEditor(true)}>
                Classic editor
              </button>
            )}
            <button type="button" onClick={discardDraft}>
              Discard Draft
            </button>
            <button
              type="submit"
              className="alter-primary"
              disabled={saving || artworkBusy}
            >
              {saving ? "Saving…" : "Save Character"}
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className="alter-error">
            {error}
          </p>
        )}
        {draftStatus && <p role="status">{draftStatus}</p>}
        <CreativeEditor
          key={draft.id}
          draft={draft}
          fields={[
            ...Object.values(textFields).flat(),
            ...Object.values(choices).flat(),
          ]}
          change={setDraft}
          upload={uploadArtwork}
          busy={artworkBusy}
        />
      </form>
    );

  if (draft)
    return (
      <form className="alter-creator" onSubmit={save}>
        <div className="alter-creator-top">
          <div>
            <span className="alter-eyebrow">ALTER / CHARACTER STUDIO</span>
            <h2>
              {characters.some((c) => c.id === draft.id)
                ? "Edit Character"
                : "Create Character"}
            </h2>
          </div>
          <div className="alter-creator-actions">
            <button type="button" onClick={closeEditor}>
              Back to Library
            </button>
            <button type="button" onClick={() => setLegacyEditor(false)}>
              Creative canvas
            </button>
            <button type="button" onClick={discardDraft}>
              Discard Draft
            </button>
            <button
              className="alter-primary"
              type="submit"
              disabled={saving || artworkBusy}
            >
              {saving
                ? "Saving…"
                : artworkBusy
                  ? "Uploading artwork…"
                  : "Save Character"}
            </button>
          </div>
        </div>
        {error && (
          <p className="alter-error" role="alert">
            {error}
          </p>
        )}
        {draftStatus && (
          <p className="alter-draft-status" role="status">
            {draftStatus}
          </p>
        )}
        <div className="alter-creator-layout">
          <nav
            className="alter-creator-nav"
            aria-label="Character creation categories"
          >
            <span className="alter-eyebrow">CUSTOMIZE</span>
            {categories.map((item, index) => (
              <button
                type="button"
                key={item}
                className={
                  category === item ? "alter-category active" : "alter-category"
                }
                onClick={() => setCategory(item)}
              >
                <span>{String(index + 1).padStart(2, "0")}</span>
                {item}
              </button>
            ))}
          </nav>
          <div className="alter-creator-main">
            <div
              className="alter-preview"
              style={
                previewBanner
                  ? {
                      backgroundImage: `linear-gradient(180deg, rgba(15,12,27,.3), rgba(15,12,27,.85)), url(${JSON.stringify(previewBanner)})`,
                    }
                  : undefined
              }
            >
              <div className="alter-preview-switch">
                <button
                  type="button"
                  className={imageMode === "Portrait" ? "active" : ""}
                  onClick={() => setImageMode("Portrait")}
                >
                  Portrait
                </button>
                <button
                  type="button"
                  className={imageMode === "Full Body" ? "active" : ""}
                  onClick={() => setImageMode("Full Body")}
                >
                  Full Body
                </button>
              </div>
              {imageUrl ? (
                <ArtworkImage
                  source={imageUrl}
                  alt="Character artwork preview"
                />
              ) : (
                <div className="alter-preview-empty">
                  <span>✦</span>
                  <strong>YOUR CHARACTER</strong>
                  <small>
                    Upload artwork or add an image URL under Appearance
                  </small>
                </div>
              )}
              <div className="alter-preview-name">
                {getText(draft, "name") || "Unnamed Character"}
              </div>
            </div>
            <section className="alter-fields">
              <div className="alter-fields-heading">
                <span className="alter-eyebrow">CUSTOMIZATION</span>
                <h3>{category}</h3>
              </div>
              {(choices[category] || []).map((group) => (
                <div className="alter-field-group" key={group.key}>
                  <label>{group.label}</label>
                  <div className="alter-choice-list">
                    {group.values.map((value) => {
                      const active = group.multiple
                        ? getArray(draft, group.key).includes(value)
                        : getText(draft, group.key) === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          className={
                            active ? "alter-choice active" : "alter-choice"
                          }
                          aria-pressed={active}
                          onClick={() =>
                            group.multiple
                              ? toggleField(group.key, value)
                              : updateField(group.key, value)
                          }
                        >
                          {value}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    className="alter-input"
                    aria-label={`Custom ${group.label}`}
                    placeholder={
                      group.multiple
                        ? `Add custom ${group.label.toLowerCase()} (press Enter)`
                        : `Or enter custom ${group.label.toLowerCase()}`
                    }
                    defaultValue={group.multiple ? "" : undefined}
                    value={
                      group.multiple
                        ? undefined
                        : group.values.includes(getText(draft, group.key))
                          ? ""
                          : getText(draft, group.key)
                    }
                    onChange={(event) => {
                      if (!group.multiple)
                        updateField(group.key, event.target.value);
                    }}
                    onKeyDown={(event) => {
                      if (group.multiple && event.key === "Enter") {
                        event.preventDefault();
                        const input = event.currentTarget;
                        const value = input.value.trim();
                        if (
                          value &&
                          !getArray(draft, group.key).includes(value)
                        )
                          toggleField(group.key, value);
                        input.value = "";
                      }
                    }}
                  />
                  {group.multiple &&
                    getArray(draft, group.key)
                      .filter((v) => !group.values.includes(v))
                      .map((v) => (
                        <button
                          className="alter-custom-tag"
                          type="button"
                          key={v}
                          onClick={() => toggleField(group.key, v)}
                        >
                          {v} ×
                        </button>
                      ))}
                </div>
              ))}
              {category === "Appearance" && (
                <div className="alter-upload-grid">
                  {(
                    [
                      ["Portrait", "avatarUrl"],
                      ["Full-body artwork", "fullBodyUrl"],
                      ["Profile banner", "bannerUrl"],
                    ] as const
                  ).map(([label, key]) => (
                    <div className="alter-upload-card" key={key}>
                      <span className="alter-upload-title">{label}</span>
                      <label
                        className="alter-upload-button"
                        htmlFor={`alter-upload-${key}`}
                      >
                        <span aria-hidden="true" className="alter-upload-icon">
                          ＋
                        </span>
                        <span>
                          {getText(draft, key)
                            ? "Change Image"
                            : "Upload Image"}
                        </span>
                        <input
                          id={`alter-upload-${key}`}
                          className="alter-upload-input"
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={(event) => {
                            void uploadArtwork(
                              event.currentTarget.files?.[0],
                              key,
                            );
                            event.currentTarget.value = "";
                          }}
                        />
                      </label>
                      {getText(draft, key) && (
                        <>
                          <span className="alter-upload-status">
                            Image selected
                          </span>
                          <button
                            className="alter-upload-remove"
                            type="button"
                            onClick={() => updateField(key, "")}
                          >
                            Remove image
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                  <p className="alter-upload-note">
                    Uploads are stored privately in Supabase. Existing embedded
                    images migrate when you save their character. Keep a copy of
                    your originals.
                  </p>
                </div>
              )}
              {(textFields[category] || []).map((field) => (
                <div className="alter-field-group" key={field.key}>
                  <label htmlFor={`alter-${field.key}`}>
                    {field.label}
                    {field.key === "name" ? " *" : ""}
                  </label>
                  {field.multiline ? (
                    <textarea
                      className="alter-input"
                      id={`alter-${field.key}`}
                      rows={5}
                      value={getText(draft, field.key)}
                      placeholder={field.placeholder}
                      onChange={(event) =>
                        updateField(field.key, event.target.value)
                      }
                    />
                  ) : (
                    <input
                      className="alter-input"
                      id={`alter-${field.key}`}
                      value={getText(draft, field.key)}
                      placeholder={field.placeholder}
                      onChange={(event) =>
                        updateField(field.key, event.target.value)
                      }
                    />
                  )}
                </div>
              ))}
              {category === "Custom Sections" && (
                <>
                  <button
                    type="button"
                    className="alter-choice"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        sections: [
                          ...draft.sections,
                          {
                            id: crypto.randomUUID(),
                            title: "New Section",
                            content: "",
                          },
                        ],
                      })
                    }
                  >
                    + Add Custom Section
                  </button>
                  {draft.sections.map((section, index) => (
                    <div className="alter-custom-section" key={section.id}>
                      <input
                        className="alter-input"
                        aria-label="Section title"
                        value={section.title}
                        onChange={(event) =>
                          updateSection(section.id, {
                            title: event.target.value,
                          })
                        }
                      />
                      <textarea
                        className="alter-input"
                        aria-label="Section content"
                        rows={4}
                        value={section.content}
                        onChange={(event) =>
                          updateSection(section.id, {
                            content: event.target.value,
                          })
                        }
                      />
                      <div className="alter-creator-actions">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => moveSection(index, -1)}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={index === draft.sections.length - 1}
                          onClick={() => moveSection(index, 1)}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              sections: draft.sections.filter(
                                (s) => s.id !== section.id,
                              ),
                            })
                          }
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </section>
          </div>
          <aside className="alter-summary">
            <span className="alter-eyebrow">CHARACTER PROFILE</span>
            <h3>{getText(draft, "name") || "Unnamed"}</h3>
            <p>{getText(draft, "species") || "Species not specified"}</p>
            <div className="alter-summary-line">
              <span>Pronouns</span>
              <strong>{getText(draft, "pronouns") || "—"}</strong>
            </div>
            <div className="alter-summary-line">
              <span>Universe</span>
              <strong>
                {getText(draft, "universeName") ||
                  getText(draft, "universeType")}
              </strong>
            </div>
            <div className="alter-summary-line">
              <span>Writer</span>
              <strong>{getText(draft, "writer") || "—"}</strong>
            </div>
            <div className="alter-summary-line">
              <span>Available for RP</span>
              <strong>{getText(draft, "availability")}</strong>
            </div>
            <div className="alter-summary-line">
              <span>Shipping</span>
              <strong>{getText(draft, "shipping")}</strong>
            </div>
            <div className="alter-summary-line">
              <span>RP Type</span>
              <strong>{getText(draft, "rpType")}</strong>
            </div>
            <div className="alter-summary-block">
              <span>Genres</span>
              <p>{displayValue(draft.fields.genres) || "Not selected"}</p>
            </div>
            <div className="alter-summary-block">
              <span>Traits</span>
              <p>{displayValue(draft.fields.traits) || "Not selected"}</p>
            </div>
            <p className="alter-summary-hint">
              Changes update this preview immediately. Only the name is required
              to save.
            </p>
          </aside>
        </div>
      </form>
    );

  if (
    selected &&
    (hasCreativeDesign(selected) || getText(selected, "__guidedStarter") === "dnd" ||
      getText(selected, "__guidedStarter") === "questionnaire")
  )
    return (
      <div className="alter-studio">
        <div className="alter-profile-toolbar">
          <button type="button" onClick={() => setSelectedId(null)}>
            ← Character Library
          </button>
          <div className="alter-profile-toolbar-actions">
            <Publish canvas={["journal","biography","gallery","dnd","questionnaire"].includes(getText(selected,"__guidedStarter"))?undefined:{character:selected,fields:[...Object.values(textFields).flat(),...Object.values(choices).flat()]}} theme={getText(selected,"__guidedStarter")==="dnd"?sheetTheme(selected):getText(selected,"__guidedStarter")==="journal"?{font:getText(selected,"__guidedTheme")}:canvasTheme(selected)} artwork={characterArt(selected)} key={"post"+selected.id} source={selected.id} kind="character" title={getText(selected,"name")} mode={getText(selected,"__guidedStarter")} choices={guidedChoices(selected,guidedGroups(getText(selected,"__guidedStarter"),selected))}/>
            {favoriteButton(selected)}
            <ProfileTools key={selected.id} character={selected} characters={characters} navigate={setSelectedId} busy={syncing} onSave={c=>savedDraft?.id!==c.id&&persistCharacter(c)}/>
            <button
              type="button"
              onClick={() => {
                if (
                  savedDraft &&
                  savedDraft.id !== selected.id &&
                  !window.confirm("Replace your unfinished draft?")
                )
                  return;
                setLegacyEditor(false);
                setDraft(structuredClone(selected));
                setCategory("Identity");
                setDraftStatus("");
              }}
            >
              Edit Character
            </button>
            <button className="profile-delete" type="button" onClick={() => remove(selected)}>
              Delete
            </button>
          </div>
        </div>
        <p className="alter-cloud-sync-status" role="status">
          {cloudStatus} {proxyStatus}
        </p>
        {["journal", "biography", "gallery", "dnd", "questionnaire"].includes(
          getText(selected, "__guidedStarter"),
        ) ? (
          <GuidedProfile
            draft={selected}
            groups={guidedGroups(
              getText(selected, "__guidedStarter"),
              selected,
            )}
          />
        ) : (
          <CreativeProfile
            character={selected}
            fields={[
              ...Object.values(textFields).flat(),
              ...Object.values(choices).flat(),
            ]}
          />
        )}
      </div>
    );
  if (selected)
    return (
      <ProfilePage
        syncStatus={[cloudStatus,proxyStatus].filter(Boolean).join(" ")}
        favorite={favoriteButton(selected)}
        userId={userId}
        character={selected}
        onBack={() => setSelectedId(null)}
        onEdit={() => {
          if (
            savedDraft &&
            savedDraft.id !== selected.id &&
            !window.confirm(
              "You have another unfinished draft. Replace it with this character edit?",
            )
          )
            return;
          setDraft(structuredClone(selected));
          setCategory("Identity");
          setDraftStatus("");
        }}
        onDelete={() => remove(selected)}
      />
    );

  const navigation=(overview||initialShelf.includes("Templates"))&&<nav className="studio-shelves" aria-label="Studio">
    {Object.entries({"Community Templates":["Character Templates","World Templates","Roleplay Templates"]}).map(([group,links])=>
      <div key={group}>{links.map(label=><button key={label} type="button" aria-current={label===shelf?"page":undefined} onClick={()=>setShelf(label)}>{label}</button>)}</div>)}
  </nav>;
  if(shelf==="Roleplays"||shelf==="Roleplay Templates")return <div className="alter-studio">{navigation}<Roleplays key={shelf} mode={shelf==="Roleplays"?"studio":"templates"}/></div>
  if(shelf!=="Characters")return <div className="alter-studio">{navigation}
    {shelf!=="Worlds"&&<StudioHeader title={shelf} />}
    {libraryOnly&&<CommunityCopies kind="character" start={c=>{
      if(!roomFor("character",characters.length)){window.alert(full("character"));return}
      if(savedDraft&&!window.confirm("Replace your unfinished character draft?"))return
      setShelf("Characters");setLegacyEditor(false);setChooseStarter(false)
      setDraft({...c,fields:{...defaults,...c.fields}});setCategory("Identity")
      setImageMode("Portrait");setDraftStatus("");setError("")
    }}/>}
    {libraryOnly?(
            <QuestionnaireLibrary
              libraryOnly={libraryOnly}
              sources={characters.filter(c=>layout(c)==="canvas")}
              fields={[...Object.values(textFields).flat(),...Object.values(choices).flat()]}
              startLayout={c=>{
                if(!roomFor("character",characters.length)){window.alert(full("character"));return}
                if(libraryOnly&&savedDraft&&!window.confirm("Replace your unfinished draft?"))return;
                setShelf("Characters");setLegacyEditor(false);
                setDraft({...c,fields:{...defaults,...c.fields}});
                setChooseStarter(false);
                setCategory("Identity");
                setImageMode("Portrait");
                setDraftStatus("");
                setError("");
              }}
              userId={userId}
              saved={characters
                .map((c) => getText(c, "__questionnaire"))
                .filter(Boolean)}
              start={(template) => {
                if(!roomFor("character",characters.length)){window.alert(full("character"));return}
                if(libraryOnly&&savedDraft&&!window.confirm("Replace your unfinished draft?"))return;
                setShelf("Characters");setLegacyEditor(false);
                setDraft({
                  ...makeCharacter(),
                  fields: {
                    ...defaults,
                    __guidedStarter: "questionnaire",
                    __questionnaire: JSON.stringify(template),
                  },
                });
                setChooseStarter(false);
                setCategory("Identity");
                setDraftStatus("");
                setError("");
              }}
            />
    ):<WorldLibrary initialId={initialShelf==="Worlds"?initialId:undefined} key={shelf} user={userId} templates={shelf==="World Templates"} characters={characters.map(c=>({id:c.id,portrait:portrait(c.fields),name:getText(c,"name")||"Unnamed character"}))} openCharacter={id=>{setShelf("Characters");setSelectedId(id)}}/>}
  </div>;
  const available=roomFor("character",characters.length)
  function editCard(c:Character){
    if(savedDraft&&savedDraft.id!==c.id&&!window.confirm("Replace your unfinished draft with this edit?"))return
    setLegacyEditor(false)
    setDraft(structuredClone(savedDraft?.id===c.id?savedDraft:c))
    setCategory("Identity");setDraftStatus("");setError("")
  }
  function duplicate(c:Character){
    if(syncing||!available)return
    const latest=readCharacters(userId)
    const source=latest.find(x=>x.id===c.id)
    if(!source||!roomFor("character",latest.length))return window.alert("Refresh your library before copying.")
    const copy=structuredClone(source)
    copy.id=crypto.randomUUID()
    copy.fields.name=(getText(c,"name")||"Unnamed").slice(0,72)+" (copy)"
    if(!persistCharacter(copy,false,latest))window.alert("Could not save your copy.")
    else {filter("");chooseKind("All");chooseTag("");showFavorites(false)}
  }
  return (
    <div className="alter-studio ga-page">{navigation}
      <GalleryHead disabled={!available} create={()=>setChooseStarter(true)} tools={<>
          <p role="status">{cloudStatus} {proxyStatus}</p>
          <button
            type="button"
            className="alter-load-button"
            onClick={() => setShowCloud(true)}
          >
            Cloud backup
          </button>
          <RootImport user={userId} defaults={defaults} local={()=>readCharacters(userId)} pending={()=>readPending(userId)} commit={(character,revision)=>{
            const next=[...readCharacters(userId).filter(c=>c.id!==character.id),character];
            setRevision(userId,character.id,revision);
            localStorage.setItem(storageKey(userId),JSON.stringify(next));
            setCharacters(next);
          }}/>

      <LibraryFiles kind="character" items={characters} user={userId} save={entry=>{
        if(!("fields" in entry)||syncing)return false
        const latest=readCharacters(userId)
        if(latest.length!==characters.length||!characters.every(c=>latest.some(l=>l.id===c.id)))return false
        return persistCharacter({...entry,fields:{...defaults,...entry.fields}},false,latest)
      }}/>
      {readRootCharacters&&characters.length>0&&<details style={{marginBlock:16}}>
        <summary style={{cursor:"pointer"}}>Sync a Root proxy</summary>
        <p>Studio saves here update linked proxies automatically. To retry or apply edits made on the web, select a character. This replaces the linked Root name and supported portrait with the latest cloud copy.</p>
        <select aria-label="Studio character for Root sync" value={proxyId} disabled={syncing} onChange={e=>setProxyId(e.target.value)}>
        <option value="">Select a character</option>
        {characters.map(c=><option key={c.id} value={c.id}>{getText(c,"name")}</option>)}
        </select>{" "}
        <button type="button" disabled={!proxyId||syncing} onClick={async()=>{
          if(readPending(userId)[proxyId]){setProxyStatus("Finish cloud sync before updating Root.");return}
          setSyncing(true);setProxyStatus("Checking Root proxy…")
          try{
            const cloud=(await fetchCloudRecords(userId)).find(r=>r.character.id===proxyId)
            setProxyStatus(cloud?await syncProxy(userId,cloud.character):"No saved cloud character found.")
          }catch{setProxyStatus("Could not load the cloud character. Try again.")}
          finally{setSyncing(false)}
        }}>Update linked proxy</button>
      </details>}
      </>}/>
      {/(fail|error|unable|paused|could not|offline|conflict|attention|not updated)/i.test(cloudStatus+proxyStatus)&&<p role="alert">{cloudStatus} {proxyStatus}</p>}
      {chooseStarter && (
        <div
          className="alter-cloud-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setChooseStarter(false);
          }}
        >
          <section
            className="alter-cloud-dialog ce-starter-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Choose a starting layout"
          >
            <div className="alter-cloud-dialog-head">
              <div>
                <h3>{libraryOnly?"Saved templates":"Choose a starting point"}</h3>
                {!libraryOnly&&<p>Every layout is fully editable.</p>}
              </div>
              <button
                type="button"
                onClick={() => setChooseStarter(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            {!libraryOnly&&<div className="ce-starter-grid">
              {[
                ...starterChoices.filter((t) => t.id !== "gallery"),
                {
                  id: "dnd",
                  name: "D&D 5e",
                  description: "A tabletop character sheet.",
                },
              ].map((t) => (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => {
              if (
                savedDraft &&
                !window.confirm(
                  "Start a new character? Your unfinished draft will be replaced.",
                )
              )
                return;
                    setLegacyEditor(false);
                    setDraft(
                      createStarter(
                        {
                          ...makeCharacter(),
                          fields: {
                            ...defaults,
                            __guidedStarter: t.id === "canvas" ? "" : t.id,
                          },
                        },
                        t.id === "dnd" ? "biography" : t.id,
                      ),
                    );
                    setChooseStarter(false);
                    setCategory("Identity");
                    setImageMode("Portrait");
                    setDraftStatus("");
                    setError("");
                  }}
                >
                  <strong>{t.name}</strong>
                  <span>{t.description}</span>
                </button>
              ))}
            </div>}
            <button type="button" className="studio-browse" onClick={()=>{setChooseStarter(false);setShelf("Character Templates")}}>Browse character templates →</button>
          </section>
        </div>
      )}
      {showCloud && (
        <div
          className="alter-cloud-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowCloud(false);
          }}
        >
          <section
            className="alter-cloud-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Load characters"
          >
            <div className="alter-cloud-dialog-head">
              <div>
                <h3>Load Characters</h3>
                <p>
                  Restore characters from your private cloud backup, or save a
                  backup of your local library.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowCloud(false)}
              >
                ✕
              </button>
            </div>
            <CloudBackup userId={userId} />
          </section>
        </div>
      )}
      {savedDraft && (
        <div className="alter-draft-banner">
          <div>
            <strong>Unfinished character draft</strong>
            <p>
              {getText(savedDraft, "name") || "Unnamed Character"} — continue
              where you left off.
            </p>
          </div>
          <div className="alter-creator-actions">
            <button
              type="button"
              className="alter-primary"
              onClick={() => {
                setDraft(structuredClone(savedDraft));
                setCategory("Identity");
                setDraftStatus("Draft restored");
                setError("");
              }}
            >
              Continue editing
            </button>
            <button type="button" onClick={discardDraft}>
              Discard Draft
            </button>
          </div>
        </div>
      )}
      <div className="ga-bar">
       <input type="search" aria-label="Search characters" placeholder="Search characters…" value={query} onChange={e=>filter(e.target.value)}/>
       <button aria-pressed={!favoritesOnly} onClick={()=>{filter("");chooseKind("All");chooseTag("");showFavorites(false)}}>All</button>
       <button aria-pressed={favoritesOnly} onClick={()=>showFavorites(!favoritesOnly)}><Mark name="star"/>Favorites</button>
       <button onClick={()=>sort(!sorted)}><Mark name="clock"/>{sorted?"Name A–Z":"Recently edited"}</button>
       <select aria-label="Tags" value={tag} onChange={e=>chooseTag(e.target.value)}><option value="">Tags</option>{Array.from(new Set(characters.flatMap(labels))).sort().map(t=><option key={t}>{t}</option>)}</select>
       <select aria-label="Filter by layout" value={kind} onChange={e=>chooseKind(e.target.value)}>{Array.from(new Set(["All",...characters.map(layout),kind])).map(k=><option key={k} value={k}>{k==="All"?"Layouts":k==="dnd"?"D&D 5e":k}</option>)}</select>
       {gallery.views}
      </div>
      {!results.length&&characters.length>0&&<p role="status">No matches. Select All to clear filters.</p>}
      <div className="ga-grid" data-list={gallery.list}>
       {results.map(c=>{
         const src=portrait(c.fields)
         return <Card key={c.id} name={getText(c,"name")||"Unnamed"}
          art={src&&<ArtworkImage source={src} alt=""/>}
          summary={getText(c,"personalityOverview")||getText(c,"background")||getText(c,"universeName")||"No description yet"}
          chips={galleryTags(c.fields)} open={()=>setSelectedId(c.id)} star={favoriteButton(c,true)}
          edit={()=>editCard(c)} duplicate={()=>duplicate(c)} disabled={syncing||!available} remove={()=>remove(c)}/>
       })}
       {available&&<button className="ga-new" onClick={()=>setChooseStarter(true)}><span>＋</span><strong>Create New Character</strong><small>Bring a new idea to life.</small></button>}
      </div>
    </div>
  );
}
