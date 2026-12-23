import type { Group, Question } from "./guidedModel";
export const formats = [
  "Short text",
  "Long text",
  "Single choice",
  "Multiple choice",
] as const;
export type Prompt = {
  label: string;
  format: (typeof formats)[number];
  options: string;
  required: boolean;
};
export type Template = {
  name: string;
  sections: { name: string; prompts: Prompt[] }[];
};
export const prompt = (): Prompt => ({
  label: "",
  format: "Short text",
  options: "",
  required: false,
});
export const blank = (): Template => ({
  name: "",
  sections: [{ name: "Details", prompts: [prompt()] }],
});
const choices = (q: Prompt) => [
  ...new Set(
    q.options
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean),
  ),
];
export function validate(t: Template) {
  if (!t || typeof t.name !== "string" || !t.name.trim() || t.name.length > 80)
    return "Give this template a name up to 80 characters.";
  if (
    !Array.isArray(t.sections) ||
    !t.sections.length ||
    t.sections.length > 25
  )
    return "Use 1–25 sections.";
  const names = new Set(["identity", "style"]);
  for (const s of t.sections) {
    if (
      typeof s?.name !== "string" ||
      !s.name.trim() ||
      names.has(s.name.trim().toLowerCase())
    )
      return "Use unique section names. Identity and Style are built in.";
    names.add(s.name.trim().toLowerCase());
    if (!Array.isArray(s.prompts) || !s.prompts.length || s.prompts.length > 50)
      return "Use 1–50 questions per section.";
    const labels = new Set<string>();
    for (const q of s.prompts) {
      if (
        typeof q?.label !== "string" ||
        !q.label.trim() ||
        labels.has(q.label.trim().toLowerCase())
      )
        return "Give each question a distinct label in its section.";
      labels.add(q.label.trim().toLowerCase());
      if (
        !formats.includes(q.format) ||
        typeof q.options !== "string" ||
        typeof q.required !== "boolean"
      )
        return "Unsupported question format.";
      if (q.format.endsWith("choice") && choices(q).length < 2)
        return "Add at least two choices, separated by commas.";
    }
  }
  return "";
}
export function decode(raw: unknown): Template | null {
  if (typeof raw !== "string" || raw.length > 100000) return null;
  try {
    const t: Template = JSON.parse(raw);
    if (validate(t)) return null;
    return {
      name: t.name,
      sections: t.sections.map((s) => ({
        name: s.name,
        prompts: s.prompts.map(({ label, format, options, required }) => ({
          label,
          format,
          options,
          required,
        })),
      })),
    };
  } catch {
    return null;
  }
}
export function questions(t: Template): Group[] {
  const identity: Group = {
    name: "Identity",
    questions: [
      { key: "name", label: "Name" },
      { key: "avatarUrl", label: "Portrait" },
      { key: "pronouns", label: "Pronouns" },
    ],
  };
  return [
    identity,
    ...t.sections.map((s, i) => ({
      name: s.name,
      questions: s.prompts.map((p, j): Question => ({
        key: "answer:" + i + ":" + j,
        label: p.label,
        required: p.required,
        multiline: p.format === "Long text",
        multiple: p.format === "Multiple choice",
        values: p.format.endsWith("choice") ? choices(p) : undefined,
      })),
    })),
  ];
}
export function missing(
  t: Template,
  fields: Record<string, string | string[]>,
) {
  return questions(t).flatMap((g) =>
    g.questions
      .filter((q) => q.required && !String(fields[q.key] ?? "").trim())
      .map((q) => g.name + " — " + q.label),
  );
}
