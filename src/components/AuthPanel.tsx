import {Contact,Policies} from "./Beta"
import { useEffect, useRef, useState } from "react";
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

  const address = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState(false);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!seconds) return;
    const timer = window.setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  async function resend() {
    if (busy || sending || seconds || !address.current?.reportValidity()) return;
    setError("");
    setMessage("");
    setSending(true);
    try {
      const { error: failure } = await supabase.auth.resend({
        type: "signup", email: email.trim()
      });
      if (failure) {
        if (failure.status === 429) {
          setSeconds(60);
          setError("Too many requests. Wait before trying again. If this continues, contact support.");
        } else {
          setError("Couldn’t request a confirmation email. Check the address or contact support.");
        }
        return;
      }
      setSeconds(60);
      setMessage("If this account needs confirmation, check your inbox and spam folder. Open the newest link, then return here to sign in.");
    } catch {
      setError("Couldn’t reach Alter. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || sending) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({ email: email.trim(), password });
        if (authError) throw authError;
        if (!data.session) setSeconds(60);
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
        <img className="alter-auth-logo" src={import.meta.env.BASE_URL+"images/alter-logo.png"} alt="Alter logo" />
        <p className="alter-auth-kicker">ALTER · BETA 2.0.10</p>
        <h1>{mode === "signin" ? "Welcome back" : "Create your account"}</h1>
        <p className="alter-auth-subtitle">Crossroads early access · 16+ · New testers, open Alter in Root to join.</p>
        <form onSubmit={submit}>
          <label htmlFor="alter-auth-email">Email address</label>
          <input ref={address} readOnly={busy || sending} id="alter-auth-email" type="email" autoComplete="email" value={email} onChange={(event) => { setEmail(event.target.value); setError(""); setMessage(""); }} required />
          <label htmlFor="alter-auth-password">Password</label>
          <input id="alter-auth-password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} required />
          {error && <p className="alter-auth-error" role="alert">{error}</p>}
          {message && <p className="alter-auth-message" role="status">{message}</p>}
          <button className="alter-auth-submit" type="submit" disabled={busy || sending}>{busy ? "Please wait…" : mode === "signin" ? "Sign In" : "Create Account"}</button>
        </form>
        <button type="button" className="alter-auth-switch" onClick={resend}
          disabled={busy || sending || seconds > 0}
          style={{ minHeight: 44, color: "#dbc6ff", cursor: seconds ? "default" : undefined }}>
          {sending ? "Requesting email…" : seconds ? `Resend available in ${seconds}s` : "Resend confirmation email"}
        </button>
        <button disabled={busy || sending} className="alter-auth-switch" type="button" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); setMessage(""); }}>
          {mode === "signin" ? "New to Alter? Create an account" : "Already have an account? Sign in"}
        </button>
        <Contact topic="Sign-in help"/>
        <Policies/>
      </section>
    </main>
  );
}
