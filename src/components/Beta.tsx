import {betaAccess} from "./crossroadsAccess"
import { useState, useRef, useEffect, type ReactNode } from "react";
import { supabase } from "../lib/supabase";
import "./beta.css";
const configured = String(import.meta.env.VITE_ALTER_SUPPORT_EMAIL ?? "").trim();
const contact = /^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(configured)
  ? configured : "support.alterapp@gmail.com";
export function Contact({topic="Support"}:{topic?:string}) {
  const subject = encodeURIComponent("Alter · " + topic);
  return <p style={{overflowWrap:"anywhere"}}>
    For feedback, privacy or account deletion, email{" "}
    <a href={`mailto:${contact}?subject=${subject}`}>{contact}</a>.
    Never include passwords or sign-in codes.
  </p>;
}
export function Policies() {
  return (
    <div className="beta-policies">
      <details>
        <summary>Privacy policy · Draft</summary>
        <p>Alter 2.0 · Crossroads early access · December 19, 2026</p>
        <p>
          This draft describes the beta as built. The retention schedule still needs review.
        </p>
        <h3>Information you provide</h3>
        <p>
          Alter uses Supabase for account sign-in, database records and artwork
          storage. In Root, Alter’s app server forwards sign-in details and account requests to Supabase. Your email, username, birth date, pen name and creative
          preferences support account access, age checks, profile display and
          matching. Your birth date is not a public profile field.
        </p>
        <h3>Who sees your work</h3>
        <p>
          Studio saves work on your device and may sync it to your account.
          Publishing can share selected character or world details, artwork and
          your pen name with other users. Linked previews can change when you
          edit their source. Treat invite codes as shareable links. Anyone with
          a world invite can read its shared guide.
        </p>
        <p>
          Messages, attachments, dice rolls and shared notes are visible to
          conversation participants. New members may see previous messages.
          Private notes are intended for your account. Do not assume end-to-end
          encryption. Reports can include a copy of the reported content and
          images for authorized reviewers. Feedback includes your account ID,
          category, area, version, text and submission time. Resend forwards the ticket number, category, area, time and message to our Gmail support inbox. Copies may remain in email after account deletion.
        </p>
        <h3>Storage and control</h3>
        <p>
          Alter stores session and display preferences on this device. Sign out
          on shared devices. Local drafts or cached artwork may remain. Removing
          a post may leave separate copies, reports or backups. During testing,
          keep independent backups and avoid sensitive personal information.
        </p>
        <p>
          To request access, correction or deletion, choose Privacy request or
          Delete account under Help & feedback. These requests are reviewed
          manually. Submitting a request does not erase an account.
        </p>
        <Contact topic="Privacy request" />
      </details>
      <details>
        <summary>Early access terms · Draft</summary>
        <p>
          Alter is for writers aged 16 and over. Use your own account and share
          only work you have permission to share. Verify your email and
          respect other testers’ boundaries.
        </p>
        <p>
          Crossroads is the community server hosting Alter’s early access. Alter is in testing and will receive frequent updates before full release. Features may change and test data may be
          reset. Keep copies of important creations. Feedback is optional. Use
          the reporting tools for safety concerns.
        </p>
        <Contact />
      </details>
      <details>
        <summary>Community guidelines</summary>
        <p>
          Agree on boundaries before starting a roleplay. Respect a request to
          stop. No harassment, threats, impersonation, spam, sharing private
          information without consent, or sexual exploitation of minors.
        </p>
        <p>
          Flag inappropriate messages, posts, profiles or comments for review.
          Use Blocked accounts in Settings to manage blocks. World owners can
          manage participation in their own worlds.
        </p>
      </details>
    </div>
  );
}

export function BetaGate({
  user,
  children,
}: {
  user: string;
  children: ReactNode;
}) {
  const [state, set] = useState("checking");
  const [retry, recheck] = useState(0);
  useEffect(() => {
    let live = true;
    let checking = false;
    async function verify() {
      if (checking) return;
      checking = true;
      try {
        const { data, error } = await supabase.rpc("alter_beta_api", {
          task: "status",
          options: {},
        });
        if (!live) return;
        set(betaAccess(data,error,import.meta.env.VITE_CROSSROADS_CLOSED==="true"));
      } catch {
        if (live) set("error");
      } finally {
        checking = false;
      }
    }
    void verify();
    const timer = setInterval(() => {
      if (!document.hidden) void verify();
    }, 60000);
    window.addEventListener("focus", verify);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", verify);
    };
  }, [user, retry]);
  if (state === "ready") return children;
  return (
    <main className="alter-auth-shell">
      <section className="alter-auth-card">
        <p className="alter-auth-kicker">CROSSROADS · EARLY ACCESS</p>
        <h1>
          {state === "checking"
            ? "Checking access…"
            : state === "locked"
              ? "Check early access"
              : "Connection unavailable"}
        </h1>
        {state !== "checking" && (
          <>
            <p role="status">
              {state === "locked"
                ? "This browser session needs web access. Crossroads testers can continue in Root by opening the test server and selecting Alter 2.0."
                : "Check your connection and try again. If this continues, contact support."}
            </p>
            <button
              className="alter-auth-submit"
              onClick={() => {
                set("checking");
                recheck((n) => n + 1);
              }}
            >
              Check again
            </button>
            <button
              className="alter-auth-switch"
              onClick={() => void supabase.auth.signOut({ scope: "local" })}
            >
              Sign out
            </button>
            <Contact topic="Early access" />
            <Policies />
          </>
        )}
      </section>
    </main>
  );
}

type Ticket = {
  id: string;
  area: string;
  status: string;
  category: string;
  created: string;
};
export function Feedback() {
  const [category, choose] = useState("Bug");
  const [area, locate] = useState("Other");
  const [body, write] = useState("");
  const [busy, wait] = useState(false);
  const [sent, report] = useState("");
  const [error, warn] = useState("");
  const [items, show] = useState<Ticket[]>([]);
  const [refresh, bump] = useState(0);
  const pending = useRef<{ key: string; nonce: string } | null>(null);
  useEffect(() => {
    let live = true;
    void supabase
      .rpc("alter_beta_api", { task: "mine", options: {} })
      .then(({ data, error }) => {
        if (live) {
          if (error) warn("Could not load your request history.");
          else show(data ?? []);
        }
      });
    return () => {
      live = false;
    };
  }, [refresh]);
  return (
    <>
      <p>
        Send a bug report, suggestion or account request to the Alter team. For
        harmful content, use the flag on the message or post.
      </p>
      <Contact topic={category} />
      <p>Alter saves the form and queues a copy for support by email. The email link is an alternative. You only need to send your request once.</p>
      <form
        className="beta-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !body.trim()) return;
          wait(true);
          warn("");
          report("");
          const key = JSON.stringify([category, area, body]);
          if (pending.current?.key !== key)
            pending.current = { key, nonce: crypto.randomUUID() };
          try {
            const { error, data } = await supabase.rpc("alter_beta_api", {
              task: "submit",
              options: { category, area, body, nonce: pending.current.nonce },
            });
            if (error) {
              warn(
                error.code === "P0001"
                  ? error.message
                  : "Could not send. Your draft is still here.",
              );
              return;
            }
            report(
              "Received · " +
                String(data).slice(0, 8) +
                (category === "Delete account"
                  ? " · Your account stays active until the request is reviewed."
                  : ""),
            );
            write("");
            pending.current = null;
            bump((n) => n + 1);
          } catch {
            warn("Could not connect. Please retry.");
          } finally {
            wait(false);
          }
        }}
      >
        <fieldset disabled={busy}>
          <legend>New request</legend>
          <label>
            Request type
            <select value={category} onChange={(e) => choose(e.target.value)}>
              {[
                "Bug",
                "Suggestion",
                "Accessibility",
                "Privacy request",
                "Delete account",
              ].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Area
            <select value={area} onChange={(e) => locate(e.target.value)}>
              {[
                "Home",
                "Studio",
                "Showcase",
                "Match",
                "Messages",
                "Settings",
                "Other",
              ].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Details
            <textarea
              aria-describedby="ticket-guide"
              rows={5}
              maxLength={3000}
              required
              value={body}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <small id="ticket-guide">
            Includes your account ID and app version. Leave out passwords,
            private conversations and sensitive information.
          </small>
          <button className="settings-option" disabled={!body.trim()}>
            Send request
          </button>
        </fieldset>
      </form>
      <p role="status">{sent}</p>
      {error && <p role="alert">{error}</p>}
      <h3>Recent requests</h3>
      <button
        type="button"
        className="settings-option"
        onClick={() => {
          warn("");
          bump((n) => n + 1);
        }}
      >
        Refresh status
      </button>
      {items.map((t) => (
        <p key={t.id}>
          <strong>
            {t.category} · {t.status}
          </strong>
          <br />
          {t.area} · {new Date(t.created).toLocaleDateString()} ·{" "}
          {t.id.slice(0, 8)}
        </p>
      ))}
    </>
  );
}
