import { db } from "@/database/db";
import { uid } from "@/lib/utils";
import type { Supplier, PurchaseOrder } from "@/types";
import { adjustStock } from "./products";
import { logAudit, queueSync } from "./audit";

export async function listSuppliers() {
  return db.suppliers.orderBy("name").toArray();
}

export async function createSupplier(input: Omit<Supplier, "id" | "createdAt" | "updatedAt">) {
  const now = new Date().toISOString();
  const s: Supplier = { id: uid(), ...input, createdAt: now, updatedAt: now };
  await db.suppliers.add(s);
  await logAudit("CREATE", "supplier", s.id, JSON.stringify(s));
  return s;
}

export async function updateSupplier(id: string, patch: Partial<Supplier>) {
  const now = new Date().toISOString();
  await db.suppliers.update(id, { ...patch, updatedAt: now });
}

export async function listPurchaseOrders() {
  return db.purchaseOrders.orderBy("createdAt").reverse().toArray();
}

export async function createPurchaseOrder(input: Omit<PurchaseOrder, "id" | "createdAt" | "updatedAt">) {
  const now = new Date().toISOString();
  const po: PurchaseOrder = { id: uid(), ...input, createdAt: now, updatedAt: now };
  await db.purchaseOrders.add(po);
  await logAudit("CREATE", "purchaseOrder", po.id, JSON.stringify(po));
  await queueSync("purchaseOrder", "create", po);
  return po;
}

export async function receivePurchaseOrder(id: string) {
  const po = await db.purchaseOrders.get(id);
  if (!po) throw new Error("PO not found");
  const now = new Date().toISOString();
  await db.transaction("rw", db.purchaseOrders, db.products, db.transactions, db.transactionItems, async () => {
    await db.purchaseOrders.update(id, { status: "received", updatedAt: now });
    await adjustStock(po.productId, po.quantity, true);
    const txId = uid();
    await db.transactions.add({
      id: txId, type: "purchase", total: po.quantity * po.unitCost, discount: 0,
      supplierId: po.supplierId, status: "completed", syncStatus: "pending",
      notes: "PO received", createdAt: now, updatedAt: now,
    });
    await db.transactionItems.add({
      id: uid(), transactionId: txId, productId: po.productId, quantity: po.quantity,
      unitPrice: po.unitCost, costPrice: po.unitCost, discount: 0,
    });
  });
  await logAudit("RECEIVE", "purchaseOrder", id, "");
}
