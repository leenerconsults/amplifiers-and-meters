const KEY = "am_dash_token";

export function getStoredDashToken(): string {
  if (typeof window === "undefined") return "";
  return sessionStorage.getItem(KEY) || "";
}

export function setStoredDashToken(token: string) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(KEY, token);
}

export function clearStoredDashToken() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(KEY);
}

export const getDashToken = getStoredDashToken;
export const setDashToken = setStoredDashToken;
export const clearDashToken = clearStoredDashToken;
