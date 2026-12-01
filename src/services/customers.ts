import { db } from "@/database/db";
import { uid } from "@/lib/utils";
import type { Customer } from "@/types";
import { logAudit, queueSync } from "./audit";

export async function listCustomers() {
  return db.customers.orderBy("name").toArray();
}

export async function getCustomer(id: string) {
  return db.customers.get(id);
}

export async function createCustomer(input: Omit<Customer, "id" | "createdAt" | "updatedAt" | "balance"> & { balance?: number }) {
  const now = new Date().toISOString();
  const c: Customer = {
    id: uid(),
    name: input.name,
    phone: input.phone,
    address: input.address,
    creditLimit: input.creditLimit ?? 0,
    balance: input.balance ?? 0,
    createdAt: now,
    updatedAt: now,
  };
  await db.customers.add(c);
  await logAudit("CREATE", "customer", c.id, JSON.stringify(c));
  await queueSync("customer", "create", c);
  return c;
}

export async function updateCustomer(id: string, patch: Partial<Customer>) {
  const now = new Date().toISOString();
  await db.customers.update(id, { ...patch, updatedAt: now });
  await logAudit("UPDATE", "customer", id, JSON.stringify(patch));
}

export async function deleteCustomer(id: string) {
  await db.customers.delete(id);
  await logAudit("DELETE", "customer", id, "");
}

export async function searchCustomers(q: string) {
  const all = await db.customers.toArray();
  const l = q.toLowerCase();
  return all.filter((c) => c.name.toLowerCase().includes(l) || c.phone.includes(l));
}
