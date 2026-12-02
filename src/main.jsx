import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowDownToLine, ArrowRight, ArrowUpRight, Bookmark, Building2, CalendarClock, Check, ChevronDown,
  CircleCheck, Clock3, Compass, Database, FileSpreadsheet, Globe2, HardDrive, Layers3, ListFilter,
  LogOut, Plus, RefreshCw, Search, ShieldCheck, Sparkles, Target, Upload, UserRound, X,
} from "lucide-react";
import snapshot from "./snapshot.json";
import { researched, playbooks, deadlineEvidence } from "./research.js";
import {
  channel, deadline, dhakaDate, identifyDuplicates, isActive, matchesQuery, mergeById, parseOpportunities,
  parseSources, prettyDate, prettyTime, profiles, rankOf, recommend, safeLink, scanState, text, toCsv, trackOf,
} from "./model.js";
import { asBackup, BACKUP_LIMIT, makeWorkspace, parseBackup, parseWorkspace, STORAGE_KEY } from "./workspace.js";
import { consumeSignInCallback, getUserManager, teamAuthConfigured, teamMode } from "./teamAuth.js";
import "./styles.css";

const initial = makeWorkspace(
  mergeById(parseOpportunities(snapshot.opportunityRows,snapshot.trackerName).records,researched),
  parseSources(snapshot.registryRows,snapshot.registryName).records,
);
const nav = [
  ["queue","Pursuit queue",Target],["saved","My follow-ups",Bookmark],["sources","Source watchlist",Globe2],["fit","Fit profiles",UserRound],
];
const tracks = ["Firm","Individual","Firm + individual","Partnership","Pipeline","Unclassified"];
const priorities = ["Review first","Check eligibility","Verify notice","Partner route","Low fit","No-Go","Watch pipeline","Archive","Duplicate"];
const emptyFilters = { query:"", track:"", state:"active", decision:"", channel:"", order:"priority" };
const fileLimit = 12 * 1024 * 1024;
const read = (map,key) => Object.hasOwn(map,key) ? map[key] : undefined;
const local = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? parseWorkspace(JSON.parse(stored)) : initial;
  } catch { return initial; }
};
const uniq = (values) => [...new Set(values.filter(Boolean))].sort();
const tagStyle = (s) => s === "Review first" || s === "Reviewed locally" ? "green"
  : /eligibility|verify|partner route|due today|confirm|review due/i.test(s) ? "amber" : "neutral";
const Badge = ({children, tone}) => <span className={"badge "+(tone || tagStyle(children))}>{children}</span>;
const External = ({url, children, className="text-link"}) => safeLink(url)
  ? <a href={safeLink(url)} target="_blank" rel="noreferrer noopener" className={className}>{children}<ArrowUpRight size={15}/></a> : null;

function Select({label,value,onChange,items}) {
  return <label className="select"><span className="sr">{label}</span><select value={value} aria-label={label} onChange={(e)=>onChange(e.target.value)}>
    {items.map((option) => { const [id,name] = Array.isArray(option) ? option : [option,option]; return <option key={id} value={id}>{name}</option>; })}
  </select><ChevronDown size={14}/></label>;
}

function Modal({title,onClose,children}) {
  const ref=useRef(null);
  useEffect(()=>{ const dialog=ref.current; dialog.showModal(); return ()=>dialog.close(); },[]);
  return <dialog ref={ref} onCancel={(e)=>{e.preventDefault();onClose();}} onClick={(e)=>{if(e.target===e.currentTarget) onClose();}}>
    <div className="modal-body"><div className="panel-top"><h2>{title}</h2><button className="icon-button" aria-label="Close" title="Close" onClick={onClose}><X size={19}/></button></div>{children}</div>
  </dialog>;
}

function App() {
  const [data,setData]=useState(local);
  const [teamStatus,setTeamStatus]=useState(teamMode?"loading":"local");
  const [teamUser,setTeamUser]=useState(null);
  const [teamError,setTeamError]=useState("");
  const [page,setPage]=useState("queue");
  const [filters,setFilters]=useState(emptyFilters);
  const [sourceFilter,setSourceFilter]=useState({query:"",family:"",priority:"",cadence:"",state:"",track:""});
  const [selected,setSelected]=useState(null);
  const [sourceId,setSourceId]=useState(null);
  const [modal,setModal]=useState("");
  const [notice,setNotice]=useState("");
  const [diskError,setDiskError]=useState(false);
  const [busy,setBusy]=useState(false);
  const [restore,setRestore]=useState(null);
  const [backupError,setBackupError]=useState("");
  const [now,setNow]=useState(()=>new Date());
  const today=dhakaDate(now);
  const input=useRef(null);
  const panel=useRef(null);
  useEffect(()=>{if(teamMode)return;try {localStorage.setItem(STORAGE_KEY,JSON.stringify(data));setDiskError(false);}catch{setDiskError(true);}},[data]);
  useEffect(()=>{
    if(!teamMode)return;
    let active=true;
    (async()=>{
      if(!teamAuthConfigured){setTeamStatus("configuration");return;}
      try{
        const manager=getUserManager();
        const callback=await consumeSignInCallback(manager);
        const user=callback||await manager.getUser();
        if(!user||user.expired||!user.access_token){if(active)setTeamStatus("signed-out");return;}
        const response=await fetch("/api/workspace",{headers:{Authorization:`Bearer ${user.access_token}`},cache:"no-store"});
        const payload=await response.json();
        if(!response.ok)throw new Error(payload.error||"Could not load shared workspace.");
        if(active){setData(parseWorkspace(payload.data));setTeamUser(user);setTeamStatus("ready");}
      }catch(error){if(active){setTeamError(error.message);setTeamStatus("error");}}
    })();
    return ()=>{active=false;};
  },[]);
  useEffect(()=>{const timer=setInterval(()=>setNow(new Date()),20000); return ()=>clearInterval(timer);},[]);

  const cards=useMemo(()=>{
    const dup=identifyDuplicates(data.opportunities);
    return data.opportunities.map((record)=>{
      const due=deadline(record,now); const decision=recommend(record,due);
      return {...record,due,...decision,task:read(data.tasks,record.id),duplicate:dup.get(record.id)};
    });
  },[data,now]);
  const active=cards.filter((a)=>isActive(a.due)&&!a.duplicate);
  const eligibleSoon=(a)=>a.due.days!==null&&a.due.days>=0&&a.due.days<=7;
  const saved=cards.filter((a)=>a.task?.saved);
  const stats = [
    ["Open / unconfirmed",active.length,"Excludes elapsed and duplicates",Layers3,"",()=>setFilters(emptyFilters)],
    ["Due in 7 days",active.filter(eligibleSoon).length,"Includes today",CalendarClock,"amber",()=>setFilters({...emptyFilters,state:"soon"})],
    ["Review first",active.filter((a)=>a.label==="Review first").length,"Direct-fit leads; verify ToR",Sparkles,"green",()=>setFilters({...emptyFilters,decision:"Review first"})],
    ["My follow-ups",saved.length,"Saved on this device",Bookmark,"",()=>navigate("saved")],
  ];
  const visible=cards.filter((a)=>{
    if(page==="saved") return a.task?.saved && matchesQuery(filters.query,a.title,a.issuer,a.task?.owner,a.task?.note,a.id,a.action);
    return ((filters.state==="active" && isActive(a.due) && !a.duplicate)
      || (filters.state==="soon" && isActive(a.due) && eligibleSoon(a) && !a.duplicate)
      || (filters.state==="archive" && a.label==="Archive" && !a.duplicate)
      || (filters.state==="pipeline" && a.track==="Pipeline" && !a.duplicate)
      || filters.state==="all")
      && (!filters.track || a.track===filters.track || (a.track==="Firm + individual" && ["Firm","Individual"].includes(filters.track)))
      && (!filters.decision || (a.duplicate ? "Duplicate" : a.label)===filters.decision)
      && (!filters.channel || a.channel===filters.channel)
      && matchesQuery(filters.query,a.title,a.issuer,a.sector,a.id,a.reference,a.location,a.action,a.channel,a.matches.map((p)=>p.name));
  }).sort((a,b)=>{
    const order=(a.date||"9999-99-99").localeCompare(b.date||"9999-99-99") || a.time.localeCompare(b.time);
    return filters.order==="deadline" ? order || a.id.localeCompare(b.id)
      : Number(Boolean(a.duplicate))-Number(Boolean(b.duplicate)) || rankOf(a.label)-rankOf(b.label) || order || a.id.localeCompare(b.id);
  });
  const lead=visible.find((a)=>a.id===selected) ?? visible[0];
  const listedSources=data.sources.filter((s)=>(!sourceFilter.family || s.family===sourceFilter.family)
    && (!sourceFilter.priority || s.priority===sourceFilter.priority) && (!sourceFilter.cadence || s.cadence===sourceFilter.cadence)
    && (!sourceFilter.state || scanState(s,read(data.reviews,s.id),today)===sourceFilter.state)
    && (!sourceFilter.track || s.track===sourceFilter.track || s.track==="Both")
    && matchesQuery(sourceFilter.query,s.name,s.id,s.focus,s.types,s.family,s.role,s.lead,s.reach,s.url))
    .sort((a,b)=>a.id.localeCompare(b.id,undefined,{numeric:true}));
  const source=listedSources.find((s)=>s.id===sourceId) ?? listedSources[0];
  const title=nav.find(([id])=>id===page)[1];
  const subtitles={
    queue:"Triage firm bids and individual assignments by fit, deadline and next action.",
    saved:"Track owners, next steps and decisions for the opportunities you save.",
    sources:"Review channels, search by mandate and record manual scans.",
    fit:"Use the right evidence for firm bids and individual roles.",
  };
  function navigate(next) {setPage(next);setFilters(emptyFilters);setSelected(null);window.scrollTo(0,0);}
  const setFilter=(key,value)=>setFilters((f)=>({...f,[key]:value}));
  const setSource=(key,value)=>setSourceFilter((f)=>({...f,[key]:value}));
  const notify=(value)=>setNotice(value);
  const selectLead=(id)=>{setSelected(id); if(window.matchMedia("(max-width: 1040px)").matches) requestAnimationFrame(()=>panel.current?.scrollIntoView({behavior:"smooth",block:"start"}));};
  async function teamRequest(path,method,body) {
    if(!teamUser?.access_token)throw new Error("Your sign-in session expired. Sign in again to continue.");
    const response=await fetch(path,{method,headers:{Authorization:`Bearer ${teamUser.access_token}`,...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined,cache:"no-store"});
    const payload=await response.json();
    if(!response.ok)throw Object.assign(new Error(payload.error||"The shared workspace request failed."),{status:response.status});
    return payload;
  }
  async function refreshTeamWorkspace() {
    setBusy(true);
    try{
      const workspace=await teamRequest("/api/workspace","GET");
      setData(parseWorkspace(workspace.data));
      notify("Shared workspace refreshed.");
    }catch(error){notify(error.message);}
    finally{setBusy(false);}
  }
  async function saveTask(id,update) {
    if(teamMode){
      const current=read(data.tasks,id)||{};
      const next={...current,...update,saved:update.saved??current.saved??true};
      try{
        const savedTask=await teamRequest(`/api/follow-ups?opportunityId=${encodeURIComponent(id)}`,"PUT",{
          owner:next.owner||"",dueOn:next.dueOn||"",next:next.next||"",decision:next.decision||"",note:next.note||"",status:next.status||"",saved:next.saved,
          ...(current.version?{expectedVersion:current.version}:{})
        });
        setData((d)=>({...d,tasks:{...d.tasks,[id]:{...next,version:savedTask.version}}}));
        return true;
      }catch(error){notify(error.message);return false;}
    }
    setData((d)=>({...d,tasks:{...d.tasks,[id]:{...read(d.tasks,id),...update}}}));
    return true;
  }
  async function markSource(id) {
    if(teamMode){
      try{await teamRequest(`/api/sources/${encodeURIComponent(id)}/review`,"PUT",{reviewedOn:today});}
      catch(error){notify(error.message);return;}
    }
    setData((d)=>({...d,reviews:{...d.reviews,[id]:{date:today}}}));
    notify(teamMode?"Source review shared with the team.":"Source review recorded locally.");
  }
  async function signIn() {
    try{await getUserManager().signinRedirect();}
    catch(error){setTeamError(error.message);setTeamStatus("error");}
  }
  async function signOut() {
    try{await getUserManager().removeUser();setTeamUser(null);setTeamStatus("signed-out");setData(initial);}
    catch(error){notify(error.message);}
  }
  async function importFile(e) {
    const file=e.target.files?.[0]; e.target.value="";
    if(!file)return;
    if(!/\.xlsx$/i.test(file.name)||file.size>fileLimit){notify("Choose an .xlsx workbook up to 12 MB.");return;}
    setBusy(true);
    try {
      const { default:readExcel }=await import("read-excel-file/browser");
      const workbook=await readExcel(file);
      let opp=null,sources=null;
      const sheets=workbook.sort((a,b)=>Number(!/^(Opportunity Tracker|Source Registry)$/i.test(a.sheet))-Number(!/^(Opportunity Tracker|Source Registry)$/i.test(b.sheet)));
      for (const {sheet, data:rows} of sheets) {
        if(!opp)opp=parseOpportunities(rows,file.name,sheet);
        if(!sources)sources=parseSources(rows,file.name);
      }
      const count=(opp?.records.length||0)+(sources?.records.length||0);
      if(!count)throw Error("No records found. Use an Opportunity Tracker or Source Registry sheet with its ID and title/name headers.");
      setData((d)=>({...d,opportunities:opp ? mergeById(d.opportunities,opp.records):d.opportunities,
        sources:sources ? mergeById(d.sources,sources.records):d.sources}));
      navigate(opp?.records.length ? "queue":"sources");
      if(opp?.records.length)setFilters({...emptyFilters,state:"all"});
      const skips=(opp?.skipped||0)+(sources?.skipped||0);
      notify(`Imported ${opp?.records.length||0} opportunities and ${sources?.records.length||0} sources locally.${skips ? " Skipped "+skips+" incomplete rows." : ""} Original workbook unchanged.`);
    }catch(err){notify(/No records found/.test(err.message) ? err.message : "Could not read this workbook. Check that it is a valid, unencrypted .xlsx file.");}
    finally {setBusy(false);}
  }
  function exportQueue() {
    const csv=toCsv([["Opportunity ID","Title","Track","Issuer","Channel","Imported status","Deadline state","Deadline date","Dhaka time","Raw deadline","Recommendation","Next action","Local owner","Local decision","Follow-up due","Local notes","Official source"],
      ...visible.map((r)=>[r.id,r.title,r.track,r.issuer,r.channel,r.status,r.due.state,r.date,r.time,r.rawDeadline,r.duplicate?"Duplicate":r.label,r.task?.next||r.action,r.task?.owner,r.task?.decision,r.task?.dueOn,r.task?.note,r.url])]);
    download(csv,"ip3-"+page+"-"+today+".csv","text/csv;charset=utf-8");
    notify("Exported "+visible.length+" filtered opportunities.");
  }
  async function addLead(e) {
    e.preventDefault();
    const fields=Object.fromEntries(new FormData(e.currentTarget));
    const url=safeLink(fields.url);
    if(!url || !text(fields.title) || !text(fields.issuer)){notify("Enter a title, issuer and valid HTTPS source URL.");return;}
    if(teamMode){
      try{
        const item=await teamRequest("/api/opportunities","POST",{...fields,url});
        setData((d)=>({...d,opportunities:mergeById(d.opportunities,[item])}));
        setModal("");navigate("queue");setFilters({...emptyFilters,state:"all",query:item.id});setSelected(item.id);notify("Lead added to the shared workspace.");
      }catch(error){notify(error.message);}
      return;
    }
    const id="LOCAL-"+crypto.randomUUID().slice(0,8).toUpperCase();
    const item={...fields,id,url,channel:channel(url),status:"Identified",fit:"",decision:"",origin:"Local intake",lastChecked:"",type:fields.track,reference:text(fields.reference)};
    setData((d)=>({...d,opportunities:mergeById(d.opportunities,[item])}));
    setModal("");navigate("queue");setFilters({...emptyFilters,state:"all",query:id});setSelected(id);notify("Lead added locally.");
  }
  async function previewBackup(e) {
    const file=e.target.files?.[0];e.target.value="";
    setRestore(null);setBackupError("");
    if(!file)return;
    try {
      if(file.size>BACKUP_LIMIT)throw Error("Choose a JSON backup up to 5 MB.");
      setRestore(parseBackup(await file.text()));
    }catch(error){setBackupError(error.message);}
  }
  function exportBackup() {
    try {
      download(JSON.stringify(asBackup(data),null,2),"ip3-workspace-"+today+".json","application/json");
      setBackupError("");
    }catch(error){setBackupError(error.message);}
  }
  function closeBackup() {setModal("");setBackupError("");setRestore(null);}
  function restoreBackup() {
    if(!restore)return;
    try {
      localStorage.setItem(STORAGE_KEY,JSON.stringify(restore));
      setData(restore);closeBackup();navigate("queue");notify("Workspace restored locally.");
    }catch{setBackupError("Not enough browser storage. Current workspace was not replaced.");}
  }

  if(teamMode&&teamStatus!=="ready") return <div className="auth-screen"><section className="auth-panel">
    <img src="/ip3.svg" alt="" width="48" height="48"/><span className="eyebrow">IP3 CONSULTING</span><h1>Opportunity Intelligence</h1>
    <p>{teamStatus==="loading"?"Connecting to the shared workspace…":teamStatus==="configuration"?"Team sign-in is not configured yet.":teamStatus==="error"?teamError:"Sign in with your organization account to access the team tracker."}</p>
    {teamStatus==="signed-out"&&<button className="button primary" onClick={signIn}><ShieldCheck size={16}/> Sign in</button>}
    {teamStatus==="error"&&<button className="button" onClick={()=>window.location.reload()}>Retry</button>}
    {teamStatus==="configuration"&&<small>Set the OIDC authority and client ID before enabling team mode.</small>}
  </section></div>;

  return <div className="shell">
    <aside className="sidebar">
      <a className="brand" href="https://ip3-bd.org/" target="_blank" rel="noreferrer"><img src="/ip3.svg" alt="" width="38" height="38"/><span>IP3 Consulting<small>OPPORTUNITY INTELLIGENCE</small></span></a>
      <div className="nav-label">WORKSPACE</div>
      <nav aria-label="Workspace">{nav.map(([id,name,Icon])=><button key={id} onClick={()=>navigate(id)} aria-current={page===id?"page":undefined} className={page===id?"selected":""}><Icon size={18}/><span>{name}</span>{page===id&&<span className="nav-marker"/>}</button>)}</nav>
      <div className="sidebar-foot">{teamMode?<ShieldCheck size={17}/>:<HardDrive size={17}/>}<div><strong>{teamMode?"Shared workspace":"Local workspace"}</strong><small>{teamMode?(teamUser?.profile?.email||"Signed in"):"Stored in this browser"}</small></div></div>
    </aside>
    <div className="main">
      <header className="top"><div className="top-label"><Layers3 size={17}/> <span>Bangladesh intelligence</span></div><div className="top-actions">
        <span className="local-label"><i/>{teamMode?"Team workspace":"Local only"}</span>
        {teamMode&&<button className="icon-button" disabled={busy} onClick={refreshTeamWorkspace} aria-label="Refresh shared workspace" title="Refresh shared workspace"><RefreshCw size={16}/></button>}
        {!teamMode&&<>
          <button className="icon-button" onClick={()=>setModal("backup")} aria-label="Workspace backup" title="Workspace backup"><Database size={17}/></button>
          <button className="button" disabled={busy} onClick={()=>input.current.click()}><Upload size={16}/><span>{busy?"Importing…":"Import Excel"}</span></button>
          <input className="sr" ref={input} type="file" accept=".xlsx" aria-label="Import Excel workbook" onChange={importFile}/>
        </>}
        <button className="button primary" onClick={()=>setModal("new")}><Plus size={17}/><span>Add lead</span></button>
        {teamMode&&<button className="icon-button" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={17}/></button>}
      </div></header>
      <main>
        <div className="intro"><div><div className="eyebrow">OPPORTUNITY INTELLIGENCE</div><h1>{title}</h1><p>{subtitles[page]}</p></div><div className="asof"><CalendarClock size={17}/><span>{prettyDate(today)}<small>Asia/Dhaka</small></span></div></div>
        {diskError&&!teamMode&&<div role="alert" className="banner">Browser storage is unavailable or full. New changes may be lost on reload.</div>}
        {notice&&<div role="status" className="banner">{notice}<button className="icon-button" aria-label="Dismiss notification" onClick={()=>setNotice("")}><X size={15}/></button></div>}
        {page==="queue"&&<div className="metrics">{stats.map(([label,n,note,Icon,tone,action])=><button key={label} className="metric" onClick={action}>
          <span className={"metric-icon "+tone}><Icon size={19}/></span><span className="metric-label">{label}</span><ArrowRight className="metric-arrow" size={16}/>
          <strong>{n}</strong><small>{note}</small></button>)}</div>}
        {(page==="queue"||page==="saved")&&<>
          <div className="workgrid">
            <section className="list-panel" aria-label="Opportunity list">
              <div className="panel-top list-heading"><div><h2>{page==="saved"?"Saved opportunities":"Opportunity shortlist"}</h2><span className="subtle">{visible.length} of {page==="saved"?saved.length:cards.length} records</span></div>
                <button className="button slim" onClick={exportQueue} disabled={!visible.length}><ArrowDownToLine size={16}/> Export CSV</button></div>
              <div className="filters">
                <label className="search"><Search size={17}/><input placeholder="Search title, issuer, sector or reference" value={filters.query} onChange={(e)=>setFilter("query",e.target.value)} aria-label="Search opportunities"/></label>
                {page==="queue"&&<div className="filter-row">
                  <Select label="Track" value={filters.track} onChange={(v)=>setFilter("track",v)} items={[[ "","All tracks"],...tracks]}/>
                  <Select label="Deadline state" value={filters.state} onChange={(v)=>setFilter("state",v)} items={[["active","Open / unconfirmed"],["soon","Due in 7 days"],["pipeline","Pipeline"],["archive","Archive"],["all","All records"]]}/>
                  <Select label="Recommendation" value={filters.decision} onChange={(v)=>{setFilters((f)=>({...f,decision:v,state:["Archive","Duplicate","Watch pipeline"].includes(v)?"all":f.state}));}} items={[[ "","All decisions"],...priorities]}/>
                  <Select label="Channel" value={filters.channel} onChange={(v)=>setFilter("channel",v)} items={[[ "","All channels"],...uniq(cards.map((o)=>o.channel))]}/>
                  <Select label="Sort opportunities" value={filters.order} onChange={(v)=>setFilter("order",v)} items={[[ "priority","Priority first"],["deadline","Deadline first"]]}/>
                </div>}
              </div>
              <div className="table-scroller"><table className="opp-table"><thead><tr><th scope="col">Opportunity</th><th scope="col">Deadline</th><th scope="col">Triage</th><th scope="col"><span className="sr">Details</span></th></tr></thead>
                <tbody>{visible.map((a)=><tr key={a.id} className={lead?.id===a.id?"active-row":""} onClick={()=>selectLead(a.id)}>
                  <td><button onClick={(e)=>{e.stopPropagation();selectLead(a.id);}} className="row-title" aria-pressed={lead?.id===a.id}>{a.title}</button>
                    <span className="row-meta">{a.issuer||a.channel} <b>·</b> {a.track}</span>{a.task?.saved&&<Bookmark className="saved-mark" size={13}/>}</td>
                  <td className="deadline-cell"><strong>{a.date?prettyDate(a.date).split(" ").slice(0,2).join(" "):"Unconfirmed"}</strong><span className={eligibleSoon(a)&&isActive(a.due)?"urgency":""}>{a.due.state}</span></td>
                  <td><Badge>{a.duplicate?"Duplicate":a.label}</Badge></td><td className="chevron"><ArrowRight size={15}/></td>
                </tr>)}</tbody></table></div>
              {!visible.length&&<div className="empty"><Search size={23}/><strong>{page==="saved"?"No matching follow-ups":"No matching opportunities"}</strong><button className="button slim" onClick={()=>page==="saved"?navigate("queue"):setFilters(emptyFilters)}>{page==="saved"?"Open pursuit queue":"Reset filters"}</button></div>}
            </section>
            <div ref={panel} className="detail-anchor">
              {lead?<LeadDetail lead={lead} onSave={async()=>{const ok=await saveTask(lead.id,{saved:!lead.task?.saved});if(ok)notify(lead.task?.saved?"Removed from follow-ups.":teamMode?"Added to shared follow-ups.":"Added to My follow-ups.");}}
                onEdit={()=>setModal("task")}/>:<div className="detail empty"><Target size={24}/><strong>No opportunity selected</strong></div>}
            </div>
          </div>
          <footer className="page-foot"><FileSpreadsheet size={16}/> {teamMode?"Shared database workspace":"Excel snapshot + local changes"} <span>·</span> {teamMode?"Team follow-ups; refresh to check updates":"No live sync"} <span>·</span> Deadline states use Dhaka time</footer>
        </>}
        {page==="sources"&&<>
          <section className="playbooks" aria-label="Search playbooks">{playbooks.map((p)=><div key={p.title} className="playbook">
            <Compass size={19}/><h3>{p.title}</h3><span>{p.detail}</span>
            <button className="text-link" onClick={()=>setModal(p.title)}>Open playbook <ArrowRight size={15}/></button>
          </div>)}</section>
          <div className="workgrid">
            <section className="list-panel"><div className="panel-top list-heading"><div><h2>Source registry</h2><span className="subtle">{listedSources.length} of {data.sources.length} channels</span></div><Globe2 size={19}/></div>
              <div className="filters"><label className="search"><Search size={17}/><input value={sourceFilter.query} onChange={(e)=>setSource("query",e.target.value)} placeholder="Search channels, sectors or notice types" aria-label="Search sources"/></label>
                <div className="filter-row">
                  <Select label="Source family" value={sourceFilter.family} onChange={(v)=>setSource("family",v)} items={[[ "","All families"],...uniq(data.sources.map((s)=>s.family))]}/>
                  <Select label="Priority" value={sourceFilter.priority} onChange={(v)=>setSource("priority",v)} items={[[ "","All priorities"],"P1","P2","P3"]}/>
                  <Select label="Source track" value={sourceFilter.track} onChange={(v)=>setSource("track",v)} items={[[ "","All tracks"],"Firm","Individual","Both"]}/>
                  <Select label="Cadence" value={sourceFilter.cadence} onChange={(v)=>setSource("cadence",v)} items={[[ "","All cadences"],"Daily","Weekly","Monthly","As needed"]}/>
                  <Select label="Scan state" value={sourceFilter.state} onChange={(v)=>setSource("state",v)} items={[[ "","All scan states"],"Not scanned","Reviewed locally","Review due"]}/>
                </div>
              </div>
              <div className="table-scroller"><table className="source-table"><thead><tr><th>Channel</th><th>Cadence</th><th>Local scan</th></tr></thead><tbody>
                {listedSources.map((s)=><tr key={s.id} className={source?.id===s.id?"active-row":""} onClick={()=>{setSourceId(s.id); if(window.innerWidth<=1040)requestAnimationFrame(()=>panel.current?.scrollIntoView({behavior:"smooth",block:"start"}));}}>
                  <td><button className="row-title" aria-pressed={source?.id===s.id}>{s.name}</button><span className="row-meta">{s.family} · {s.track||"Unclassified"}</span></td>
                  <td><strong>{s.cadence}</strong><span className="row-meta">{s.priority}</span></td><td><Badge>{scanState(s,read(data.reviews,s.id),today)}</Badge></td>
                </tr>)}</tbody></table></div>
              {!listedSources.length&&<div className="empty"><Search size={23}/><strong>No matching sources</strong><button className="button slim" onClick={()=>setSourceFilter({query:"",family:"",priority:"",cadence:"",state:"",track:""})}>Reset filters</button></div>}
            </section>
            <div ref={panel} className="detail-anchor">{source&&<SourceDetail source={source} review={read(data.reviews,source.id)} onMark={()=>markSource(source.id)}/>}</div>
          </div>
        </>}
        {page==="fit"&&<section className="profiles">
          <div className="profile-head"><div><Building2 size={23}/><h2>IP3 Consulting</h2><External url="https://ip3-bd.org/capabilities">Public capabilities</External></div><div><UserRound size={23}/><h2>Mohammad Syful Hoque</h2><External url="https://ip3-bd.org/people">Public profile</External></div></div>
          <div className="table-scroller"><table><thead><tr><th>Mandate</th><th>Firm capabilities</th><th>Individual expertise</th></tr></thead><tbody>{profiles.map((p)=><tr key={p.name}><td><strong>{p.name}</strong></td><td>{p.firm}</td><td>{p.person}</td></tr>)}</tbody></table></div>
          <div className="profile-gate"><ShieldCheck size={20}/><div><strong>Fit is not eligibility</strong><p>Check applicant type, mandatory credentials, similar assignments, conflicts, location and submission time against the official ToR.</p></div></div>
        </section>}
      </main>
    </div>
    {!teamMode&&modal==="backup"&&<Modal title="Workspace backup" onClose={closeBackup}>
      <div className="backup-grid">
        <p className="subtle">{data.opportunities.length} opportunities · {data.sources.length} sources · {Object.keys(data.tasks).length} follow-ups · {Object.keys(data.reviews).length} scans</p>
        <button className="button" onClick={exportBackup}><ArrowDownToLine size={16}/> Export workspace JSON</button>
        <label className="backup-file">Restore from JSON<input type="file" accept=".json,application/json" onChange={previewBackup}/></label>
        {backupError&&<p role="alert" className="callout">{backupError}</p>}
        {restore&&<div className="callout">Replace this browser's workspace with {restore.opportunities.length} opportunities and {restore.sources.length} sources? Export the current workspace first to keep a copy.</div>}
      </div>
      <div className="modal-actions"><button className="button" onClick={closeBackup}>Close</button><button className="button primary" disabled={!restore} onClick={restoreBackup}>Replace workspace</button></div>
    </Modal>}
    {modal==="new"&&<Modal title="Add opportunity" onClose={()=>setModal("")}><form onSubmit={addLead}>
      <div className="form-grid">
        <label className="wide">Opportunity title<input name="title" required maxLength={320}/></label>
        <label>Issuer<input name="issuer" required maxLength={160}/></label><label>Notice reference<input name="reference" maxLength={160}/></label>
        <label>Applicant track<select name="track" defaultValue="Unclassified">{tracks.map((t)=><option key={t}>{t}</option>)}</select></label>
        <label>Sector<input name="sector" maxLength={160}/></label>
        <label>Deadline date (Dhaka)<input name="date" type="date"/></label><label>Verified time (Dhaka)<input name="time" type="time"/></label>
        <label className="wide">Official HTTPS source<input name="url" type="url" required maxLength={2048}/></label>
        <label className="wide">Source wording / original time zone<input name="rawDeadline" maxLength={240}/></label>
        <label className="wide">Next action<textarea name="action" rows="2" maxLength={600}/></label>
      </div><div className="modal-actions"><button className="button" type="button" onClick={()=>setModal("")}>Cancel</button><button className="button primary" type="submit"><Check size={16}/> Add lead</button></div>
    </form></Modal>}
    {modal==="task"&&lead&&<Modal title="Edit follow-up" onClose={()=>setModal("")}><form onSubmit={async(e)=>{e.preventDefault();const ok=await saveTask(lead.id,{...Object.fromEntries(new FormData(e.currentTarget)),saved:true});if(ok){setModal("");notify(teamMode?"Follow-up saved to the shared workspace.":"Follow-up saved locally.");}}}>
      <div className="form-grid"><label>Owner<input name="owner" defaultValue={lead.task?.owner??lead.owner} maxLength={100}/></label>
        <label>Local decision<select name="decision" defaultValue={lead.task?.decision||"Pending review"}>{["Pending review","Go","No-Go","Need partner","Need expert","Submitted"].map((d)=><option key={d}>{d}</option>)}</select></label>
        <label>Follow-up due<input type="date" name="dueOn" defaultValue={lead.task?.dueOn}/></label>
        <label className="wide">Next action<textarea name="next" rows="2" defaultValue={lead.task?.next??lead.action} maxLength={600}/></label>
        <label className="wide">Notes<textarea name="note" rows="3" defaultValue={lead.task?.note} maxLength={2000}/></label>
      </div><div className="modal-actions"><button className="button" type="button" onClick={()=>setModal("")}>Cancel</button><button className="button primary"><Check size={16}/> Save follow-up</button></div>
    </form></Modal>}
    {playbooks.filter((p)=>p.title===modal).map((p)=><Modal key={p.title} title={p.title} onClose={()=>setModal("")}>
      <p className="subtle">{p.detail}</p><div className="query-box">{p.query}</div>
      <External url={"https://www.google.com/search?q="+encodeURIComponent(p.query)} className="button">Run web search</External>
      <ul className="playbook-links">{p.ids.map((id)=>{const s=data.sources.find((r)=>r.id===id);return s?<li key={id}><External url={s.url}>{s.name}</External></li>:null;})}</ul>
    </Modal>)}
  </div>;
}

function LeadDetail({lead,onSave,onEdit}) {
  const tone=tagStyle(lead.label);
  const checked=deadlineEvidence[lead.id];
  const corroborated=checked && lead.date===checked[0] && lead.time===checked[1] && lead.url===checked[2];
  return <section className="detail" aria-label="Selected opportunity">
    <div className="detail-top"><span className="eyebrow">OPPORTUNITY BRIEF</span><button className={"icon-button "+(lead.task?.saved?"bookmarked":"")} onClick={onSave} title={lead.task?.saved?"Remove from follow-ups":"Save to follow-ups"} aria-label={lead.task?.saved?"Remove from follow-ups":"Save to follow-ups"} aria-pressed={Boolean(lead.task?.saved)}><Bookmark size={19}/></button></div>
    <div className="detail-body">
      <div className="detail-id">{lead.id}<Badge tone={lead.duplicate?"neutral":tone}>{lead.duplicate?"Duplicate":lead.label}</Badge></div>
      <h2>{lead.title}</h2><p className="detail-issuer">{lead.issuer||"Issuer unconfirmed"}{lead.location&&" · "+lead.location}</p>
      <div className="detail-facts">
        <div><CalendarClock size={17}/><span><small>{lead.evidence?"PUBLISHER DATE":"DEADLINE · DHAKA"}</small><strong>{prettyDate(lead.date)}</strong><em>{prettyTime(lead.time)}{lead.time?" Dhaka":""}</em></span></div>
        <div><Layers3 size={17}/><span><small>APPLICANT TRACK</small><strong>{lead.track}</strong><em>{lead.type||"Type unconfirmed"}</em></span></div>
      </div>
      {lead.rawDeadline&&<p className="fine">{lead.rawDeadline}</p>}
      {lead.duplicate&&<div className="callout">Same package as {lead.duplicate}. Retained for import history.</div>}
      {!lead.duplicate&&lead.due.state==="Elapsed"&&<div className="callout">Recorded deadline elapsed. Reopen only with a verified amendment.</div>}
      {lead.evidence&&<div className="callout">{lead.evidence}. Verify full notice, time zone and amendments.</div>}
      <div className="detail-section"><h3><Target size={16}/> Why it fits</h3>
        <div className="fit-tags">{lead.matches.length ? lead.matches.map((p)=><Badge key={p.name} tone="blue">{p.name}</Badge>) : <span className="subtle">No strong profile match identified</span>}</div>
        {lead.matches.length>0 && (lead.track==="Individual"||lead.track==="Firm") && <p>
          {lead.track==="Individual"?"CV angle: "+lead.matches[0].person:"IP3 capability: "+lead.matches[0].firm}
        </p>}
        <p>{lead.fit?"Imported fit: "+lead.fit+". ":""}{lead.decision?"Imported decision: "+lead.decision+". ":""}Thematic match is not eligibility.</p>
      </div>
      <div className="detail-section action-box"><h3><ArrowRight size={16}/> Next action</h3><p>{lead.task?.next||lead.action}</p>
        <span className="fine">{lead.task?.owner||lead.owner ? "Owner: "+(lead.task?.owner||lead.owner) : "Unassigned"}{lead.task?.dueOn?" · Follow up "+prettyDate(lead.task.dueOn):""}</span>
        {lead.task?.decision&&<span className="fine">Team decision: {lead.task.decision}</span>}
        {lead.task?.note&&<p className="task-note">{lead.task.note}</p>}
      </div>
      <details className="evidence"><summary><ShieldCheck size={17}/> Eligibility & evidence</summary>
        <p>{lead.requirements||"Eligibility not confirmed."}</p>
        {lead.method&&<p>Submission: {lead.method}</p>}{lead.contact&&<p>Submission contact: {lead.contact}</p>}
        <p>Imported status: {lead.status||"Not supplied"}. {lead.lastChecked?"Recorded check: "+prettyDate(lead.lastChecked)+". ":""}Source channel: {lead.channel}.</p>
        {corroborated&&<p>BPPA listing matched this deadline on 22 Nov 2026. Review the latest amendments before submitting.</p>}
        <p className="fine">{lead.origin}{lead.tab&&" · "+lead.tab+" row "+lead.row}</p>
      </details>
      <div className="detail-actions"><External url={lead.url} className="button primary">Official source</External><button className="button" onClick={onEdit}>Edit follow-up</button></div>
    </div>
  </section>;
}

function SourceDetail({source:s,review,onMark}) {
  return <section className="detail" aria-label="Selected source"><div className="detail-top"><span className="eyebrow">CHANNEL BRIEF</span><Globe2 size={18}/></div>
    <div className="detail-body"><div className="detail-id">{s.id}<Badge tone="blue">{s.priority||"Unranked"}</Badge></div><h2>{s.name}</h2><p className="detail-issuer">{s.family} · {s.origin}</p>
      <div className="detail-facts"><div><Clock3 size={17}/><span><small>REVIEW CADENCE</small><strong>{s.cadence}</strong><em>{s.owner||"Unassigned"}</em></span></div>
        <div><Layers3 size={17}/><span><small>SOURCE ROLE</small><strong>{s.role||"Unclassified"}</strong><em>{s.track||"Unclassified"}</em></span></div></div>
      <div className="detail-section"><h3>Collection plan</h3><p>{s.plan||"Review manually."}</p><p>{s.focus}</p><p>{s.access}</p></div>
      <div className="detail-section action-box"><h3><ShieldCheck size={16}/> Evidence & next check</h3>
        <p>{s.evidence}{s.checked?" · "+prettyDate(s.checked):""}</p><p>{s.gate || "Confirm official notice reference and latest amendments."}</p>
        <span className="fine">{review?.date?"Local scan recorded: "+prettyDate(review.date):"No local scan recorded."}</span>
        {s.evidenceUrl&&s.evidenceUrl!==s.url&&<External url={s.evidenceUrl}>Channel evidence</External>}
      </div>
      <details className="evidence"><summary><ListFilter size={16}/> Coverage & notes</summary><p>{s.reach} · {s.types}</p><p>{s.lead}</p><p>{s.notes}</p><p>{s.duplicate}</p></details>
      <div className="detail-actions"><External url={s.url} className="button primary">Open channel</External><button className="button" onClick={onMark}><CircleCheck size={16}/> Record scan</button></div>
    </div>
  </section>;
}

function download(content,name,type) {
  const url=URL.createObjectURL(new Blob([type.startsWith("text/csv")?"\uFEFF":"",content],{type}));
  const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

createRoot(document.getElementById("root")).render(<App/>);
