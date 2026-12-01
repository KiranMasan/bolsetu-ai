"use client";
import { useEffect, useState, useCallback } from "react";
import { listCustomers, createCustomer, updateCustomer, deleteCustomer, searchCustomers } from "@/services/customers";
import { db } from "@/database/db";
import { Card, Button, Input, Label, Modal } from "@/components/ui";
import { formatINR } from "@/lib/utils";
import { useApp } from "@/components/providers";
import { Plus, Search, Trash2, Edit } from "lucide-react";

export default function CustomersPage() {
  const { toast } = useApp();
  const [customers, setCustomers] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: "", phone: "", address: "", creditLimit: "0" });
  const [detail, setDetail] = useState<any>(null);
  const [ledger, setLedger] = useState<any[]>([]);

  const load = useCallback(async () => {
    const data = q ? await searchCustomers(q) : await listCustomers();
    setCustomers(data);
  }, [q]);
  useEffect(() => { load(); }, [load]);

  async function openDetail(c: any) {
    setDetail(c);
    const entries = await db.ledgerEntries.where("customerId").equals(c.id).reverse().sortBy("createdAt");
    setLedger(entries.reverse());
  }

  function startEdit(c?: any) {
    if (c) { setEditing(c); setForm({ name: c.name, phone: c.phone, address: c.address, creditLimit: String(c.creditLimit) }); }
    else { setEditing(null); setForm({ name: "", phone: "", address: "", creditLimit: "0" }); }
    setOpen(true);
  }

  async function save() {
    if (!form.name.trim()) { toast("Name required", "error"); return; }
    const payload = { name: form.name, phone: form.phone, address: form.address, creditLimit: parseFloat(form.creditLimit) || 0 };
    if (editing) { await updateCustomer(editing.id, payload); toast("Updated", "success"); }
    else { await createCustomer(payload); toast("Created", "success"); }
    setOpen(false);
    load();
  }

  async function remove(id: string) {
    if (!confirm("Delete customer?")) return;
    await deleteCustomer(id);
    toast("Deleted", "success");
    load();
    if (detail?.id === id) setDetail(null);
  }

  return (
    <div className="space-y-4 pb-16 md:pb-0">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Customers</h1>
        <Button onClick={() => startEdit()}><Plus size={16} /> Add</Button>
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-2.5 text-slate-500" size={16} />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customers..." className="pl-9" />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <div className="space-y-2 max-h-[60vh] overflow-auto">
            {customers.map((c) => (
              <div key={c.id} className={`p-3 rounded-lg border border-slate-700 flex items-center justify-between ${detail?.id === c.id ? "bg-slate-700/40" : ""}`}>
                <button onClick={() => openDetail(c)} className="text-left flex-1">
                  <div className="font-medium">{c.name}</div>
                  <div className="text-xs text-slate-400">{c.phone} · Balance: <span className={c.balance > 0 ? "text-amber-400" : "text-emerald-400"}>{formatINR(c.balance)}</span></div>
                </button>
                <div className="flex gap-1">
                  <button onClick={() => startEdit(c)} className="p-1 text-slate-400 hover:text-white"><Edit size={14} /></button>
                  <button onClick={() => remove(c.id)} className="p-1 text-slate-400 hover:text-red-400"><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
            {customers.length === 0 && <p className="text-sm text-slate-400">No customers.</p>}
          </div>
        </Card>
        <Card>
          {detail ? (
            <div>
              <h2 className="font-semibold">{detail.name}</h2>
              <p className="text-xs text-slate-400">{detail.phone} · {detail.address}</p>
              <p className="mt-2">Credit Limit: {formatINR(detail.creditLimit)}</p>
              <p>Outstanding: <span className={detail.balance > 0 ? "text-amber-400" : "text-emerald-400"}>{formatINR(detail.balance)}</span></p>
              <h3 className="font-semibold mt-4 mb-2">Ledger</h3>
              <div className="space-y-1 max-h-60 overflow-auto text-sm">
                {ledger.map((l) => (
                  <div key={l.id} className="flex justify-between border-b border-slate-700 py-1">
                    <span>{l.note}</span>
                    <span className={l.type === "debit" ? "text-red-400" : "text-emerald-400"}>
                      {l.type === "debit" ? "+" : "-"}{formatINR(l.amount)}
                    </span>
                  </div>
                ))}
                {ledger.length === 0 && <p className="text-slate-400">No entries.</p>}
              </div>
            </div>
          ) : (
            <p className="text-slate-400">Select a customer to view details.</p>
          )}
        </Card>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Customer" : "Add Customer"}>
        <div className="space-y-3">
          <div><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div><Label>Address</Label><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <div><Label>Credit Limit</Label><Input type="number" value={form.creditLimit} onChange={(e) => setForm({ ...form, creditLimit: e.target.value })} /></div>
          <Button onClick={save} className="w-full">Save</Button>
        </div>
      </Modal>
    </div>
  );
}

