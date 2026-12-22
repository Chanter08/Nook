import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { signedOutEvent } from "@/api/client";
import { getAuthStatus, signIn } from "@/api/auth";

/**
 * Shows the household sign-in when the server asks for it. The app renders first and keeps
 * working offline: a server that cannot be reached is not treated as signed out.
 */
export default function AuthGate({ children }: { children: ReactNode }) {
  const [signedOut, setSignedOut] = useState(false);
  useEffect(() => {
    let active = true;
    const show = () => setSignedOut(true);
    window.addEventListener(signedOutEvent, show);
    getAuthStatus().then(status => { if (active && status.required && !status.signedIn) show(); }).catch(() => {});
    return () => { active = false; window.removeEventListener(signedOutEvent, show); };
  }, []);
  return signedOut ? <SignIn /> : children;
}

function SignIn() {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!password || busy) return;
    setBusy(true); setError("");
    try { await signIn(password); window.location.reload(); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't sign in."); setBusy(false); }
  }
  return <main className="flex min-h-dvh items-center justify-center bg-[#f7f7f2] px-5 py-10 dark:bg-stone-900">
    <form onSubmit={submit} className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-6 dark:border-white/10 dark:bg-[#262321]">
      <img src="/nook-mark.svg" alt="" className="h-10 w-10 dark:hidden" />
      <img src="/nook-mark-dark.svg" alt="" className="hidden h-10 w-10 dark:block" />
      <h1 className="mt-4 text-2xl font-semibold text-stone-900 dark:text-stone-100">Sign in to Nook</h1>
      <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">Use your household password. This device stays signed in.</p>
      <input type="text" name="username" value="Nook" readOnly autoComplete="username" className="hidden" />
      <label className="mt-5 block text-sm font-medium">Household password
        <input type="password" name="password" autoFocus autoComplete="current-password" maxLength={200} value={password} onChange={event => setPassword(event.target.value)}
          className="mt-2 h-12 w-full rounded-2xl border border-stone-300 bg-transparent px-4 text-base outline-none focus:border-emerald-700 dark:border-white/15" />
      </label>
      {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
      <button type="submit" disabled={!password || busy} className="mt-5 h-12 w-full rounded-2xl bg-emerald-900 text-sm font-medium text-white disabled:opacity-40 dark:bg-emerald-700">{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  </main>;
}
