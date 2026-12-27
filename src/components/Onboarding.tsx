import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { NightSky } from './AuthPanel';
import './Onboarding.css';
const stages = ['Age check','Writer profile','Interests','Writing style','Boundaries','Studio','Review'];
const intros = [
 'Alter is for writers aged 16 and older. Your birth date stays private and can’t be changed here once saved.',
 'Your pen name is how other writers will know you. It can be shared, but your username must be unique.',
 'Choose as many as you like, or leave these for later.',
 'Tell us what a good writing partnership looks like for you.',
 'Choose topics you’d rather avoid. You can revisit these choices in Settings.',
 'Pick any layouts you’d like to try. You can always choose a different format in Studio.',
 'Review your choices before you finish. Use Back to make changes.'
];
const titles=['Before we begin','Introduce yourself','What inspires you?','How do you write?','Set your boundaries','Make it yours','Ready to explore?'];
import {groups} from "./writingChoices"
const formats=[{id:'biography',label:'Biography',description:'Structured identity, personality and history.'},{id:'journal',label:'Journal',description:'Notebook-style pages, entries and notes.'},{id:'gallery',label:'Gallery',description:'Artwork, outfits and visual references.'}];
type Values=Record<string,string|string[]>;
const tables=['alter_writer_profiles','alter_writer_preferences','alter_content_boundaries','alter_studio_preferences'];
export default function Onboarding({userId,onDone,editing=false,preferences=false}:{preferences?:boolean;userId:string;onDone:()=>void;editing?:boolean}){
 const [availability,A]=useState('');
 const [step,S]=useState(0),[v,V]=useState<Values>({}),[busy,B]=useState(true),[error,E]=useState(''),[loaded,L]=useState(false),[dobLocked,D]=useState(false);
 useEffect(()=>{let live=true; void (async()=>{try{const results=await Promise.all((preferences?[tables[1]]:['alter_account_details',...tables]).map(t=>supabase.from(t).select('*').eq('user_id',userId).maybeSingle())); for(const r of results)if(r.error)throw r.error; if(!live)return; const merged:Values={}; for(const r of results)for(const [k,x] of Object.entries(r.data??{}))if(typeof x==='string'||Array.isArray(x))merged[k]=x; merged.fandom_text=Array.isArray(merged.fandoms)?merged.fandoms.join(', '):''; if(!Array.isArray(merged.preferred_formats))merged.preferred_formats=typeof merged.preferred_format==='string'?[merged.preferred_format]:[]; V(merged); D(!!results[0].data); S(preferences?2:editing?1:Math.min(6,results[0].data?.onboarding_step??0)); L(true);}catch(e){if(live)E((e as Error).message);}finally{if(live)B(false);}})();return()=>{live=false;};},[userId,editing,preferences]);
 const str=(k:string)=>typeof v[k]==='string'?v[k] as string:''; const arr=(k:string)=>Array.isArray(v[k])?v[k] as string[]:[];
 const username=str('username');
 useEffect(()=>{let active=true; A(''); if(step!==1||!loaded||!/^[a-z0-9_]{3,30}$/.test(username))return; A('Checking…'); const timer=setTimeout(()=>{void (async()=>{try{const {data,error}=await supabase.rpc('alter_username_available',{candidate:username});if(active)A(error?'Unable to check':data?'Available':'Taken');}catch{if(active)A('Unable to check');}})();},350);return()=>{active=false;clearTimeout(timer);};},[username,step,loaded]);
 const put=(k:string,x:string|string[])=>V(old=>({...old,[k]:x}));
 const heading = useRef<HTMLHeadingElement>(null);
 useEffect(()=>{
   if(!loaded)return;
   heading.current?.focus({preventScroll:true});
   window.scrollTo(0,0);
 },[loaded,step]);
 const input=(k:string,label:string,type='text')=><label className="ob-field">{label}<input type={type} value={str(k)} disabled={busy || k==='date_of_birth'&&dobLocked} onChange={e=>put(k,k==='username'?e.target.value.toLowerCase():e.target.value)}/></label>;
 const chips=(k:string,label:string)=><fieldset><legend>{label}</legend><div className="ob-chips">{groups[k].map(x=><button type="button" key={x} disabled={busy} aria-pressed={arr(k).includes(x)} onClick={()=>put(k,arr(k).includes(x)?arr(k).filter(y=>y!==x):[...arr(k),x])}>{x==='Detailed biography'?'Detailed Biography':x}</button>)}</div></fieldset>;
 async function next(){if(busy)return;B(true);E('');try{const write=async(t:string,data:object)=>{const {error}=await supabase.from(t).upsert({user_id:userId,...data});if(error)throw error;};
 if(step===0&&!dobLocked){const date=str('date_of_birth');const now=new Date();now.setFullYear(now.getFullYear()-16);if(!date||date>now.toISOString().slice(0,10))throw new Error('Alter is only available to users aged 16 or older.');const {error}=await supabase.from('alter_account_details').insert({user_id:userId,date_of_birth:date});if(error)throw error;D(true);}
 if(step===1){if(!/^[a-z0-9_]{3,30}$/.test(str('username'))||!str('display_name').trim()||str('display_name').length>80)throw new Error('Enter a display name and a username with 3–30 lowercase letters, numbers or underscores.');await write(tables[0],{username:str('username'),display_name:str('display_name').trim(),pronouns:str('pronouns'),biography:str('biography')});}
 const interests={genres:arr('genres'),fandoms:str('fandom_text').split(',').map(x=>x.trim()).filter(Boolean),character_types:arr('character_types'),creative_interests:arr('creative_interests'),showcase_interests:arr('showcase_interests')};if(step===2&&!preferences)await write(tables[1],interests);
 if(step===3||preferences)await write(tables[1],{...(preferences?interests:{}),rp_formats:arr('rp_formats'),writing_styles:arr('writing_styles'),perspectives:arr('perspectives'),response_frequency:str('response_frequency')});
 if(step===4)await write(tables[2],{excluded_topics:arr('excluded_topics'),additional_boundaries:str('additional_boundaries')});
 if(step===5)await write(tables[3],{preferred_format:arr('preferred_formats')[0]||null,preferred_formats:arr('preferred_formats'),template_interests:arr('template_interests')});
 if(preferences){onDone();return}
 if(step===6){const {error}=await supabase.rpc('alter_complete_onboarding');if(error)throw error;onDone();return;}
 if(!editing){const {error}=await supabase.from('alter_account_details').update({onboarding_step:step+1}).eq('user_id',userId);if(error)throw error;}S(step+1);
 }catch(e){E((e as {code?:string}).code==='23505'?'That username is already taken. Choose another.':(e as Error).message||'Unable to save. Please try again.');}finally{B(false);}}
 const start=editing?1:0
 const summary = [
   ['Pen name',str('display_name')],
   ['Username',str('username') && '@'+str('username')],
   ['Genres',arr('genres').join(', ')],
   ['Roleplay types',arr('rp_formats').join(' · ')],
   ['Writing style',arr('writing_styles').join(', ')],
   ['Boundaries',arr('excluded_topics').length || str('additional_boundaries').trim() ? 'Preferences saved' : ''],
   ['Studio layouts',arr('preferred_formats').map(id=>formats.find(f=>f.id===id)?.label||id).join(', ')]
 ]
 const exit=<button type="button" className="ob-exit" disabled={busy} onClick={()=>editing?onDone():void supabase.auth.signOut()}>{editing?'Return to Alter':'Sign out'}</button>
 return <main className="ob-shell">
  <NightSky />
  <header className="ob-head">
   <div className="ob-brand"><img src={import.meta.env.BASE_URL+'images/alter-logo.png'} alt=""/>Alter</div>
   {exit}
  </header>
  <div className="ob-layout">
   <aside className="ob-guide">
    <p className="ob-eyebrow">✦ &nbsp; Alter 2.0 &nbsp; · &nbsp; 16+</p>
    <p className="ob-motto">Many characters.<br/><em>One voice.</em></p>
    {!preferences ? <ol aria-label="Setup progress">{stages.slice(start).map((title,i)=>
      <li key={title} className={i+start<step?'done':''} aria-current={step===i+start?'step':undefined}>
        <span>{i+start<step?'✓':i+1}</span>{title}
      </li>)}</ol> : <p>Update your interests and writing habits whenever they change.</p>}
   </aside>
   <section className="ob-panel" aria-labelledby="ob-title">
    {loaded && !preferences && <>
      <div className="ob-eyebrow">Step {step-start+1} of {7-start} &nbsp; ✦ &nbsp; {stages[step]}</div>
      <progress aria-label="Setup progress" value={step-start+1} max={7-start}/>
    </>}
    <h1 id="ob-title" ref={heading} tabIndex={-1}>{!loaded ? busy?'Opening your profile…':'Couldn’t load your profile':preferences?'Creative preferences':titles[step]}</h1>
    {loaded&&<form onSubmit={e=>{e.preventDefault();void next()}}>
      <p className="ob-sub">{preferences?'Select all that apply. Your changes are saved when you choose Save preferences.':intros[step]}</p>
      {step===0&&<>{input('date_of_birth','Date of birth','date')}
       <p className="ob-tip">{dobLocked?'Your birth date is already saved.':'Your birth date won’t appear on your public profile.'}</p></>}
      {step===1&&<>
       {input('display_name','Public pen name')}
       {input('username','Username')}
       <p className="ob-tip">Use 3–30 lowercase letters, numbers or underscores.</p>
       <p aria-live="polite" className={availability==='Available'?'ob-ok':availability==='Taken'?'ob-error':'ob-tip'}>{availability==='Available'?'✓ Username available':availability==='Taken'?'Username already taken':availability}</p>
       {input('pronouns','Pronouns (optional)')}
       <label className="ob-field">Short biography (optional)<textarea rows={3} disabled={busy} value={str('biography')} onChange={e=>put('biography',e.target.value)} /></label>
      </>}
 {step===2&&<>{chips('genres','Favorite genres')}{chips('character_types','Character interests')}{chips('creative_interests','Creative interests')}{chips('showcase_interests','What would you like to discover?')}{input('fandom_text','Fandoms (comma separated)')}</>}
 {(step===3||preferences)&&<>{chips('rp_formats','Roleplay types you want to find')}{chips('writing_styles','Writing styles')}{chips('perspectives','Writing perspectives')}{input('response_frequency','Typical response habits (optional)')}</>}

      {step===4&&<>{chips('excluded_topics','Topics you prefer to avoid')}
       <label className="ob-field">Other boundaries (optional)<textarea rows={4} disabled={busy} value={str('additional_boundaries')} onChange={e=>put('additional_boundaries',e.target.value)} /></label></>}
      {step===5&&<>
       <fieldset><legend>Character formats</legend>
        <div className="ob-formats">{formats.map(f=>
          <button key={f.id} type="button" disabled={busy} aria-pressed={arr('preferred_formats').includes(f.id)}
            onClick={()=>put('preferred_formats',arr('preferred_formats').includes(f.id)?arr('preferred_formats').filter(x=>x!==f.id):[...arr('preferred_formats'),f.id])}>
           <span className={'ob-art '+f.id} aria-hidden="true"><i/><i/><i/></span>
           <strong>{f.label}</strong><small>{f.description}</small>
          </button>)}</div>
       </fieldset>
       {chips('template_interests','Template styles')}
       <button type="button" className="ob-clear" disabled={busy} onClick={()=>{put('preferred_formats',[]);put('template_interests',[])}}>Clear selections</button>
      </>}
      {step===6&&<dl className="ob-summary">{summary.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||'Not selected'}</dd></div>)}</dl>}
      {error&&<p role="alert" className="ob-error">{error}</p>}
      <div className="ob-actions">
       {!preferences&&step>start&&<button type="button" disabled={busy} onClick={()=>{E('');S(step-1)}}>← Back</button>}
       <button type="submit" className="ob-primary" disabled={busy}>{busy?'Saving…':preferences?'Save preferences':step===6?editing?'Save changes':'Enter Alter →':'Continue →'}</button>
      </div>
    </form>}
    {!loaded&&!busy&&<><p role="alert" className="ob-error">{error}</p><button className="ob-primary" onClick={()=>window.location.reload()}>Retry</button></>}
   </section>
  </div>
  <footer className="ob-head"><span>© 2026 Alter</span><a href="https://shadowowl1970.github.io/Alter-App-Website/privacy.html" target="_blank" rel="noopener noreferrer">Privacy policy ↗</a></footer>
 </main>
}

