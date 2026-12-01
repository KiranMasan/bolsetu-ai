import { db } from "@/database/db";
import { uid } from "@/lib/utils";
import type { Expense, Transaction } from "@/types";
import { logAudit, queueSync } from "./audit";

export async function listExpenses() {
  return db.expenses.orderBy("date").reverse().toArray();
}


export async function createExpense(input: Omit<Expense, "id" | "createdAt" | "transactionId">) {
  const now = new Date().toISOString();
  const expenseId = uid();
  const transactionId = uid();

  const expense: Expense = {
    id: expenseId,
    transactionId,
    ...input,
    createdAt: now,
  };

  const transaction: Transaction = {
    id: transactionId,
    type: "expense",
    total: input.amount,
    discount: 0,
    status: "completed",
    syncStatus: "pending",
    notes: input.note,
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction("rw", db.expenses, db.transactions, async () => {
    await db.expenses.add(expense);
    await db.transactions.add(transaction);
  });

  await logAudit("CREATE", "expense", expense.id, JSON.stringify(expense));
  await queueSync("expense", "create", expense);

  return expense;
}

export async function deleteExpense(id: string) {
  let deletedExpense: Expense | undefined;

  await db.transaction("rw", db.expenses, db.transactions, async () => {
    const expense = await db.expenses.get(id);

    if (!expense) {
      throw new Error("Expense not found");
    }

    deletedExpense = expense;

    await db.expenses.delete(id);

    if (expense.transactionId) {
      const transaction = await db.transactions.get(expense.transactionId);

      if (transaction && transaction.status !== "cancelled") {
        await db.transactions.update(expense.transactionId, {
          status: "cancelled",
          updatedAt: new Date().toISOString(),
        });
      }
    }
  });

  await logAudit("DELETE", "expense", id, JSON.stringify(deletedExpense));
}



export async function monthlyExpenseSummary() {
  const [all, transactions] = await Promise.all([
    db.expenses.toArray(),
    db.transactions.toArray(),
  ]);

  const transactionMap = new Map(
    transactions.map((tx) => [tx.id, tx])
  );

  const activeExpenses = all.filter((expense) => {
    if (!expense.transactionId) return true;

    const transaction = transactionMap.get(expense.transactionId);

    return transaction?.status === "completed";
  });

  const map: Record<string, number> = {};

  for (const expense of activeExpenses) {
    const key = new Date(expense.date).toLocaleString("en-IN", {
      month: "short",
      year: "numeric",
    });

    map[key] = (map[key] || 0) + expense.amount;
  }

  return map;
}

