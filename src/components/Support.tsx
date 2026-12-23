import { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";
import "./support.css";
type Update = {
  rev: number;
  kind: "note" | "reply" | "status";
  message: string;
  created: string;
  author?: string;
};
type Ticket = {
  id: string;
  category: string;
  area: string;
  status: string;
  created: string;
  body: string;
  excerpt: string;
  mail: string;
  writer: string;
  events: Update[];
  rev: number;
  unread: boolean;
};
const states = ["Received", "Reviewing", "Completed", "Closed"];
const stamp = (s: string) => new Date(s).toLocaleString();
async function api<T>(task: string, options: object = {}): Promise<T> {
  const { data, error } = await supabase.rpc("alter_support_api", {
    task,
    options,
  });
  if (error)
    throw Error(
      error.code === "P0001"
        ? error.message
        : "Support unavailable. Check your connection and try again.",
    );
  return data;
}
export function useSupport() {
  const [data, set] = useState({ admin: false, unread: 0 });
  useEffect(() => {
    let live = true,
      seq = 0;
    const load = async () => {
      if (document.hidden) return;
      const n = ++seq;
      try {
        const result = await api<typeof data>("access");
        if (live && n === seq) set(result);
      } catch {
        if (live && n === seq) set({ admin: false, unread: 0 });
      }
    };
    void load();
    const timer = setInterval(load, 60000);
    window.addEventListener("focus", load);
    window.addEventListener("alter-support", load);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", load);
      window.removeEventListener("alter-support", load);
    };
  }, []);
  return data;
}
function History({ events }: { events: Update[] }) {
  return (
    <>
      {events.map((e) => (
        <article key={e.rev} className={"support-event " + e.kind}>
          <strong>
            {e.kind === "note"
              ? "Private staff note"
              : e.kind === "status"
                ? "Status changed"
                : "Support reply"}
          </strong>
          <small>
            {stamp(e.created)}
            {e.author ? " · " + e.author : ""}
          </small>
          <p>{e.message}</p>
        </article>
      ))}
    </>
  );
}
function Pages({
  offset,
  size,
  next,
  change,
}: {
  offset: number;
  size: number;
  next: boolean;
  change: (v: number) => void;
}) {
  if (!offset && !next) return null;
  return (
    <div className="support-row">
      <button disabled={!offset} onClick={() => change(offset - size)}>
        Previous
      </button>
      Page {1 + offset / size}
      <button disabled={!next} onClick={() => change(offset + size)}>
        Next
      </button>
    </div>
  );
}
export function SupportUpdates() {
  const [rows, set] = useState<Ticket[]>([]),
    [offset, page] = useState(0),
    [tick, bump] = useState(0),
    [error, warn] = useState("");
  useEffect(() => {
    let live = true;
    warn("");
    api<Ticket[]>("mine", { offset })
      .then((r) => {
        if (live) set(r);
      })
      .catch(() => {
        if (live) warn("Could not load replies.");
      });
    return () => {
      live = false;
    };
  }, [offset, tick]);
  return (
    <section className="support-ui">
      <div className="support-row">
        <h3>Support updates</h3>
        <button onClick={() => bump((x) => x + 1)}>Refresh replies</button>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        !rows.length && <p>No replies or status changes yet.</p>
      )}
      {rows.slice(0, 10).map((t) => (
        <details key={t.id} className="support-thread">
          <summary>
            <span><strong>{t.category}</strong>
              <small>{t.unread && <b>● New · </b>}Request #{t.id.slice(0, 8)}</small>
            </span>
            <span className="support-state">{t.status}</span>
          </summary>
          <History events={t.events} />
          {t.unread && (
            <button
              onClick={async () => {
                try {
                  await api("seen", { id: t.id, rev: t.events[0].rev });
                  bump((x) => x + 1);
                  window.dispatchEvent(new Event("alter-support"));
                } catch {
                  warn("Could not mark as read.");
                }
              }}
            >
              Mark as read
            </button>
          )}
        </details>
      ))}
      <Pages offset={offset} size={10} next={rows.length > 10} change={page} />
    </section>
  );
}
function Detail({ id, back }: { id: string; back: () => void }) {
  const [item, set] = useState<Ticket>(),
    [reply, write] = useState(""),
    [note, record] = useState(""),
    [status, pick] = useState(""),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [feedback, report] = useState(""),
    [tick, reload] = useState(0);
  useEffect(() => {
    let live = true;
    wait(true);
    warn("");
    api<Ticket>("detail", { id })
      .then((t) => {
        if (live) {
          set(t);
          pick(t.status);
        }
      })
      .catch((e) => {
        if (live) {
          set(undefined);
          warn(e.message);
        }
      })
      .finally(() => {
        if (live) wait(false);
      });
    return () => {
      live = false;
    };
  }, [id, tick]);
  async function save(task: string, message: string) {
    if (!item || busy) return;
    wait(true);
    warn("");
    report("");
    try {
      await api(task, { id, message, rev: item.rev });
      if (task === "reply") write("");
      if (task === "note") record("");
      report(
        task === "note"
          ? "Private note saved."
          : task === "reply"
            ? "Reply sent in Alter."
            : "Status updated.",
      );
      reload((n) => n + 1);
      window.dispatchEvent(new Event("alter-support"));
    } catch (e) {
      warn(e instanceof Error ? e.message : "Save failed.");
      wait(false);
    }
  }
  return (
    <>
      <div className="support-row">
        <button
          disabled={busy}
          onClick={() => {
            if (!(reply || note) || window.confirm("Discard unsent text?"))
              back();
          }}
        >
          ← All requests
        </button>
        <button disabled={busy} onClick={() => reload((n) => n + 1)}>
          Reload request
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <p role="status">{busy ? "Working…" : feedback}</p>
      {item && (
        <>
          <h3>
            {item.category} · {item.area}
          </h3>
          <small>
            Ticket {item.id} · {stamp(item.created)}
          </small>
          <small>Account {item.writer}</small>
          <p className="support-event">{item.body}</p>
          {item.category === "Delete account" && (
            <p className="support-caution">
              Verify ownership before taking action. Changing a ticket status
              never deletes the account.
            </p>
          )}
          <fieldset disabled={busy}>
            <legend>Writer updates</legend>
            <small>The writer can see status changes and replies in Alter.</small>
            <div className="support-row">
              <select
                aria-label="New status"
                value={status}
                onChange={(e) => pick(e.target.value)}
              >
                {states.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <button
                disabled={item.status === status}
                onClick={() => save("status", status)}
              >
                Update status
              </button>
            </div>
            <label>
              Reply in Alter
              <textarea
                maxLength={3000}
                rows={3} placeholder="Write a reply to the writer…"
                value={reply}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <button
              className="support-primary"
              disabled={!reply.trim()}
              onClick={() => save("reply", reply)}
            >
              Send reply
            </button>
          </fieldset>
          <fieldset disabled={busy} className="note">
            <legend>Staff notes</legend>
            <small>Only support admins can see these notes.</small>
            <label>
              Private note
              <textarea
                maxLength={3000}
                rows={2} placeholder="Add context for the support team…"
                value={note}
                onChange={(e) => record(e.target.value)}
              />
            </label>
            <button disabled={!note.trim()} onClick={() => save("note", note)}>
              Save private note
            </button>
          </fieldset>
          <h3>Request history</h3>
          {item.events.length ? <History events={item.events} /> : <p>No updates yet.</p>}
        </>
      )}
    </>
  );
}
const initial = { category: "", status: "", search: "", from: "", until: "" };
function day(value: string, plus: number) {
  if (!value) return "";
  const date = new Date(value + "T00:00:00");
  date.setDate(date.getDate() + plus);
  return date.toISOString();
}
export default function Support() {
  const [filter, set] = useState(initial),
    [rows, show] = useState<Ticket[]>([]),
    [offset, page] = useState(0),
    [tick, bump] = useState(0),
    [id, open] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(true);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (id) {
      top.current?.focus();
      return;
    }
    let live = true;
    wait(true);
    warn("");
    show([]);
    const timer = setTimeout(async () => {
      try {
        if (filter.from && filter.until && filter.from > filter.until)
          throw Error("End date must be on or after the start date.");
        const r = await api<Ticket[]>("list", {
          ...filter,
          offset,
          search: filter.search.trim(),
          from: day(filter.from, 0),
          until: day(filter.until, 1),
        });
        if (live) show(r);
      } catch (e) {
        if (live)
          warn(e instanceof Error ? e.message : "Could not load requests.");
      } finally {
        if (live) wait(false);
      }
    }, 220);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [filter, offset, tick, id]);
  function change(key: string, value: string) {
    page(0);
    set({ ...filter, [key]: value });
  }
  return (
    <div className="support-ui" tabIndex={-1} ref={top}>
      {id ? (
        <Detail id={id} back={() => open("")} />
      ) : (
        <>
          <div className="support-row">
            <button
              onClick={() => {
                page(0);
                set({ ...initial, category: "Delete account" });
              }}
            >
              Deletion requests
            </button>
            <button
              onClick={() => {
                page(0);
                set(initial);
              }}
            >
              Clear filters
            </button>
            <button onClick={() => bump((n) => n + 1)}>Refresh queue</button>
          </div>
          <label>
            Search requests
            <input
              type="search"
              placeholder="Ticket ID or request text"
              value={filter.search}
              onChange={(e) => change("search", e.target.value)}
            />
          </label>
          <div className="support-filters">
            {(["category", "status"] as const).map((k) => (
              <label key={k}>
                {k === "category" ? "Category" : "Status"}
                <select
                  value={filter[k]}
                  onChange={(e) => change(k, e.target.value)}
                >
                  <option value="">All</option>
                  {(k === "category"
                    ? [
                        "Bug",
                        "Suggestion",
                        "Accessibility",
                        "Privacy request",
                        "Delete account",
                      ]
                    : states
                  ).map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              From
              <input
                type="date"
                value={filter.from}
                onChange={(e) => change("from", e.target.value)}
              />
            </label>
            <label>
              Through
              <input
                type="date"
                value={filter.until}
                onChange={(e) => change("until", e.target.value)}
              />
            </label>
          </div>
          <p role="status">
            {busy
              ? "Loading requests…"
              : error ||
                (!rows.length
                  ? "No matching requests."
                  : "Newest requests first")}
          </p>
          {rows.slice(0, 15).map((t) => (
            <button
              className="support-card"
              key={t.id}
              onClick={() => open(t.id)}
            >
              <strong>
                {t.category} · {t.area}
              </strong>
              <span className="support-state">{t.status}</span>
              <span className="support-preview">{t.excerpt}</span>
              <small>
                {stamp(t.created)} · {t.id.slice(0, 8)} · Email{" "}
                {t.mail || "untracked"}
              </small>
            </button>
          ))}
          <Pages
            offset={offset}
            size={15}
            next={rows.length > 15}
            change={page}
          />
        </>
      )}
    </div>
  );
}
