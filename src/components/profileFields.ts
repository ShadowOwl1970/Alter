export const fieldLabels: Record<string, string> = {
  name: "Name", nicknames: "Nicknames", age: "Age", pronouns: "Pronouns", species: "Species", universeType: "Universe Type", universeName: "Universe / Fandom", writer: "Writer",
  height: "Height", build: "Build", hair: "Hair", eyes: "Eyes", features: "Distinguishing Features", faceclaim: "Faceclaim / Reference", artCredit: "Artwork Credit",
  personalityOverview: "Personality Overview", traits: "Traits", likes: "Likes", dislikes: "Dislikes", fears: "Fears", strengths: "Strengths", flaws: "Flaws",
  background: "History", abilityCategories: "Ability Categories", abilities: "Abilities", romantic: "Romantic", friends: "Friends", family: "Family", rivals: "Rivals / Enemies",
  genres: "Genres", availability: "Available for RP", shipping: "Shipping", rpType: "Preferred RP Types", contentTags: "Content Tags", contentNotes: "Content Notes",
};
export const fieldsBySection: Record<string, string[]> = {
  Identity: ["nicknames", "age", "pronouns", "species", "universeType", "universeName", "writer"],
  Appearance: ["height", "build", "hair", "eyes", "features", "faceclaim", "artCredit"],
  Personality: ["personalityOverview", "traits", "likes", "dislikes", "fears", "strengths", "flaws"],
  Background: ["background"], Abilities: ["abilityCategories", "abilities"], Relationships: ["romantic", "friends", "family", "rivals"],
  "RP Information": ["genres", "availability", "shipping", "rpType", "contentTags", "contentNotes"],
};
