import {journalFonts,journalTheme} from "./journalFonts"
import CharacterTools from "./CharacterTools";
import { type Question, type Group, scores, skills } from "./guidedModel";
import { deriveDnd, resolvedDnd, review, slotCounts } from "./DndRules";
import { useState, useEffect, useRef, type CSSProperties } from "react";
import { ArtworkImage } from "./CloudArtwork";
import "./GuidedCharacter.css";
type Value = string | string[];
type Character = {
  id: string;
  fields: Record<string, Value>;
  sections: { id: string; title: string; content: string }[];
};
type ArtKey = "avatarUrl" | "fullBodyUrl" | "bannerUrl";
const artKeys = ["avatarUrl", "fullBodyUrl", "bannerUrl"];
const oldSubclasses: Record<string, string[]> = {
  Barbarian: ["Path of the Berserker", "Path of the Totem Warrior"],
  Bard: ["College of Lore", "College of Valor"],
  Cleric: [
    "Knowledge",
    "Life",
    "Light",
    "Nature",
    "Tempest",
    "Trickery",
    "War",
  ],
  Druid: ["Circle of the Land", "Circle of the Moon"],
  Fighter: ["Champion", "Battle Master", "Eldritch Knight"],
  Monk: ["Way of the Open Hand", "Way of Shadow", "Way of the Four Elements"],
  Paladin: ["Oath of Devotion", "Oath of the Ancients", "Oath of Vengeance"],
  Ranger: ["Hunter", "Beast Master"],
  Rogue: ["Thief", "Assassin", "Arcane Trickster"],
  Sorcerer: ["Draconic Bloodline", "Wild Magic"],
  Warlock: ["The Archfey", "The Fiend", "The Great Old One"],
  Wizard: [
    "Abjuration",
    "Conjuration",
    "Divination",
    "Enchantment",
    "Evocation",
    "Illusion",
    "Necromancy",
    "Transmutation",
  ],
};
const subclasses: Record<string, string[]> = {
  Barbarian: ["Path of the Berserker"],
  Bard: ["College of Lore"],
  Cleric: ["Life Domain"],
  Druid: ["Circle of the Land"],
  Fighter: ["Champion"],
  Monk: ["Warrior of the Open Hand"],
  Paladin: ["Oath of Devotion"],
  Ranger: ["Hunter"],
  Rogue: ["Thief"],
  Sorcerer: ["Draconic Sorcery"],
  Warlock: ["Fiend Patron"],
  Wizard: ["Evoker"],
};
const subraces: Record<string, string[]> = {
  Dwarf: ["Hill Dwarf", "Mountain Dwarf"],
  Elf: ["High Elf", "Wood Elf", "Dark Elf (Drow)"],
  Gnome: ["Forest Gnome", "Rock Gnome"],
  Halfling: ["Lightfoot", "Stout"],
  Human: ["Variant Human"],
};
const range = (a: number, b: number) =>
  Array.from({ length: b - a + 1 }, (_, i) => String(a + i));
function wheelOptions(key: string, draft: Character): string[] | undefined {
  const n = key.replace(/^dnd:/, "");
  if (key === "species")
    return [
      "Dragonborn",
      "Dwarf",
      "Elf",
      "Gnome",
      "Goliath",
      "Halfling",
      "Human",
      "Orc",
      "Tiefling",
    ];
  if (n === "Class" || n === "Spellcasting class")
    return Object.keys(subclasses);
  if (n === "Subclass")
    return Object.hasOwn(subclasses, read(draft, "dnd:Class"))
      ? subclasses[read(draft, "dnd:Class")]
      : [];
  if (n === "Subrace")
    return Object.hasOwn(subraces, read(draft, "species"))
      ? subraces[read(draft, "species")]
      : [];
  if (n === "Background") return ["Acolyte", "Criminal", "Sage", "Soldier"];
  if (n === "Alignment")
    return [
      "Lawful Good",
      "Neutral Good",
      "Chaotic Good",
      "Lawful Neutral",
      "True Neutral",
      "Chaotic Neutral",
      "Lawful Evil",
      "Neutral Evil",
      "Chaotic Evil",
    ];
  if (n === "Level") return range(1, 20);
  if (scores.includes(n)) return range(1, 30);
  if (n === "Spellcasting ability") return scores;
  if (n === "Death save successes" || n === "Death save failures")
    return range(0, 3);
  if (n === "Exhaustion") return range(0, 6);
  if (n === "Inspiration") return ["Yes", "No"];
  if (/^Level \d+ slots( used)?$/.test(n)) return range(0, 4);
  return undefined;
}
function ChoiceWheel({
  label,
  id,
  options,
  value,
  onChange,
}: {
  label: string;
  id: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  const [customMode, setCustomMode] = useState(false);
  const custom = customMode || (!!value && !options.includes(value));
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const choices = ["", ...options];
  const selected = Math.max(0, choices.indexOf(value));
  useEffect(() => {
    const el = ref.current;
    if (el && !custom) el.scrollTop = selected * 34;
  }, [selected, custom]);
  return (
    <div className="gc-wheel-wrap">
      <div
        id={id}
        ref={ref}
        className="gc-wheel"
        role="listbox"
        aria-label={label}
        tabIndex={0}
        onKeyDown={(e) => {
          if (["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) {
            e.preventDefault();
            setCustomMode(false);
            onChange(
              choices[
                e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? choices.length - 1
                    : Math.max(
                        0,
                        Math.min(
                          choices.length - 1,
                          selected + (e.key === "ArrowUp" ? -1 : 1),
                        ),
                      )
              ],
            );
          }
        }}
        onScroll={(e) => {
          if (custom) return;
          const i = Math.max(
            0,
            Math.min(
              choices.length - 1,
              Math.round(e.currentTarget.scrollTop / 34),
            ),
          );
          clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            if (i !== selected) onChange(choices[i]);
          }, 150);
        }}
      >
        {choices.map((v, i) => (
          <button
            type="button"
            role="option"
            aria-selected={!custom && i === selected}
            key={v}
            onClick={() => {
              setCustomMode(false);
              onChange(v);
              if (ref.current) ref.current.scrollTop = i * 34;
            }}
          >
            {v || "Not selected"}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="gc-wheel-custom"
        onClick={() => {
          if (custom) {
            setCustomMode(false);
            onChange("");
          } else setCustomMode(true);
        }}
      >
        {custom ? "Use standard choices" : "Custom input"}
      </button>
      {custom && (
        <input
          aria-label={"Custom " + label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={"Custom " + label}
        />
      )}
    </div>
  );
}
const themes = [
  {
    id: "astronomy",
    label: "Astronomy",
    heading: "Georgia, serif",
    body: "Georgia, serif",
    paper: "#20354f",
    ink: "#f0e5ef",
    accent: "#d5a5bd",
  },
  {
    id: "modern",
    label: "Modern",
    heading: "Arial, sans-serif",
    body: "Arial, sans-serif",
    paper: "#24232b",
    ink: "#f4eff8",
    accent: "#ad91d6",
  },
  {
    id: "classic",
    label: "Classic",
    heading: "Georgia, serif",
    body: "Georgia, serif",
    paper: "#eee5d3",
    ink: "#382d28",
    accent: "#765437",
  },
  {
    id: "fantasy",
    label: "Fantasy",
    heading: "Palatino Linotype, Book Antiqua, Georgia, serif",
    body: "Georgia, serif",
    paper: "#222b25",
    ink: "#e2dfce",
    accent: "#c7b27c",
  },
  {
    id: "gothic",
    label: "Gothic",
    heading: "Copperplate, Georgia, serif",
    body: "Georgia, serif",
    paper: "#21191e",
    ink: "#e5d9dc",
    accent: "#c08091",
  },
  {
    id: "futuristic",
    label: "Futuristic",
    heading: "Courier New, monospace",
    body: "system-ui, sans-serif",
    paper: "#151e29",
    ink: "#cfe5f0",
    accent: "#68c9df",
  },
  {
    id: "minimal",
    label: "Minimal",
    heading: "system-ui, sans-serif",
    body: "system-ui, sans-serif",
    paper: "#f4f4f4",
    ink: "#303030",
    accent: "#555555",
  },
  {
    id: "handwritten",
    label: "Handwritten",
    heading: "Segoe Print, Bradley Hand, cursive",
    body: "Georgia, serif",
    paper: "#f3e9db",
    ink: "#544338",
    accent: "#855c49",
  },
  {
    id: "editorial",
    label: "Editorial",
    heading: "Times New Roman, serif",
    body: "Arial, sans-serif",
    paper: "#e9e7e2",
    ink: "#292929",
    accent: "#565656",
  },
];
const read = (draft: Character, key: string) => {
  const v = draft.fields[key];
  return (
    Array.isArray(v) ? v.filter((x) => x.trim()).join(", ") : v || ""
  ).trim();
};
const themeFor = (draft: Character) =>
  themes.find((t) => t.id === read(draft, "__guidedTheme")) ||
  themes.find(
    (t) =>
      t.id ===
      (read(draft, "__guidedStarter") === "dnd"
        ? "astronomy"
        : read(draft, "__guidedStarter") === "journal"
          ? "classic"
          : "modern"),
  )!;
const hex = (value: string, fallback: string) =>
  /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
function appearance(draft: Character): CSSProperties {
  const t = themeFor(draft),
    get = (k: string) => read(draft, "__guided" + k),
    mode = get("ColorMode");
  const paper =
    mode === "light" ? "#f4f4f4" : mode === "dark" ? "#202027" : t.paper;
  const ink =
    mode === "light" ? "#252525" : mode === "dark" ? "#f4eff8" : t.ink;
  const accent = hex(
    get("Accent"),
    mode === "light" ? "#58446e" : mode === "dark" ? "#c7b2e9" : t.accent,
  );
  const bg = get("Background"),
    color = hex(get("BackgroundColor"), paper);
  return {
    ...(get("Starter")==="journal"?{"--journal-face":'"'+journalFonts[journalTheme(t.id)]+'"'}:{}),
    "--gc-paper": bg === "solid" ? color : paper,
    "--gc-ink": ink,
    "--gc-accent": accent,
    "--gc-heading": t.heading,
    "--gc-body": t.body,
    "--gc-space":
      get("Spacing") === "compact"
        ? "8px"
        : get("Spacing") === "spacious"
          ? "24px"
          : "14px",
    "--gc-radius":
      get("Corners") === "square"
        ? "0px"
        : get("Corners") === "rounded"
          ? "18px"
          : "8px",
    backgroundImage:
      bg === "gradient"
        ? `linear-gradient(145deg, ${paper}, ${color})`
        : undefined,
  } as CSSProperties;
}
function AppearanceControls({
  draft,
  update,
}: {
  draft: Character;
  update: (key: string, value: Value) => void;
}) {
  const t = themeFor(draft),
    get = (k: string) => read(draft, "__guided" + k),
    set = (k: string, v: string) => update("__guided" + k, v);
  const select = (label: string, key: string, options: string[]) => (
    <label className="gc-appearance-control">
      {label}
      <select
        value={get(key) || options[0]}
        onChange={(e) => set(key, e.target.value)}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="gc-appearance">
      <h2>Style</h2>
      <div className="gc-theme-grid">
        {themes.map((th) => (
          <button
            type="button"
            key={th.id}
            aria-pressed={t.id === th.id}
            onClick={() => set("Theme", th.id)}
          >
            <span
              style={{
                background: th.paper,
                color: th.accent,
                fontFamily: th.heading,
              }}
            >
              Aa
            </span>
            {th.label}
          </button>
        ))}
      </div>
      <div className="gc-appearance-grid">
        {select("Color mode", "ColorMode", ["theme", "light", "dark"])}
        {select("Section style", "SectionStyle", [
          "plain",
          "outlined",
          "filled",
        ])}
        {select("Spacing", "Spacing", ["balanced", "compact", "spacious"])}
        {select("Corners", "Corners", ["soft", "square", "rounded"])}
        {select("Background", "Background", ["theme", "solid", "gradient"])}
        <label className="gc-appearance-control">
          Accent color
          <input
            type="color"
            value={hex(get("Accent"), t.accent)}
            onChange={(e) => set("Accent", e.target.value)}
          />
          <button type="button" onClick={() => set("Accent", "")}>
            Reset accent
          </button>
        </label>
        {["solid", "gradient"].includes(get("Background")) && (
          <label className="gc-appearance-control">
            Background color
            <input
              type="color"
              value={hex(get("BackgroundColor"), t.paper)}
              onChange={(e) => set("BackgroundColor", e.target.value)}
            />
          </label>
        )}
      </div>
    </div>
  );
}
type DetailRow = {
  name: string;
  description: string;
  value: number;
  format: string;
};
const detailKey = (group: string) => "__guidedDetails:" + group;
function detailRows(draft: Character, group: string): DetailRow[] {
  try {
    const rows = JSON.parse(read(draft, detailKey(group)));
    return Array.isArray(rows)
      ? rows.filter(
          (r) =>
            r &&
            typeof r.name === "string" &&
            typeof r.description === "string" &&
            typeof r.value === "number" &&
            typeof r.format === "string",
        )
      : [];
  } catch {
    return [];
  }
}
const detailGroups = ["Personality", "Abilities", "Relationships"];
function InteractiveDetails({
  draft,
  group,
  update,
}: {
  draft: Character;
  group: string;
  update: (key: string, value: Value) => void;
}) {
  const rows = detailRows(draft, group),
    relationship = group === "Relationships",
    personality = group === "Personality";
  const save = (next: DetailRow[]) =>
    update(detailKey(group), JSON.stringify(next));
  const change = (i: number, patch: Partial<DetailRow>) =>
    save(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div className="gc-interactive">
      <h3>
        {relationship
          ? "Relationship entries"
          : personality
            ? "Personality spectrums"
            : "Skill ratings"}
      </h3>
      {rows.map((r, i) => (
        <div className="gc-detail-edit" key={i}>
          <div className="gc-detail-top">
            <input
              aria-label={
                relationship
                  ? "Character name"
                  : personality
                    ? "Left trait"
                    : "Skill name"
              }
              placeholder={
                relationship
                  ? "Character name"
                  : personality
                    ? "Left trait"
                    : "Skill name"
              }
              value={r.name}
              onChange={(e) => change(i, { name: e.target.value })}
            />
            <button
              type="button"
              aria-label="Remove entry"
              onClick={() => save(rows.filter((_, j) => j !== i))}
            >
              ×
            </button>
          </div>
          {relationship ? (
            <textarea
              aria-label="Relationship"
              placeholder="Relationship / notes"
              value={r.description}
              onChange={(e) => change(i, { description: e.target.value })}
            />
          ) : (
            <>
              {personality && (
                <input
                  aria-label="Right trait"
                  placeholder="Right trait"
                  value={r.description}
                  onChange={(e) => change(i, { description: e.target.value })}
                />
              )}
              <label className="gc-rating-input">
                Rating{" "}
                <input
                  type="range"
                  min={0}
                  max={10}
                  value={r.value}
                  onChange={(e) => change(i, { value: Number(e.target.value) })}
                />
                <output>{r.value}/10</output>
              </label>
              <label className="gc-format">
                Display as{" "}
                <select
                  value={r.format}
                  onChange={(e) => change(i, { format: e.target.value })}
                >
                  {(personality
                    ? ["spectrum", "number"]
                    : ["bar", "dots", "number"]
                  ).map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
            </>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          save([
            ...rows,
            {
              name: "",
              description: "",
              value: 5,
              format: personality ? "spectrum" : "bar",
            },
          ])
        }
      >
        + {relationship ? "Relationship" : personality ? "Spectrum" : "Skill"}
      </button>
    </div>
  );
}
function DetailPreview({ rows, group }: { rows: DetailRow[]; group: string }) {
  return (
    <div className="gc-detail-preview gc-wide">
      {rows.map((r, i) => (
        <div key={i} className="gc-detail-view">
          <div className="gc-detail-top">
            <strong>{r.name}</strong>
            {group === "Personality" && <strong>{r.description}</strong>}
          </div>
          {group === "Relationships" ? (
            r.description && <p>{r.description}</p>
          ) : r.format === "number" ? (
            <p>{r.value}/10</p>
          ) : r.format === "dots" ? (
            <div className="gc-rating-dots" aria-label={`${r.value} out of 10`}>
              {Array.from({ length: 10 }, (_, j) => (
                <span key={j} data-filled={j < r.value} />
              ))}
            </div>
          ) : (
            <div
              className="gc-rating-track"
              role="meter"
              aria-label={r.name}
              aria-valuemin={0}
              aria-valuemax={10}
              aria-valuenow={r.value}
            >
              {r.format === "spectrum" ? (
                <span
                  className="gc-spectrum-marker"
                  style={{ left: `${r.value * 10}%` }}
                />
              ) : (
                <span
                  className="gc-rating-fill"
                  style={{ width: `${r.value * 10}%` }}
                />
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
function DndJournal({ draft, groups }: { draft: Character; groups: Group[] }) {
  const [tab, setTab] = useState("Stats");
  if(draft.id!=="public-profile") draft = { ...draft, fields: resolvedDnd(draft.fields) };
  const str = (k: string) => read(draft, k),
    d = (k: string) => str("dnd:" + k);
  const field = (q: Question) => (
    <div className="dj-field" key={q.key}>
      <small>{q.label}</small>
      {artKeys.includes(q.key) ? (
        <ArtworkImage source={str(q.key)} alt={q.label} />
      ) : (
        <div>{str(q.key)}</div>
      )}
    </div>
  );
  const section = (title: string, qs: Question[]) => {
    const filled = qs.filter((q) => str(q.key));
    return filled.length ? (
      <section className="dj-panel" key={title}>
        <h3>{title}</h3>
        <div className="dj-fields">{filled.map(field)}</div>
      </section>
    ) : null;
  };
  const questions = (name: string) =>
    groups.find((g) => g.name === name)?.questions || [];
  const tabs = [
    {
      name: "Stats",
      groups: [
        "Identity",
        "Ability scores",
        "Proficiencies",
        "Combat",
        "Attacks",
      ],
    },
    { name: "Class & feats", groups: ["Features"] },
    { name: "Equipment", groups: ["Equipment"] },
    { name: "Spells", groups: ["Spellcasting"] },
    {
      name: "Character",
      groups: ["Personality", "Appearance", "Background", "Relationships"],
    },
  ];
  const visible = tabs.filter(
    (t) =>
      t.name === "Stats" ||
      t.groups.some(
        (g) =>
          questions(g).some((q) => str(q.key)) ||
          detailRows(draft, g).some((r) => r.name.trim()),
      ),
  );
  const active = visible.find((t) => t.name === tab) || visible[0];
  const proficiency = (key: string) => {
    const v = draft.fields["dnd:" + key];
    return Array.isArray(v) ? v : [];
  };
  const list = (
    title: string,
    names: string[],
    suffix: string,
    prof: string,
  ) => {
    const selected = proficiency(prof),
      expert = proficiency("Expertise");
    const rows = names.filter(
      (n) =>
        d(n + suffix) ||
        selected.includes(n) ||
        (prof === "Skill proficiencies" && expert.includes(n)),
    );
    return rows.length ? (
      <section className="dj-panel">
        <h3>{title}</h3>
        <div className="dj-checklist">
          {rows.map((n) => (
            <div key={n}>
              <span
                aria-label={
                  selected.includes(n) ? "Proficient" : "Not proficient"
                }
              >
                {prof === "Skill proficiencies" && expert.includes(n)
                  ? "◉"
                  : selected.includes(n)
                    ? "●"
                    : "○"}
              </span>
              <span>{n}</span>
              <strong>{d(n + suffix)}</strong>
            </div>
          ))}
        </div>
      </section>
    ) : null;
  };
  const ability = scores.filter((n) => d(n));
  const combat = ["Armor class", "Initiative", "Speed", "Proficiency bonus"];
  return (
    <article className="gc-profile dj-journal" style={appearance(draft)}>
      <nav className="dj-tabs" aria-label="Journal pages">
        {visible.map((t) => (
          <button
            type="button"
            key={t.name}
            aria-current={active.name === t.name ? "page" : undefined}
            onClick={() => setTab(t.name)}
          >
            {t.name}
          </button>
        ))}
      </nav>
      <div className="dj-spread">
        <div className="dj-page">
          <header className="dj-title">
            <span>✧</span>
            <h2>{str("name")}</h2>
            <span>✧</span>
          </header>
          {active.name === "Stats" ? (
            <>
              {section(
                "Identity",
                questions("Identity").filter((q) => q.key !== "name"),
              )}
              <div className="dj-geometric">
                {combat.filter(d).map((n) => (
                  <div key={n}>
                    <strong>{d(n)}</strong>
                    <small>{n}</small>
                  </div>
                ))}
              </div>
              {ability.length > 0 && (
                <section className="dj-panel">
                  <h3>Ability scores</h3>
                  <div
                    className="dj-abilities"
                    data-complete={ability.length === 6}
                  >
                    {ability.map((n, i) => (
                      <div
                        key={n}
                        style={
                          {
                            "--dj-angle": `${i * 60 - 90}deg`,
                            "--dj-x": `${50 + 34 * Math.cos(((i * 60 - 90) * Math.PI) / 180)}%`,
                            "--dj-y": `${50 + 34 * Math.sin(((i * 60 - 90) * Math.PI) / 180)}%`,
                          } as CSSProperties
                        }
                      >
                        <small>{n.slice(0, 3).toUpperCase()}</small>
                        <strong>{d(n)}</strong>
                        {d(n + " modifier") && (
                          <span>{d(n + " modifier")}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
              {list(
                "Saving throws",
                scores,
                " saving throw",
                "Saving throw proficiencies",
              )}
              {list("Skills", skills, " bonus", "Skill proficiencies")}
            </>
          ) : (
            active.groups
              .slice(0, Math.ceil(active.groups.length / 2))
              .map((g) => (
                <div key={g}>
                  {section(g, questions(g))}
                  {detailRows(draft, g).some((r) => r.name.trim()) && (
                    <DetailPreview
                      group={g}
                      rows={detailRows(draft, g).filter((r) => r.name.trim())}
                    />
                  )}
                </div>
              ))
          )}
        </div>
        <div className="dj-page">
          {active.name === "Stats" ? (
            <>
              {section(
                "Hit points & combat",
                questions("Combat").filter((q) => !combat.includes(q.label)),
              )}
              {section("Attacks", questions("Attacks"))}
              {section(
                "Proficiencies & senses",
                questions("Proficiencies").filter(
                  (q) =>
                    ![
                      "Proficiency bonus",
                      "Saving throw proficiencies",
                      "Skill proficiencies",
                      "Expertise",
                    ].includes(q.label) &&
                    !q.label.endsWith(" saving throw") &&
                    !q.label.endsWith(" bonus"),
                ),
              )}
            </>
          ) : (
            active.groups
              .slice(Math.ceil(active.groups.length / 2))
              .map((g) => (
                <div key={g}>
                  {section(g, questions(g))}
                  {detailRows(draft, g).some((r) => r.name.trim()) && (
                    <DetailPreview
                      group={g}
                      rows={detailRows(draft, g).filter((r) => r.name.trim())}
                    />
                  )}
                </div>
              ))
          )}
        </div>
      </div>
    </article>
  );
}
export function GuidedProfile({
  draft,
  groups,
}: {
  draft: Character;
  groups: Group[];
}) {
  const str = (k: string) => read(draft, k);
  const [chapter,turnPage]=useState("")
  const mode = str("__guidedStarter");
  const face=mode==="journal"?journalFonts[journalTheme(themeFor(draft).id)]:null
  const chapters=mode==="journal"?groups.filter(g=>g.questions.some(q=>!["name","species","pronouns","age","avatarUrl","bannerUrl"].includes(q.key)&&str(q.key).trim())||detailRows(draft,g.name).some(r=>r.name.trim()&&(g.name!=="Personality"||r.description.trim()))):[]
  const current=chapters.find(g=>g.name===chapter)||chapters[0]
  if (mode === "dnd") return <DndJournal draft={draft} groups={groups} />;
  return (
    <article
      className={"gc-profile gc-theme-" + mode}
      style={appearance(draft)}
      data-section-style={str("__guidedSectionStyle") || "plain"}
    >
      {face&&face!=="Alter Journal"&&<link rel="stylesheet" referrerPolicy="no-referrer" href={"https://fonts.googleapis.com/css2?family="+face.replaceAll(" ","+")+"&display=swap"}/>}
      {str("bannerUrl") && (
        <div className="gc-banner">
          <ArtworkImage source={str("bannerUrl")} alt="Character banner" />
        </div>
      )}
      {["avatarUrl", "name", "species", "pronouns", "age"].some((k) =>
        str(k),
      ) && (
        <header>
          {str("avatarUrl") && (
            <div className="gc-portrait">
              <ArtworkImage
                source={str("avatarUrl")}
                alt="Character portrait"
              />
            </div>
          )}
          <div>
            {str("name") && <h2>{str("name")}</h2>}
            {["species", "pronouns", "age"].some((k) => str(k)) && (
              <p>
                {[str("species"), str("pronouns"), str("age")]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
          </div>
        </header>
      )}
      {current&&<nav className="gc-chapters" aria-label="Journal chapters">{chapters.map(g=><button type="button" key={g.name} aria-current={current===g?"page":undefined} onClick={()=>turnPage(g.name)}>{g.name}</button>)}</nav>}
      {(current?[current]:groups).map((g) => {
        const qs = g.questions.filter(
          (q) =>
            ![
              "name",
              "species",
              "pronouns",
              "age",
              "avatarUrl",
              "bannerUrl",
            ].includes(q.key) && str(q.key).trim(),
        );
        const rows = detailRows(draft, g.name).filter(
          (r) =>
            r.name.trim() && (g.name !== "Personality" || r.description.trim()),
        );
        return qs.length || rows.length ? (
          <details open
            className="gc-profile-section"
            data-group={g.name}
            key={g.name}
          >
            <summary>{g.name}</summary>
            <div className="gc-profile-fields">
              {qs.map((q) => {
                const v = draft.fields[q.key],
                  f = str("__guidedFormat:" + q.key) || "tags";
                return (
                  <div
                    className={
                      "gc-profile-field" +
                      (q.multiline || artKeys.includes(q.key)
                        ? " gc-wide"
                        : "") +
                      (mode === "dnd" &&
                      ["Ability scores", "Combat"].includes(g.name)
                        ? " gc-stat"
                        : "")
                    }
                    key={q.key}
                  >
                    <h4>{q.label}</h4>
                    {artKeys.includes(q.key) ? (
                      <div className="gc-art">
                        <ArtworkImage source={str(q.key)} alt={q.label} />
                      </div>
                    ) : Array.isArray(v) && f !== "text" ? (
                      <div className={"gc-values gc-" + f}>
                        {v
                          .filter((item) => item.trim())
                          .map((item, i) => (
                            <span key={i}>{item}</span>
                          ))}
                      </div>
                    ) : (
                      <p>{str(q.key)}</p>
                    )}
                  </div>
                );
              })}
              {rows.length > 0 && <DetailPreview rows={rows} group={g.name} />}
            </div>
          </details>
        ) : null;
      })}
    </article>
  );
}
export default function GuidedCharacter({
  draft,
  groups,
  update,
  upload,
  busy,
  openCanvas,
}: {
  draft: Character;
  groups: { name: string; questions: Question[] }[];
  update: (key: string, value: Value) => void;
  upload: (file: File | undefined, key: ArtKey) => Promise<void>;
  busy: boolean;
  openCanvas: (blank: boolean) => void;
}) {
  const [step, setStep] = useState(0);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [view, setView] = useState<"Edit"|"Split"|"Preview">("Split");
  const automatic =
    read(draft, "__guidedStarter") === "dnd" ? deriveDnd(draft.fields) : {};
  
  const [showMagic, toggleMagic] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const isDnd = read(draft, "__guidedStarter") === "dnd";
  const cls = read(draft, "dnd:Class");
  const level = Number(read(draft, "dnd:Level"));
  const counts = slotCounts(cls, level);
  const effective = isDnd ? resolvedDnd(draft.fields) : {};
  const issues = isDnd ? review(draft.fields) : [];
  const subclass = read(draft, "dnd:Subclass");
  if (
    isDnd &&
    subclass &&
    Object.values(subclasses)
      .concat(Object.values(oldSubclasses))
      .some((v) => v.includes(subclass)) &&
    !wheelOptions("dnd:Subclass", draft)?.includes(subclass) &&
    !(
      Object.hasOwn(oldSubclasses, cls) && oldSubclasses[cls].includes(subclass)
    )
  )
    issues.push(
      "Check the subclass for " +
        cls +
        ". Your previous selection is retained.",
    );
  const customMagic = Object.keys(draft.fields).some(
    (k) => /^dnd:(Cantrips|Level [1-9] |Spell)/.test(k) && read(draft, k),
  );
  const hideMagic =
    isDnd &&
    !showMagic &&
    !customMagic &&
    !effective["dnd:Spellcasting ability"];
  const steps=groups.filter(g=>!hideMagic || g.name!=="Spellcasting")
  const current=Math.min(step,steps.length-1)
  const group=steps[current]
  function visibleQuestion(q: Question) {
    if (!isDnd) return true;
    if (q.key === "dnd:Subclass" && !cls && !subclass) return false;
    if (
      q.key === "dnd:Subrace" &&
      !read(draft, "species") &&
      !read(draft, q.key)
    )
      return false;
    const match = q.key.match(/^dnd:Level (\d+) /);
    if (!match || expanded || !counts.length) return true;
    const prefix = "dnd:Level " + match[1] + " ";
    return (
      !!counts[Number(match[1]) - 1] ||
      Object.keys(draft.fields).some(
        (k) => k.startsWith(prefix) && read(draft, k),
      )
    );
  }

  const str = (key: string) => {
    const v = draft.fields[key];
    return Array.isArray(v) ? v.join(", ") : v || "";
  };
  const arr = (key: string) => {
    const v = draft.fields[key];
    return Array.isArray(v) ? v : v ? [v] : [];
  };
  const format = (key: string) => str("__guidedFormat:" + key) || "tags";
  return (
    <>
    <div className="ink-view" role="group" aria-label="Character sheet view">
      {(["Edit","Split","Preview"] as const).map(label=><button type="button" key={label} aria-pressed={view===label} onClick={()=>setView(label)}>{label}</button>)}
    </div>
    <div className="gc-workspace" data-view={view}>
      <section className="gc-form" hidden={view==="Preview"}>
        <div className="gc-progress">
          <span>{appearanceOpen ? "Style" : "Character details"}</span>
          <span>
            {appearanceOpen ? steps.length + 1 : current + 1} /{" "}
            {steps.length + 1}
          </span>
        </div>
        <progress
          aria-label="Character sheet progress" max={steps.length + 1}
          value={appearanceOpen ? steps.length + 1 : current + 1}
        />
        <nav aria-label="Questionnaire sections">
          {steps.map((g, i) =>
            hideMagic && g.name === "Spellcasting" ? null : (
              <button
                type="button"
                key={g.name}
                aria-current={
                  !appearanceOpen && i === current ? "step" : undefined
                }
                onClick={() => {
                  setAppearanceOpen(false);
                  setStep(i);
                }}
              >
                {g.name}
              </button>
            ),
          )}
          <button
            type="button"
            aria-current={appearanceOpen ? "step" : undefined}
            onClick={() => {
              setStep(steps.length - 1);
              setAppearanceOpen(true);
            }}
          >
            Style
          </button>
        </nav>
        {appearanceOpen ? (
          <>
            <AppearanceControls draft={draft} update={update} />
            <div className="gc-actions">
              <button
                type="button"
                onClick={() => {
                  setStep(steps.length - 1);
                  setAppearanceOpen(false);
                }}
              >
                Back
              </button>
              <button type="submit" disabled={busy || !str("name").trim()}>
                Save character
              </button>
            </div>
          </>
        ) : (
          <>
            <h2>{group.name}</h2>
            {isDnd && (
              <div className="gc-advice">
                <strong>
                  {cls || "Choose a class"}
                  {level > 0 ? " · Level " + level : ""}
                </strong>
                <p>
                  {[
                    effective["dnd:Hit dice total"],
                    effective["dnd:Proficiency bonus"]
                      ? "Proficiency " + effective["dnd:Proficiency bonus"]
                      : "",
                    effective["dnd:Spellcasting ability"]
                      ? "Casting · " + effective["dnd:Spellcasting ability"]
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {hideMagic && (
                  <button type="button" onClick={() => toggleMagic(true)}>
                    Show spellcasting
                  </button>
                )}
                {group.name === "Spellcasting" && counts.length > 0 && (
                  <>
                    <p>
                      {cls === "Warlock" ? "Pact Magic" : "Spell slots"} ·{" "}
                      {counts
                        .map((n, i) =>
                          n ? "Level " + (i + 1) + " × " + n : "",
                        )
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <button
                      type="button"
                      onClick={() => setExpanded(!expanded)}
                    >
                      {expanded ? "Show available ranks" : "Show all ranks"}
                    </button>
                  </>
                )}
                {issues.length > 0 && (
                  <div role="status">
                    <strong>Review before saving</strong>
                    {issues.map((x) => (
                      <p key={x}>{x}</p>
                    ))}
                  </div>
                )}
              </div>
            )}
            {isDnd && (
              <CharacterTools
                key={group.name}
                section={group.name}
                fields={draft.fields}
                update={update}
              />
            )}
            <div className="gc-sheet">
              {group.questions
                .filter(visibleQuestion)
                .filter(
                  (q) =>
                    q.key !== "abilities" ||
                    arr("abilityCategories").length > 0 ||
                    !!str("abilities"),
                )
                .map((q) => (
                  <div
                    className={
                      "gc-question" +
                      (q.multiline || q.multiple || artKeys.includes(q.key)
                        ? " gc-question-wide"
                        : "")
                    }
                    key={q.key}
                  >
                    <label htmlFor={"gc-" + q.key}>
                      {q.label}
                      {q.key === "name" || q.required ? " *" : ""}
                    </label>
                    {Object.prototype.hasOwnProperty.call(automatic, q.key) &&
                    str("__dndManual:" + q.key.slice(4)) !== "yes" ? (
                      <>
                        <input
                          id={"gc-" + q.key}
                          readOnly
                          value={
                            Array.isArray(automatic[q.key])
                              ? (automatic[q.key] as string[]).join(", ")
                              : (automatic[q.key] as string)
                          }
                        />
                        {typeof automatic[q.key] === "string" &&
                          /^[+-]?\d+$/.test(String(automatic[q.key])) && (
                            <label className="gc-adjust">
                              Adjustment
                              <input
                                aria-label={"Adjustment for " + q.label}
                                type="number"
                                step="1"
                                placeholder="0"
                                value={str("__dndAdjust:" + q.key.slice(4))}
                                onChange={(e) =>
                                  update(
                                    "__dndAdjust:" + q.key.slice(4),
                                    e.target.value,
                                  )
                                }
                              />
                            </label>
                          )}
                        <button
                          type="button"
                          onClick={() =>
                            update("__dndManual:" + q.key.slice(4), "yes")
                          }
                        >
                          Custom value
                        </button>
                      </>
                    ) : artKeys.includes(q.key) ? (
                      <>
                        <div className="gc-art">
                          {str(q.key) ? (
                            <ArtworkImage source={str(q.key)} alt={q.label} />
                          ) : (
                            <span>No artwork yet</span>
                          )}
                        </div>
                        <input
                          id={"gc-" + q.key}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          disabled={busy}
                          onChange={(e) => {
                            void upload(e.target.files?.[0], q.key as ArtKey);
                            e.target.value = "";
                          }}
                        />
                        <button
                          type="button"
                          disabled={busy || !str(q.key)}
                          onClick={() => update(q.key, "")}
                        >
                          Remove artwork
                        </button>
                      </>
                    ) : str("__guidedStarter") === "dnd" &&
                      wheelOptions(q.key, draft) !== undefined ? (
                      <ChoiceWheel
                        key={q.key}
                        id={"gc-" + q.key}
                        label={q.label}
                        options={wheelOptions(q.key, draft)!}
                        value={str(q.key)}
                        onChange={(v) => update(q.key, v)}
                      />
                    ) : q.values ? (
                      <>
                        <div className="gc-choices" id={"gc-" + q.key}>
                          {[...new Set([...q.values, ...arr(q.key)])].map(
                            (v) => (
                              <button
                                type="button"
                                key={v}
                                aria-pressed={arr(q.key).includes(v)}
                                onClick={() =>
                                  update(
                                    q.key,
                                    q.multiple
                                      ? arr(q.key).includes(v)
                                        ? arr(q.key).filter((x) => x !== v)
                                        : [...arr(q.key), v]
                                      : str(q.key) === v
                                        ? ""
                                        : v,
                                  )
                                }
                              >
                                {v}
                              </button>
                            ),
                          )}
                        </div>
                        <div className="gc-custom">
                          <input
                            aria-label={"Custom " + q.label}
                            value={custom[q.key] || ""}
                            placeholder="Custom"
                            onChange={(e) =>
                              setCustom({ ...custom, [q.key]: e.target.value })
                            }
                          />
                          <button
                            type="button"
                            disabled={!custom[q.key]?.trim()}
                            onClick={() => {
                              const v = custom[q.key].trim();
                              update(
                                q.key,
                                q.multiple
                                  ? [...new Set([...arr(q.key), v])]
                                  : v,
                              );
                              setCustom({ ...custom, [q.key]: "" });
                            }}
                          >
                            Add
                          </button>
                        </div>
                      </>
                    ) : q.multiline ? (
                      <textarea
                        id={"gc-" + q.key}
                        rows={3}
                        value={str(q.key)}
                        onChange={(e) => update(q.key, e.target.value)}
                      />
                    ) : (
                      <input
                        id={"gc-" + q.key}
                        value={str(q.key)}
                        onChange={(e) => update(q.key, e.target.value)}
                      />
                    )}{" "}
                    {str("__dndManual:" + q.key.slice(4)) === "yes" &&
                      q.key.startsWith("dnd:") && (
                        <button
                          type="button"
                          onClick={() => {
                            update("__dndManual:" + q.key.slice(4), "");
                            update("__dndAdjust:" + q.key.slice(4), "");
                            update(q.key, "");
                          }}
                        >
                          Use automatic value
                        </button>
                      )}{" "}
                    {q.multiple && (
                      <label className="gc-format">
                        Display as{" "}
                        <select
                          value={format(q.key)}
                          onChange={(e) =>
                            update("__guidedFormat:" + q.key, e.target.value)
                          }
                        >
                          {["tags", "list", "cards", "text"].map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                ))}
            </div>
            {(str("__guidedStarter") !== "dnd" ||
              group.name === "Relationships") &&
              str("__guidedStarter") !== "questionnaire" &&
              detailGroups.includes(group.name) && (
                <InteractiveDetails
                  draft={draft}
                  group={group.name}
                  update={update}
                />
              )}
            <div className="gc-actions">
              <button
                type="button"
                disabled={current === 0}
                onClick={() => setStep(current - 1)}
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => {
                  if (current < steps.length - 1) setStep(current + 1);
                  else setAppearanceOpen(true);
                }}
              >
                {current===steps.length-1?"Style →":"Next →"}
              </button>
            </div>
          </>
        )}
        {str("__guidedStarter") !== "questionnaire" && (
          <>
            <button
              type="button"
              onClick={() => openCanvas(false)}
              disabled={busy}
            >
              Customize in Canvas
            </button>
            <button
              type="button"
              onClick={() => openCanvas(true)}
              disabled={busy}
            >
              Start with blank Canvas
            </button>
          </>
        )}
      </section>
      {view!=="Edit"&&<aside className="gc-preview">
        <div className="ink-preview-label"><span>✦ Live sheet</span>
          <button type="button" onClick={()=>setView(view==="Preview"?"Split":"Preview")}>{view==="Preview"?"Back to editor":"Expand"}</button>
        </div>
        <GuidedProfile draft={draft} groups={groups} />
      </aside>}
    </div>
    </>
  );
}
