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
