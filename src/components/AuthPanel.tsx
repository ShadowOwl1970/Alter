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

  const [code, setCode] = useState("");
  const [verify, setVerify] = useState(false);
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
      setVerify(true); setCode(""); setPassword("");
      setMessage("If this account needs confirmation, check your inbox and spam folder. Enter the newest code here.");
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
      if (verify) {
        const {data,error: failure} = await supabase.auth.verifyOtp({email:email.trim(),token:code.trim(),type:"email"});
        if(failure || !data.session) throw new Error(failure?.message || "Check your code and try again.");
      } else if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({ email: email.trim(), password });
        if (authError) throw authError;
        if (!data.session) { setSeconds(60); setVerify(true); setPassword(""); }
        setMessage(data.session ? "Account created. You're signed in!" : "Check your inbox for a confirmation code and enter it here.");
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError?.code === "email_not_confirmed") {setVerify(true); setPassword(""); setMessage("Enter your email code or request a new one."); return;}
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
        <p className="alter-auth-kicker">ALTER · 2.0.11</p>
        <h1>{verify ? "Confirm your email" : mode === "signin" ? "Welcome back" : "Create your account"}</h1>
        <p className="alter-auth-subtitle">16+ · Create characters, build worlds and find writing partners.</p>
        <form onSubmit={submit}>
          <label htmlFor="alter-auth-email">Email address</label>
          <input ref={address} readOnly={verify || busy || sending} id="alter-auth-email" type="email" autoComplete="email" value={email} onChange={(event) => { setEmail(event.target.value); setError(""); setMessage(""); }} required />
          {verify ? <><label htmlFor="signup-code">Email confirmation code</label>
          <input id="signup-code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6,10}" required value={code} onChange={e=>setCode(e.target.value.trim())}/></> : <>
          <label htmlFor="alter-auth-password">Password</label>
          <input id="alter-auth-password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} required /></>}
          {error && <p className="alter-auth-error" role="alert">{error}</p>}
          {message && <p className="alter-auth-message" role="status">{message}</p>}
          <button className="alter-auth-submit" type="submit" disabled={busy || sending}>{busy ? "Please wait…" : verify ? "Confirm email" : mode === "signin" ? "Sign In" : "Create Account"}</button>
        </form>
        <button type="button" className="alter-auth-switch" onClick={resend}
          disabled={busy || sending || seconds > 0}
          style={{ minHeight: 44, color: "#dbc6ff", cursor: seconds ? "default" : undefined }}>
          {sending ? "Requesting email…" : seconds ? `Resend available in ${seconds}s` : "Resend confirmation email"}
        </button>
        <button disabled={busy || sending} className="alter-auth-switch" type="button" onClick={() => { setVerify(false); setCode(""); setMode(verify ? "signin" : mode === "signin" ? "signup" : "signin"); setError(""); setMessage(""); }}>
          {verify ? "Back to sign in" : mode === "signin" ? "New to Alter? Create an account" : "Already have an account? Sign in"}
        </button>
        <Contact topic="Sign-in help"/>
        <Policies/>
      </section>
    </main>
  );
}
