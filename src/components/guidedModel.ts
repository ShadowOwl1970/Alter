export type Question = {
  required?: boolean;
  key: string;
  label: string;
  values?: string[];
  multiple?: boolean;
  multiline?: boolean;
};
const languages = [
  "Common",
  "Dwarvish",
  "Elvish",
  "Giant",
  "Gnomish",
  "Goblin",
  "Halfling",
  "Orc",
  "Abyssal",
  "Celestial",
  "Draconic",
  "Deep Speech",
  "Infernal",
  "Primordial",
  "Sylvan",
  "Undercommon",
];
export type Group = { name: string; questions: Question[] };
const q = (key: string, label: string, multiline = false): Question => ({
  key,
  label,
  multiline,
});
const dq = (label: string, multiline = false): Question =>
  q("dnd:" + label, label, multiline);
export const scores = [
  "Strength",
  "Dexterity",
  "Constitution",
  "Intelligence",
  "Wisdom",
  "Charisma",
];
export function abilityModifier(score: string): string {
  const value = score.trim();
  if (!value || !/^[0-9]+$/.test(value)) return "";
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 30) return "";
  const modifier = Math.floor((n - 10) / 2);
  return modifier >= 0 ? "+" + modifier : String(modifier);
}
export const skills = [
  "Acrobatics",
  "Animal Handling",
  "Arcana",
  "Athletics",
  "Deception",
  "History",
  "Insight",
  "Intimidation",
  "Investigation",
  "Medicine",
  "Nature",
  "Perception",
  "Performance",
  "Persuasion",
  "Religion",
  "Sleight of Hand",
  "Stealth",
  "Survival",
];
export const dndGroups: Group[] = [
  {
    name: "Identity",
    questions: [
      q("name", "Name"),
      dq("Class"),
      dq("Subclass"),
      dq("Level"),
      q("species", "Species / race"),
      dq("Subrace"),
      dq("Background"),
      dq("Alignment"),
      dq("Experience"),
      dq("Player name"),
    ],
  },
  {
    name: "Ability scores",
    questions: scores.flatMap((n) => [dq(n), dq(n + " modifier")]),
  },
  {
    name: "Proficiencies",
    questions: [
      dq("Proficiency bonus"),
      { ...dq("Saving throw proficiencies"), values: scores, multiple: true },
      { ...dq("Skill proficiencies"), values: skills, multiple: true },
      { ...dq("Expertise"), values: skills, multiple: true },
      ...scores.map((n) => dq(n + " saving throw")),
      ...skills.map((n) => dq(n + " bonus")),
      dq("Passive perception"),
      dq("Passive insight"),
      dq("Passive investigation"),
      { ...dq("Languages"), values: languages, multiple: true },
      dq("Tools", true),
      {
        ...dq("Armor training"),
        values: ["Light armor", "Medium armor", "Heavy armor", "Shields"],
        multiple: true,
      },
      {
        ...dq("Weapon proficiencies"),
        values: ["Simple weapons", "Martial weapons"],
        multiple: true,
      },
    ],
  },
  {
    name: "Combat",
    questions: [
      "Armor class",
      "Initiative",
      "Speed",
      "Maximum HP",
      "Current HP",
      "Temporary HP",
      "Hit die",
      "Hit dice total",
      "Hit dice remaining",
      "Death save successes",
      "Death save failures",
      "Inspiration",
      "Exhaustion",
    ].map((n) => dq(n)),
  },
  { name: "Attacks", questions: [dq("Attacks and damage", true)] },
  {
    name: "Equipment",
    questions: [
      ...["CP", "SP", "EP", "GP", "PP"].map((n) => dq(n)),
      dq("Inventory", true),
      dq("Magic items", true),
      dq("Attunement", true),
    ],
  },
  {
    name: "Features",
    questions: [
      "Class features",
      "Species traits",
      "Feats",
      "Other features",
    ].map((n) => dq(n, true)),
  },
  {
    name: "Spellcasting",
    questions: [
      ...[
        "Spellcasting class",
        "Spellcasting ability",
        "Spell save DC",
        "Spell attack bonus",
      ].map((n) => dq(n)),
      dq("Cantrips", true),
      ...Array.from({ length: 9 }, (_, i) => [
        dq("Level " + (i + 1) + " slots"),
        dq("Level " + (i + 1) + " slots used"),
        dq("Level " + (i + 1) + " spells", true),
      ]).flat(),
    ],
  },
  {
    name: "Personality",
    questions: ["Personality traits", "Ideals", "Bonds", "Flaws"].map((n) =>
      dq(n, true),
    ),
  },
  {
    name: "Appearance",
    questions: [
      q("avatarUrl", "Portrait"),
      q("age", "Age"),
      q("height", "Height"),
      ...["Weight", "Eyes", "Skin", "Hair"].map((n) => dq(n)),
      q("features", "Distinguishing features", true),
    ],
  },
  {
    name: "Background",
    questions: [
      q("background", "Backstory", true),
      dq("Allies and organizations", true),
      dq("Treasure", true),
    ],
  },
  {
    name: "Relationships",
    questions: [
      q("friends", "Friends", true),
      q("family", "Family", true),
      q("rivals", "Rivals", true),
    ],
  },
];
