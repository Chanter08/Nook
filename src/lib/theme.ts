export type Theme = "light" | "dark";
const storageKey = "nook-theme";

export function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* Storage may be disabled. */ }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#000000" : "#f2f2f7");
}

export function saveTheme(theme: Theme) {
  try { localStorage.setItem(storageKey, theme); } catch { /* Storage may be disabled. */ }
}
