import { skillChoices, suggestedHP, type Fields } from "./DndRules";
import { useState } from "react";

type Props = {
  fields: Fields;
  update: (key: string, v: string | string[]) => void;
  section: string;
};
export default function CharacterTools({ fields, update, section }: Props) {
  const [item, setItem] = useState("");
  const [amount, setAmount] = useState(1);
  const [note, setNote] = useState("");
  const cls = String(fields["dnd:Class"] || "");
  const choices = skillChoices(cls);
  const key = "dnd:Skill proficiencies";
  const selected = fields[key];
  const current = Array.isArray(selected)
    ? selected
    : selected
      ? [selected]
      : [];
  if (section === "Proficiencies" && choices)
    return (
      <details open className="gc-advice">
        <summary>
          {cls} · Choose {choices.limit} class skills
        </summary>
        <p>
          Skills from other sources can be added below. Shared choices count in
          both views.
        </p>
        <div className="gc-choices">
          {choices.options.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={current.includes(v)}
              onClick={() =>
                update(
                  key,
                  current.includes(v)
                    ? current.filter((x) => x !== v)
                    : [...current, v],
                )
              }
            >
              {v}
            </button>
          ))}
        </div>
        <small>
          {choices.options.filter((v) => current.includes(v)).length} selected
          from this list
        </small>
      </details>
    );
  if (section === "Combat") {
    const hp = suggestedHP(fields);
    return (
      <div className="gc-advice">
        {hp === undefined ? (
          "Choose a class, level and Constitution score for a fixed hit point suggestion."
        ) : (
          <>
            <p>
              Fixed maximum HP estimate · {hp}. Uses one class and excludes
              bonuses from other sources.
            </p>
            <button
              type="button"
              onClick={() => {
                if (
                  !fields["dnd:Maximum HP"] ||
                  confirm("Replace your maximum HP with the estimate?")
                )
                  update("dnd:Maximum HP", String(hp));
              }}
            >
              Use {hp} HP
            </button>
          </>
        )}
      </div>
    );
  }
  if (section !== "Equipment" && section !== "Features") return null;
  const inventory = section === "Equipment";
  const target = inventory ? "dnd:Inventory" : "dnd:Class features";
  const append = () => {
    const entry =
      (inventory ? amount + " × " : "") +
      item.trim() +
      (note.trim() ? " — " + note.trim() : "");
    update(target, [fields[target], entry].filter(Boolean).join("\n"));
    setItem("");
    setNote("");
    setAmount(1);
  };
  return (
    <details className="gc-advice">
      <summary>
        {inventory ? "Add an inventory entry" : "Add a class feature"}
      </summary>
      <label>
        Entry name
        <input value={item} onChange={(e) => setItem(e.target.value)} />
      </label>
      {inventory && (
        <label>
          Quantity
          <input
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
          />
        </label>
      )}
      <label>
        Entry notes
        <input value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <button
        type="button"
        disabled={
          !item.trim() ||
          (inventory && (!Number.isSafeInteger(amount) || amount < 1))
        }
        onClick={append}
      >
        Append entry
      </button>
    </details>
  );
}
