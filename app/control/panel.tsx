"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Gauge, MessagesSquare, ListChecks, ScrollText, ShieldCheck, UserRound, Users } from "lucide-react";
import { GlassSegments } from "../ui/glass";
import { GlassLens } from "../ui/liquid-glass/glass-lens";
import { copy, storedLanguage, type Lang } from "../lib/locale";
import { Accounts, Roles } from "./accounts";
import { ChatPanel } from "./chats";
import { Reports } from "./reports";
import { Audit, Server } from "./server";
import { admin, allowed, type Actor, type Permission } from "./shared";
import "./control.css";
const sections = {
  reports: { icon: ListChecks, permits: ["reports.review"] },
  chats: { icon: MessagesSquare, permits: ["chats.read","chats.review","chats.manage","chats.aliases","chats.badge"] },
  accounts: { icon: Users, permits: ["accounts.read", "accounts.review.create", "accounts.aliases.write"] },
  roles: { icon: ShieldCheck, permits: ["admins.read", "admins.grant"] },
  server: { icon: Gauge, permits: ["ops.read", "ops.restart", "ops.env.write"] },
  audit: { icon: ScrollText, permits: ["audit.read"] },
} satisfies Record<string, { icon: typeof Users; permits: Permission[] }>;
type Section = keyof typeof sections;
export function Administration({ socialOrigin }: { socialOrigin: string }) {
  const [lang, setLang] = useState<Lang>("ru");
  const [actor, setActor] = useState<Actor | null | undefined>(undefined);
  const [section, setSection] = useState<Section>("reports");
  const request = useRef<Promise<Actor> | null>(null);
  const workspace = useRef<HTMLElement>(null);
  const t = copy[lang].admin;
  useEffect(() => {
    setLang(storedLanguage());
    const requested = new URLSearchParams(window.location.search).get("section");
    if (requested && Object.hasOwn(sections, requested)) setSection(requested as Section);
    if (!request.current) {
      const url = new URL(window.location.href);
      const ticket = url.searchParams.get("ticket");
      if (ticket) {
        url.searchParams.delete("ticket");
        history.replaceState(null, "", url);
      }
      request.current = ticket
        ? admin<Actor>("session/claim", { ticket }).catch(() => admin<Actor>("session"))
        : admin<Actor>("session");
    }
    void request.current.then(setActor, () => setActor(null));
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = `${t.title} · killerwave`;
  }, [lang, t.title]);
  const languages = <GlassSegments<Lang> className="language control-language" label={copy[lang].language} value={lang} change={value => {
    setLang(value);
    localStorage.setItem("killerwave.lang", value);
  }} options={[{ value:"ru", label:copy.ru.ruLabel,lang:"ru" },{ value:"en",label:copy.en.enLabel,lang:"en" }]} />;
  if (!actor) return <main className="control control-entry">
    <header className="control-brand"><img src="/logo.svg" width={32} height={32} alt="" /><div><strong>{copy[lang].feedBrand}</strong><small>{t.title}</small></div></header>
    <section className="control-box">
      {actor === undefined ? <p role="status">{copy[lang].loading}</p> : <>
        <p>{t.signInHint}</p>
        <a className="control-button control-primary" href={`${socialOrigin}/api/admin/session/start`}>{t.signIn}<ArrowUpRight size={15} /></a>
      </>}
      {languages}
    </section>
  </main>;
  const visible = (Object.keys(sections) as Section[]).filter(key => sections[key].permits.some(permit => allowed(actor, permit)));
  const active = visible.includes(section) ? section : visible[0];
  const props = { lang, actor, t, socialOrigin };
  function navigate(next: Section) {
    setSection(next);
    workspace.current?.scrollTo({top:0});
    const url = new URL(window.location.href);
    url.searchParams.set("section", next);
    history.replaceState(null, "", url);
  }
  return <main className="control control-shell">
    <aside className="control-top">
      <div className="control-brand"><img src="/logo.svg" width={32} height={32} alt="" /><div><strong>{copy[lang].feedBrand}</strong><small>{t.title}</small></div></div>
      <nav aria-label={t.title} className="control-navigation kw-segments" data-glass-host="">
        {visible.length > 1 && <GlassLens value={active ?? null} />}
        {visible.map(item => {
          const Icon = sections[item].icon;
          return <button type="button" key={item} data-glass-option="" aria-current={item === active ? "page" : undefined} onClick={() => navigate(item)}>
            {item === active && <span className="kw-segment-highlight" data-glass-highlight="" aria-hidden="true" />}
            <Icon size={20} aria-hidden="true" /><span className="kw-segment-label">{t[item]}</span>
          </button>;
        })}
      </nav>
      <div className="control-utilities">
        <div className="control-actor"><span className="control-avatar-fallback"><UserRound size={18} aria-hidden="true" /></span><span>@{actor.name}</span></div>
        {languages}
        <a href={socialOrigin} className="control-social-link" aria-label={t.back} title={t.back}>
          <ArrowUpRight size={18} aria-hidden="true" /><span>{t.back}</span>
        </a>
      </div>
    </aside>
    <section className="control-workspace" ref={workspace}>
      <header className="control-heading"><h1>{active ? t[active] : t.title}</h1></header>
      {active === "reports" && <Reports {...props} />}
      {active === "chats" && <ChatPanel {...props} />}
      {active === "accounts" && <Accounts {...props} />}
      {active === "roles" && <Roles {...props} />}
      {active === "audit" && <Audit {...props} />}
      {active === "server" && <Server {...props} />}
      {!active && <p>{t.empty}</p>}
    </section>
  </main>;
}
