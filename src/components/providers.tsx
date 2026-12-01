"use client";
import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react";
import { ensureSeed } from "@/database/seed";

interface Toast { id: string; message: string; type: "success" | "error" | "info" }
interface Ctx {
  toasts: Toast[];
  toast: (message: string, type?: Toast["type"]) => void;
  online: boolean;
  dbReady: boolean;
  dbError: string | null;
}
const AppContext = createContext<Ctx | null>(null);

export function AppProviders({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [online, setOnline] = useState(true);
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    ensureSeed()
      .then(() => {
        if (active) {
          setDbReady(true);
          setDbError(null);
        }
      })
      .catch((error) => {
        console.error("Database initialization failed:", error);

        if (active) {
          setDbError("Database initialization failed. Please refresh the app.");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    on();
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", on); };
  }, []);

  const toast = useCallback((message: string, type: Toast["type"] = "info") => {
    const id = crypto.randomUUID();
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  return (
    <AppContext.Provider value={{ toasts, toast, online, dbReady, dbError }}>
      {children}
      <div className="fixed top-4 right-4 z-50 space-y-2">
        {toasts.map((t) => (
          <div key={t.id} className={`px-4 py-2 rounded-lg shadow-lg text-sm text-white ${t.type === "success" ? "bg-emerald-600" : t.type === "error" ? "bg-red-600" : "bg-slate-800"}`}>
            {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp outside provider");
  return ctx;
}
