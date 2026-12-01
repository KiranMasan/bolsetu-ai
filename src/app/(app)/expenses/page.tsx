"use client";
import { useEffect, useState } from "react";
import { listExpenses, createExpense, deleteExpense, monthlyExpenseSummary } from "@/services/expenses";
import { Card, Button, Input, Label, Modal, Select } from "@/components/ui";
import { formatINR } from "@/lib/utils";
import { useApp } from "@/components/providers";
import { Plus, Trash2 } from "lucide-react";

const cats = ["Rent", "Electricity", "Transport", "Salaries", "Supplies", "Miscellaneous"];

export default function ExpensesPage() {
  const { toast } = useApp();
  const [expenses, setExpenses] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ category: "Rent", amount: "", date: new Date().toISOString().slice(0, 10), note: "" });
  const [summary, setSummary] = useState<Record<string, number>>({});

  async function load() {
    setExpenses(await listExpenses());
    setSummary(await monthlyExpenseSummary());
  }
  useEffect(() => { load(); }, []);

  async function save() {
    if (!form.amount || parseFloat(form.amount) <= 0) { toast("Invalid amount", "error"); return; }
    await createExpense({ category: form.category, amount: parseFloat(form.amount), date: new Date(form.date).toISOString(), note: form.note });
    toast("Expense added", "success");
    setOpen(false); setForm({ category: "Rent", amount: "", date: new Date().toISOString().slice(0, 10), note: "" }); load();
  }

  async function remove(id: string) {
    if (!confirm("Delete expense?")) return;
    await deleteExpense(id); toast("Deleted", "success"); load();
  }

  return (
    <div className="space-y-4 pb-16 md:pb-0">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Expenses</h1>
        <Button onClick={() => setOpen(true)}><Plus size={16} /> Add Expense</Button>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <h2 className="font-semibold mb-3">Expense History</h2>
          <div className="space-y-2 max-h-[60vh] overflow-auto">
            {expenses.map((e) => (
              <div key={e.id} className="p-2 rounded border border-slate-700 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium">{e.category}</div>
                  <div className="text-xs text-slate-400">{e.note} · {new Date(e.date).toLocaleDateString("en-IN")}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-red-400">{formatINR(e.amount)}</span>
                  <button onClick={() => remove(e.id)} className="text-slate-400 hover:text-red-400"><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
            {expenses.length === 0 && <p className="text-slate-400">No expenses.</p>}
          </div>
        </Card>
        <Card>
          <h2 className="font-semibold mb-3">Monthly Summary</h2>
          <div className="space-y-2">
            {Object.entries(summary).map(([k, v]) => (
              <div key={k} className="flex justify-between text-sm"><span>{k}</span><span className="text-red-400">{formatINR(v)}</span></div>
            ))}
            {Object.keys(summary).length === 0 && <p className="text-slate-400">No data.</p>}
          </div>
        </Card>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Add Expense">
        <div className="space-y-3">
          <div><Label>Category</Label><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{cats.map((c) => <option key={c}>{c}</option>)}</Select></div>
          <div><Label>Amount</Label><Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
          <div><Label>Date</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
          <div><Label>Note</Label><Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
          <Button onClick={save} className="w-full">Save</Button>
        </div>
      </Modal>
    </div>
  );
}
