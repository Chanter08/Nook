import { useEffect, useState } from "react";
import { ApiError } from "@/api/client";
import { checkCode, joinHousehold } from "@/api/auth";
import AuthCard, { Field } from "@/components/auth/AuthCard";
import { newPasswordField, usernameField } from "@/lib/accountFields";

type Invite = { code: string; householdName: string; resetUsername: string | null };

/** Opened from an invite link (/join#CODE) or by typing a code. Also used for password resets. */
export default function JoinHousehold({ initialCode, onBack }: { initialCode: string; onBack: () => void }) {
  const [code, setCode] = useState(initialCode);
  const [checking, setChecking] = useState(initialCode !== "");
  const [invite, setInvite] = useState<Invite | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function check(value: string) {
    setBusy(true); setError("");
    try { setInvite({ code: value, ...await checkCode(value) }); }
    catch (e) { setError(e instanceof ApiError ? e.message : "Couldn't reach Nook. Check your connection."); }
    finally { setBusy(false); setChecking(false); }
  }
  useEffect(() => { if (initialCode) void check(initialCode); }, [initialCode]);

  async function join() {
    if (!invite) return;
    setBusy(true); setError("");
    try {
      await joinHousehold(invite.code, invite.resetUsername ? { password } : { displayName, username, password });
      window.location.replace("/");
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't join."); setBusy(false); }
  }

  const back = <button type="button" onClick={onBack} className="min-h-11 font-medium text-emerald-800 underline underline-offset-4 dark:text-emerald-300">Back to sign in</button>;
  if (checking) return <AuthCard title="Checking your code…" text="One moment." />;
  if (!invite) return <AuthCard title="Enter your code" text="The household owner can create one for you in Nook." error={error} busy={busy}
    submitLabel="Continue" onSubmit={() => void check(code)} footer={back}>
    <Field label="Code" name="code" autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABCD-1234-EFGH" maxLength={40} required
      value={code} onChange={event => setCode(event.target.value)} />
  </AuthCard>;
  if (invite.resetUsername) return <AuthCard title="Choose a new password" text={`For ${invite.resetUsername}. Your other devices will be signed out.`} error={error} busy={busy}
    submitLabel="Save and sign in" onSubmit={() => void join()} footer={back}>
    <input type="text" name="username" value={invite.resetUsername} readOnly autoComplete="username" className="hidden" />
    <Field {...newPasswordField} label="New password" autoFocus value={password} onChange={event => setPassword(event.target.value)} />
  </AuthCard>;
  return <AuthCard title={`Join ${invite.householdName}`} text="Create your own login. You'll share everything in this household." error={error} busy={busy}
    submitLabel="Join household" onSubmit={() => void join()} footer={back}>
    <Field label="Your name" name="name" autoFocus autoComplete="given-name" maxLength={60} required value={displayName} onChange={event => setDisplayName(event.target.value)} />
    <Field {...usernameField} hint="You'll sign in with this." value={username} onChange={event => setUsername(event.target.value)} />
    <Field {...newPasswordField} label="Password" value={password} onChange={event => setPassword(event.target.value)} />
  </AuthCard>;
}
