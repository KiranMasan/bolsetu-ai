"use client";
import { useEffect, useState, useCallback } from "react";
import { listProducts, createProduct, updateProduct, deleteProduct, adjustStock } from "@/services/products";
import { Card, Button, Input, Label, Modal, Select } from "@/components/ui";
import { formatINR } from "@/lib/utils";
import { useApp } from "@/components/providers";
import { Plus, Search, Trash2, Edit, AlertTriangle } from "lucide-react";

const categories = ["Groceries", "Beverages", "Dairy", "Snacks", "Personal Care", "Household", "Bakery", "Stationery"];
const units = ["kg", "litre", "piece", "pack", "bottle", "dozen", "tube", "box"];

export default function InventoryPage() {
  const { toast } = useApp();
  const [products, setProducts] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: "", sku: "", category: "Groceries", unit: "piece", purchasePrice: "", sellingPrice: "", stock: "", minStock: "" });
  const [adjustOpen, setAdjustOpen] = useState<any>(null);
  const [adjQty, setAdjQty] = useState("");

  const load = useCallback(async () => {
    const all = await listProducts();
    setProducts(q ? all.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()) || p.sku.toLowerCase().includes(q.toLowerCase())) : all);
  }, [q]);
  useEffect(() => { load(); }, [load]);

  function startEdit(p?: any) {
    if (p) { setEditing(p); setForm({ name: p.name, sku: p.sku, category: p.category, unit: p.unit, purchasePrice: String(p.purchasePrice), sellingPrice: String(p.sellingPrice), stock: String(p.stock), minStock: String(p.minStock) }); }
    else { setEditing(null); setForm({ name: "", sku: "", category: "Groceries", unit: "piece", purchasePrice: "", sellingPrice: "", stock: "", minStock: "" }); }
    setOpen(true);
  }

  async function save() {
    if (!form.name.trim()) { toast("Name required", "error"); return; }
    const payload = {
      name: form.name, sku: form.sku, category: form.category, unit: form.unit,
      purchasePrice: parseFloat(form.purchasePrice) || 0,
      sellingPrice: parseFloat(form.sellingPrice) || 0,
      stock: parseFloat(form.stock) || 0,
      minStock: parseFloat(form.minStock) || 0,
    };
    if (editing) { await updateProduct(editing.id, payload); toast("Updated", "success"); }
    else { await createProduct(payload); toast("Created", "success"); }
    setOpen(false); load();
  }

  async function remove(id: string) {
    if (!confirm("Delete product?")) return;
    await deleteProduct(id); toast("Deleted", "success"); load();
  }

  async function doAdjust() {
    if (!adjustOpen) return;
    const delta = parseFloat(adjQty);
    if (isNaN(delta)) { toast("Invalid quantity", "error"); return; }
    try {
      await adjustStock(adjustOpen.id, delta);
      toast("Stock updated", "success");
      setAdjustOpen(null); setAdjQty(""); load();
    } catch (e: any) { toast(e.message, "error"); }
  }

  return (
    <div className="space-y-4 pb-16 md:pb-0">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Inventory</h1>
        <Button onClick={() => startEdit()}><Plus size={16} /> Add Product</Button>
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-2.5 text-slate-500" size={16} />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products..." className="pl-9" />
      </div>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-slate-400">
              <tr><th className="text-left py-1">Product</th><th>SKU</th><th>Category</th><th className="text-right">Stock</th><th className="text-right">Sell</th><th className="text-right">Value</th><th></th></tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-t border-slate-700">
                  <td className="py-1">{p.name} {p.stock <= p.minStock && <AlertTriangle size={12} className="inline text-amber-400" />}</td>
                  <td className="text-slate-400">{p.sku}</td>
                  <td>{p.category}</td>
                  <td className="text-right">{p.stock} {p.unit}</td>
                  <td className="text-right">{formatINR(p.sellingPrice)}</td>
                  <td className="text-right">{formatINR(p.stock * p.purchasePrice)}</td>
                  <td className="text-right">
                    <button onClick={() => { setAdjustOpen(p); setAdjQty(""); }} className="text-xs text-emerald-400 mr-2">Adjust</button>
                    <button onClick={() => startEdit(p)} className="p-1 text-slate-400 hover:text-white inline"><Edit size={14} /></button>
                    <button onClick={() => remove(p.id)} className="p-1 text-slate-400 hover:text-red-400 inline"><Trash2 size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {products.length === 0 && <p className="text-sm text-slate-400 mt-2">No products.</p>}
        </div>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Product" : "Add Product"}>
        <div className="space-y-3">
          <div><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label>SKU</Label><Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label>Category</Label><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{categories.map((c) => <option key={c}>{c}</option>)}</Select></div>
            <div><Label>Unit</Label><Select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>{units.map((u) => <option key={u}>{u}</option>)}</Select></div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label>Purchase Price</Label><Input type="number" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} /></div>
            <div><Label>Selling Price</Label><Input type="number" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label>Stock</Label><Input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></div>
            <div><Label>Min Stock</Label><Input type="number" value={form.minStock} onChange={(e) => setForm({ ...form, minStock: e.target.value })} /></div>
          </div>
          <Button onClick={save} className="w-full">Save</Button>
        </div>
      </Modal>

      <Modal open={!!adjustOpen} onClose={() => setAdjustOpen(null)} title={`Adjust Stock: ${adjustOpen?.name}`}>
        <div className="space-y-3">
          <p className="text-sm text-slate-400">Current: {adjustOpen?.stock} {adjustOpen?.unit}. Use positive to add, negative to remove.</p>
          <Input type="number" value={adjQty} onChange={(e) => setAdjQty(e.target.value)} placeholder="Quantity delta" />
          <Button onClick={doAdjust} className="w-full">Apply</Button>
        </div>
      </Modal>
    </div>
  );
}

