"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useApp } from "@/components/providers";
import { db } from "@/database/db";
import { Home, Users, Package, Receipt, Wallet, Truck, BarChart3, Settings, Mic, Menu, X, WifiOff } from "lucide-react";

const nav = [
  { href: "/", label: "Dashboard", icon: Home },
  { href: "/assistant", label: "Voice Assistant", icon: Mic },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/inventory", label: "Inventory", icon: Package },
  { href: "/sales", label: "Sales", icon: Receipt },
  { href: "/expenses", label: "Expenses", icon: Wallet },
  { href: "/suppliers", label: "Suppliers", icon: Truck },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [shopName, setShopName] = useState("BolSetu Shop");
  const { online } = useApp();

  useEffect(() => {
    db.shop.toCollection().first().then((s) => { if (s) setShopName(s.name); });
  }, []);

  return (
    <div className="min-h-screen flex">
      <aside className="hidden md:flex md:flex-col w-64 bg-slate-900 border-r border-slate-800 p-4">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-emerald-400">BolSetu AI</h1>
          <p className="text-xs text-slate-400">Your Voice Is Your Business OS</p>
        </div>
        <nav className="flex-1 space-y-1">
          {nav.map((n) => {
            const Icon = n.icon;
            const active = pathname === n.href;
            return (
              <Link key={n.href} href={n.href} className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm ${active ? "bg-emerald-600/20 text-emerald-300" : "text-slate-300 hover:bg-slate-800"}`}>
                <Icon size={18} /> {n.label}
              </Link>
            );
          })}
        </nav>
        {!online && (
          <div className="flex items-center gap-2 text-amber-400 text-xs mt-2"><WifiOff size={14} /> Offline</div>
        )}
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 bg-slate-900 p-4">
            <div className="flex items-center justify-between mb-6">
              <h1 className="text-xl font-bold text-emerald-400">BolSetu AI</h1>
              <button onClick={() => setOpen(false)}><X /></button>
            </div>
            <nav className="space-y-1">
              {nav.map((n) => {
                const Icon = n.icon;
                const active = pathname === n.href;
                return (
                  <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm ${active ? "bg-emerald-600/20 text-emerald-300" : "text-slate-300 hover:bg-slate-800"}`}>
                    <Icon size={18} /> {n.label}
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-slate-900/80 border-b border-slate-800 flex items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <button className="md:hidden" onClick={() => setOpen(true)}><Menu /></button>
            <span className="font-semibold">{shopName}</span>
          </div>
          <div className="flex items-center gap-4 text-sm text-slate-400">
            <span>{new Date().toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short" })}</span>
            {!online && <span className="text-amber-400 flex items-center gap-1"><WifiOff size={14} /> Offline</span>}
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6 overflow-auto">{children}</main>
      </div>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-900 border-t border-slate-800 flex justify-around py-2 z-30">
        {nav.slice(0, 5).map((n) => {
          const Icon = n.icon;
          const active = pathname === n.href;
          return (
            <Link key={n.href} href={n.href} className={`flex flex-col items-center text-xs ${active ? "text-emerald-400" : "text-slate-400"}`}>
              <Icon size={20} />
              {n.label.split(" ")[0]}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
