type Layout = "classic" | "immersive" | "compact";
type Theme = { preset: string; background: string; surface: string; text: string; accent: string; font: string; backgroundStyle: string; backgroundImage: string; opacity: number; corners: string };
type Preferences = { layout: Layout; order: string[]; hidden: string[]; theme: Theme };
const themePresets: Record<string, Theme> = {
  "Alter Night": { preset: "Alter Night", background: "#10101b", surface: "#191827", text: "#f3f0fa", accent: "#ad6aff", font: "system", backgroundStyle: "solid", backgroundImage: "", opacity: 100, corners: "rounded" },
  "Moonlit": { preset: "Moonlit", background: "#0e1b2b", surface: "#172b40", text: "#edf7ff", accent: "#58d5f5", font: "serif", backgroundStyle: "gradient", backgroundImage: "", opacity: 95, corners: "rounded" },
  "Rosewood": { preset: "Rosewood", background: "#24131e", surface: "#38202e", text: "#fff1f5", accent: "#f28cb6", font: "serif", backgroundStyle: "gradient", backgroundImage: "", opacity: 95, corners: "soft" },
  "Forest": { preset: "Forest", background: "#10221d", surface: "#1c352b", text: "#ecfff2", accent: "#9be0a8", font: "system", backgroundStyle: "solid", backgroundImage: "", opacity: 100, corners: "rounded" },
};
const defaultTheme = themePresets["Alter Night"];
const validHex = (value: unknown, fallback: string) => typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
function readTheme(value: unknown): Theme {
  if (!value || typeof value !== "object") return { ...defaultTheme };
  const t = value as Record<string, unknown>;
  return { preset: typeof t.preset === "string" ? t.preset : "Custom", background: validHex(t.background, defaultTheme.background), surface: validHex(t.surface, defaultTheme.surface), text: validHex(t.text, defaultTheme.text), accent: validHex(t.accent, defaultTheme.accent), font: ["system", "serif", "mono"].includes(String(t.font)) ? String(t.font) : "system", backgroundStyle: ["solid", "gradient", "image"].includes(String(t.backgroundStyle)) ? String(t.backgroundStyle) : "solid", backgroundImage: typeof t.backgroundImage === "string" ? t.backgroundImage : "", opacity: typeof t.opacity === "number" && Number.isFinite(t.opacity) ? Math.max(50, Math.min(100, t.opacity)) : 100, corners: ["rounded", "soft", "square"].includes(String(t.corners)) ? String(t.corners) : "rounded" };
}

export function loadPreferences(id: string): Preferences {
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

export {defaultTheme,themePresets,readTheme,type Layout,type Theme,type Preferences}
