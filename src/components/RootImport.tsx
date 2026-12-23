import {limits,full} from "./libraryFile"
import { useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { fetchCloudRecords, uploadCloudCharacter } from "./CharacterCloudSync";
import type { CloudCharacter } from "./CharacterCloudSync";
import { planImport, readRootCharacters, toStudio } from "./rootImport";
import type { Candidate } from "./rootImport";
import { stampEdit } from "./characterRecency";

type Props = {
  user: string;
  defaults: Record<string, string>;
  local: () => CloudCharacter[];
  pending: () => Record<string, unknown>;
  commit: (c: CloudCharacter, revision: number) => void;
};
export default function RootImport({
  user,
  defaults,
  local,
  pending,
  commit,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Candidate[]>([]);
  const [checked, choose] = useState<string[]>([]);
  const [busy, working] = useState(false);
  const [status, report] = useState("");
  const [account, show] = useState("");
  const capacity=useRef(0);
  const reader = readRootCharacters;
  if (!reader) return null;
  async function session() {
    const { data, error } = await supabase.auth.getSession();
    if (error || data.session?.user.id !== user) throw Error("Session changed");
    return data.session.user.email || user;
  }
  async function review() {
    show(await session());
    const [source, cloud] = await Promise.all([
      reader!(),
      fetchCloudRecords(user),
    ]);
    if (cloud.length >= 1000) throw Error("Library limit");
    capacity.current=Math.max(0,limits.character-new Set([...local(),...cloud.map(r=>r.character)].map(c=>c.id)).size)
    return planImport(
      user,
      source,
      [...local(), ...cloud.map((r) => r.character)],
      pending(),
    );
  }
  async function run(save: boolean) {
    if (busy) return;
    working(true);
    if (!dialog.current?.open) dialog.current?.showModal();
    report(save ? "Saving to Studio…" : "Checking both libraries…");
    let count = 0;
    try {
      const fresh = await review();
      if (!save) {
        setRows(fresh);
        choose(fresh.filter((r) => !r.reason).slice(0,capacity.current).map((r) => r.id));
        report(
          fresh.length
            ? (capacity.current? "Open character slots: "+capacity.current : full("character"))
            : "No characters found for this Root account.",
        );
        return;
      }
      if(checked.length>capacity.current){report(full("character"));return}
      for (const row of fresh) {
        if (
          row.reason ||
          !checked.includes(row.id) ||
          !rows.some(
            (r) =>
              r.id === row.id &&
              r.name === row.name &&
              r.avatarUrl === row.avatarUrl,
          )
        )
          continue;
        await session();
        if (!dialog.current?.isConnected) return;
        const character = stampEdit(toStudio(row, defaults));
        const revision = await uploadCloudCharacter(user, character, 0);
        count++;
        commit(character, revision);
      }
      report(
        `Imported ${count} of ${checked.length} selected. ` +
          (count < checked.length
            ? "Reopen to review changes or conflicts."
            : "Your Root proxies are unchanged."),
      );
      setRows([]);
      choose([]);
    } catch {
      report(
        `Confirmed ${count} saves. Check your Root connection and Studio sign-in, then reopen to retry. Import pauses at 1,000 cloud records to avoid missing duplicates.`,
      );
      setRows([]);
      choose([]);
    } finally {
      working(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="alter-load-button"
        onClick={() => void run(false)}
      >
        Import from Root
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="root-import-heading"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => {
          setRows([]);
          choose([]);
          show("");
        }}
        style={{
          background: "#24212f",
          color: "#faf8ff",
          border: "1px solid #72648d",
          borderRadius: 18,
          width: "min(30rem,85vw)",
          maxHeight: "80dvh",
          padding: 22,
          overflow: "auto",
          overflowWrap: "anywhere",
        }}
      >
        <h2 id="root-import-heading">Import from Root</h2>
        {account && (
          <p>
            Studio account <strong>{account}</strong>
          </p>
        )}
        <p>
          Copy names and HTTPS portrait links into your private library. Proxy
          settings stay in Root. Saving a new name or public HTTPS portrait here also updates the linked Root proxy.
        </p>
        <p role="status">{status}</p>
        {rows.map((row) => (
          <label
            key={row.id}
            style={{
              display: "flex",
              gap: 12,
              alignItems: "center",
              padding: "12px 0",
              borderTop: "1px solid #484155",
            }}
          >
            <input
              type="checkbox"
              style={{ width: 18, height: 18 }}
              disabled={busy || !!row.reason || (!checked.includes(row.id)&&checked.length>=capacity.current)}
              checked={!row.reason && checked.includes(row.id)}
              onChange={(e) =>
                choose(
                  e.target.checked
                    ? [...checked, row.id]
                    : checked.filter((id) => id !== row.id),
                )
              }
            />
            <span>
              {row.name}{" "}
              {row.reason ? (
                <small> · {row.reason}</small>
              ) : row.missingArt ? (
                <small> · Portrait needs manual upload</small>
              ) : null}
            </span>
          </label>
        ))}
        <div
          style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}
        >
          <button
            type="button"
            className="alter-load-button"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
          {!!rows.length && (
            <button
              type="button"
              className="alter-primary"
              disabled={busy || !checked.length}
              onClick={() => void run(true)}
            >
              Import selected ({checked.length})
            </button>
          )}
        </div>
      </dialog>
    </>
  );
}
