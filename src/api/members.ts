import { apiRequest, apiUrl, isPackagedApp } from "@/api/client";

export type MemberRole = "Owner" | "Member";
export type Member = { id: string; displayName: string; username: string; role: MemberRole; joinedAtUtc: string };
export type HouseholdDetails = {
  householdName: string;
  me: string;
  isOwner: boolean;
  members: Member[];
  invites: { id: string; expiresAtUtc: string; resetUserId: string | null }[];
  devices: { id: string; device: string; lastSeenAtUtc: string; isCurrent: boolean }[];
};
export type InviteCode = { id: string; code: string; expiresAtUtc: string };

const send = <T>(method: string, path: string, body?: object) =>
  apiRequest<T>("/api/members" + path, { method, ...(body ? { body: JSON.stringify(body) } : {}) });

export const getHousehold = () => apiRequest<HouseholdDetails>("/api/members", { cache: "no-store" });
export const renameHousehold = (name: string) => send<void>("PUT", "/household", { name });
export const renameMe = (name: string) => send<void>("PUT", "/me", { name });
export const createInvite = () => send<InviteCode>("POST", "/invites");
export const cancelInvite = (id: string) => send<void>("DELETE", `/invites/${id}`);
export const createResetCode = (id: string) => send<InviteCode>("POST", `/${id}/reset`);
export const setMemberRole = (id: string, role: MemberRole) => send<void>("PUT", `/${id}/role`, { role });
export const removeMember = (id: string) => send<void>("DELETE", `/${id}`);
export const signOutDevice = (id: string) => send<void>("DELETE", `/devices/${id}`);

/** The code goes after #, which browsers never send to a server, so it stays out of logs. */
export const inviteLink = (code: string) => (isPackagedApp ? apiUrl("/join") : window.location.origin + "/join") + "#" + code;
