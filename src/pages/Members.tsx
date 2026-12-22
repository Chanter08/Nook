import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Copy, Share2, UserPlus } from "lucide-react";
import { ApiError } from "@/api/client";
import { changePassword, getAuthStatus, setUpHousehold, signOut } from "@/api/auth";
import { cancelInvite, createInvite, createResetCode, getHousehold, inviteLink, removeMember, renameHousehold, renameMe, setMemberRole, signOutDevice,
  type HouseholdDetails, type InviteCode, type Member } from "@/api/members";
import { Field } from "@/components/auth/AuthCard";
import { newPasswordField, usernameField } from "@/lib/accountFields";
import { copyText } from "@/lib/copyText";
import { formatDay, formatDayTime } from "@/lib/dates";

const card = "rounded-3xl border border-stone-200 p-5 dark:border-white/10";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-emerald-900 px-5 text-sm font-medium text-white disabled:opacity-40 dark:bg-emerald-700";
const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-stone-300 px-4 text-sm font-medium disabled:opacity-40 dark:border-white/20";
const quiet = "min-h-11 text-sm font-medium text-stone-600 underline underline-offset-4 disabled:opacity-40 dark:text-stone-300";
const danger = "min-h-11 text-sm font-medium text-red-700 underline underline-offset-4 disabled:opacity-40 dark:text-red-300";
const message = (e: unknown) => e instanceof ApiError ? e.message : "Couldn't reach Nook. Check your connection.";

export default function MembersPage() {
  const [home, setHome] = useState<HouseholdDetails | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const status = await getAuthStatus();
      setNeedsSetup(status.mode !== "members");
      if (status.mode === "members" && status.signedIn) setHome(await getHousehold());
      setError("");
    } catch (e) { setError(message(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-28 pt-8 sm:px-6 sm:pt-12">
    <Link to="/us" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-stone-600 dark:text-stone-300"><ArrowLeft size={18} /> Us</Link>
    <h1 className="mt-2 break-words text-3xl font-semibold tracking-tight">{home?.householdName ?? "Household"}</h1>
    {error && <p role="alert" className="mt-4 text-sm text-red-700 dark:text-red-300">{error} <button type="button" onClick={() => void load()} className="underline">Try again</button></p>}
    {!home && !needsSetup && !error && <p role="status" className="mt-6 text-sm text-stone-500 dark:text-stone-400">Loading household…</p>}
    {needsSetup && <Setup />}
    {home && <Details home={home} reload={load} />}
  </main>;
}

function Setup() {
  const [form, setForm] = useState({ householdName: "", displayName: "", username: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key: keyof typeof form) => ({ value: form[key], onChange: (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value }) });
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    try { await setUpHousehold(form); window.location.reload(); }
    catch (e) { setError(message(e)); setBusy(false); }
  }
  return <form onSubmit={submit} className={card + " mt-6 max-w-md space-y-4"}>
    <div><h2 className="text-xl font-semibold">Set up your household</h2>
      <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">You become the owner. Everything already in Nook stays and belongs to this household. From then on, everyone needs their own login.</p></div>
    <Field label="Household name" name="household" autoComplete="off" placeholder="Our home" maxLength={60} required {...set("householdName")} />
    <Field label="Your name" name="name" autoComplete="given-name" maxLength={60} required {...set("displayName")} />
    <Field {...usernameField} hint="You'll sign in with this." {...set("username")} />
    <Field {...newPasswordField} label="Password" {...set("password")} />
    {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
    <button type="submit" disabled={busy} className={primary}>{busy ? "Setting up…" : "Create household"}</button>
  </form>;
}

function Details({ home, reload }: { home: HouseholdDetails; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState<(InviteCode & { resetFor?: string }) | null>(null);
  const me = home.members.find(member => member.id === home.me);
  const nameOf = (id: string) => home.members.find(member => member.id === id)?.displayName ?? "someone";

  /** Runs a change and refreshes. Returns whether it worked, so forms know when to close. */
  async function run(work: () => Promise<unknown>) {
    setBusy(true); setError("");
    try { await work(); await reload(); return true; }
    catch (e) { setError(message(e)); return false; }
    finally { setBusy(false); }
  }
  async function leave(member: Member) {
    if (!window.confirm("Leave this household? Your login is deleted and this device is signed out. Shared items stay.")) return;
    setBusy(true); setError("");
    try { await removeMember(member.id); await signOut().catch(() => {}); window.location.replace("/"); }
    catch (e) { setError(message(e)); setBusy(false); }
  }

  return <div className="mt-6 space-y-6">
    {error && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-400/10 dark:text-red-300">{error}</p>}
    <section className={card}>
      <h2 className="text-xl font-semibold">Members</h2>
      <ul className="mt-3 divide-y divide-stone-100 dark:divide-white/[0.06]">
        {home.members.map(member => <li key={member.id} className="flex flex-wrap items-start justify-between gap-x-4 py-3">
          <div className="min-w-0">
            <p className="break-words text-sm font-medium">{member.displayName}{member.id === home.me && " (you)"}</p>
            <p className="break-words text-xs text-stone-500 dark:text-stone-400">{member.role} · {member.username} · joined {formatDay(member.joinedAtUtc)}</p>
          </div>
          {home.isOwner && member.id !== home.me && <details className="group">
            <summary aria-label={"Manage " + member.displayName} className="flex min-h-11 cursor-pointer list-none items-center text-sm font-medium text-emerald-800 underline underline-offset-4 dark:text-emerald-300">Manage</summary>
            <div className="flex flex-col items-start pb-2">
              <button type="button" disabled={busy} className={quiet} onClick={() => void run(() => setMemberRole(member.id, member.role === "Owner" ? "Member" : "Owner"))}>
                {member.role === "Owner" ? "Make a member" : "Make an owner"}</button>
              <button type="button" disabled={busy} className={quiet} onClick={() => void run(async () => setCode({ ...await createResetCode(member.id), resetFor: member.displayName }))}>Forgot password</button>
              <button type="button" disabled={busy} className={danger} onClick={() => { if (window.confirm(`Remove ${member.displayName}? They are signed out everywhere straight away. Shared items stay.`)) void run(() => removeMember(member.id)); }}>Remove</button>
            </div>
          </details>}
        </li>)}
      </ul>
      {home.isOwner ? <button type="button" disabled={busy} className={primary + " mt-3"} onClick={() => void run(async () => setCode(await createInvite()))}><UserPlus size={17} /> Invite someone</button>
        : <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">Only an owner can invite or remove people.</p>}
      {code && <CodePanel key={code.id} code={code} onClose={() => setCode(null)} />}
      {home.invites.length > 0 && <div className="mt-5">
        <h3 className="text-sm font-semibold">Unused codes</h3>
        <ul>{home.invites.map(invite => <li key={invite.id} className="flex items-center justify-between gap-3 text-sm">
          <span>{invite.resetUserId ? `Password reset for ${nameOf(invite.resetUserId)}` : "Invite"} · until {formatDayTime(invite.expiresAtUtc)}</span>
          <button type="button" disabled={busy} className={quiet} aria-label={"Cancel code valid until " + formatDayTime(invite.expiresAtUtc)}
            onClick={() => void run(async () => { await cancelInvite(invite.id); if (code?.id === invite.id) setCode(null); })}>Cancel</button>
        </li>)}</ul>
      </div>}
    </section>

    <section className={card}>
      <h2 className="text-xl font-semibold">Your account</h2>
      <NameForm key={"me" + me?.displayName} label="Your name" value={me?.displayName ?? ""} busy={busy} onSave={name => run(() => renameMe(name))} />
      <PasswordForm username={me?.username ?? ""} />
      <h3 className="mt-6 text-sm font-semibold">Signed-in devices</h3>
      <ul className="mt-1 divide-y divide-stone-100 dark:divide-white/[0.06]">
        {home.devices.map(device => <li key={device.id} className="flex min-h-14 items-center justify-between gap-3 text-sm">
          <span>{device.device}<span className="block text-xs text-stone-500 dark:text-stone-400">{device.isCurrent ? "This device" : "Last used " + formatDay(device.lastSeenAtUtc)}</span></span>
          {!device.isCurrent && <button type="button" disabled={busy} className={quiet} aria-label={"Sign out " + device.device} onClick={() => void run(() => signOutDevice(device.id))}>Sign out</button>}
        </li>)}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-x-6">
        <button type="button" disabled={busy} className={quiet} onClick={() => { setBusy(true); signOut().then(() => window.location.replace("/")).catch(e => { setError(message(e)); setBusy(false); }); }}>Sign out on this device</button>
        {me && <button type="button" disabled={busy} className={danger} onClick={() => void leave(me)}>Leave household</button>}
      </div>
    </section>

    {home.isOwner && <section className={card}>
      <h2 className="text-xl font-semibold">Household</h2>
      <NameForm key={"home" + home.householdName} label="Household name" value={home.householdName} busy={busy} onSave={name => run(() => renameHousehold(name))} />
    </section>}
  </div>;
}

function CodePanel({ code, onClose }: { code: InviteCode & { resetFor?: string }; onClose: () => void }) {
  const [copied, setCopied] = useState("");
  const link = inviteLink(code.code);
  const canShare = typeof navigator.share === "function";
  return <div role="region" aria-label={code.resetFor ? "Password reset code" : "Invite"} className="mt-4 rounded-2xl bg-emerald-50 p-4 text-sm dark:bg-emerald-400/[0.08]">
    <p className="font-medium">{code.resetFor ? `Send this to ${code.resetFor} to choose a new password` : "Send this to the person you want to add"}</p>
    <p className="mt-2 select-all break-all rounded-xl bg-white p-3 text-xs dark:bg-black/20">{link}</p>
    <p className="mt-2">Or they can choose “I have a code” and type <strong className="select-all whitespace-nowrap tracking-wide">{code.code}</strong></p>
    <p className="mt-2 text-xs text-stone-600 dark:text-stone-300">Works once, until {formatDayTime(code.expiresAtUtc)}. Their phone must be able to open this Nook address. You won't see this code again, but you can always make a new one.</p>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {canShare && <button type="button" className={primary} onClick={() => void navigator.share({ title: "Nook", text: code.resetFor ? "Choose a new Nook password" : "Join our household in Nook", url: link }).catch(() => {})}><Share2 size={16} /> Share</button>}
      <button type="button" className={canShare ? secondary : primary} onClick={() => void copyText(link).then(done => setCopied(done ? "Link copied." : "Couldn't copy. Select the link above instead."))}><Copy size={16} /> Copy link</button>
      <button type="button" className={quiet + " px-2"} onClick={onClose}>Done</button>
      <span role="status" className="text-xs">{copied}</span>
    </div>
  </div>;
}

function NameForm({ label, value, busy, onSave }: { label: string; value: string; busy: boolean; onSave: (name: string) => Promise<boolean> }): ReactNode {
  const [name, setName] = useState(value);
  return <form className="mt-4 flex items-end gap-2" onSubmit={event => { event.preventDefault(); void onSave(name.trim()); }}>
    <div className="min-w-0 flex-1"><Field label={label} maxLength={60} required autoComplete="off" value={name} onChange={event => setName(event.target.value)} /></div>
    <button type="submit" aria-label={"Save " + label.toLowerCase()} disabled={busy || !name.trim() || name.trim() === value} className={secondary + " h-12"}>Save</button>
  </form>;
}

function PasswordForm({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    try { await changePassword(current, next); setCurrent(""); setNext(""); setOpen(false); setSaved(true); }
    catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }
  if (!open) return <div className="mt-2"><button type="button" className={quiet} onClick={() => { setOpen(true); setSaved(false); }}>Change password</button>
    {saved && <span role="status" className="ml-3 text-sm text-emerald-800 dark:text-emerald-300">Changed. Your other devices were signed out.</span>}</div>;
  return <form onSubmit={submit} className="mt-4 space-y-3">
    <input type="text" name="username" value={username} readOnly autoComplete="username" className="hidden" />
    <Field label="Current password" type="password" name="current-password" autoFocus autoComplete="current-password" maxLength={200} required value={current} onChange={event => setCurrent(event.target.value)} />
    <Field {...newPasswordField} label="New password" value={next} onChange={event => setNext(event.target.value)} />
    {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
    <div className="flex gap-2"><button type="submit" disabled={busy} className={primary}>{busy ? "Saving…" : "Save password"}</button>
      <button type="button" className={secondary} onClick={() => setOpen(false)}>Cancel</button></div>
  </form>;
}
