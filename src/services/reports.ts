import { db } from "@/database/db";
import { isSameDay } from "@/lib/utils";


async function getActiveExpenses() {
  const [expenses, transactions] = await Promise.all([
    db.expenses.toArray(),
    db.transactions.toArray(),
  ]);

  const transactionStatus = new Map(
    transactions.map((tx) => [tx.id, tx.status])
  );

  return expenses.filter((expense) => {
    // Preserve legacy expenses that have no transaction link.
    if (!expense.transactionId) return true;

    return transactionStatus.get(expense.transactionId) === "completed";
  });
}

export interface DashboardStats {
  salesToday: number;
  expensesToday: number;
  grossProfit: number;
  netProfit: number;
  cash: number;
  upi: number;
  creditOutstanding: number;
  inventoryValue: number;
  lowStockCount: number;
  transactionCount: number;
}

export async function dashboardStats(): Promise<DashboardStats> {
  const txs = await db.transactions.where("status").equals("completed").toArray();
  const todayTxs = txs.filter((t) => isSameDay(t.createdAt));
  const salesToday = todayTxs.filter((t) => t.type === "sale").reduce((s, t) => s + t.total, 0);
  const activeExpenses = await getActiveExpenses();
  const expensesToday = activeExpenses
    .filter((e) => isSameDay(e.date))
    .reduce((s, e) => s + e.amount, 0);
  // COGS for today sales
  const todaySaleIds = todayTxs.filter((t) => t.type === "sale").map((t) => t.id);
  const items = await db.transactionItems.toArray();
  const todayItems = items.filter((i) => todaySaleIds.includes(i.transactionId));
  const cogs = todayItems.reduce((s, i) => s + i.costPrice * i.quantity, 0);
  const grossProfit = salesToday - cogs;
  const netProfit = grossProfit - expensesToday;
  const cash = todayTxs.filter((t) => t.type === "sale" && t.paymentMethod === "cash").reduce((s, t) => s + t.total, 0);
  const upi = todayTxs.filter((t) => t.type === "sale" && t.paymentMethod === "upi").reduce((s, t) => s + t.total, 0);
  const creditOutstanding = (await db.customers.toArray()).reduce((s, c) => s + c.balance, 0);
  const products = await db.products.toArray();
  const invValue = products.reduce((s, p) => s + p.stock * p.purchasePrice, 0);
  const lowStock = products.filter((p) => p.stock <= p.minStock).length;
  return {
    salesToday, expensesToday, grossProfit, netProfit, cash, upi, creditOutstanding,
    inventoryValue: invValue, lowStockCount: lowStock, transactionCount: todayTxs.filter((t) => t.type === "sale").length,
  };
}

export async function salesTrend(days = 7) {
  const txs = await db.transactions.where("status").equals("completed").toArray();
  const activeExpenses = await getActiveExpenses();
  const result: { date: string; sales: number; expenses: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
    const daySales = txs.filter((t) => t.type === "sale" && isSameDay(t.createdAt, d)).reduce((s, t) => s + t.total, 0);
    const dayExp = activeExpenses
      .filter((e) => isSameDay(e.date, d))
      .reduce((s, e) => s + e.amount, 0);
    result.push({ date: key, sales: daySales, expenses: dayExp });
  }
  return result;
}

export async function paymentBreakdown() {
  const txs = await db.transactions.where("status").equals("completed").toArray().then((a) => a.filter((t) => t.type === "sale"));
  const cash = txs.filter((t) => t.paymentMethod === "cash").reduce((s, t) => s + t.total, 0);
  const upi = txs.filter((t) => t.paymentMethod === "upi").reduce((s, t) => s + t.total, 0);
  const credit = txs.filter((t) => t.paymentMethod === "credit").reduce((s, t) => s + t.total, 0);
  return [
    { name: "Cash", value: cash },
    { name: "UPI", value: upi },
    { name: "Credit", value: credit },
  ];
}


export async function topProducts(limit = 5) {
  const items = await db.transactionItems.toArray();

  const sales = (await db.transactions
    .where("status")
    .equals("completed")
    .toArray())
    .filter((tx) => tx.type === "sale");

  const itemsByTransaction = new Map<string, typeof items>();

  for (const item of items) {
    const existing = itemsByTransaction.get(item.transactionId) ?? [];
    existing.push(item);
    itemsByTransaction.set(item.transactionId, existing);
  }

  const map: Record<string, { qty: number; revenue: number }> = {};

  for (const sale of sales) {
    const saleItems = itemsByTransaction.get(sale.id) ?? [];

    const subtotal = saleItems.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity - item.discount,
      0
    );

    const overallDiscount = Math.min(
      Math.max(sale.discount, 0),
      subtotal
    );

    for (const item of saleItems) {
      const lineRevenue = Math.max(
        0,
        item.unitPrice * item.quantity - item.discount
      );

      const allocatedDiscount =
        subtotal > 0 ? overallDiscount * (lineRevenue / subtotal) : 0;

      if (!map[item.productId]) {
        map[item.productId] = { qty: 0, revenue: 0 };
      }

      map[item.productId].qty += item.quantity;
      map[item.productId].revenue += lineRevenue - allocatedDiscount;
    }
  }

  const products = await db.products.toArray();

  return Object.entries(map)
    .map(([pid, value]) => ({
      product: products.find((p) => p.id === pid)?.name || pid,
      ...value,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
}


export async function periodReport(days: number) {
  const txs = await db.transactions.where("status").equals("completed").toArray();
  const from = new Date();
  from.setDate(from.getDate() - days);
  const filtered = txs.filter((t) => new Date(t.createdAt) >= from);
  const sales = filtered.filter((t) => t.type === "sale").reduce((s, t) => s + t.total, 0);
  const activeExpenses = await getActiveExpenses();
const expenses = activeExpenses
  .filter((e) => new Date(e.date) >= from)
  .reduce((s, e) => s + e.amount, 0);
  const items = await db.transactionItems.toArray();
  const saleIds = filtered.filter((t) => t.type === "sale").map((t) => t.id);
  const cogs = items.filter((i) => saleIds.includes(i.transactionId)).reduce((s, i) => s + i.costPrice * i.quantity, 0);
  const gross = sales - cogs;
  const net = gross - expenses;
  return { sales, expenses, cogs, gross, net, count: filtered.length };
}

