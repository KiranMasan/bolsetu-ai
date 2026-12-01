"use client";
import { useEffect, useState } from "react";
import { listSuppliers, createSupplier, listPurchaseOrders, createPurchaseOrder, receivePurchaseOrder } from "@/services/suppliers";
import { listProducts } from "@/services/products";
import { Card, Button, Input, Label, Modal, Select } from "@/components/ui";
import { formatINR } from "@/lib/utils";
import { useApp } from "@/components/providers";
import { Plus, PackageCheck } from "lucide-react";

export default function SuppliersPage() {
  const { toast } = useApp();
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [pos, setPos] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [poOpen, setPoOpen] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", address: "" });
  const [poForm, setPoForm] = useState({ supplierId: "", productId: "", quantity: "", unitCost: "" });

  async function load() {
    setSuppliers(await listSuppliers());
    setProducts(await listProducts());
    setPos(await listPurchaseOrders());
  }
  useEffect(() => { load(); }, []);

  async function saveSupplier() {
    if (!form.name.trim()) { toast("Name required", "error"); return; }
    await createSupplier(form);
    toast("Supplier added", "success");
    setOpen(false); setForm({ name: "", phone: "", address: "" }); load();
  }

  async function savePO() {
    if (!poForm.supplierId || !poForm.productId) { toast("Select supplier and product", "error"); return; }
    const qty = parseFloat(poForm.quantity);
    const cost = parseFloat(poForm.unitCost);
    if (!qty || !cost) { toast("Invalid qty/cost", "error"); return; }
    await createPurchaseOrder({ supplierId: poForm.supplierId, productId: poForm.productId, quantity: qty, unitCost: cost, status: "pending" });
    toast("PO created", "success");
    setPoOpen(false); setPoForm({ supplierId: "", productId: "", quantity: "", unitCost: "" }); load();
  }

  async function receive(id: string) {
    try { await receivePurchaseOrder(id); toast("Received", "success"); load(); }
    catch (e: any) { toast(e.message, "error"); }
  }

  return (
    <div className="space-y-4 pb-16 md:pb-0">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Suppliers</h1>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setPoOpen(true)}><Plus size={14} /> Purchase Order</Button>
          <Button onClick={() => setOpen(true)}><Plus size={16} /> Add Supplier</Button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <h2 className="font-semibold mb-3">Supplier Directory</h2>
          <div className="space-y-2">
            {suppliers.map((s) => (
              <div key={s.id} className="p-2 rounded border border-slate-700 text-sm">
                <div className="font-medium">{s.name}</div>
                <div className="text-xs text-slate-400">{s.phone} · {s.address}</div>
              </div>
            ))}
            {suppliers.length === 0 && <p className="text-slate-400">No suppliers.</p>}
          </div>
        </Card>
        <Card>
          <h2 className="font-semibold mb-3">Purchase Orders</h2>
          <div className="space-y-2 max-h-[60vh] overflow-auto">
            {pos.map((po) => {
              const sup = suppliers.find((s) => s.id === po.supplierId);
              const prod = products.find((p) => p.id === po.productId);
              return (
                <div key={po.id} className="p-2 rounded border border-slate-700 text-sm flex items-center justify-between">
                  <div>
                    <div className="font-medium">{prod?.name} × {po.quantity}</div>
                    <div className="text-xs text-slate-400">{sup?.name} · {formatINR(po.quantity * po.unitCost)} · {po.status}</div>
                  </div>
                  {po.status === "pending" && (
                    <button onClick={() => receive(po.id)} className="text-emerald-400 flex items-center gap-1 text-xs"><PackageCheck size={14} /> Receive</button>
                  )}
                </div>
              );
            })}
            {pos.length === 0 && <p className="text-slate-400">No orders.</p>}
          </div>
        </Card>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Add Supplier">
        <div className="space-y-3">
          <div><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div><Label>Address</Label><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <Button onClick={saveSupplier} className="w-full">Save</Button>
        </div>
      </Modal>

      <Modal open={poOpen} onClose={() => setPoOpen(false)} title="Create Purchase Order">
        <div className="space-y-3">
          <div><Label>Supplier</Label><Select value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}>
            <option value="">Select</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select></div>
          <div><Label>Product</Label><Select value={poForm.productId} onChange={(e) => setPoForm({ ...poForm, productId: e.target.value })}>
            <option value="">Select</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select></div>
          <div><Label>Quantity</Label><Input type="number" value={poForm.quantity} onChange={(e) => setPoForm({ ...poForm, quantity: e.target.value })} /></div>
          <div><Label>Unit Cost</Label><Input type="number" value={poForm.unitCost} onChange={(e) => setPoForm({ ...poForm, unitCost: e.target.value })} /></div>
          <Button onClick={savePO} className="w-full">Create</Button>
        </div>
      </Modal>
    </div>
  );
}

