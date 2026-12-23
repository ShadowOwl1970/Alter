import { useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../lib/supabase";
import "./AuthPanel.css";

type Mode = "signin" | "signup";

export default function AuthPanel() {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({ email: email.trim(), password });
        if (authError) throw authError;
        setMessage(data.session ? "Account created. You're signed in!" : "We sent a confirmation link to your email. Open it to activate your Alter account, then sign in.");
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="alter-auth-shell">
      <section className="alter-auth-card" aria-label="Alter account access">
        <img
  className="alter-auth-logo"
  src={`${import.meta.env.BASE_URL}images/alter-logo.png`}
  alt="Alter logo"
/>
        <p className="alter-auth-kicker">ALTER</p>
        <h1>{mode === "signin" ? "Welcome back" : "Create your account"}</h1>
        <p className="alter-auth-subtitle">A place for every character and every story.</p>
        <form onSubmit={submit}>
          <label htmlFor="alter-auth-email">Email address</label>
          <input id="alter-auth-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          <label htmlFor="alter-auth-password">Password</label>
          <input id="alter-auth-password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} required />
          {error && <p className="alter-auth-error" role="alert">{error}</p>}
          {message && <p className="alter-auth-message" role="status">{message}</p>}
          <button className="alter-auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign In" : "Create Account"}</button>
        </form>
        <button className="alter-auth-switch" type="button" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); setMessage(""); }}>
          {mode === "signin" ? "New to Alter? Create an account" : "Already have an account? Sign in"}
        </button>
      </section>
    </main>
  );
}
