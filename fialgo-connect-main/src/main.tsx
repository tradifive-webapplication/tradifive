import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import { initAppTranslator } from "./utils/appTranslator.ts";

// Apply persisted language translation on boot and route updates
initAppTranslator();

// Sync light/dark class before first render (default to light/white theme for new users & fresh logins)
try {
  const savedTheme = localStorage.getItem("theme");
  const themeOwner = localStorage.getItem("tradifive_theme_uid");
  if (savedTheme === "dark" && themeOwner) {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
    localStorage.setItem("theme", "light");
    localStorage.setItem("tradifive_user_theme", "light");
  }
} catch {
  // Ignore storage access errors
}

// Recover cleanly when a new Vercel deploy invalidates an open tab's CSS/JS preload chunk
window.addEventListener("vite:preloadError", (event) => {
  const key = "vite_preload_retry";
  if (!sessionStorage.getItem(key)) {
    event.preventDefault();
    sessionStorage.setItem(key, "1");
    window.location.reload();
  }
});

if (import.meta.env.PROD) {
  console.log = () => { };
  console.warn = () => { };
  console.error = () => { };
  console.info = () => { };
  console.debug = () => { };

  // Disable right-click context menu
  document.addEventListener("contextmenu", (e) => e.preventDefault());

  // Disable developer shortcuts (F12, Ctrl+Shift+I/J/C, Ctrl+U)
  document.addEventListener("keydown", (e) => {
    if (
      e.key === "F12" ||
      (e.ctrlKey && e.shiftKey && (e.key === "I" || e.key === "J" || e.key === "C" || e.key === "i" || e.key === "j" || e.key === "c")) ||
      (e.ctrlKey && (e.key === "U" || e.key === "u"))
    ) {
      e.preventDefault();
    }
  });
}

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
