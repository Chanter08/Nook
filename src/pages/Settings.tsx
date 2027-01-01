import { useEffect, useState } from "react";
import { ChevronRight, Moon, Users } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { getAuthStatus, signOut, type AuthMode } from "@/api/auth";
import { getHousehold, type HouseholdDetails } from "@/api/members";
import NotificationSettings from "@/components/NotificationSettings";
import PageHeader from "@/components/PageHeader";
import { applyTheme, getInitialTheme, saveTheme } from "@/lib/theme";

export default function SettingsPage() {
  const { hash, state } = useLocation() as { hash: string; state: { from?: string } | null };
  const [theme, setTheme] = useState(getInitialTheme);
  const [mode, setMode] = useState<AuthMode | null>(null);
  const [home, setHome] = useState<HouseholdDetails | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    getAuthStatus().then(async status => {
      setMode(status.mode);
      if (status.mode === "members") setHome(await getHousehold());
    }).catch(() => {});
  }, []);
  useEffect(() => {
    if (hash === "#notifications") document.getElementById("notifications")?.scrollIntoView({ block: "start" });
  }, [hash]);

  function setDark(dark: boolean) {
    const next = dark ? "dark" : "light";
    setTheme(next); applyTheme(next); saveTheme(next);
  }

  return <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-28 pt-6 sm:px-6 sm:pt-10">
    <PageHeader title="Settings" back={state?.from === "/house" ? { label: "House", to: "/house" } : { label: "Home", to: "/" }} />
    <div className="space-y-4">
      {mode && <Link to="/household" className="nook-card flex min-h-16 items-center gap-3 px-4 py-3">
        <Users size={21} aria-hidden="true" className="shrink-0 text-emerald-800 dark:text-emerald-300" />
        <span className="min-w-0 flex-1"><span className="block break-words text-[17px]">{mode === "members" ? "Household and account" : "Set up your household"}</span>
          <span className="block break-words text-sm text-stone-500 dark:text-stone-400">{home ? home.members.map(member => member.displayName).join(", ") : mode === "members" ? "Members, password and devices" : "Give everyone their own login"}</span></span>
        <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-stone-400" />
      </Link>}
      <label className="nook-card flex min-h-16 items-center gap-3 px-4 py-3">
        <Moon size={21} aria-hidden="true" className="shrink-0 text-emerald-800 dark:text-emerald-300" />
        <span className="min-w-0 flex-1 text-[17px]">Dark mode</span>
        <input type="checkbox" className="nook-switch" checked={theme === "dark"} onChange={event => setDark(event.target.checked)} />
      </label>
      <NotificationSettings />
      {mode === "password" && <button type="button" className="nook-fill min-h-11 rounded-full px-5 text-sm font-medium"
        onClick={() => { setError(""); void signOut().then(() => window.location.reload()).catch(() => setError("Couldn't sign out. Check your connection.")); }}>Sign out on this device</button>}
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
    </div>
  </main>;
}
