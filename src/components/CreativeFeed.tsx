import Article,{CharacterPreview,PostMedia} from "./ShowcaseArticle"
import { useContext, useEffect, useRef, useState } from "react";
import { PenName } from "./penName";
import { parseTags } from "./discovery";
import { showcase, problem } from "./showcaseApi";
import { compress } from "./compressArtwork";
import type { Post } from "./showcaseModel";
import type { Card } from "./social";
import { maxArt, type SharedArt } from "./showcaseArt";

import "./creativeFeed.css";

export function Composer({
  post,
  finish,
  cancel,
}: {
  post?: Post;
  finish: () => void;
  cancel?: () => void;
}) {
  const pen = useContext(PenName);
  const [preview,review]=useState<string[]>()
  const [title, name] = useState(post?.title ?? "");
  const [body, write] = useState(post?.intro ?? "");
  const [showTags,toggleTags]=useState(!!post?.tags?.length)
  const [tags, tag] = useState(post?.tags?.join(", ") ?? "");
  const [art, set] = useState<SharedArt[]>(post?.art ?? []);
  const [error, fail] = useState("");
  const [busy, wait] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const source = useRef("");
  async function attach(files: File[]) {
    if (!files.length) return;
    if (art.length + files.length > maxArt)
      return fail("Choose up to four images per post.");
    fail("");
    wait("Preparing images…");
    try {
      const added = [];
      for (const file of files) added.push(await compress(file));
      set([...art, ...added]);
    } catch {
      fail(
        "Could not add these files. Try JPEG, PNG or WebP images up to 12 MB each.",
      );
    } finally {
      wait("");
    }
  }
  async function submit() {
    if (busy || !pen || (!body.trim() && !art.length)) return;
    fail("");
    wait("Saving…");
    try {
      source.current ||= crypto.randomUUID();
      await showcase("publish_visual", {
        kind: "creative",
        source: source.current,
        id: post?.id,
        revision: post?.revision,
        title: title.trim() || "Creative update",
        intro: body.trim(),
        art,
        entries: [],
        byline: pen,
        tags: parseTags(tags),
      });
      review(undefined);
      source.current = "";
      write("");
      set([]);
      name("");
      tag("");
      finish();
    } catch (e) {
      fail(problem(e));
    } finally {
      wait("");
    }
  }
  return (
    <form
      className="creative-compose quill"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <fieldset disabled={!!busy}>
        <header className="quill-head">
          <div><span>✦　Showcase</span><h2>{preview?"Post preview":post?"Edit post":"Create post"}</h2></div>
          {cancel&&<button type="button" aria-label="Close composer" onClick={cancel}><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>}
        </header>
        <div className="quill-author"><b aria-hidden="true">{Array.from(pen)[0]||"✦"}</b><div><strong>{pen}</strong><span>Visible to signed-in writers</span></div></div>
        {preview?<Article post={{kind:"creative",title:title.trim()||"Creative update",byline:pen,intro:body.trim(),tags:preview,art,entries:[]}}/>:<>
        <div className="quill-page">
        <input aria-label="Post title (optional)" placeholder="Add a title (optional)" maxLength={150} value={title} onChange={e=>name(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.currentTarget.parentElement?.querySelector("textarea")?.focus()}}}/>
        <textarea
          aria-label="Post text"
          placeholder="Share a scene, a sketch, or what you’re working on…"
          maxLength={12000}
          value={body}
          onChange={(e) => write(e.target.value)}
          rows={3}
        />
        {art.length > 0 && (
          <div className="creative-attachments">
            {art.map((a, i) => (
              <div key={i}>
                <img src={a.image} alt={"Attachment " + (i + 1)} />
                <input
                  aria-label={"Caption or credit " + (i + 1)}
                  placeholder="Caption or artist credit"
                  maxLength={240}
                  value={a.caption}
                  onChange={(e) =>
                    set(
                      art.map((v, j) =>
                        i === j ? { ...v, caption: e.target.value } : v,
                      ),
                    )
                  }
                />
                <button
                  type="button"
                  className="sc-remove"
                  onClick={() => set(art.filter((_, j) => i !== j))}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
        {showTags&&<label>Tags<input placeholder="Fantasy, worldbuilding, sketch" value={tags} onChange={e=>tag(e.target.value)}/></label>}
        <div className="quill-tools">
          <button type="button" disabled={art.length>=maxArt} onClick={()=>picker.current?.click()}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.5"/><path d="m4 18 5-5 3 3 5-6 4 5"/></svg>
            Images {art.length}/4
          </button>
          <button type="button" aria-expanded={showTags} onClick={()=>toggleTags(!showTags)}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M10 3 6 21M18 3l-4 18M3 9h18M2 15h18"/></svg>
            Tags{tags.trim()?" · "+tags.split(",").filter(t=>t.trim()).length:""}
          </button>
          <span>{body.length.toLocaleString()} / 12,000</span>
        </div></div>
        <input
          hidden
          ref={picker}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/avif"
          multiple
          onChange={(e) => {
            void attach(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        </>}
        <div className="quill-actions">
          {cancel&&<button type="button" className="quill-cancel" onClick={cancel}>Cancel</button>}
          <button type="button" disabled={!body.trim()&&!art.length} onClick={()=>{
            try{fail("");review(preview?undefined:parseTags(tags))}
            catch(e){fail(problem(e))}
          }}>{preview?"Back to editing":"Preview post"}</button>
          <button
            className="sc-main"
            disabled={!pen || (!body.trim() && !art.length)}
          >
            {post ? "Save changes" : "Post"}
          </button>
        </div>
        {busy && <p role="status">{busy}</p>}
        {error && <p role="alert">{error}</p>}
      </fieldset>
    </form>
  );
}

export function LeadCover({ card }: { card: Card }) {
  const [cover, setCover] = useState(card.thumbnail);
  useEffect(() => {
    let live = true;
    // Upgrade only the lead image. Keep the thumbnail if the revision changed.
    void showcase<Post>("read", { id: card.id }).then(post => {
      if (live && post.revision === card.revision && !post.canvas && post.art?.[0]?.image)
        setCover(post.art[0].image);
    }).catch(() => {});
    return () => { live = false; };
  }, [card.id, card.revision]);
  return <img src={cover || undefined} alt="" />;
}

export function FeedMedia({ card, preview=false }: { card: Card; preview?:boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [post, set] = useState<Post>();
  const [error, fail] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true,
      started = false;
    const load = () => {
      if (started) return;
      started = true;
      void showcase<Post>("read", { id: card.id })
        .then((data) => {
          if (!live) return;
          if (data.revision !== card.revision)
            fail("This post changed. Open it to see the latest version.");
          else set(data);
        })
        .catch((e) => {
          if (live) fail(problem(e));
        });
    };
    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              if (entries.some((e) => e.isIntersecting)) {
                load();
                observer?.disconnect();
              }
            },
            { rootMargin: "420px" },
          )
        : null;
    if (ref.current && observer) observer.observe(ref.current);
    else load();
    return () => {
      live = false;
      observer?.disconnect();
    };
  }, [card.id, card.revision, attempt]);
  useEffect(()=>{
    const el=ref.current;
    if(!preview||!el)return;
    const resize=()=>{
      const width=el.clientWidth;
      const design=post?.canvas?784:Math.min(1000,Math.max(480,width*1.15));
      el.style.setProperty("--design",design+"px");
      el.style.setProperty("--scale",String(width/design));
    };
    resize();
    const observer=new ResizeObserver(resize);
    observer.observe(el);
    return ()=>observer.disconnect();
  },[preview,post]);
  if(preview)return <div ref={ref} className="sheet-window" inert>
    {post?<div className="sheet-page"><CharacterPreview post={post}/></div>
      :<span>{error||"Loading character…"}</span>}
  </div>;
  return (
    <div ref={ref} className="creative-media">
      {post ? (
        <PostMedia post={post} />
      ) : error ? (
        <p>
          {error}{" "}
          <button
            onClick={() => {
              fail("");
              retry(attempt + 1);
            }}
          >
            Retry
          </button>
        </p>
      ) : card.thumbnail ? (
        <img className="creative-placeholder" alt="" src={card.thumbnail} />
      ) : (
        <p>Loading artwork…</p>
      )}
    </div>
  );
}
