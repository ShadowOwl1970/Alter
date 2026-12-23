import {loadPreferences,defaultTheme,themePresets,readTheme,type Layout,type Theme,type Preferences} from "./profilePreferences"
import {fieldLabels,fieldsBySection} from "./profileFields"
import {characterArt} from "./showcaseArt"
import {Publish} from "./Showcase"
import {characterExcerpts} from "./showcaseModel"
import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import "./ProfilePage.css";
import { supabase } from "../lib/supabase";
import { useArtworkUrl } from "./useArtworkUrl";
import { ArtworkImage } from "./CloudArtwork";

type FieldValue = string | string[];
type Character = { id: string; fields: Record<string, FieldValue>; sections: { id: string; title: string; content: string }[] };
type Section = { id: string; label: string; items: { label: string; value: string }[] };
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

const defaultOrder = ["Identity", "Appearance", "Personality", "Background", "Abilities", "Relationships", "RP Information"];
function textValue(value: FieldValue | undefined): string { return Array.isArray(value) ? value.join(", ") : value || ""; }
export default function ProfilePage({ syncStatus, favorite, userId, character, onBack, onEdit, onDelete }: { syncStatus?:string; favorite?: React.ReactNode; userId: string; character: Character; onBack: () => void; onEdit: () => void; onDelete: () => void }) {
  const [preferences, setPreferences] = useState<Preferences>(() => loadPreferences(character.id));
  const [customizing, setCustomizing] = useState(false);
  const [message, setMessage] = useState("");
  const [savedThemes, setSavedThemes] = useState<SavedTheme[]>(loadSavedThemes);
  const [themeName, setThemeName] = useState("");
  type Template = { id: string; name: string; design: Preferences };
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templateName, setTemplateName] = useState("");
  const [templateStatus, setTemplateStatus] = useState("Loading templates…");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void supabase.from("alter_profile_templates").select("id,name,design").eq("user_id", userId).order("created_at").then(({data,error}) => {
      if (!active) return;
      if (error) { setTemplateStatus(error.message); return; }
      setTemplates((data ?? []) as Template[]); setTemplateStatus("");
    });
    return () => { active = false; };
  }, [userId]);
  async function saveTemplate() {
    const name = templateName.trim();
    if (!name || busy) return;
    setBusy(true);
    // Only portable built-in section identifiers and presentation settings are copied.
    const design: Preferences = { layout: preferences.layout, order: orderedIds.filter(id => defaultOrder.includes(id)), hidden: preferences.hidden.filter(id => defaultOrder.includes(id)), theme: {...preferences.theme} };
    const {data,error} = await supabase.from("alter_profile_templates").insert({user_id:userId,name,design}).select("id,name,design").single();
    if (error) setTemplateStatus(error.message);
    else { setTemplates(old => [...old, data as Template]); setTemplateName(""); setTemplateStatus("Template saved to your account."); }
    setBusy(false);
  }
  async function removeTemplate(template: Template) {
    if (busy || !window.confirm(`Delete “${template.name}”? Existing character designs will remain unchanged.`)) return;
    setBusy(true);
    const {error} = await supabase.from("alter_profile_templates").delete().eq("user_id",userId).eq("id",template.id);
    if (error) setTemplateStatus(error.message);
    else { setTemplates(old => old.filter(t => t.id !== template.id)); setTemplateStatus("Template deleted."); }
    setBusy(false);
  }
  function applyTemplate(template: Template) {
    const d = template.design;
    if (!d || typeof d !== "object") return;
    const layout: Layout = d.layout === "immersive" || d.layout === "compact" ? d.layout : "classic";
    const order = Array.isArray(d.order) ? d.order.filter(id => defaultOrder.includes(id)) : [];
    const hidden = Array.isArray(d.hidden) ? d.hidden.filter(id => defaultOrder.includes(id)) : [];
    change({layout, order: [...order, ...orderedIds.filter(id => !defaultOrder.includes(id))], hidden: [...hidden, ...preferences.hidden.filter(id => !defaultOrder.includes(id))], theme: readTheme(d.theme)});
  }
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
    {syncStatus&&<p className="alter-cloud-sync-status" role="status">{syncStatus}</p>}
    <div className="alter-profile-toolbar">
      <button type="button" onClick={onBack}>← Character Library</button>
      <div className="alter-profile-toolbar-actions">
        <button type="button" className={customizing ? "alter-profile-active" : "profile-primary"} onClick={() => setCustomizing(!customizing)}>{customizing ? "Done Customizing" : "Customize Profile"}</button>
        <Publish theme={{...preferences.theme,layout:preferences.layout}} artwork={characterArt(character)} key={character.id} kind="character" source={character.id} title={String(character.fields.name||"")} choices={characterExcerpts(character,[],preferences.hidden,orderedIds)}/>
        {favorite}
        <button type="button" onClick={onEdit}>Edit Character</button>
        <button type="button" className="profile-delete" onClick={onDelete}>Delete</button>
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
      <div className="alter-reusable-themes">
        <h4>My Profile Templates</h4>
        <p>Save the current layout, built-in section arrangement and theme. Character content stays separate.</p>
        <div className="alter-reusable-theme-save">
          <label htmlFor="template-name">Template name</label>
          <input id="template-name" maxLength={60} value={templateName} onChange={e => setTemplateName(e.target.value)} placeholder="e.g. Midnight Archive" />
          <button type="button" disabled={busy || !templateName.trim()} onClick={() => void saveTemplate()}>Save Current Template</button>
        </div>
        {templates.map(t => <div className="alter-reusable-theme-row" key={t.id}>
          <strong>{t.name}</strong><button type="button" onClick={() => applyTemplate(t)}>Apply</button>
          <button type="button" disabled={busy} onClick={() => void removeTemplate(t)}>Delete</button>
        </div>)}
        <p role="status">{templateStatus || (templates.length ? "Your private cloud template library" : "No templates saved yet.")}</p>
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
