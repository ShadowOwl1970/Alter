import { useState } from "react";
import "./channelControls.css";

type Change = "create" | "rename" | "delete";
export default function ChannelControls({
  current,
  world = false,
  disabled = false,
  save,
}: {
  current?: { name: string; kind: string };
  world?: boolean;
  disabled?: boolean;
  save: (action: Change, name: string, kind: string) => Promise<void>;
}) {
  const [action, pick] = useState<Change>();
  const [name, write] = useState("");
  const [kind, choose] = useState("IC");
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  function open(next?: Change) {
    pick(next);
    report("");
    write(next === "rename" ? (current?.name ?? "") : "");
    choose(next === "create" ? "IC" : (current?.kind ?? "IC"));
  }
  async function submit() {
    if (!action || busy || disabled || (action !== "delete" && !name.trim()))
      return;
    wait(true);
    try {
      await save(action, name.trim(), kind);
      open();
    } catch (e) {
      report(e instanceof Error ? e.message : "Could not update channel.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="channel-controls" role="group" aria-label="Manage channels">
      {!action ? (
        <>
          <button
            type="button"
            disabled={disabled}
            onClick={() => open("create")}
          >
            ＋ Add channel
          </button>
          {current && (
            <>
              <button
                type="button"
                disabled={disabled}
                onClick={() => open("rename")}
              >
                Rename
              </button>
              <button
                className="remove-channel"
                type="button"
                disabled={disabled}
                onClick={() => open("delete")}
              >
                Delete channel
              </button>
            </>
          )}
        </>
      ) : (
        <>
          {action === "delete" ? (
            <span role="alert">
              Permanently delete #{current?.name} and all its messages?
            </span>
          ) : (
            <>
              {action === "create" && (
                <select
                  aria-label="Channel type"
                  value={kind}
                  disabled={busy}
                  onChange={(e) => choose(e.target.value)}
                >
                  <option>IC</option>
                  <option>OOC</option>
                  {world && (
                    <option value="INFO">Guide · owner posts only</option>
                  )}
                </select>
              )}
              <input
                autoFocus
                aria-label="Channel name"
                disabled={busy}
                placeholder="Channel name"
                value={name}
                maxLength={world ? 48 : 32}
                onChange={(e) => write(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void submit();
                  }
                  if (e.key === "Escape") {
                    e.preventDefault();
                    open();
                  }
                }}
              />
            </>
          )}
          <button
            type="button"
            className={action === "delete" ? "remove-channel" : "sc-main"}
            disabled={
              disabled ||
              busy ||
              (action !== "delete" && !name.trim()) ||
              (action === "rename" && name.trim() === current?.name)
            }
            onClick={() => void submit()}
          >
            {action === "create"
              ? "Create channel"
              : action === "rename"
                ? "Save name"
                : "Delete permanently"}
          </button>
          <button type="button" disabled={busy} onClick={() => open()}>
            Cancel
          </button>
          {error && <span role="alert">{error}</span>}
        </>
      )}
    </div>
  );
}
