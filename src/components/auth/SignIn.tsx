import { useState } from "react";
import { signIn, type AuthMode } from "@/api/auth";
import AuthCard, { Field } from "@/components/auth/AuthCard";
import { usernameField } from "@/lib/accountFields";

export default function SignIn({ mode, onCode }: { mode: AuthMode; onCode: () => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const members = mode === "members";
  async function submit() {
    setBusy(true); setError("");
    try { await signIn(password, members ? username : undefined); window.location.reload(); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't sign in."); setBusy(false); }
  }
  return <AuthCard title="Sign in to Nook" text={members ? "This device stays signed in." : "Use your household password. This device stays signed in."}
    error={error} busy={busy} submitLabel="Sign in" onSubmit={() => void submit()}
    footer={members && <>
      <button type="button" onClick={onCode} className="min-h-11 font-medium text-emerald-800 underline underline-offset-4 dark:text-emerald-300">I have a code</button>
      <p className="text-xs text-stone-500 dark:text-stone-400">New here, or forgot your password? Ask the household owner for a code.</p>
    </>}>
    {members ? <Field {...usernameField} autoFocus value={username} onChange={event => setUsername(event.target.value)} />
      : <input type="text" name="username" value="Nook" readOnly autoComplete="username" className="hidden" />}
    <Field label={members ? "Password" : "Household password"} type="password" name="password" autoComplete="current-password" maxLength={200} required
      autoFocus={!members} value={password} onChange={event => setPassword(event.target.value)} />
  </AuthCard>;
}
