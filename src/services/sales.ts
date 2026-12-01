import { db } from "@/database/db";
import { uid } from "@/lib/utils";
import type { Transaction, TransactionItem, CartItem, PaymentMethod } from "@/types";
import { adjustStock } from "./products";
import { logAudit, queueSync } from "./audit";

export interface CreateSaleInput {
  items: CartItem[];
  paymentMethod: PaymentMethod;
  customerId?: string;
  discount?: number;
  notes?: string;
}

export async function createSale(input: CreateSaleInput): Promise<Transaction> {
  if (!input.items || input.items.length === 0) throw new Error("No items");
  for (const it of input.items) {
    if (it.quantity <= 0) throw new Error("Invalid quantity");
  }

  const now = new Date().toISOString();
  const tid = uid();
  let total = 0;
  const items: TransactionItem[] = [];
  for (const it of input.items) {
    const p = await db.products.get(it.productId);
    if (!p) throw new Error("Product not found");
    if (p.stock < it.quantity) throw new Error(`Insufficient stock for ${p.name}`);
    const lineTotal = it.unitPrice * it.quantity - (it.discount || 0);
    total += lineTotal;
    items.push({
      id: uid(),
      transactionId: tid,
      productId: it.productId,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      costPrice: p.purchasePrice,
      discount: it.discount || 0,
    });
  }
  total = Math.max(0, total - (input.discount || 0));

  if (input.paymentMethod === "credit") {
    if (!input.customerId) throw new Error("Customer required for credit sale");
    const c = await db.customers.get(input.customerId);
    if (!c) throw new Error("Customer not found");
    if (c.balance + total > (c.creditLimit || Infinity)) throw new Error("Credit limit exceeded");
  }

  const tables = [db.transactions, db.transactionItems, db.products, db.customers, db.ledgerEntries, db.syncQueue, db.auditLogs];
  await db.transaction("rw", tables, async () => {
    const tx: Transaction = {
      id: tid,
      type: "sale",
      paymentMethod: input.paymentMethod,
      total,
      discount: input.discount || 0,
      customerId: input.customerId,
      status: "completed",
      syncStatus: "pending",
      notes: input.notes,
      createdAt: now,
      updatedAt: now,
    };
    await db.transactions.add(tx);
    await db.transactionItems.bulkAdd(items);

    for (const it of items) {
      await adjustStock(it.productId, -it.quantity);
    }

    if (input.paymentMethod === "credit" && input.customerId) {
      const c = await db.customers.get(input.customerId);
      if (c) {
        const newBal = c.balance + total;
        await db.customers.update(input.customerId, { balance: newBal, updatedAt: now });
        await db.ledgerEntries.add({
          id: uid(),
          customerId: input.customerId,
          transactionId: tid,
          type: "debit",
          amount: total,
          balanceAfter: newBal,
          note: "Credit sale",
          createdAt: now,
        });
      }
    }
  });

  await logAudit("CREATE", "transaction", tid, "sale");
  await queueSync("transaction", "create", { id: tid });
  return (await db.transactions.get(tid))!;
}

export async function recordCustomerPayment(customerId: string, amount: number, method: PaymentMethod = "cash", notes?: string): Promise<Transaction> {
  if (amount <= 0) throw new Error("Invalid amount");
  const c = await db.customers.get(customerId);
  if (!c) throw new Error("Customer not found");
  const now = new Date().toISOString();
  const tid = uid();
  const tables = [db.transactions, db.customers, db.ledgerEntries, db.syncQueue, db.auditLogs];
  await db.transaction("rw", tables, async () => {
    const tx: Transaction = {
      id: tid,
      type: "payment",
      paymentMethod: method,
      total: amount,
      discount: 0,
      customerId,
      status: "completed",
      syncStatus: "pending",
      notes: notes || "Customer payment",
      createdAt: now,
      updatedAt: now,
    };
    await db.transactions.add(tx);
    const newBal = Math.max(0, c.balance - amount);
    await db.customers.update(customerId, { balance: newBal, updatedAt: now });
    await db.ledgerEntries.add({
      id: uid(),
      customerId,
      transactionId: tid,
      type: "credit",
      amount,
      balanceAfter: newBal,
      note: "Payment received",
      createdAt: now,
    });
  });
  await logAudit("CREATE", "transaction", tid, "payment");
  await queueSync("transaction", "create", { id: tid });
  return (await db.transactions.get(tid))!;
}

export async function recordQuickSale(input: { total: number; paymentMethod: PaymentMethod; customerId?: string; notes?: string }) {
  const now = new Date().toISOString();
  const tid = uid();
  if (input.paymentMethod === "credit") {
    if (!input.customerId) throw new Error("Customer required");
    const c = await db.customers.get(input.customerId);
    if (!c) throw new Error("Customer not found");
    if (c.balance + input.total > (c.creditLimit || Infinity)) throw new Error("Credit limit exceeded");
  }
  const tables = [db.transactions, db.customers, db.ledgerEntries, db.syncQueue, db.auditLogs];
  await db.transaction("rw", tables, async () => {
    await db.transactions.add({
      id: tid, type: "sale", paymentMethod: input.paymentMethod, total: input.total, discount: 0,
      customerId: input.customerId, status: "completed", syncStatus: "pending", notes: input.notes || "Voice sale", createdAt: now, updatedAt: now,
    });
    if (input.paymentMethod === "credit" && input.customerId) {
      const c = await db.customers.get(input.customerId);
      if (!c) throw new Error("Customer not found");
      const newBal = c.balance + input.total;
      await db.customers.update(input.customerId, { balance: newBal, updatedAt: now });
      await db.ledgerEntries.add({ id: uid(), customerId: input.customerId, transactionId: tid, type: "debit", amount: input.total, balanceAfter: newBal, note: "Credit sale", createdAt: now });
    }
  });
  await logAudit("CREATE", "transaction", tid, "quick sale");
  await queueSync("transaction", "create", { id: tid });
  return (await db.transactions.get(tid))!;
}

export async function cancelTransaction(id: string) {
  const tx = await db.transactions.get(id);
  if (!tx) throw new Error("Transaction not found");
  if (tx.status === "cancelled") throw new Error("Already cancelled");
  const now = new Date().toISOString();
  const tables = [
  db.transactions,
  db.transactionItems,
  db.products,
  db.customers,
  db.ledgerEntries,
  db.expenses,
  db.syncQueue,
  db.auditLogs,
  ];
  await db.transaction("rw", tables, async () => {
    const items = await db.transactionItems.where("transactionId").equals(id).toArray();
    if (tx.type === "sale") {
      for (const it of items) {
        await adjustStock(it.productId, it.quantity, true);
      }
      if (tx.paymentMethod === "credit" && tx.customerId) {
        const c = await db.customers.get(tx.customerId);
        if (c) {
          const newBal = Math.max(0, c.balance - tx.total);
          await db.customers.update(tx.customerId, { balance: newBal, updatedAt: now });
          await db.ledgerEntries.add({
            id: uid(),
            customerId: tx.customerId,
            transactionId: id,
            type: "credit",
            amount: tx.total,
            balanceAfter: newBal,
            note: "Sale cancelled reversal",
            createdAt: now,
          });
        }
      }
    } else if (tx.type === "payment") {
      if (tx.customerId) {
        const c = await db.customers.get(tx.customerId);
        if (c) {
          const newBal = c.balance + tx.total;
          await db.customers.update(tx.customerId, { balance: newBal, updatedAt: now });
          await db.ledgerEntries.add({
            id: uid(),
            customerId: tx.customerId,
            transactionId: id,
            type: "debit",
            amount: tx.total,
            balanceAfter: newBal,
            note: "Payment cancelled reversal",
            createdAt: now,
          });
        }
      }
    } else if (tx.type === "expense") {
      const linkedExpenses = await db.expenses
        .where("transactionId")
        .equals(id)
        .toArray();

      for (const expense of linkedExpenses) {
        await db.expenses.delete(expense.id);
      }
    } else if (tx.type === "purchase") {
      for (const it of items) {
        await adjustStock(it.productId, -it.quantity);
      }
    }
    await db.transactions.update(id, { status: "cancelled", updatedAt: now });
  });
  await logAudit("CANCEL", "transaction", id, "");
  await queueSync("transaction", "cancel", { id });
}

export async function listTransactions(filter?: { type?: string; status?: string; from?: string; to?: string }) {
  let all = await db.transactions.orderBy("createdAt").reverse().toArray();
  if (filter?.type) all = all.filter((t) => t.type === filter.type);
  if (filter?.status) all = all.filter((t) => t.status === filter.status);
  if (filter?.from) all = all.filter((t) => new Date(t.createdAt) >= new Date(filter.from!));
  if (filter?.to) all = all.filter((t) => new Date(t.createdAt) <= new Date(filter.to!));
  return all;
}

export async function getTransactionItems(tid: string) {
  return db.transactionItems.where("transactionId").equals(tid).toArray();
}
