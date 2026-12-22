import { apiRequest, isPackagedApp, saveSession } from "@/api/client";

export const getAuthStatus = () => apiRequest<{ required: boolean; signedIn: boolean }>("/api/auth/status", { cache: "no-store" });

export async function signIn(password: string) {
  const { token } = await apiRequest<{ token: string | null }>("/api/auth/login", {
    method: "POST", body: JSON.stringify({ password, wantToken: isPackagedApp }),
  });
  saveSession(token);
}

export async function signOut() {
  await apiRequest<void>("/api/auth/logout", { method: "POST" });
  saveSession(null);
}
