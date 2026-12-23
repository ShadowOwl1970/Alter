import { useState } from "react";
import { compress } from "./compressArtwork";
import { worldCall } from "./worldChannelApi";

export type Npc = { id: string; name: string; bio: string; portrait?: string };
export default function WorldNpc({
  code,
  npcs,
  refresh,
}: {
  code: string;
  npcs: Npc[];
  refresh: () => Promise<void>;
}) {
  const [id, select] = useState("");
  const [name, rename] = useState("");
  const [bio, write] = useState("");
  const [portrait, set] = useState("");
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  function pick(value: string) {
    const profile = npcs.find((n) => n.id === value);
    select(value);
    rename(profile?.name ?? "");
    write(profile?.bio ?? "");
    set(profile?.portrait ?? "");
    report("");
  }
  async function save(remove = false) {
    if (
      remove &&
      !confirm(
        "Delete this NPC? Previous posts will keep their original name and portrait.",
      )
    )
      return;
    wait(true);
    report("");
    try {
      await worldCall(code, remove ? "npc_delete" : "npc_save", {
        id: id || undefined,
        name,
        bio,
        portrait,
      });
      await refresh();
      pick("");
    } catch (e) {
      report(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <details className="wr-npcs">
      <summary>NPC profiles · {npcs.length}</summary>
      <fieldset disabled={busy}>
        <select
          aria-label="NPC profile"
          value={id}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">New NPC</option>
          {npcs.map((n) => (
            <option key={n.id} value={n.id}>
              {n.name}
            </option>
          ))}
        </select>
        <input
          aria-label="NPC name"
          maxLength={60}
          placeholder="NPC name"
          value={name}
          onChange={(e) => rename(e.target.value)}
        />
        <textarea
          aria-label="Private NPC notes"
          placeholder="Private NPC notes"
          maxLength={1500}
          value={bio}
          onChange={(e) => write(e.target.value)}
        />
        {portrait && (
          <button type="button" onClick={() => set("")}>
            <img width={44} alt="" src={portrait} /> Remove portrait
          </button>
        )}
        <label>
          Portrait
          <input
            type="file"
            accept="image/*"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              wait(true);
              report("");
              try {
                set((await compress(file, true)).thumb);
              } catch {
                report("Choose a smaller PNG, JPEG or WebP image.");
              } finally {
                wait(false);
              }
            }}
          />
        </label>
        <button
          type="button"
          disabled={!name.trim()}
          onClick={() => void save()}
        >
          Save NPC
        </button>
        {id && (
          <button type="button" onClick={() => void save(true)}>
            Delete NPC
          </button>
        )}
        {error && <small role="alert">{error}</small>}
      </fieldset>
    </details>
  );
}
