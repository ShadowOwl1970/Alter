import { createPortal } from "react-dom";
import { useState, useRef, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import "./activity.css";

const actions: Record<string, string> = {
  like: "liked your post",
  comment: "commented on your post",
  follow: "followed you",
  invite: "invited you to a conversation",
  interest: "responded to your inquiry",
  interest_accepted: "accepted your request",
  interest_declined: "declined your request",
  submission: "submitted a character",
  world_approved: "approved your character",
  world_changes: "requested character changes",
  world_declined: "declined your character",
};
type Item = {
  id: string;
  kind: string;
  target: string;
  pen?: string;
  label?: string;
  created: string;
  seen: boolean;
};
function dayOf(created:string){
 const now=new Date(),date=new Date(created)
 if(now.toDateString()===date.toDateString())return "Today"
 now.setDate(now.getDate()-1)
 return now.toDateString()===date.toDateString()?"Yesterday":"Earlier"
}
function category(kind:string){
 if(["like","comment","follow"].includes(kind))return "Showcase"
 if(kind==="invite")return "Messages"
 return kind.startsWith("interest")?"Match":"Worlds"
}
type Feed = { staff: boolean; through: string; items: Item[] };
type Ticket = {
  id: string;
  kind: string;
  reason: string;
  created: string;
  details: string;
  evidence: Record<string, string>;
  image: boolean;
};
async function call<T>(task: string, options: object = {}): Promise<T> {
  const { data, error } = await supabase.rpc("alter_activity_api", {
    task,
    options,
  });
  if (error)
    throw Error(
      error.code === "P0001"
        ? error.message
        : error.code === "PGRST202"
          ? "Apply Alter-10.9.0.sql to enable activity."
          : "Unable to load activity. Please retry.",
    );
  return data;
}

export function ReportMessage({ id, code }: { id: string; code?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [opened, open] = useState(false);
  useEffect(() => {
    if (opened && !ref.current?.open) ref.current?.showModal();
  }, [opened]);
  const [reason, choose] = useState("Harassment");
  const [details, write] = useState("");
  const [busy, wait] = useState(false);
  const [status, tell] = useState("");
  const [sent, done] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="Report message"
        title="Report message"
        onClick={() => open(true)}
      >
        ⚑
      </button>
      {opened &&
        createPortal(
          <dialog
            onClose={() => open(false)}
            ref={ref}
            className="alter-activity report-dialog"
            aria-label="Report message"
          >
            <h2>Report message</h2>
            {sent ? (
              <p role="status">Report submitted for review.</p>
            ) : (
              <>
                <p>
                  Moderators will receive a copy of this message, its attached
                  image if present, and your explanation.
                </p>
                <label>
                  Reason
                  <select
                    value={reason}
                    onChange={(e) => choose(e.target.value)}
                  >
                    {[
                      "Spam",
                      "Harassment",
                      "Inappropriate content",
                      "Stolen work",
                      "Other",
                    ].map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Additional details
                  <textarea
                    rows={4}
                    value={details}
                    maxLength={1000}
                    onChange={(e) => write(e.target.value)}
                  />
                </label>
                {status && <p role="alert">{status}</p>}
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    wait(true);
                    try {
                      await call("report", {
                        id,
                        code,
                        kind: code ? "world" : "chat",
                        reason,
                        details,
                      });
                      done(true);
                      write("");
                    } catch (e) {
                      tell(String(e));
                    } finally {
                      wait(false);
                    }
                  }}
                >
                  Submit report
                </button>
              </>
            )}
            <button type="button" onClick={() => ref.current?.close()}>
              {sent ? "Close" : "Cancel"}
            </button>
          </dialog>,
          document.body,
        )}
    </>
  );
}

function Queue() {
  const [items, set] = useState<Ticket[]>();
  const [status, report] = useState("");
  const [busy, wait] = useState(false);
  const [image, view] = useState<{ id: string; src: string }>();
  useEffect(() => {
    let live = true;
    call<Ticket[]>("queue")
      .then((rows) => {
        if (live) set(rows);
      })
      .catch((e) => {
        if (live) report(String(e));
      });
    return () => {
      live = false;
    };
  }, []);
  async function decide(task: string, id: string) {
    if (
      task === "remove" &&
      !confirm(
        "Remove the reported content permanently and resolve this report?",
      )
    )
      return;
    wait(true);
    report("");
    try {
      if (task === "image") {
        view({ id, src: await call<string>(task, { id }) });
        return;
      }
      await call(task, { id });
      set(await call<Ticket[]>("queue"));
      view(undefined);
    } catch (e) {
      report(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <>
      {status && <p role="alert">{status}</p>}
      {!items && !status && <p>Loading reports…</p>}
      {items?.length === 0 && <p>No reports awaiting your review.</p>}
      {items?.map((t) => (
        <section key={t.id}>
          <strong>
            {t.reason} · {t.kind}
          </strong>
          <small>{new Date(t.created).toLocaleString()}</small>
          {t.details && <p>{t.details}</p>}
          <details>
            <summary>Review evidence</summary>
            {Object.entries(t.evidence)
              .filter(
                ([k, v]) =>
                  typeof v === "string" && !["id", "post"].includes(k),
              )
              .map(([k, v]) => (
                <p key={k}>
                  <b>{k}</b> {v}
                </p>
              ))}
            {t.image &&
              (image?.id === t.id ? (
                <img src={image.src} alt="Reported attachment" />
              ) : (
                <button
                  disabled={busy}
                  onClick={() => void decide("image", t.id)}
                >
                  Reveal attachment
                </button>
              ))}
          </details>
          {["comment", "world", "chat"].includes(t.kind) && (
            <button disabled={busy} onClick={() => void decide("remove", t.id)}>
              Remove content
            </button>
          )}
          <button disabled={busy} onClick={() => void decide("resolve", t.id)}>
            Mark resolved
          </button>
          <button disabled={busy} onClick={() => void decide("dismiss", t.id)}>
            Dismiss
          </button>
        </section>
      ))}
    </>
  );
}

export default function Activity({
  opened,onOpen,badge=true,visit,supportCount,openSupport,messageCount,openMessages,
}: {
  opened:boolean;onOpen:()=>void; messageCount:number; openMessages:()=>void; supportCount:number; openSupport:()=>void; badge?:boolean;visit: (kind: string, target: string) => void;
}) {
  const [feed, set] = useState<Feed>();
  const [error, report] = useState("");
  const [tab, select] = useState("Recent");
  const [filter,change]=useState("")
  const bell=useRef<HTMLButtonElement>(null)
  const heading=useRef<HTMLHeadingElement>(null)
  useEffect(()=>{if(opened)heading.current?.focus({preventScroll:true})},[opened])
  const seq = useRef(0);
  const load = useCallback(async (task = "list", opts = {}) => {
    const current = ++seq.current;
    try {
      const data = await call<Feed>(task, opts);
      if (current === seq.current) {
        set(data);
        report("");
      }
    } catch (e) {
      if (current === seq.current) report(String(e));
    }
  }, []);
  useEffect(() => {
    function check() {
      if (!document.hidden) void load();
    }
    check();
    const timer = setInterval(check, 30000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [load]);
  const unread = feed?.items.filter((i) => !i.seen) ?? [];
  const count = unread.length + supportCount + messageCount;
  const items = (tab === "Unread" ? unread : feed?.items)?.filter(i=>!filter||category(i.kind)===filter);
  return (
    <>
      <button
        type="button"
        ref={bell} className="profile-avatar activity-bell"
        aria-label={badge?"Activity · " + count + " unread":"Activity"}
        title="Activity" aria-expanded={opened}
        onClick={() => {
          onOpen();if(opened)return;
          select("Recent");change("");
          window.dispatchEvent(new Event("alter-refresh-unread"));

          void load();
        }}
      >
        <svg
          width="23"
          height="23"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 10a7 7 0 0 1 14 0c0 5 2 6 2 7H3c0-1 2-2 2-7M10 20q2 3 4 0M12 2v1" />
        </svg>
        {badge && count > 0 && <b aria-hidden="true">{count > 99 ? "99+" : count}</b>}
      </button>
      {opened&&<aside className="moon-drawer alter-activity" aria-label="Notifications">
        <header className="pulse-head">
          <div><small>✦　Activity</small><h2 tabIndex={-1} ref={heading}>Notifications</h2></div>
          <button aria-label="Close notifications" onClick={()=>{onOpen();bell.current?.focus()}}>×</button>
        </header>
        <div className="activity-tabs">
          {["Recent","Unread",...(feed?.staff?["Reports"]:[])].map(t=>
            <button key={t} aria-pressed={tab===t} onClick={()=>{select(t);change("")}}>{t}{t==="Unread"&&count>0?" · "+count:""}</button>)}
        </div>
        {tab!=="Reports"&&<div className="pulse-tools">
          <select aria-label="Filter notifications" value={filter} onChange={e=>change(e.target.value)}>
            <option value="">All activity</option>
            {["Showcase","Match","Messages","Worlds","Support"].map(k=><option key={k}>{k}</option>)}
          </select>
          {!!unread.length&&!filter&&<button onClick={()=>void load("all",{through:feed?.through})}>Mark activity read</button>}
        </div>}
        {error && (
          <p role="alert">
            {error} <button onClick={() => void load()}>Retry</button>
          </p>
        )}
        {tab === "Reports" && feed?.staff ? (
          <Queue />
        ) : (
          <>
            {!feed && !error && <p>Checking activity…</p>}
            {messageCount > 0 && (!filter||filter==="Messages") && (
              <section className="pulse-shortcut" data-new="true">
                <button type="button" className="activity-link" onClick={() => {openMessages()}}>
                  Messages · {messageCount} unread →
                </button>
              </section>
            )}
            {supportCount > 0 && (!filter||filter==="Support") && (
              <section className="pulse-shortcut" data-new="true">
                <button className="activity-link" onClick={() => {openSupport()}}>
                  Support updates · {supportCount} unread →
                </button>
              </section>
            )}
            {!(messageCount&&(!filter||filter==="Messages")) && !(supportCount&&(!filter||filter==="Support")) && items?.length === 0 && (
              <p>
                {filter?"No matching activity.":tab === "Unread"
                  ? "You’re caught up."
                  : "No recent activity yet."}
              </p>
            )}
            {items?.map((i,index) => (
              <div key={i.id}>
                {(!index||dayOf(i.created)!==dayOf(items[index-1].created))&&<h3 className="pulse-day">{dayOf(i.created)}</h3>}
                <section className="pulse-row" data-new={!i.seen}>
                <b className="pulse-icon" aria-hidden="true">{({Showcase:"✦",Worlds:"◎",Match:"♡",Messages:"✉"})[category(i.kind)]}</b>
                <button
                  className="activity-link"
                  onClick={() => {
                    if (!i.seen) void load("seen", { id: i.id });
                    onOpen();
                    visit(i.kind, i.target);
                  }}
                >
                  <small>{category(i.kind)} · <time dateTime={i.created} title={new Date(i.created).toLocaleString()}>{new Date(i.created).toLocaleString(undefined,dayOf(i.created)==="Earlier"?{month:"short",day:"numeric"}:{hour:"numeric",minute:"2-digit"})}</time></small>
                  <strong>{i.pen || "A writer"}</strong>{" "}
                  {actions[i.kind] ?? "sent an update"}
                  {i.label && <span>{i.label}</span>}

                </button>
                {!i.seen && (
                  <button className="pulse-read" title="Mark read" aria-label={"Mark read · "+(i.pen||"A writer")+" "+(i.label||i.kind)} onClick={() => void load("seen", { id: i.id })}>
                    ✓
                  </button>
                )}
              </section></div>
            ))}
          </>
        )}
      </aside>}
    </>
  );
}
