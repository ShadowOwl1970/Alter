type Value = string | string[];
export type Fields = Record<string, Value>;
const abilities = [
  "Strength",
  "Dexterity",
  "Constitution",
  "Intelligence",
  "Wisdom",
  "Charisma",
];
const classes: Record<string, [number, string, string, string, string?]> = {
  Barbarian: [
    12,
    "Strength,Constitution",
    "Light armor,Medium armor,Shields",
    "Simple weapons,Martial weapons",
  ],
  Bard: [8, "Dexterity,Charisma", "Light armor", "Simple weapons", "Charisma"],
  Cleric: [
    8,
    "Wisdom,Charisma",
    "Light armor,Medium armor,Shields",
    "Simple weapons",
    "Wisdom",
  ],
  Druid: [
    8,
    "Intelligence,Wisdom",
    "Light armor,Shields",
    "Simple weapons",
    "Wisdom",
  ],
  Fighter: [
    10,
    "Strength,Constitution",
    "Light armor,Medium armor,Heavy armor,Shields",
    "Simple weapons,Martial weapons",
  ],
  Monk: [
    8,
    "Strength,Dexterity",
    "",
    "Simple weapons,Martial weapons with Light",
  ],
  Paladin: [
    10,
    "Wisdom,Charisma",
    "Light armor,Medium armor,Heavy armor,Shields",
    "Simple weapons,Martial weapons",
    "Charisma",
  ],
  Ranger: [
    10,
    "Strength,Dexterity",
    "Light armor,Medium armor,Shields",
    "Simple weapons,Martial weapons",
    "Wisdom",
  ],
  Rogue: [
    8,
    "Dexterity,Intelligence",
    "Light armor",
    "Simple weapons,Martial weapons with Finesse or Light",
  ],
  Sorcerer: [6, "Constitution,Charisma", "", "Simple weapons", "Charisma"],
  Warlock: [8, "Wisdom,Charisma", "Light armor", "Simple weapons", "Charisma"],
  Wizard: [6, "Intelligence,Wisdom", "", "Simple weapons", "Intelligence"],
};
const skills: Record<string, string> = {
  Acrobatics: "Dexterity",
  "Animal Handling": "Wisdom",
  Arcana: "Intelligence",
  Athletics: "Strength",
  Deception: "Charisma",
  History: "Intelligence",
  Insight: "Wisdom",
  Intimidation: "Charisma",
  Investigation: "Intelligence",
  Medicine: "Wisdom",
  Nature: "Intelligence",
  Perception: "Wisdom",
  Performance: "Charisma",
  Persuasion: "Charisma",
  Religion: "Intelligence",
  "Sleight of Hand": "Dexterity",
  Stealth: "Dexterity",
  Survival: "Wisdom",
};
const signed = (n: number) => (n >= 0 ? "+" + n : String(n));
export function deriveDnd(fields: Fields): Fields {
  const result: Fields = {};
  const get = (n: string) => fields["dnd:" + n];
  const text = (n: string) => String(get(n) || "").trim();
  const put = (n: string, v: Value) => {
    const delta = Number(fields["__dndAdjust:" + n]);
    if (
      typeof v === "string" &&
      /^[+-]?\d+$/.test(v) &&
      Number.isSafeInteger(delta) &&
      delta !== 0
    ) {
      const sum = Number(v) + delta;
      v = /^[+-]/.test(v) ? signed(sum) : String(sum);
    }
    result["dnd:" + n] = v;
  };
  const effective = (n: string) =>
    fields["__dndManual:" + n] === "yes"
      ? get(n)
      : (result["dnd:" + n] ?? get(n));
  const list = (n: string) => {
    const v = effective(n);
    return Array.isArray(v)
      ? v
      : String(v || "")
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean);
  };
  const num = (v: unknown, min: number, max: number) =>
    typeof v === "string" &&
    /^[+-]?\d+$/.test(v.trim()) &&
    Number(v) >= min &&
    Number(v) <= max
      ? Number(v)
      : undefined;
  const cls = text("Class"),
    c = Object.hasOwn(classes, cls) ? classes[cls] : undefined,
    level = num(text("Level"), 1, 20);
  if(level!==undefined){
    const xp=[0,300,900,2700,6500,14000,23000,34000,48000,64000,85000,100000,120000,140000,165000,195000,225000,265000,305000,355000]
    put("Experience",String(xp[level-1]))
  }
  if (c) {
    put("Saving throw proficiencies", c[1].split(","));
    put("Armor training", c[2].split(",").filter(Boolean));
    put("Weapon proficiencies", c[3].split(","));
    put("Hit die", "d" + c[0]);
    if (level !== undefined) put("Hit dice total", `${level}d${c[0]}`);
  }
  if (level !== undefined)
    put("Proficiency bonus", signed(2 + Math.floor((level - 1) / 4)));
  const pb = num(effective("Proficiency bonus"), 0, 30);
  const mods: Record<string, number> = {};
  for (const a of abilities) {
    const score = num(text(a), 1, 30);
    if (score !== undefined) {
      mods[a] = Math.floor((score - 10) / 2);
      put(a + " modifier", signed(mods[a]));
      mods[a] = num(effective(a + " modifier"), -30, 60) ?? mods[a];
    }
  }
  const saves = list("Saving throw proficiencies"),
    prof = list("Skill proficiencies"),
    expert = list("Expertise");
  for (const a of abilities) {
    if (mods[a] !== undefined && (!saves.includes(a) || pb !== undefined))
      put(a + " saving throw", signed(mods[a] + (saves.includes(a) ? pb! : 0)));
  }
  for (const [s, a] of Object.entries(skills)) {
    const mult = expert.includes(s) ? 2 : prof.includes(s) ? 1 : 0;
    if (mods[a] !== undefined && (!mult || pb !== undefined))
      put(s + " bonus", signed(mods[a] + (mult ? pb! * mult : 0)));
  }
  for (const s of ["Perception", "Insight", "Investigation"]) {
    const n = num(effective(s + " bonus"), -30, 60);
    if (n !== undefined) put("Passive " + s.toLowerCase(), String(10 + n));
  }
  if (mods.Dexterity !== undefined) put("Initiative", signed(mods.Dexterity));
  let casting = c?.[4];
  if (
    (cls === "Fighter" && text("Subclass") === "Eldritch Knight") ||
    (cls === "Rogue" && text("Subclass") === "Arcane Trickster")
  )
    casting = "Intelligence";
  if (c) {
    const eligible =
      casting &&
      level !== undefined &&
      level >= (cls === "Fighter" || cls === "Rogue" ? 3 : 1);
    put("Spellcasting class", eligible ? cls : "");
    put("Spellcasting ability", eligible ? casting! : "");
  }
  if (c && level) {
    slotCounts(cls, level).forEach((count, i) => {
      const key = "Level " + (i + 1) + " slots";
      if (
        count > 0 &&
        (!text(key) || fields["__dndManual:" + key] !== undefined)
      )
        put(key, String(count));
    });
  }
  const a = String(effective("Spellcasting ability") || "");
  if (abilities.includes(a) && mods[a] !== undefined && pb !== undefined) {
    put("Spell save DC", String(8 + pb + mods[a]));
    put("Spell attack bonus", signed(pb + mods[a]));
  } else if (c) {
    put("Spell save DC", "");
    put("Spell attack bonus", "");
  }
  return result;
}
export function resolvedDnd(fields: Fields): Fields {
  const out = { ...fields };
  for (const [k, v] of Object.entries(deriveDnd(fields)))
    if (fields["__dndManual:" + k.slice(4)] !== "yes") out[k] = v;
  return out;
}

// SRD 5.2.1 full progression. Half casters round up. Pact slots are separate.
const slots = [
  "",
  "2",
  "3",
  "42",
  "43",
  "432",
  "433",
  "4331",
  "4332",
  "43331",
  "43332",
  "433321",
  "433321",
  "4333211",
  "4333211",
  "43332111",
  "43332111",
  "433321111",
  "433331111",
  "433332111",
  "433332211",
];
export function slotCounts(cls: string, level: number) {
  if (!Number.isInteger(level) || level < 1 || level > 20) return [];
  if (cls === "Warlock") {
    const rank = Math.min(5, Math.ceil(level / 2));
    return Array.from({ length: rank }, (_, i) =>
      i === rank - 1
        ? level === 1
          ? 1
          : level < 11
            ? 2
            : level < 17
              ? 3
              : 4
        : 0,
    );
  }
  const rank = ["Paladin", "Ranger"].includes(cls)
    ? Math.ceil(level / 2)
    : ["Bard", "Cleric", "Druid", "Sorcerer", "Wizard"].includes(cls)
      ? level
      : 0;
  return [...slots[rank]].map(Number);
}
export function review(f: Fields): string[] {
  const out = resolvedDnd(f);
  const n = (s: string) => String(out["dnd:" + s] ?? "").trim();
  const issues: string[] = [];
  function check(s: string, min: number, max: number) {
    if (
      n(s) &&
      (!/^[+-]?\d+$/.test(n(s)) || Number(n(s)) < min || Number(n(s)) > max)
    )
      issues.push(s + " should be between " + min + " and " + max + ".");
  }
  check("Level", 1, 20);
  for (const a of abilities) check(a, 1, 30);
  check("Proficiency bonus", 0, 30);
  if (n("Subclass") && Number(n("Level")) < 3 && n("Level"))
    issues.push("Subclass features normally start at level 3.");
  for (let i = 1; i <= 9; i++) {
    const key = "Level " + i + " slots";
    check(key, 0, 99);
    check(key + " used", 0, n(key) ? Number(n(key)) : 99);
  }
  if (n("Current HP") && n("Maximum HP") && +n("Current HP") > +n("Maximum HP"))
    issues.push("Current HP exceeds maximum HP.");
  return issues;
}

const classSkills: Record<string, string> = {
  Barbarian:
    "Animal Handling,Athletics,Intimidation,Nature,Perception,Survival",
  Bard: Object.keys(skills).join(","),
  Cleric: "History,Insight,Medicine,Persuasion,Religion",
  Druid:
    "Animal Handling,Arcana,Insight,Medicine,Nature,Perception,Religion,Survival",
  Fighter:
    "Acrobatics,Animal Handling,Athletics,History,Insight,Intimidation,Persuasion,Perception,Survival",
  Monk: "Acrobatics,Athletics,History,Insight,Religion,Stealth",
  Paladin: "Athletics,Insight,Intimidation,Medicine,Persuasion,Religion",
  Ranger:
    "Animal Handling,Athletics,Insight,Investigation,Nature,Perception,Stealth,Survival",
  Rogue:
    "Acrobatics,Athletics,Deception,Insight,Intimidation,Investigation,Perception,Persuasion,Sleight of Hand,Stealth",
  Sorcerer: "Arcana,Deception,Insight,Intimidation,Persuasion,Religion",
  Warlock:
    "Arcana,Deception,History,Intimidation,Investigation,Nature,Religion",
  Wizard: "Arcana,History,Insight,Investigation,Medicine,Nature,Religion",
};
export function skillChoices(cls: string) {
  if (!Object.hasOwn(classSkills, cls)) return null;
  return {
    limit: cls === "Rogue" ? 4 : cls === "Ranger" || cls === "Bard" ? 3 : 2,
    options: classSkills[cls].split(","),
  };
}
export function suggestedHP(fields: Fields) {
  const cls = String(fields["dnd:Class"] || "");
  const level = Number(fields["dnd:Level"]);
  const mod = Number(resolvedDnd(fields)["dnd:Constitution modifier"] ?? NaN);
  if (
    !Object.hasOwn(classes, cls) ||
    !Number.isInteger(level) ||
    level < 1 ||
    level > 20 ||
    !Number.isInteger(mod)
  )
    return;
  const die = classes[cls][0];
  return Math.max(1, die + mod) + (level - 1) * Math.max(1, die / 2 + 1 + mod);
}
