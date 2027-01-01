import { apiRequest, isPackagedApp, saveSession } from "@/api/client";
import { forgetFitness } from "@/lib/offlineFitness";

/** open: no sign-in. password: one shared password. members: everyone has their own login. */
export type AuthMode = "open" | "password" | "members";
export type AuthStatus = { mode: AuthMode; required: boolean; signedIn: boolean; name?: string };

export const getAuthStatus = () => apiRequest<AuthStatus>("/api/auth/status", { cache: "no-store" });

async function startSession(path: string, body: object) {
  const { token } = await apiRequest<{ token: string | null }>(path, {
    method: "POST", body: JSON.stringify({ ...body, wantToken: isPackagedApp }),
  });
  saveSession(token);
  // The private fitness log on this device belongs to whoever was signed in before.
  forgetFitness();
}

export const signIn = (password: string, username?: string) => startSession("/api/auth/login", { username, password });

export type NewAccount = { displayName: string; username: string; password: string };
export const setUpHousehold = (account: NewAccount & { householdName: string }) => startSession("/api/auth/setup", account);
export const joinHousehold = (code: string, account: Partial<NewAccount> & { password: string }) => startSession("/api/auth/join", { code, ...account });

export const checkCode = (code: string) => apiRequest<{ householdName: string; resetUsername: string | null }>("/api/auth/code", {
  method: "POST", body: JSON.stringify({ code }),
});

export const changePassword = (currentPassword: string, newPassword: string) => apiRequest<void>("/api/auth/password", {
  method: "POST", body: JSON.stringify({ currentPassword, newPassword }),
});

export async function signOut() {
  await apiRequest<void>("/api/auth/logout", { method: "POST" });
  saveSession(null);
  forgetFitness();
}
