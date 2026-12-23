import {
  defaults,
  designKey,
  pagesKey,
  type Design,
  type Character,
  type Page,
} from "./creativeModel.ts";
export type Trait = { label: string; end?: string; value: number };
export function traitsFrom(content: string): Trait[] {
  try {
    const rows = JSON.parse(content);
    return Array.isArray(rows)
      ? rows
          .filter(
            (r) => r && typeof r.label === "string" && Number.isFinite(r.value),
          )
          .map((r) => ({
            label: r.label,
            end: typeof r.end === "string" ? r.end : "",
            value: Math.max(0, Math.min(100, r.value)),
          }))
      : [];
  } catch {
    return [];
  }
}
export type CollectionRow = { label: string; detail: string; color: string };
export function collectionFrom(content: string): CollectionRow[] {
  try {
    const rows = JSON.parse(content);
    return Array.isArray(rows)
      ? rows
          .filter((r) => r && typeof r.label === "string")
          .map((r) => ({
            label: r.label,
            detail: typeof r.detail === "string" ? r.detail : "",
            color: typeof r.color === "string" ? r.color : "#9272bc",
          }))
      : [];
  } catch {
    return [];
  }
}
export function read(c: Character): Design {
  try {
    const d = JSON.parse(String(c.fields[designKey] || "{}"));
    return {
      ...defaults,
      ...d,
      order: Array.isArray(d.order) ? d.order : [],
      hidden: Array.isArray(d.hidden) ? d.hidden : [],
    };
  } catch {
    return defaults;
  }
}
export function readPages(c: Character): Page[] {
  try {
    const v = JSON.parse(String(c.fields[pagesKey] || "null"));
    if (
      Array.isArray(v) &&
      v.length &&
      v.every(
        (p) =>
          typeof p.id === "string" &&
          typeof p.name === "string" &&
          Array.isArray(p.design?.order),
      )
    )
      return v;
  } catch {
    /* Use the original single page. */
  }
  return [{ id: "first", name: "Character profile", design: read(c) }];
}
export function convertLayout(
  draft: Character,
  fields: { key: string }[],
  templateName: string,
) {
  const pages = readPages(draft);
  const known = [
    "bannerUrl",
    "avatarUrl",
    "name",
    "fullBodyUrl",
    ...fields.map((f) => f.key),
  ];
  const normalized = pages.map((p, i) => ({
    ...p,
    name: `Page ${i + 1}`,
    design: {
      ...p.design,
      explicitPage: true,
      groupNames: {},
      names: Object.fromEntries(
        Object.entries(p.design.names || {}).filter(
          ([k]) =>
            !["Image", "Ornament", "Module", "Collection"].includes(
              p.design.kinds?.[k] || "Text",
            ) && !k.endsWith("Url"),
        ),
      ),
      order: p.design.explicitPage
        ? p.design.order
        : [
            ...new Set([
              ...p.design.order,
              ...known.filter((k) => Boolean(draft.fields[k])),
              ...draft.sections.map((s) => "custom:" + s.id),
            ]),
          ],
    },
  }));
  const ids = new Set(normalized.flatMap((p) => p.design.order));
  const sections = draft.sections
    .filter((s) => ids.has("custom:" + s.id))
    .map((s) => {
      const kind = normalized.find((p) => p.design.kinds?.["custom:" + s.id])
        ?.design.kinds?.["custom:" + s.id];
      return {
        ...s,
        title:
          !kind || ["Text", "Heading", "Quote", "Paragraph"].includes(kind)
            ? s.title
            : kind === "Module"
              ? "Trait ratings"
              : kind === "Collection"
                ? "Collection"
                : kind || "Custom section",
        content:
          kind === "Module"
            ? JSON.stringify(
                traitsFrom(s.content).map((_r, i) => ({
                  label: `Trait ${i + 1}`,
                  end: "Opposite",
                  value: 0,
                })),
              )
            : kind === "Collection"
              ? JSON.stringify(
                  collectionFrom(s.content).map((r, i) => ({
                    label: `Item ${i + 1}`,
                    detail: "",
                    color: r.color,
                  })),
                )
              : "",
      };
    });
  const visible=new Set(normalized.flatMap(({design:d})=>d.order.filter(k=>!d.hidden.includes(k)&&!d.removed?.includes(k))))
  const example:Record<string,string>={}
  for(const key of visible){
    if(key.startsWith("__"))continue
    const value=key.startsWith("custom:")?draft.sections.find(s=>"custom:"+s.id===key)?.content:draft.fields[key]
    if(value)example[key]=Array.isArray(value)?value.join(", "):String(value)
  }
  const t = {
    example,
    id: crypto.randomUUID(),
    name: templateName.trim(),
    pages: normalized,
    sections,
  };
  return t;
}
