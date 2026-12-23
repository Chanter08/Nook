import { useEffect, useState } from "react";
import { getAuthStatus } from "@/api/auth";
import { getGreeting } from "@/lib/homeDashboard";

export default function HomeGreeting() {
  const [name, setName] = useState("");
  useEffect(() => { getAuthStatus().then(status => setName(status.name ?? "")).catch(() => {}); }, []);
  return <div>
    <p className="text-sm text-stone-600 dark:text-stone-300">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p>
    <h1 className="mt-0.5 break-words text-2xl font-semibold tracking-tight text-emerald-950 dark:text-emerald-100 sm:text-3xl">{getGreeting()}{name && ", " + name}</h1>
  </div>;
}
