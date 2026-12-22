import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter } from "react-router-dom"

import "./index.css"
import App from "./App.tsx"
import { applyTheme, getInitialTheme } from "@/lib/theme"

// Before the first render, because not every page shows the theme switch.
applyTheme(getInitialTheme())

// A screen file from before a deployment may be gone. Reload once to get the new version.
window.addEventListener("vite:preloadError", event => {
  try {
    const last = Number(sessionStorage.getItem("nook:reloaded-at"));
    if (Date.now() - last < 60000) return;
    sessionStorage.setItem("nook:reloaded-at", String(Date.now()));
  } catch { return; }
  event.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
// Offline shell is installed independently of notification permission.
if (import.meta.env.PROD && "serviceWorker" in navigator && window.isSecureContext && /^https?:$/.test(location.protocol)) {
  void navigator.serviceWorker.register("/push-sw.js", { scope: "/", updateViaCache: "none" })
    .catch(error => console.warn("Nook offline shell could not be installed", error));
}
