import {Contact,Policies} from "./Beta"
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../lib/supabase";
import "./AuthPanel.css";

type Mode = "signin" | "signup";

const site = "https://shadowowl1970.github.io/Alter-App-Website/"

export function NightSky() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const sky = canvas.current!
    const ctx = sky.getContext("2d")!
    if (!ctx) return
    function landscape(){
     const w=sky.clientWidth,h=sky.clientHeight,d=Math.min(devicePixelRatio,2)
     sky.width=w*d;sky.height=h*d;ctx.scale(d,d)
     let seed=927
     const rand=()=>((seed=seed*16807%2147483647)/2147483647)
     for(let i=0;i<w*.36;i++){
      const x=w*rand(),y=h*rand(),r=rand()
      ctx.fillStyle='rgba(250,234,255,'+(.15+r*.65)+')'
      ctx.fillRect(x,y,1+r,1+r)
      if(r>.96){ctx.fillRect(x-3,y,8,1);ctx.fillRect(x,y-4,1,10)}
     }
     const mx=w*(w<850 ? .85 : .34),my=w<850 ? 55 : h*.19,rad=w<850 ? 23 : Math.min(40,w*.032)
     ctx.save();ctx.translate(mx,my);ctx.rotate(-.55)
     ctx.shadowBlur=34;ctx.shadowColor='#e4bdff';ctx.fillStyle='#fff0da'
     ctx.beginPath();ctx.arc(0,0,rad,.32*Math.PI,1.68*Math.PI);ctx.arc(rad*.62,0,rad*.85,1.47*Math.PI,.53*Math.PI,true);ctx.fill();ctx.restore()
     const colors=['#9262aa','#634489','#442e6a','#2b1b4e','#191030','#0c0919']
     colors.forEach((color,k)=>{
      ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,h)
      const peaks: [number,number][]=[]
      for(let x=0;x<w+4;x+=3){
       const edge=Math.abs(x/w*2-1),v=x/w*13+k*5
       const y=h-(h*(.17-k*.028)+Math.min(w*.22,h*.35)*edge**1.65*(.77+.18*Math.sin(v)+.08*Math.sin(v*3)+.03*Math.sin(v*8)+.04*rand()))
       ctx.lineTo(x,y);peaks.push([x,y])
      }
      ctx.lineTo(w,h);ctx.fill()
      if(k>2)for(const [x,y] of peaks){
       const t=(4+rand()**3*(k-2)*19)*Math.abs(x/w*2-1)
       ctx.beginPath();ctx.moveTo(x,y-t)
       for(let j=1;j<5;j++){ctx.lineTo(x+t*.045*j,y-t+j*t*.26);ctx.lineTo(x,y-t+j*t*.19)}
       for(let j=4;j>0;j--){ctx.lineTo(x-t*.045*j,y-t+j*t*.26);ctx.lineTo(x,y-t+(j-1)*t*.19)}
       ctx.fill()
      }
     })
    }
    
    const observer = new ResizeObserver(landscape)
    observer.observe(sky)
    return () => observer.disconnect()
  }, [])
  return <canvas className="access-sky" ref={canvas} aria-hidden="true" />
}

export default function AuthPanel() {
  const [visible, setVisible] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const previous = useRef("signin")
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

  useEffect(() => {
    const stage = verify ? "verify" : mode
    if (previous.current !== stage) heading.current?.focus({preventScroll:true})
    previous.current = stage
  }, [verify, mode])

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
      setVisible(false); setVerify(true); setCode(""); setPassword("");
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
        if (!data.session) { setSeconds(60); setVisible(false); setVerify(true); setPassword(""); }
        setMessage(data.session ? "Account created. You're signed in!" : "Check your inbox for a confirmation code and enter it here.");
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError?.code === "email_not_confirmed") {setVisible(false); setVerify(true); setPassword(""); setMessage("Enter your email code or request a new one."); return;}
        if (authError) throw authError;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const locked = busy || sending
  const signup = mode === "signup"
  function switchMode() {
    setVisible(false)
    setPassword("")
    setCode("")
    setMode(verify || signup ? "signin" : "signup")
    setVerify(false)
    setError("")
    setMessage("")
  }

  return (
    <main className="alter-auth-shell access">
      <NightSky />
      <header className="access-head">
        <a href={site} className="access-brand" aria-label="Alter homepage">
          <img src={import.meta.env.BASE_URL+"images/alter-logo.png"} alt="" />Alter
        </a>
        <a className="access-back" href={site}>← Back to website</a>
      </header>
      <div className="access-layout">
        <div className="access-intro">
          <p className="access-caption">✦ &nbsp; A home for roleplayers</p>
          <p className="access-title">Many characters.<br/><em>One voice.</em></p>
          <p className="access-story">Build worlds, find writing partners and bring your characters into the conversation.</p>
        </div>
        <section className="access-panel" aria-labelledby="access-title">
          <p className="access-caption">Alter 2.0 &nbsp; ✦ &nbsp; Early access &nbsp; · &nbsp; 16+</p>
          <h1 id="access-title" ref={heading} tabIndex={-1}>{verify ? "Check your email" : signup ? "Create your account" : "Welcome back"}</h1>
          <p className="access-sub">{verify ? "Use the newest code sent to the address below." : signup ? "Join Alter with your email. Already use Alter on Root? Sign in with that account." : "Sign in to pick up where you left off."}</p>
          <form onSubmit={submit}>
            <label htmlFor="alter-auth-email">Email address</label>
            <input ref={address} readOnly={verify || locked} id="alter-auth-email" name="email" type="email" autoCapitalize="none" autoComplete="email" placeholder="you@example.com" value={email} onChange={(event) => { setEmail(event.target.value); setError(""); setMessage(""); }} required />
            {verify ? <>
              <label htmlFor="signup-code">Email confirmation code</label>
              <input id="signup-code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6,10}" placeholder="Enter code" required readOnly={locked} value={code} onChange={e=>setCode(e.target.value.trim())}/>
            </> : <>
              <label htmlFor="alter-auth-password">Password</label>
              <div className="access-password">
                <input id="alter-auth-password" name="password" type={visible ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"} minLength={6} placeholder={signup ? "At least 6 characters" : "Enter your password"} readOnly={locked} value={password} onChange={event => setPassword(event.target.value)} required />
                <button type="button" className="access-text" aria-label={visible ? "Hide password" : "Show password"} onClick={()=>setVisible(!visible)}>{visible ? "Hide" : "Show"}</button>
              </div>
            </>}
            {error && <p className="access-error" role="alert">{error}</p>}
            {message && <p className="access-message" role="status">{message}</p>}
            <button className="access-submit" type="submit" disabled={locked}>{busy ? "Please wait…" : verify ? "Confirm email" : signup ? "Create account" : "Sign in"} <span aria-hidden="true"> →</span></button>
          </form>
          <p className="access-change">
            {!verify && (signup ? "Already have an account? " : "New to Alter? ")}
            <button disabled={locked} className="access-text" type="button" onClick={switchMode}>
              {verify ? "Back to sign in" : signup ? "Sign in" : "Create an account"}
            </button>
          </p>
          <div className="access-bottom">
            <button type="button" className="access-text" onClick={resend} disabled={locked || seconds > 0}>
              {sending ? "Requesting email…" : seconds ? `Resend available in ${seconds}s` : verify ? "Resend code" : "Resend confirmation email"}
            </button>
            <details>
              <summary>Help &amp; policies</summary>
              <Contact topic="Sign-in help"/>
              <Policies/>
            </details>
          </div>
        </section>
      </div>
      <footer className="access-foot"><span>© 2026 Alter</span><a href={site+"privacy.html"} target="_blank" rel="noopener noreferrer">Privacy policy ↗</a></footer>
    </main>
  )
}

