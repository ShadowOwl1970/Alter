// Only the selected Journal face is requested. Other profile types use their own fonts.
export const journalFonts = {
  astronomy: "Shadows Into Light",
  modern: "Kalam",
  classic: "Courgette",
  fantasy: "Dancing Script",
  gothic: "Marck Script",
  futuristic: "Architects Daughter",
  minimal: "Patrick Hand",
  handwritten: "Alter Journal",
  editorial: "Handlee",
} as const

export function journalTheme(value:unknown):keyof typeof journalFonts {
  return typeof value==="string" && Object.hasOwn(journalFonts,value)
    ? value as keyof typeof journalFonts : "classic"
}
