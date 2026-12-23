"use client";
import { useRef, useState } from "react";
import { BadgeCheck, ChevronRight, Globe2, LockKeyhole, Plus, Search, Trash2, Users, X } from "lucide-react";
import { copy } from "../lib/locale";
import { isGroupSlug } from "../lib/paths";
import { Verified } from "../ui/verified";
import { GlassSegments } from "../ui/glass";
import { Reports } from "./reports";
import { admin, allowed, Confirm, date, ErrorNotice, submit, useAdminData, useOperation, type AdminProps } from "./shared";
type Room = { id:string; name:string; public:boolean; verified:boolean; avatar:string|null; description:string; owner:string|null; members:number; messages:number; slug:string|null; aliases:string[]; deleted:boolean; created:number };
type Tab = "directory" | "reports";
export function ChatPanel(props:AdminProps) {
  const {actor,t}=props;
  const review=allowed(actor,"chats.review");
  const browse=allowed(actor,"chats.read")||allowed(actor,"chats.manage")||allowed(actor,"chats.badge")||allowed(actor,"chats.aliases");
  const [room,focusRoom]=useState("");
  const [tab,select]=useState<Tab>(browse?"directory":"reports");
  return <div className="control-stack">
    {browse&&review&&<GlassSegments<Tab> className="control-report-filter" value={tab} label={t.chats} change={next=>{focusRoom("");select(next);}}
      options={[{value:"directory",label:t.directory},{value:"reports",label:t.chatReports}]}/>}
    {tab==="reports"?<Reports {...props} chats openRoom={browse?id=>{focusRoom(id);select("directory");}:undefined}/>:<Directory {...props} initial={room}/>}
  </div>;
}
function Icon({room}:{room:Room}) {
  return <span className="control-list-avatar">{room.avatar?<img alt="" src={`/api/admin/chats/${room.id}/avatar?v=${room.avatar}`} loading="lazy"/>:<Users size={18}/>}</span>;
}
function Directory(props:AdminProps & {initial:string}) {
  const {lang,t}=props, g=copy[lang].groups;
  const [term,search]=useState(props.initial);
  const [offset,page]=useState(0);
  const [selected,select]=useState<string>();
  const editor=useRef<HTMLElement>(null);
  const list=useAdminData<Room[]>(`chats?q=${encodeURIComponent(term)}&offset=${offset}`,lang);
  const rows=list.value?.slice(0,50);
  const room=rows?.find(r=>r.id===selected)??rows?.[0];
  return <div className="control-columns">
    <section className="control-box control-rail">
      <form className="control-inline" onSubmit={event=>submit(event,data=>{search(String(data.get("q")??"").trim().replace(/^https:\/\/killerwave\.xyz\/group\//i,""));page(0);select(undefined);})}>
        <input type="search" name="q" defaultValue={props.initial} maxLength={120} placeholder={t.chatSearch} aria-label={t.chatSearch}/>
        <button aria-label={t.find}><Search size={17}/></button>
      </form>
      <ErrorNotice error={list.error}/>
      {!rows&&!list.error&&<p role="status">{copy[lang].loading}</p>}
      {rows?.length===0&&<p>{t.empty}</p>}
      <div className="control-list control-rail-list">
        {rows?.map(r=><button key={r.id} aria-pressed={room?.id===r.id} onClick={()=>{
          select(r.id);
          if(matchMedia("(max-width:980px)").matches) requestAnimationFrame(()=>editor.current?.scrollIntoView({block:"start"}));
        }}><Icon room={r}/><span><strong>{r.name}{r.verified&&<Verified lang={lang} size={15}/>}</strong>
          <small className={r.deleted?"control-error":""}>{r.deleted?t.deleted:r.slug?"/"+r.slug:g.private} · {r.members}</small></span><ChevronRight size={15}/></button>)}
      </div>
      <div className="control-actions control-rail-footer">
        <button disabled={!offset} onClick={()=>page(offset-50)}>{t.previous}</button>
        <button disabled={(list.value?.length??0)<=50} onClick={()=>page(offset+50)}>{t.next}</button>
      </div>
    </section>
    <section ref={editor} className="control-box control-editor">
      {room?<Editor key={room.id} room={room} {...props} reload={list.reload}/>:<p>{t.chatSelected}</p>}
    </section>
  </div>;
}
function Editor({room,lang,t,actor,socialOrigin,reload}:AdminProps & {room:Room;reload:()=>void}) {
  const g=copy[lang].groups;
  const [changed,dirty]=useState(false);
  const [saved,done]=useState(false);
  const [address,input]=useState("");
  const [confirm,ask]=useState<{title:string;path:string;data:object;hint:string;danger?:boolean}>();
  const op=useOperation(lang);
  const path="chats/"+room.id;
  const manage=allowed(actor,"chats.manage")&&!room.deleted;
  const aliases=allowed(actor,"chats.aliases")&&!room.deleted;
  const IconType=room.public?Globe2:LockKeyhole;
  return <div className="control-stack control-room">
    <header className="control-account-head">
      <div className="control-account-identity"><Icon room={room}/><div>
        <h2>{room.name}{room.verified&&<Verified lang={lang} size={20}/>}</h2>
        <small><IconType size={13}/> {room.public?g.public:g.private}{room.owner&&" · @"+room.owner}</small>
      </div></div>
      {room.deleted?<span className="control-error">{t.deleted}</span>:allowed(actor,"chats.badge")&&
        <button disabled={op.busy} onClick={()=>void op.run(()=>admin(path,{action:"badge",verified:!room.verified}),reload)}>
          <BadgeCheck size={17}/>{room.verified?t.unverify:t.verify}
        </button>}
    </header>
    {!confirm&&<ErrorNotice error={op.error}/>}
    <dl className="control-facts">
      <div><dt>{g.members}</dt><dd>{room.members}</dd></div><div><dt>{t.chatMessages}</dt><dd>{room.messages}</dd></div>
      <div><dt>{t.created}</dt><dd>{date(lang,room.created)}</dd></div>
    </dl>
    {manage?<form key={JSON.stringify([room.name,room.description])} className="control-stack" onChange={event=>{
      const data=new FormData(event.currentTarget);
      const name=String(data.get("name")).trim();
      dirty(!!name&&(name!==room.name||String(data.get("description")).trim()!==room.description));
      done(false);
    }} onSubmit={event=>submit(event,data=>{
      if(changed)void op.run(()=>admin(path,{action:"profile",name:data.get("name"),description:data.get("description")}),()=>{dirty(false);done(true);reload();});
    })}>
      <label>{g.name}<input required disabled={op.busy} name="name" defaultValue={room.name} maxLength={64}/></label>
      <label>{g.about}<textarea rows={3} disabled={op.busy} name="description" defaultValue={room.description} maxLength={240}/></label>
      <div><button className="control-primary" disabled={op.busy||!changed}>{t.save}</button>{saved&&<small role="status"> {copy[lang].profiles.saved}</small>}</div>
    </form>:room.description&&<p>{room.description}</p>}
    <section>
      <h3>{t.chatLinks}</h3>
      {room.slug?<div className="control-row"><a target="_blank" rel="noreferrer" href={socialOrigin+"/group/"+room.slug}>killerwave.xyz/group/{room.slug}</a><small>{g.address}</small></div>:<small>{t.chatPrivate}</small>}
      {room.aliases.map(alias=><div className="control-row" key={alias}>
        {room.public?<a target="_blank" rel="noreferrer" href={socialOrigin+"/group/"+alias}>killerwave.xyz/group/{alias}</a>:<span>{alias}</span>}
        {aliases&&<button className="control-danger" aria-label={t.remove+" "+alias} onClick={()=>{op.reset();ask({title:t.chatAliasRemove,path,data:{action:"alias",address:alias,add:false},hint:"/group/"+alias,danger:true});}}><X size={15}/></button>}
      </div>)}
    </section>
    {aliases&&room.public&&<form className="control-stack" onSubmit={e=>{
      e.preventDefault();
      if(isGroupSlug(address))void op.run(()=>admin(path,{action:"alias",address,add:true}),()=>{input("");reload();});
    }}>
      <label>{t.chatAliases} · {room.aliases.length}/72
        <span className="control-inline"><input placeholder={g.address} aria-label={g.address} maxLength={32} autoCapitalize="none" spellCheck={false} value={address} onChange={e=>input(e.target.value.toLowerCase().trim().replace(/^@/,""))}/>
          <button aria-label={t.aliasAdd} disabled={op.busy||!isGroupSlug(address)||room.aliases.length>=72}><Plus size={18}/></button></span>
      </label>
      {address&&!isGroupSlug(address)&&<small>{copy[lang].errors.group_address}</small>}
    </form>}
    <div className="control-row"><small>{room.id}</small>
      {manage&&<button className="control-danger" disabled={op.busy} onClick={()=>{op.reset();ask({title:g.delete,path:"targets/group/"+room.id+"/delete",data:{},hint:t.chatRemoval,danger:true});}}><Trash2 size={16}/>{g.delete}</button>}
    </div>
    {confirm&&<Confirm title={confirm.title} t={t} danger={confirm.danger} cancel={()=>{op.reset();ask(undefined);}} disabled={op.busy} error={op.error}
      confirm={()=>void op.run(()=>admin(confirm.path,confirm.data),()=>{ask(undefined);reload();})}><p>{confirm.hint}</p></Confirm>}
  </div>;
}
