"use client";
import { useEffect, useState } from "react";
import { db } from "@/database/db";
import { Card, Button, Input, Label, Select } from "@/components/ui";
import { useApp } from "@/components/providers";
import { Download, Trash2 } from "lucide-react";

export default function SettingsPage() {
  const { toast } = useApp();
  const [shop, setShop] = useState<any>(null);
  const [form, setForm] = useState({ name: "", owner: "", phone: "", address: "", language: "en", theme: "light", pin: "" });

  async function load() {
    const s = await db.shop.toCollection().first();
    setShop(s);
    if (s) setForm({ name: s.name, owner: s.owner, phone: s.phone, address: s.address, language: s.language, theme: s.theme, pin: s.pin || "" });
  }
  useEffect(() => { load(); }, []);

  async function save() {
    if (!shop) return;
    await db.shop.update(shop.id, { ...form, theme: form.theme as "light" | "dark", updatedAt: new Date().toISOString() });
    toast("Saved", "success");
    load();
  }

  function downloadCSV(name: string, rows: any[]) {
    if (rows.length === 0) { toast("No data", "info"); return; }
    const keys = Object.keys(rows[0]);
    const csv = [keys.join(","), ...rows.map((r) => keys.map((k) => JSON.stringify(r[k] ?? "")).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${name}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  async function exportCustomers() { downloadCSV("customers", await db.customers.toArray()); }
  async function exportProducts() { downloadCSV("products", await db.products.toArray()); }
  async function exportTransactions() { downloadCSV("transactions", await db.transactions.toArray()); }

  async function clearData() {
    if (!confirm("Clear ALL data? This cannot be undone. Export your data before continuing.")) return;

    try {
      await db.transaction("rw", db.tables, async () => {
        for (const table of db.tables) {
          await table.clear();
        }
      });

      setShop(null);
      setForm({
        name: "",
        owner: "",
        phone: "",
        address: "",
        language: "en",
        theme: "light",
        pin: "",
      });

      toast("All local data cleared successfully", "success");
    } catch (error) {
      console.error("Failed to clear local data:", error);
      toast("Could not clear all data. Please try again.", "error");
    }
  }

  return (
    <div className="space-y-4 pb-16 md:pb-0">
      <h1 className="text-2xl font-bold">Settings</h1>

      <Card>
        <h2 className="font-semibold mb-3">Shop Profile</h2>
        <div className="space-y-3 max-w-lg">
          <div><Label>Shop Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label>Owner</Label><Input value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} /></div>
          <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div><Label>Address</Label><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <div><Label>Language</Label><Select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
            <option value="en">English</option>
            <option value="hi">Hindi</option>
            <option value="mr">Marathi</option>
            <option value="gu">Gujarati</option>
          </Select></div>
          <div><Label>Theme</Label><Select value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value })}>
            <option value="light">Light</option><option value="dark">Dark</option>
          </Select></div>
          <div><Label>PIN (optional)</Label><Input type="password" value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value })} /></div>
          <Button onClick={save}>Save Changes</Button>
        </div>
      </Card>

      <Card>
        <h2 className="font-semibold mb-3">Data Export</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={exportCustomers}><Download size={14} /> Customers CSV</Button>
          <Button variant="secondary" onClick={exportProducts}><Download size={14} /> Products CSV</Button>
          <Button variant="secondary" onClick={exportTransactions}><Download size={14} /> Transactions CSV</Button>
        </div>
      </Card>

      <Card>
        <h2 className="font-semibold mb-3 text-red-400">Danger Zone</h2>
        <Button variant="danger" onClick={clearData}><Trash2 size={14} /> Clear All Data</Button>
      </Card>
    </div>
  );
}
