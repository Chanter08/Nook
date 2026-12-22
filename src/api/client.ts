const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

/** Packaged apps run on their own origin, where the sign-in cookie is not sent. */
export const isPackagedApp = API_URL !== "";
export const signedOutEvent = "nook:signed-out";
const sessionKey = "nook:session";

export function saveSession(token: string | null) {
  try {
    if (token) localStorage.setItem(sessionKey, token);
    else localStorage.removeItem(sessionKey);
  } catch { /* Storage may be disabled. */ }
}

export function sessionHeader(): Record<string, string> {
  try {
    const token = isPackagedApp ? localStorage.getItem(sessionKey) : null;
    return token ? { Authorization: "Bearer " + token } : {};
  } catch { return {}; }
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function apiUrl(path: string) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${API_URL}${normalizedPath}`;
}

export function assetUrl(url: string | null | undefined) {
  if (!url) return null;

  if (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("data:") ||
    url.startsWith("blob:")
  ) {
    return url;
  }

  return apiUrl(url);
}

async function getErrorMessage(response: Response) {
  try {
    const body = await response.json();
    if (response.status === 401 && body?.signInRequired === true) window.dispatchEvent(new Event(signedOutEvent));

    if (body && typeof body.message === "string") {
      return body.message;
    }
  } catch {
    // Response was not JSON.
  }

  return `Request failed (${response.status}).`;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  for (const [name, value] of Object.entries(sessionHeader())) headers.set(name, value);

  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(apiUrl(path), {
    ...options,
    headers,
  });

  if (!response.ok) {
    throw new ApiError(await getErrorMessage(response), response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}