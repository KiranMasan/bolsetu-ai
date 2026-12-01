"use client";
import { useEffect, useState } from "react";
import { listProducts } from "@/services/products";
import { listCustomers } from "@/services/customers";
import { createSale, cancelTransaction, listTransactions, getTransactionItems } from "@/services/sales";
import { Card, Button, Input, Label, Modal, Select } from "@/components/ui";
import { formatINR } from "@/lib/utils";
import { useApp } from "@/components/providers";
import { Plus, X } from "lucide-react";

export default function SalesPage() {
  const { toast } = useApp();
  const [products, setProducts] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [cart, setCart] = useState<any[]>([]);
  const [selectedProduct, setSelectedProduct] = useState("");
  const [qty, setQty] = useState("1");
  const [price, setPrice] = useState("");
  const [discount, setDiscount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "upi" | "credit">("cash");
  const [customerId, setCustomerId] = useState("");
  const [notes, setNotes] = useState("");
  const [txs, setTxs] = useState<any[]>([]);
  const [detailTx, setDetailTx] = useState<any>(null);
  const [detailItems, setDetailItems] = useState<any[]>([]);

  async function load() {
    setProducts(await listProducts());
    setCustomers(await listCustomers());
    setTxs(await listTransactions({ type: "sale" }));
  }
  useEffect(() => { load(); }, []);

  function addToCart() {
    const p = products.find((x) => x.id === selectedProduct);
    if (!p) { toast("Select product", "error"); return; }
    const q = parseFloat(qty) || 1;
    const up = parseFloat(price) || p.sellingPrice;
    setCart([...cart, { productId: p.id, name: p.name, quantity: q, unitPrice: up, discount: parseFloat(discount) || 0 }]);
    setSelectedProduct(""); setQty("1"); setPrice(""); setDiscount("0");
  }

  function removeCart(i: number) { setCart(cart.filter((_, idx) => idx !== i)); }

  const total = cart.reduce((s, c) => s + c.unitPrice * c.quantity - c.discount, 0);

  async function checkout() {
    if (cart.length === 0) { toast("Cart empty", "error"); return; }
    try {
      const items = cart.map((c) => ({ productId: c.productId, quantity: c.quantity, unitPrice: c.unitPrice, discount: c.discount }));
      await createSale({ items, paymentMethod, customerId: paymentMethod === "credit" ? customerId : undefined, discount: 0, notes });
      toast("Sale recorded", "success");
      setCart([]); setNotes(""); load();
    } catch (e: any) { toast(e.message, "error"); }
  }

  async function viewTx(t: any) {
    setDetailTx(t);
    setDetailItems(await getTransactionItems(t.id));
  }

  async function cancel(id: string) {
    if (!confirm("Cancel transaction?")) return;
    try { await cancelTransaction(id); toast("Cancelled", "success"); load(); setDetailTx(null); }
    catch (e: any) { toast(e.message, "error"); }
  }

  return (
    <div className="space-y-4 pb-16 md:pb-0">
      <h1 className="text-2xl font-bold">Sales</h1>

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <h2 className="font-semibold mb-3">New Sale</h2>
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-1">
                <Label>Product</Label>
                <Select value={selectedProduct} onChange={(e) => { setSelectedProduct(e.target.value); const p = products.find((x) => x.id === e.target.value); if (p) setPrice(String(p.sellingPrice)); }}>
                  <option value="">Select</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.stock})</option>)}
                </Select>
              </div>
              <div>
                <Label>Qty</Label>
                <Input type="number" value={qty} onChange={(e) => setQty(e.target.value)} />
              </div>
              <div>
                <Label>Price</Label>
                <Input type="number" value={price} onChange={(e) => setPrice(e.target.value)} />
              </div>
            </div>
            <Button onClick={addToCart} variant="secondary" className="w-full"><Plus size={14} /> Add to Cart</Button>

            {cart.length > 0 && (
              <div className="space-y-1">
                {cart.map((c, i) => (
                  <div key={i} className="flex items-center justify-between text-sm bg-slate-900/50 rounded p-2">
                    <span>{c.name} × {c.quantity}</span>
                    <span>{formatINR(c.unitPrice * c.quantity - c.discount)}</span>
                    <button onClick={() => removeCart(i)} className="text-red-400"><X size={14} /></button>
                  </div>
                ))}
                <div className="text-right font-bold">Total: {formatINR(total)}</div>
              </div>
            )}

            <div>
              <Label>Payment Method</Label>
              <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as any)}>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="credit">Credit</option>
              </Select>
            </div>
            {paymentMethod === "credit" && (
              <div>
                <Label>Customer</Label>
                <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                  <option value="">Select customer</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.name} (bal {formatINR(c.balance)})</option>)}
                </Select>
              </div>
            )}
            <div><Label>Notes</Label><Input value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
            <Button onClick={checkout} className="w-full">Record Sale</Button>
          </div>
        </Card>

        <Card>
          <h2 className="font-semibold mb-3">Transaction History</h2>
          <div className="space-y-2 max-h-[60vh] overflow-auto">
            {txs.map((t) => (
              <div key={t.id} className="p-2 rounded border border-slate-700 flex items-center justify-between text-sm">
                <button onClick={() => viewTx(t)} className="text-left flex-1">
                  <div className="font-medium capitalize">{t.type} · {t.paymentMethod}</div>
                  <div className="text-xs text-slate-400">{new Date(t.createdAt).toLocaleString("en-IN")}</div>
                </button>
                <div className="text-right">
                  <div className={t.status === "cancelled" ? "line-through text-slate-500" : "text-emerald-400"}>{formatINR(t.total)}</div>
                  {t.status !== "cancelled" && <button onClick={() => cancel(t.id)} className="text-xs text-red-400">Cancel</button>}
                </div>
              </div>
            ))}
            {txs.length === 0 && <p className="text-slate-400">No transactions.</p>}
          </div>
        </Card>
      </div>

      <Modal open={!!detailTx} onClose={() => setDetailTx(null)} title="Transaction Details">
        {detailTx && (
          <div className="space-y-2 text-sm">
            <p>Type: {detailTx.type}</p>
            <p>Method: {detailTx.paymentMethod}</p>
            <p>Status: {detailTx.status}</p>
            <p>Total: {formatINR(detailTx.total)}</p>
            <p>Date: {new Date(detailTx.createdAt).toLocaleString("en-IN")}</p>
            <h3 className="font-semibold mt-2">Items</h3>
            {detailItems.map((i) => {
              const p = products.find((x) => x.id === i.productId);
              return <div key={i.id} className="flex justify-between"><span>{p?.name || i.productId} × {i.quantity}</span><span>{formatINR(i.unitPrice * i.quantity)}</span></div>;
            })}
            {detailTx.status !== "cancelled" && <Button variant="danger" onClick={() => cancel(detailTx.id)} className="w-full mt-2">Cancel Transaction</Button>}
          </div>
        )}
      </Modal>
    </div>
  );
}

