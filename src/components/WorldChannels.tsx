import {Fragment} from "react"
import {ReportMessage} from "./Activity"
import ChannelControls from "./ChannelControls"
import { compress } from "./compressArtwork";
import WorldNpc, { type Npc } from "./WorldNpc";
type Character = { id: string; portrait?: string };
import { useEffect, useRef, useState } from "react";
import { worldCall } from "./worldChannelApi";
import type { Room } from "./worldShareModel";
import "./worldChannels.css";

type Channel = {
  id: string;
  name: string;
  kind: "IC" | "OOC" | "INFO" | "NOTES";
};
type Index = {
  npcs: Npc[];
  member: boolean;
  active: boolean;
  channels: Channel[];
};
type Post = {
  portrait?: string;
  image: boolean;
  edited: boolean;
  reply?: string;
  dice?: { values: number[]; sides: number; total: number };
  reactions?: { emoji: string; amount: number; mine: boolean }[];
  mine: boolean;
  id: string;
  speaker: string;
  host: boolean;
  created: string;
  body: string;
};

export default function WorldChannels({
  room,
  characters = [],
  inbox = false,inline=false,cache,historyKey,
}: {
  room: Room;
  characters?: Character[];
  historyKey?:string;inbox?: boolean;inline?:boolean;cache?:Map<string,Record<string,string>>;
}) {
  const [index, setIndex] = useState<Index>();
  const [selected, pick] = useState(()=>{
    try{return historyKey?localStorage.getItem(historyKey)??"":""}catch{return ""}
  });
  const [busy, wait] = useState(false);
  const [error, report] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>(()=>cache?.get(room.code)??{});
  useEffect(()=>{cache?.set(room.code,drafts)},[cache,room.code,drafts]);
  const dialog = useRef<HTMLDialogElement>(null);
  const [notes, toggle] = useState(false);
  const [syncIssue, syncReport] = useState("");
  useEffect(() => {
    if (!index || busy) return;
    let stopped = false;
    let timer: number;
    async function sync() {
      try {
        const updated = await worldCall<Index>(room.code, "list");
        if (stopped) return;
        syncReport("");
        setIndex(updated);
      } catch (e) {
        if (stopped) return;
        if (String(e).includes("unavailable.")) {
          dialog.current?.close();
          report(String(e));
        } else {
          syncReport("Connection interrupted. Retrying…");
          timer = window.setTimeout(sync, 5000);
        }
      }
    }
    timer = window.setTimeout(sync, 8000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [index, busy, room.code]);
  const shared = index?.channels.find((c) => c.kind === "NOTES");
  function draft(c: Channel) {
    return {
      text: drafts[c.id] ?? "",
      write: (value: string) => setDrafts((old) => ({ ...old, [c.id]: value })),
    };
  }
  const current =
    index?.channels.find((c) => c.id === selected && c.kind!=="NOTES") ??
    index?.channels.find((c) => c.kind === "IC") ??
    index?.channels.find(c=>c.kind!=="NOTES");
  useEffect(()=>{
    if(historyKey&&current?.id){
      try{localStorage.setItem(historyKey,current.id)}catch{/* Storage can be unavailable. */}
    }
  },[historyKey,current?.id])
  async function manage(action: string, params: Record<string, unknown> = {}) {
    wait(true);
    report("");
    try {
      if (action !== "list") {
        const id = await worldCall<string>(room.code, action, params);
        if (action === "delete") {
          pick("");
        } else pick(id);

      }
      const result = await worldCall<Index>(room.code, "list");
      setIndex(result);
      if (!inline && action === "list" && !dialog.current?.open)
        dialog.current?.showModal();
    } catch (e) {
      if(action!=="list")throw e;
      report(String(e));
    } finally {
      wait(false);
    }
  }
  useEffect(()=>{if(inline)void manage("list")},[inline,room.code])
  const content=index && (
          <div className="wr-shell">
            {syncIssue && <small role="status">{syncIssue}</small>}
            <div className="wr-top">
              <strong>{room.preview.name}</strong>
              <button
                type="button"
                disabled={busy}
                onClick={() => void manage("list")}
              >
                Refresh
              </button>
              {index.member && shared && (
                <button
                  type="button"
                  aria-expanded={notes}
                  onClick={() => toggle((v) => !v)}
                >
                  Notes
                </button>
              )}
              {!inline&&<button type="button" onClick={() => dialog.current?.close()}>
                Close
              </button>}
            </div>
            {error && <p role="alert">{error}</p>}
            <div
              className="wr-layout"
              data-notes={!!(notes && shared && index.member)}
            >
              <div className="wr-rail">
                {room.owner && (
                  <WorldNpc
                    code={room.code}
                    npcs={index.npcs ?? []}
                    refresh={() => manage("list")}
                  />
                )}
                <nav aria-label="World channels">
                  {(["INFO", "IC", "OOC"] as const).map((k) => {
                    const items = index.channels.filter((c) => c.kind === k);
                    return items.length ? (
                      <section key={k}>
                        <strong>
                          {
                            {
                              INFO: "Start here",
                              IC: "IC · Locations",
                              OOC: "OOC · Discussion",
                            }[k]
                          }
                        </strong>
                        {items.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            disabled={busy}
                            aria-pressed={c === current}
                            onClick={() => pick(c.id)}
                          >
                            # {c.name}
                          </button>
                        ))}
                      </section>
                    ) : null;
                  })}
                </nav>
              </div>
              <div className="wr-main">
                {room.owner&&<ChannelControls key={current?.id??"empty"} world disabled={busy} current={current} save={async(action,name,kind)=>{
                 await manage(action,{name,kind,channel:current?.id})
                }}/>}
                {!current&&<p>No channels yet.</p>}
                {current && (
                  <>
                    <div className="wr-top">
                      <strong>{current.name}</strong><span className="mail-lane">{current.kind==="IC"?"In character":current.kind==="OOC"?"Out of character":"Information"}</span>
                    </div>
                    <Thread
                      key={current.id}
                      characters={characters}
                      npcs={index.npcs ?? []}
                      room={room}
                      channel={current}
                      active={index.active}
                      {...draft(current)}
                    />
                  </>
                )}
              </div>
              {shared && index.member && (
                <aside hidden={!notes} className="wr-notes">
                  <section>
                    <strong>Shared notes</strong>
                    <Thread
                      room={room}
                      channel={shared}
                      active={index.active}
                      {...draft(shared)}
                    />
                  </section>
                  <Scratch code={room.code} />
                </aside>
              )}
            </div>
          </div>
        )
  if(inline)return <section className="world-channels world-room world-inline">
    {index?content:error?<p role="alert">{error} <button onClick={()=>void manage("list")}>Retry</button></p>:<p>Opening world…</p>}
  </section>
  return (
    <section className="world-channels">
      <button
        className={inbox ? "chat-room" : undefined}
        type="button"
        disabled={
          busy ||
          (!room.interactive &&
            !room.requests.some((r) => r.accepted) &&
            !room.owner)
        }
        onClick={() => void manage("list")}
      >
        {inbox ? (
          <>
            <strong>{room.preview.name}</strong>
            <small>World</small>
            <span>
              {room.owner
                ? "World creator"
                : room.requests.map((r) => r.accepted?.name).join(", ")}{" "}
              · {room.interactive ? "Open chat" : "Read only"}
            </span>
          </>
        ) : room.owner || room.requests.some((r) => r.accepted) ? (
          "Open world channels"
        ) : (
          "Read the world guide"
        )}
      </button>
      {!index && error && <p role="alert">{error}</p>}
      <dialog
        className="world-room"
        ref={dialog}
        onClose={() => {
          setIndex(undefined);
          toggle(false);
        }}
      >
        {content}
      </dialog>
    </section>
  );
}

type SavedNote = { body: string; revision: number };
function Scratch({ code }: { code: string }) {
  const [value, set] = useState<string>();
  const version = useRef(0);
  const [newer, compare] = useState<SavedNote>();
  const [retry, reload] = useState(0);
  const [status, report] = useState("");
  const [busy, wait] = useState(false);
  useEffect(() => {
    let live = true;
    worldCall<SavedNote>(code, "note_read")
      .then((v) => {
        if (live) {
          version.current = v.revision;
          set(v.body);
          report("");
        }
      })
      .catch((e) => {
        if (live) report(String(e));
      });
    return () => {
      live = false;
    };
  }, [code, retry]);
  return (
    <section>
      <strong>Private notes</strong>
      <textarea
        rows={5}
        maxLength={12000}
        aria-label="Private notes"
        disabled={busy || value === undefined}
        value={value ?? ""}
        onChange={(e) => {
          set(e.target.value);
          report("Unsaved");
        }}
      />
      <button
        type="button"
        disabled={busy || value === undefined}
        onClick={async () => {
          wait(true);
          try {
            version.current = await worldCall<number>(code, "save_note", {
              body: value,
              revision: version.current,
            });
            report("Saved");
          } catch (e) {
            if (String(e).includes("Another session")) {
              try {
                compare(await worldCall<SavedNote>(code, "note_read"));
              } catch {
                report("Could not retrieve the new version. Try again.");
              }
            }
            report(String(e));
          } finally {
            wait(false);
          }
        }}
      >
        Save private notes
      </button>{" "}
      <small role="status">{status}</small>
      {value === undefined && status && (
        <button type="button" onClick={() => reload((n) => n + 1)}>
          Retry loading
        </button>
      )}
      {newer && (
        <div>
          <strong>Newer saved version</strong>
          <p style={{ whiteSpace: "pre-wrap" }}>{newer.body}</p>
          <button
            type="button"
            onClick={() => {
              version.current = newer.revision;
              set(newer.body);
              compare(undefined);
              report("Loaded");
            }}
          >
            Use saved version
          </button>
          <button
            type="button"
            onClick={() => {
              version.current = newer.revision;
              compare(undefined);
              report("Draft retained. Save to replace the newer version.");
            }}
          >
            Keep my draft
          </button>
        </div>
      )}
    </section>
  );
}

function Attachment({
  code,
  channel,
  post,
}: {
  code: string;
  channel: string;
  post: string;
}) {
  const [src, set] = useState("");
  useEffect(() => {
    let live = true;
    worldCall<string>(code, "image", { channel, post })
      .then((v) => {
        if (live) set(v);
      })
      .catch(() => {
        if (live) set("error");
      });
    return () => {
      live = false;
    };
  }, [code, channel, post]);
  return src === "error" ? (
    <small>Image unavailable</small>
  ) : src ? (
    <img
      className="wr-picture"
      src={src}
      alt="Message attachment"
      onLoad={(e) => {
        const log = e.currentTarget.closest(".world-log");
        if (
          log &&
          log.scrollHeight - log.scrollTop - log.clientHeight <
            e.currentTarget.height + 65
        )
          log.scrollTop = log.scrollHeight;
      }}
    />
  ) : (
    <small>Loading image…</small>
  );
}

function Thread({
  characters = [],
  npcs = [],
  room,
  channel,
  active,
  text,
  write,
}: {
  room: Room;
  channel: Channel;
  characters?: Character[];
  npcs?: Npc[];
  active: boolean;
  text: string;
  write: (value: string) => void;
}) {
  const [npcId, chooseNpc] = useState("");
  const npc = npcs.find((n) => n.id === npcId);
  const [actionId, actions] = useState("")
  const [panel, expand] = useState("");
  const [qty, count] = useState(1);
  const [sides, die] = useState(20);
  const [reply, setReply] = useState<Post>();
  const [image, attach] = useState("");
  const upload = useRef<HTMLInputElement>(null);
  const guide = channel.kind === "INFO";
  const chat = channel.kind === "IC" || channel.kind === "OOC";
  const icons = ["❤️", "😂", "👍", "✨", "😮", "😢"];
  const choices = room.requests.filter((r) => r.accepted);
  const [request, choose] = useState(choices[0]?.id ?? "");

  const [posts, show] = useState<Post[]>([]);
  const [error, report] = useState("");
  const [failure, warn] = useState("");
  const [busy, wait] = useState(false);
  const [refresh, bump] = useState(0);
  const [before, page] = useState<string>();
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const character = channel.kind === "IC" && !room.owner;
  const speaker = choices.find((r) => r.id === request);
  useEffect(() => {
    let stopped = false;
    let timer: number;
    async function load() {
      try {
        const rows = await worldCall<Post[]>(room.code, "read", {
          channel: channel.id,
          before,
        });
        if (!stopped) {
          show(rows);
          report("");
        }
      } catch (e) {
        if (!stopped) {
          if (/unavailable|Approval required/.test(String(e))) show([]);
          report(String(e));
        }
      }
      if (!stopped) timer = window.setTimeout(load, 5000);
    }
    void load();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [room.code, channel.id, refresh, before]);
  useEffect(() => {
    if (log.current && follow.current)
      log.current.scrollTop = log.current.scrollHeight;
  }, [posts]);
  const missing = (!!npcId && !npc) || (character && !speaker);
  async function changePost(action: string, p: Post, emoji?: string) {
    const body =
      action === "edit" ? prompt("Edit message", p.body)?.trim() : undefined;
    if (
      (action === "edit" && !body) ||
      (action === "remove" && !confirm("Delete this message?"))
    )
      return;
    wait(true);
    warn("");
    try {
      await worldCall(room.code, action, {
        channel: channel.id,
        post: p.id,
        body,
        emoji,
      });
      expand("");
      bump((v) => v + 1);
    } catch (e) {
      warn(String(e));
    } finally {
      wait(false);
    }
  }
  const pending = useRef<{ key: string; nonce: string } | null>(null);
  const sending = useRef(false);
  async function send(roll = false) {
    if (busy || missing || !active || (!roll && !text.trim() && !image)) return;
    if (sending.current) return;
    sending.current = true;
    wait(true);
    warn("");
    try {
      const key = JSON.stringify([
        channel.id,
        character ? request : null,
        npc?.id,
        reply?.id,
        roll,
        roll ? [qty, sides] : [text, image],
      ]);
      if (pending.current?.key !== key)
        pending.current = { key, nonce: crypto.randomUUID() };
      const source = character
        ? characters.find((c) => c.id === speaker?.character)?.portrait
        : undefined;
      let portrait;
      if (source) {
        try {
          portrait = (await compress(source, true)).thumb;
        } catch {
          /* Match regular chats' initial fallback. */
        }
      }
      await worldCall(room.code, roll ? "roll" : "send", {
        channel: channel.id,
        request: character ? request : undefined,
        npcId: npc?.id,
        portrait,
        body: text,
        count: qty,
        sides,
        reply: reply?.id,
        image: roll ? undefined : image,
        nonce: pending.current.nonce,
      });
      pending.current = null;
      if (!roll) {
        write("");
        attach("");
      }
      setReply(undefined);
      expand("");
      follow.current = true;
      page(undefined);
      bump((v) => v + 1);
    } catch (e) {
      warn(String(e));
    } finally {
      sending.current = false;
      wait(false);
    }
  }
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <div className="world-actions">
        {posts.length === 60 && (
          <button
            type="button"
            onClick={() => {
              follow.current = true;
              page(posts[0].id);
            }}
          >
            Older messages
          </button>
        )}
        {before && (
          <button
            type="button"
            onClick={() => {
              follow.current = true;
              page(undefined);
            }}
          >
            Jump to latest
          </button>
        )}
      </div>
      <div
        className={"world-log wr-" + channel.kind}
        ref={log}
        role="log"
        aria-label={channel.name}
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}
      >
        {!posts.length && !error && (
          <p>
            {before
              ? "No earlier messages."
              : guide
                ? room.owner
                  ? "Post your " +
                    channel.name +
                    " here for everyone with the invite."
                  : "The world owner hasn’t posted here yet."
                : "No messages yet."}
          </p>
        )}
        {posts.map((p,index) => (
          <Fragment key={p.id}>
          {channel.kind!=="NOTES"&&(!index||new Date(posts[index-1].created).toDateString()!==new Date(p.created).toDateString())&&<time className="mail-date" dateTime={p.created}>{new Date(p.created).toLocaleDateString(undefined,{dateStyle:"medium"})}</time>}
          <article data-mine={p.mine}>
            {channel.kind === "IC" && (
              <span className="wr-avatar">
                {p.portrait ? (
                  <img src={p.portrait} alt="" />
                ) : (
                  Array.from(p.speaker)[0]
                )}
              </span>
            )}
            <strong>{p.speaker}</strong> {p.host && <small>Creator · </small>}
            <small>
              <time title={new Date(p.created).toLocaleString()}>{new Date(p.created).toLocaleString([], {month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}</time>
              {p.edited ? " · edited" : ""}
            </small>
            {p.reply && <blockquote>{p.reply}</blockquote>}
            {p.dice ? (
              <p>
                🎲 {p.dice.values.length}d{p.dice.sides} ·{" "}
                {p.dice.values.join(" + ")} = <b>{p.dice.total}</b>
              </p>
            ) : (
              <p>{p.body}</p>
            )}
            {p.image && (
              <Attachment code={room.code} channel={channel.id} post={p.id} />
            )}
            {p.reactions?.map((r) => (
              <button
                type="button"
                key={r.emoji}
                disabled={busy || !active || (guide && !room.owner)}
                aria-pressed={r.mine}
                onClick={() => void changePost("react", p, r.emoji)}
              >
                {r.emoji} {r.amount}
              </button>
            ))}
            {(!p.mine||active&&(!guide||room.owner)) && (
              <>
              <button className="wr-more" type="button" aria-label="World message actions" aria-expanded={actionId===p.id}
               onClick={()=>{actions(actionId===p.id?"":p.id);expand("")}}>•••</button>
              <div className="wr-tools">
                {!p.mine&&<ReportMessage id={p.id} code={room.code}/>}
                {active&&(!guide||room.owner)&&<>
                <button
                  type="button"
                  aria-label="React"
                  onClick={() => expand(panel === p.id ? "" : p.id)}
                >
                  ☺
                </button>
                <button
                  type="button"
                  aria-label="Reply"
                  onClick={() => setReply(p)}
                >
                  ↩
                </button>
                {p.mine && !p.dice && (
                  <button
                    type="button"
                    aria-label="Edit message"
                    onClick={() => void changePost("edit", p)}
                  >
                    ✎
                  </button>
                )}
                {(p.mine || room.owner) && (
                  <button
                    type="button"
                    aria-label="Delete message"
                    onClick={() => void changePost("remove", p)}
                  >
                    Delete
                  </button>
                )}
                </>}
              </div></>
            )}
            {panel === p.id && (
              <div>
                {icons.map((icon) => (
                  <button
                    key={icon}
                    type="button"
                    onClick={() => void changePost("react", p, icon)}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            )}
          </article></Fragment>
        ))}
      </div>
      {guide && (
        <small>
          Everyone with the invite can read this channel. Only the owner can
          post.
        </small>
      )}
      {guide && !room.owner ? null : !active ? (
        <p>Posting paused by the world owner.</p>
      ) : (
        <>
          {room.owner && channel.kind === "IC" ? (
            <div className="wr-top">
              {npc?.portrait && (
                <img width={34} height={34} src={npc.portrait} alt="" />
              )}
              <select
                aria-label="Post as"
                value={npcId}
                onChange={(e) => chooseNpc(e.target.value)}
              >
                <option value="">Narrator</option>
                {npcs.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </select>
              {npcId && !npc && (
                <small>Choose a current NPC or Narrator.</small>
              )}
            </div>
          ) : character ? (
            <label>
              Post as{" "}
              <select
                value={request}
                disabled={busy}
                onChange={(e) => choose(e.target.value)}
              >
                {choices.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.accepted?.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {reply && (
            <button type="button" onClick={() => setReply(undefined)}>
              ↩ {reply.speaker} · {reply.body.slice(0, 60)} ×
            </button>
          )}
          {image && (
            <button type="button" onClick={() => attach("")}>
              <img height={42} src={image} alt="Preview" /> Remove image
            </button>
          )}
          {panel === "dice" && (
            <div className="wr-top">
              <input
                aria-label="Number of dice"
                type="number"
                min={1}
                max={20}
                value={qty || ""}
                onChange={(e) => count(+e.target.value)}
              />{" "}
              d
              <input
                aria-label="Sides"
                type="number"
                min={2}
                max={1000}
                value={sides || ""}
                onChange={(e) => die(+e.target.value)}
              />
              <button
                type="button"
                disabled={
                  busy ||
                  missing ||
                  qty < 1 ||
                  qty > 20 ||
                  sides < 2 ||
                  sides > 1000 ||
                  !Number.isInteger(qty) ||
                  !Number.isInteger(sides)
                }
                onClick={() => void send(true)}
              >
                Roll for everyone
              </button>
            </div>
          )}
          {panel === "emoji" && (
            <div>
              {icons.map((icon) => (
                <button
                  type="button"
                  key={icon}
                  onClick={() => {
                    write((text + icon).slice(0, 4000));
                    expand("");
                  }}
                >
                  {icon}
                </button>
              ))}
            </div>
          )}
          <input
            type="file"
            hidden
            ref={upload}
            accept="image/*"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              wait(true);
              warn("");
              try {
                attach((await compress(file)).image);
              } catch {
                warn("Choose a smaller image.");
              } finally {
                wait(false);
              }
            }}
          />
          <div className="write-bar wr-compose">
            <button
              type="button"
              disabled={busy}
              aria-label="Add image"
              onClick={() => upload.current?.click()}
            >
              ＋
            </button>
            <textarea
              rows={1}
              maxLength={4000}
              disabled={busy}
              placeholder={channel.kind==="NOTES"?"Add a shared note…":channel.kind==="IC"?"Write in "+channel.name+"…":"Message #"+channel.name}
              aria-label={
                channel.kind === "NOTES" ? "Shared note" : "World message"
              }
              value={text}
              onChange={(e) => {
                write(e.target.value);
              }}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  if (!e.repeat) void send();
                }
              }}
            />
            {chat && (
              <button
                type="button"
                title="Roll dice"
                aria-label="Roll dice"
                aria-expanded={panel === "dice"}
                onClick={() => expand(panel === "dice" ? "" : "dice")}
              >
                ⚄
              </button>
            )}
            <button
              type="button"
              aria-label="Insert emoji"
              onClick={() => expand(panel === "emoji" ? "" : "emoji")}
            >
              ☺
            </button>
            <button
              type="button"
              aria-label="Send"
              disabled={busy || missing || (!text.trim() && !image)}
              onClick={() => void send()}
            >
              ➤
            </button>
          </div>
          {failure && <p role="alert">{failure}</p>}
        </>
      )}
    </>
  );
}
