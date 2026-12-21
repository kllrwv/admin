"use client";
import { useState } from "react";
import { Check, Inbox, Mail, Plus } from "lucide-react";
import { admin, ErrorNotice, submit, useAdminData, useOperation, type AdminProps } from "./shared";
type Mailbox = { id: string; local_part: string };
const domain = "@killerwave.xyz";
const addressPattern = "[a-z0-9][a-z0-9._\\-]{0,62}[a-z0-9]";
export function MailboxEditor({ id, username, lang, t }: AdminProps & { id: string; username: string }) {
  const path = "accounts/" + id + "/mailboxes";
  const listing = useAdminData<Mailbox[]>(path, lang);
  const operation = useOperation(lang);
  const [name, setName] = useState("");
  const [created, setCreated] = useState<Mailbox>();
  const boxes = !created || listing.value?.some(row => row.id === created.id)
    ? listing.value : [created, ...(listing.value ?? [])];
  return <section className="control-mailboxes">
    <form className="control-mail-create" onSubmit={event => submit(event, data => {
      const localPart = String(data.get("local_part") ?? "");
      void operation.run(async () => {
        setCreated(await admin<Mailbox>(path, { local_part: localPart }));
        setName("");
        listing.reload();
      });
    })}>
      <div className="control-mail-head">
        <span className="control-mail-icon"><Mail size={21} aria-hidden="true" /></span>
        <div><h2>{t.createMailbox}</h2><p>{t.mailboxFor.replace("{username}", "@" + username)}</p></div>
      </div>
      <label className="control-mail-label" htmlFor="mailbox-local-part">{t.mailboxAddress}</label>
      <div className="control-mail-field">
        <input id="mailbox-local-part" name="local_part" value={name} onChange={event => { setName(event.target.value.toLowerCase()); setCreated(undefined); }}
          required minLength={2} maxLength={64} pattern={addressPattern} placeholder="support" autoCapitalize="none"
          autoCorrect="off" autoComplete="off" spellCheck={false} aria-describedby="mailbox-format" disabled={operation.busy} />
        <span>{domain}</span>
      </div>
      <p className="control-mail-hint" id="mailbox-format">{t.mailboxFormat}</p>
      <button className="control-primary control-mail-submit" disabled={operation.busy}>
        <Plus size={17} aria-hidden="true" />{operation.busy ? t.mailboxCreating : t.createMailbox}
      </button>
      <ErrorNotice error={operation.error} />
      {created && <p className="control-mail-success" role="status"><Check size={17} aria-hidden="true" />
        {t.mailboxCreated.replace("{address}", created.local_part + domain)}</p>}
    </form>
    <div className="control-stack">
      <h3>{t.mailboxIssued}</h3>
      <ErrorNotice error={listing.error} />
      {!boxes && !listing.error && <p className="control-muted" role="status">{t.mailboxLoading}</p>}
      {boxes && (boxes.length > 0 ? <ul className="control-mail-list">
        {boxes.map(row => <li key={row.id}><Inbox size={17} aria-hidden="true" /><span>{row.local_part}{domain}</span></li>)}
      </ul> : <p className="control-mail-empty">{t.mailboxEmpty}</p>)}
    </div>
  </section>;
}
