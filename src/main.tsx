import { StrictMode } from "react";
import ReactDOM from "react-dom/client";
import { App } from "./app/App.tsx";
import "./style.css";

const rootElement = document.getElementById("root");

if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

// Register service worker if available in production
if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Offline fallback silent handle
    });
  });
}
