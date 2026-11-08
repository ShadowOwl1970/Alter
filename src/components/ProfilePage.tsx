import { useState } from "react";
import type { CSSProperties } from "react";
import "./ProfilePage.css";
import { ArtworkImage, useArtworkUrl } from "./CloudArtwork";

type FieldValue = string | string[];
type Character = { id: string; fields: Record<string, FieldValue>; sections: { id: string; title: string; content: string }[] };
type Layout = "classic" | "immersive" | "compact";
type Section = { id: string; label: string; items: { label: string; value: string }[] };
type Theme = { preset: string; background: string; surface: string; text: string; accent: string; font: string; backgroundStyle: string; backgroundImage: string; opacity: number; corners: string };
type Preferences = { layout: Layout; order: string[]; hidden: string[]; theme: Theme };
const themePresets: Record<string, Theme> = {
  "Alter Night": { preset: "Alter Night", background: "#10101b", surface: "#191827", text: "#f3f0fa", accent: "#ad6aff", font: "system", backgroundStyle: "solid", backgroundImage: "", opacity: 100, corners: "rounded" },
  "Moonlit": { preset: "Moonlit", background: "#0e1b2b", surface: "#172b40", text: "#edf7ff", accent: "#58d5f5", font: "serif", backgroundStyle: "gradient", backgroundImage: "", opacity: 95, corners: "rounded" },
  "Rosewood": { preset: "Rosewood", background: "#24131e", surface: "#38202e", text: "#fff1f5", accent: "#f28cb6", font: "serif", backgroundStyle: "gradient", backgroundImage: "", opacity: 95, corners: "soft" },
  "Forest": { preset: "Forest", background: "#10221d", surface: "#1c352b", text: "#ecfff2", accent: "#9be0a8", font: "system", backgroundStyle: "solid", backgroundImage: "", opacity: 100, corners: "rounded" },
};
const defaultTheme = themePresets["Alter Night"];
const SAVED_THEMES_KEY = "alter-saved-profile-themes-v1";
type SavedTheme = { id: string; name: string; theme: Theme };
function loadSavedThemes(): SavedTheme[] {
  try {
    const raw = localStorage.getItem(SAVED_THEMES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item): SavedTheme[] => {
      if (!item || typeof item !== "object") return [];
      const value = item as Record<string, unknown>;
      if (typeof value.id !== "string" || typeof value.name !== "string" || !value.name.trim() || !value.theme || typeof value.theme !== "object") return [];
      return [{ id: value.id, name: value.name, theme: readTheme(value.theme) }];
    });
  } catch { return []; }
}

const validHex = (value: unknown, fallback: string) => typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
function readTheme(value: unknown): Theme {
  if (!value || typeof value !== "object") return { ...defaultTheme };
  const t = value as Record<string, unknown>;
  return { preset: typeof t.preset === "string" ? t.preset : "Custom", background: validHex(t.background, defaultTheme.background), surface: validHex(t.surface, defaultTheme.surface), text: validHex(t.text, defaultTheme.text), accent: validHex(t.accent, defaultTheme.accent), font: ["system", "serif", "mono"].includes(String(t.font)) ? String(t.font) : "system", backgroundStyle: ["solid", "gradient", "image"].includes(String(t.backgroundStyle)) ? String(t.backgroundStyle) : "solid", backgroundImage: typeof t.backgroundImage === "string" ? t.backgroundImage : "", opacity: typeof t.opacity === "number" && Number.isFinite(t.opacity) ? Math.max(50, Math.min(100, t.opacity)) : 100, corners: ["rounded", "soft", "square"].includes(String(t.corners)) ? String(t.corners) : "rounded" };
}

const defaultOrder = ["Identity", "Appearance", "Personality", "Background", "Abilities", "Relationships", "RP Information"];
const fieldLabels: Record<string, string> = {
  name: "Name", nicknames: "Nicknames", age: "Age", pronouns: "Pronouns", species: "Species", universeType: "Universe Type", universeName: "Universe / Fandom", writer: "Writer",
  height: "Height", build: "Build", hair: "Hair", eyes: "Eyes", features: "Distinguishing Features", faceclaim: "Faceclaim / Reference", artCredit: "Artwork Credit",
  personalityOverview: "Personality Overview", traits: "Traits", likes: "Likes", dislikes: "Dislikes", fears: "Fears", strengths: "Strengths", flaws: "Flaws",
  background: "History", abilityCategories: "Ability Categories", abilities: "Abilities", romantic: "Romantic", friends: "Friends", family: "Family", rivals: "Rivals / Enemies",
  genres: "Genres", availability: "Available for RP", shipping: "Shipping", rpType: "Preferred RP Types", contentTags: "Content Tags", contentNotes: "Content Notes",
};
const fieldsBySection: Record<string, string[]> = {
  Identity: ["nicknames", "age", "pronouns", "species", "universeType", "universeName", "writer"],
  Appearance: ["height", "build", "hair", "eyes", "features", "faceclaim", "artCredit"],
  Personality: ["personalityOverview", "traits", "likes", "dislikes", "fears", "strengths", "flaws"],
  Background: ["background"], Abilities: ["abilityCategories", "abilities"], Relationships: ["romantic", "friends", "family", "rivals"],
  "RP Information": ["genres", "availability", "shipping", "rpType", "contentTags", "contentNotes"],
};
function textValue(value: FieldValue | undefined): string { return Array.isArray(value) ? value.join(", ") : value || ""; }
function loadPreferences(id: string): Preferences {
  try {
    const raw = localStorage.getItem(`alter-profile-view-v1:${id}`);
    if (!raw) throw new Error("No preferences");
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") throw new Error("Invalid preferences");
    const record = value as Record<string, unknown>;
    const layout: Layout = record.layout === "immersive" || record.layout === "compact" ? record.layout : "classic";
    return { layout, order: Array.isArray(record.order) ? record.order.filter((x): x is string => typeof x === "string") : [], hidden: Array.isArray(record.hidden) ? record.hidden.filter((x): x is string => typeof x === "string") : [], theme: readTheme(record.theme) };
  } catch { return { layout: "classic", order: [], hidden: [], theme: { ...defaultTheme } }; }
}
export default function ProfilePage({ character, onBack, onEdit, onDelete }: { character: Character; onBack: () => void; onEdit: () => void; onDelete: () => void }) {
  const [preferences, setPreferences] = useState<Preferences>(() => loadPreferences(character.id));
  const [customizing, setCustomizing] = useState(false);
  const [message, setMessage] = useState("");
  const [savedThemes, setSavedThemes] = useState<SavedTheme[]>(loadSavedThemes);
  const [themeName, setThemeName] = useState("");
  const sections: Section[] = [
    ...defaultOrder.map((id) => ({ id, label: id, items: fieldsBySection[id].map((key) => ({ label: fieldLabels[key], value: textValue(character.fields[key]) })).filter((item) => item.value.trim()) })),
    ...character.sections.map((section) => ({ id: `custom:${section.id}`, label: section.title || "Custom Section", items: section.content.trim() ? [{ label: "", value: section.content }] : [] })),
  ];
  const orderedIds = [...new Set([...preferences.order, ...sections.map((section) => section.id)])].filter((id) => sections.some((section) => section.id === id));
  const orderedSections = orderedIds.map((id) => sections.find((section) => section.id === id)!).filter((section) => section.items.length && !preferences.hidden.includes(section.id));
  function change(next: Preferences) {
    try { localStorage.setItem(`alter-profile-view-v1:${character.id}`, JSON.stringify(next)); setPreferences(next); setMessage("Profile layout saved on this device"); }
    catch { setMessage("Unable to save profile layout. Browser storage may be full."); }
  }
  function updateTheme(changes: Partial<Theme>) { change({ ...preferences, theme: { ...preferences.theme, ...changes, preset: "Custom" } }); }
  function choosePreset(name: string) { change({ ...preferences, theme: { ...themePresets[name] } }); }
  function resetTheme() { change({ ...preferences, theme: { ...defaultTheme } }); }
  function storeThemes(next: SavedTheme[], success: string) {
    try {
      localStorage.setItem(SAVED_THEMES_KEY, JSON.stringify(next));
      setSavedThemes(next);
      setMessage(success);
    } catch { setMessage("Unable to save theme library. Browser storage may be full."); }
  }
  function saveReusableTheme() {
    const name = themeName.trim();
    if (!name) { setMessage("Enter a name for your theme first."); return; }
    if (name.length > 60) { setMessage("Theme names must be 60 characters or fewer."); return; }
    const next = [...savedThemes, { id: crypto.randomUUID(), name, theme: { ...preferences.theme, preset: "Custom" } }];
    storeThemes(next, `Saved theme “${name}” to your library`);
    setThemeName("");
  }
  function applyReusableTheme(saved: SavedTheme) {
    change({ ...preferences, theme: { ...saved.theme } });
    setMessage(`Applied “${saved.name}” to this character`);
  }
  function deleteReusableTheme(saved: SavedTheme) {
    if (!window.confirm(`Delete saved theme “${saved.name}”? Character profiles using it will keep their current appearance.`)) return;
    storeThemes(savedThemes.filter((item) => item.id !== saved.id), `Deleted saved theme “${saved.name}”`);
  }
  const theme = preferences.theme;
  const fontFamily = theme.font === "serif" ? "Georgia, Times New Roman, serif" : theme.font === "mono" ? "Consolas, Courier New, monospace" : "inherit";
  const bgImage = theme.backgroundStyle === "image" && theme.backgroundImage.trim() ? `linear-gradient(#0005,#0005), url(${JSON.stringify(theme.backgroundImage.trim())})` : theme.backgroundStyle === "gradient" ? `linear-gradient(135deg, ${theme.background}, ${theme.surface})` : "none";
  const themeVars = { "--profile-bg": theme.background, "--profile-surface": theme.surface, "--profile-text": theme.text, "--profile-accent": theme.accent, "--profile-opacity": String(theme.opacity / 100), "--profile-radius": theme.corners === "square" ? "0px" : theme.corners === "soft" ? "6px" : "16px", fontFamily, backgroundImage: bgImage, backgroundSize: "cover", backgroundPosition: "center" } as CSSProperties;
  function move(id: string, direction: number) {
    const order = [...orderedIds]; const index = order.indexOf(id); const target = index + direction;
    if (target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    change({ ...preferences, order });
  }
  const portrait = textValue(character.fields.avatarUrl);
  const fullBody = textValue(character.fields.fullBodyUrl);
  const banner = useArtworkUrl(textValue(character.fields.bannerUrl));
  return <div className={`alter-profile-page alter-profile-${preferences.layout} alter-profile-themed`} style={themeVars}>
    <div className="alter-profile-toolbar">
      <button type="button" onClick={onBack}>← Character Library</button>
      <div className="alter-profile-toolbar-actions">
        <button type="button" className={customizing ? "alter-profile-active" : ""} onClick={() => setCustomizing(!customizing)}>{customizing ? "Done Customizing" : "Customize Profile"}</button>
        <button type="button" onClick={onEdit}>Edit Character</button>
        <button type="button" onClick={onDelete}>Delete</button>
      </div>
    </div>
    {customizing && <section className="alter-profile-settings" aria-label="Profile layout settings">
      <h3>Profile Builder</h3><p>Choose a layout, hide sections, or move them into your preferred order.</p>
      <div className="alter-profile-layout-options" role="group" aria-label="Profile layout">
        {(["classic", "immersive", "compact"] as const).map((layout) => <button type="button" key={layout} aria-pressed={preferences.layout === layout} className={preferences.layout === layout ? "alter-profile-active" : ""} onClick={() => change({ ...preferences, layout })}>{layout[0].toUpperCase() + layout.slice(1)}</button>)}
      </div>
      <div className="alter-theme-editor">
        <h4>Profile Theme</h4>
        <p>Customize this character's profile only. Alter's main branding stays unchanged.</p>
        <div className="alter-theme-presets" role="group" aria-label="Theme presets">
          {Object.keys(themePresets).map((name) => <button key={name} type="button" className={theme.preset === name ? "alter-profile-active" : ""} onClick={() => choosePreset(name)}>{name}</button>)}
        </div>
        <div className="alter-theme-controls">
          {([ ["background", "Background"], ["surface", "Panel color"], ["text", "Text color"], ["accent", "Accent color"] ] as const).map(([key, label]) => <label key={key}>{label}<input type="color" value={theme[key]} onChange={(event) => updateTheme({ [key]: event.target.value })} /></label>)}
          <label>Font<select value={theme.font} onChange={(event) => updateTheme({ font: event.target.value })}><option value="system">Modern</option><option value="serif">Literary</option><option value="mono">Monospace</option></select></label>
          <label>Background<select value={theme.backgroundStyle} onChange={(event) => updateTheme({ backgroundStyle: event.target.value })}><option value="solid">Solid</option><option value="gradient">Gradient</option><option value="image">Image URL</option></select></label>
          <label>Panel corners<select value={theme.corners} onChange={(event) => updateTheme({ corners: event.target.value })}><option value="rounded">Rounded</option><option value="soft">Subtle</option><option value="square">Square</option></select></label>
          <label>Panel opacity: {theme.opacity}%<input type="range" min="50" max="100" step="5" value={theme.opacity} onChange={(event) => updateTheme({ opacity: Number(event.target.value) })} /></label>
        </div>
        {theme.backgroundStyle === "image" && <label className="alter-theme-image-label">Background image URL<input type="url" placeholder="https://example.com/background.jpg" value={theme.backgroundImage} onChange={(event) => updateTheme({ backgroundImage: event.target.value })} /></label>}
        <button type="button" onClick={resetTheme}>Reset Theme</button>
        <div className="alter-reusable-themes">
          <h4>My Saved Themes</h4>
          <p>Save this character's current colors, fonts, and background, then reuse the design on another character. Layout and section visibility stay independent.</p>
          <div className="alter-reusable-theme-save">
            <label htmlFor="alter-saved-theme-name">Theme name</label>
            <input id="alter-saved-theme-name" type="text" maxLength={60} placeholder="e.g. Midnight Garden" value={themeName} onChange={(event) => setThemeName(event.target.value)} />
            <button type="button" onClick={saveReusableTheme}>Save Current Theme</button>
          </div>
          {savedThemes.length ? <div className="alter-reusable-theme-list">
            {savedThemes.map((saved) => <div className="alter-reusable-theme-row" key={saved.id}>
              <span className="alter-reusable-theme-swatch" style={{ background: saved.theme.background, borderColor: saved.theme.accent }} aria-hidden="true" />
              <strong>{saved.name}</strong>
              <button type="button" onClick={() => applyReusableTheme(saved)}>Apply</button>
              <button type="button" className="alter-reusable-theme-delete" onClick={() => deleteReusableTheme(saved)} aria-label={`Delete theme ${saved.name}`}>Delete</button>
            </div>)}
          </div> : <p className="alter-reusable-theme-empty">No saved themes yet. Save your current design to start a library.</p>}
        </div>
      </div>
      <div className="alter-profile-section-settings">
        {orderedIds.map((id, index) => {
          const section = sections.find((item) => item.id === id)!;
          return <div className="alter-profile-setting-row" key={id}>
            <label><input type="checkbox" checked={!preferences.hidden.includes(id)} onChange={(event) => change({ ...preferences, hidden: event.target.checked ? preferences.hidden.filter((item) => item !== id) : [...preferences.hidden, id] })} /> {section.label}</label>
            <div><button type="button" aria-label={`Move ${section.label} up`} disabled={index === 0} onClick={() => move(id, -1)}>↑</button><button type="button" aria-label={`Move ${section.label} down`} disabled={index === orderedIds.length - 1} onClick={() => move(id, 1)}>↓</button></div>
          </div>;
        })}
      </div>
      <button type="button" onClick={() => change({ ...preferences, layout: "classic", order: [], hidden: [] })}>Reset Layout</button>
      <p className="alter-profile-settings-note" role="status">{message || "Your changes are saved automatically in this browser."}</p>
    </section>}
    <div className="alter-profile-hero" style={banner ? { backgroundImage: `linear-gradient(0deg, rgba(16,16,27,.92), rgba(16,16,27,.15)), url(${JSON.stringify(banner)})` } : undefined}>
      <div className="alter-profile-hero-inner">
        <div className="alter-profile-portrait">{portrait ? <ArtworkImage source={portrait} alt={`${textValue(character.fields.name)} portrait`} /> : <span>✦</span>}</div>
        <div><span className="alter-profile-eyebrow">CHARACTER PROFILE</span><h2>{textValue(character.fields.name) || "Unnamed Character"}</h2><p>{[textValue(character.fields.species), textValue(character.fields.pronouns), textValue(character.fields.universeName)].filter(Boolean).join(" · ")}</p><div className="alter-profile-pills"><span>RP: {textValue(character.fields.availability) || "Ask First"}</span><span>Shipping: {textValue(character.fields.shipping) || "Selective"}</span></div></div>
      </div>
    </div>
    <div className="alter-profile-content">
      {preferences.layout === "immersive" && fullBody && <div className="alter-profile-fullbody"><ArtworkImage source={fullBody} alt={`${textValue(character.fields.name)} full-body artwork`} /></div>}
      <div className="alter-profile-sections">{orderedSections.map((section) => <section className="alter-profile-detail" key={section.id}><h3>{section.label}</h3><div className="alter-profile-detail-items">{section.items.map((item, index) => <div className="alter-profile-detail-item" key={`${item.label}-${index}`}>{item.label && <strong>{item.label}</strong>}<p>{item.value}</p></div>)}</div></section>)}{orderedSections.length === 0 && <p className="alter-profile-empty">No visible sections have information yet. Edit your character or customize the section visibility.</p>}</div>
    </div>
  </div>;
}
