import { db } from "@/database/db";
import { uid } from "@/lib/utils";
import type { Product } from "@/types";
import { logAudit, queueSync } from "./audit";

export async function listProducts() {
  return db.products.orderBy("name").toArray();
}

export async function getProduct(id: string) {
  return db.products.get(id);
}

export async function createProduct(input: Omit<Product, "id" | "createdAt" | "updatedAt">) {
  const now = new Date().toISOString();
  const p: Product = { id: uid(), ...input, createdAt: now, updatedAt: now };
  await db.products.add(p);
  await logAudit("CREATE", "product", p.id, JSON.stringify(p));
  await queueSync("product", "create", p);
  return p;
}

export async function updateProduct(id: string, patch: Partial<Product>) {
  const now = new Date().toISOString();
  await db.products.update(id, { ...patch, updatedAt: now });
  await logAudit("UPDATE", "product", id, JSON.stringify(patch));
}

export async function deleteProduct(id: string) {
  await db.products.delete(id);
  await logAudit("DELETE", "product", id, "");
}

export async function adjustStock(id: string, delta: number, allowNegative = false) {
  const p = await db.products.get(id);
  if (!p) throw new Error("Product not found");
  const newStock = p.stock + delta;
  if (newStock < 0 && !allowNegative) throw new Error("Insufficient stock");
  await db.products.update(id, { stock: newStock, updatedAt: new Date().toISOString() });
}

export async function lowStockProducts() {
  const all = await db.products.toArray();
  return all.filter((p) => p.stock <= p.minStock);
}

export async function inventoryValue() {
  const all = await db.products.toArray();
  return all.reduce((s, p) => s + p.stock * p.purchasePrice, 0);
}
