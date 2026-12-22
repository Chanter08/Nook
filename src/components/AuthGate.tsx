import { useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { signedOutEvent } from "@/api/client";
import { getAuthStatus, type AuthStatus } from "@/api/auth";
import AuthCard from "@/components/auth/AuthCard";
import JoinHousehold from "@/components/auth/JoinHousehold";
import SignIn from "@/components/auth/SignIn";

/**
 * Shows sign-in when the server asks for it, and the invite screen at /join. The app renders
 * first and keeps working offline: a server that cannot be reached is not treated as signed out.
 */
export default function AuthGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    let active = true;
    const load = () => getAuthStatus().then(next => { if (active) setStatus(next); }).catch(() => {});
    window.addEventListener(signedOutEvent, load);
    void load();
    return () => { active = false; window.removeEventListener(signedOutEvent, load); };
  }, []);

  const signedOut = status !== null && status.required && !status.signedIn;
  if (pathname === "/join") {
    if (status?.mode === "members" && status.signedIn) return <AuthCard title="You're already signed in" text="To let someone else join, send them the link instead."
      submitLabel="Go to Home" onSubmit={() => navigate("/", { replace: true })} />;
    const code = hash.replace(/[^0-9a-z-]/gi, "");
    return <JoinHousehold key={code} initialCode={code} onBack={() => navigate("/", { replace: true })} />;
  }
  return signedOut ? <SignIn mode={status.mode} onCode={() => navigate("/join")} /> : children;
}
