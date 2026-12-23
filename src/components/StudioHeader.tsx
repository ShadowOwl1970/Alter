import type { ReactNode } from "react";

const descriptions: Record<string, string> = {
  Worlds: "Build settings, organize lore, and manage your worlds.",
  Roleplays: "Draft and publish inquiries to find writing partners in Match.",
  "Character Templates": "Create characters from saved layouts and questionnaires.",
  "World Templates": "Start a new world from a saved template.",
  "Roleplay Templates": "Reuse saved inquiries to start a new roleplay.",
};

export default function StudioHeader({ title, details, children }: {
  title: string;
  details?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="alter-studio-header">
      <div>
        <span className="alter-eyebrow">ALTER / STUDIO</span>
        <h2>{title}</h2>
        {details ?? <p>{descriptions[title]}</p>}
      </div>
      {children}
    </div>
  );
}
