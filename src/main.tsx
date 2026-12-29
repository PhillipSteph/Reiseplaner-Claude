import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { api } from "../convex/_generated/api";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import { ToastProvider } from "./components/ToastProvider.tsx";
import "./index.css";

// Without a configured URL (Docker build), the web server that delivered the app
// also forwards the requests to Convex.
const convex = new ConvexReactClient(
  (import.meta.env.VITE_CONVEX_URL as string | undefined) ?? location.origin,
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <ConvexAuthProvider
        client={convex}
        api={{
          refreshSession: api.auth.refreshSession,
          signOut: api.auth.signOut,
          isAuthenticated: api.auth.isAuthenticated,
        }}
      >
        <ToastProvider>
          <App />
        </ToastProvider>
      </ConvexAuthProvider>
    </ErrorBoundary>
  </StrictMode>,
);

// Only in production: a service worker would get in the way of Vite's reloading.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register("/sw.js");
}
