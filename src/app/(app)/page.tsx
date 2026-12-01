"use client";
import { useEffect, useState } from "react";
import { db } from "@/database/db";
import { dashboardStats, salesTrend, paymentBreakdown, topProducts } from "@/services/reports";
import { Card, Button } from "@/components/ui";
import { formatINR } from "@/lib/utils";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Package, Users, TrendingUp, Wallet, AlertTriangle } from "lucide-react";

export default function DashboardPage() {
  const [stats, setStats] = useState<any>(null);
  const [trend, setTrend] = useState<any[]>([]);
  const [pie, setPie] = useState<any[]>([]);
  const [top, setTop] = useState<any[]>([]);
  const [recent, setRecent] = useState<any[]>([]);
  const [lowStock, setLowStock] = useState<any[]>([]);

  async function load() {
    setStats(await dashboardStats());
    setTrend(await salesTrend(7));
    setPie(await paymentBreakdown());
    setTop(await topProducts(5));
    const txs = await db.transactions.orderBy("createdAt").reverse().limit(8).toArray();
    setRecent(txs);
    const prods = await db.products.toArray();
    setLowStock(prods.filter((p) => p.stock <= p.minStock));
  }

  useEffect(() => { load(); }, []);

  if (!stats) return <div className="text-slate-400">Loading...</div>;

  const cards = [
    { label: "Sales Today", value: formatINR(stats.salesToday), icon: TrendingUp, color: "text-emerald-400" },
    { label: "Expenses", value: formatINR(stats.expensesToday), icon: Wallet, color: "text-red-400" },
    { label: "Gross Profit", value: formatINR(stats.grossProfit), icon: TrendingUp, color: "text-blue-400" },
    { label: "Net Profit", value: formatINR(stats.netProfit), icon: TrendingUp, color: "text-purple-400" },
    { label: "Cash", value: formatINR(stats.cash), icon: Wallet, color: "text-emerald-300" },
    { label: "UPI", value: formatINR(stats.upi), icon: Wallet, color: "text-cyan-300" },
    { label: "Credit Outstanding", value: formatINR(stats.creditOutstanding), icon: Users, color: "text-amber-400" },
    { label: "Inventory Value", value: formatINR(stats.inventoryValue), icon: Package, color: "text-indigo-400" },
  ];

  return (
    <div className="space-y-6 pb-16 md:pb-0">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <Button variant="secondary" onClick={load}>Refresh</Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label}>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">{c.label}</span>
                <Icon size={16} className={c.color} />
              </div>
              <div className="text-xl font-bold mt-2">{c.value}</div>
            </Card>
          );
        })}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <h2 className="font-semibold mb-3">Sales Trend (7 days)</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={trend}>
              <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} />
              <Tooltip />
              <Bar dataKey="sales" fill="#10b981" radius={[4,4,0,0]} />
              <Bar dataKey="expenses" fill="#ef4444" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card>
          <h2 className="font-semibold mb-3">Payment Breakdown</h2>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={pie} dataKey="value" nameKey="name" outerRadius={80} label>
                {pie.map((_, i) => <Cell key={i} fill={["#10b981","#06b6d4","#f59e0b"][i % 3]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <h2 className="font-semibold mb-3">Low Stock Alerts</h2>
          {lowStock.length === 0 && <p className="text-sm text-slate-400">No low stock items.</p>}
          <ul className="space-y-2">
            {lowStock.map((p) => (
              <li key={p.id} className="flex items-center justify-between text-sm">
                <span>{p.name}</span>
                <span className="text-amber-400 flex items-center gap-1"><AlertTriangle size={14} /> {p.stock} {p.unit}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <h2 className="font-semibold mb-3">Top Products</h2>
          <ul className="space-y-2">
            {top.map((p, i) => (
              <li key={i} className="flex items-center justify-between text-sm">
                <span>{p.product}</span>
                <span className="text-emerald-400">{formatINR(p.revenue)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card>
        <h2 className="font-semibold mb-3">Recent Transactions</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-slate-400">
              <tr><th className="text-left py-1">Type</th><th className="text-left">Method</th><th className="text-right">Amount</th><th className="text-right">Date</th></tr>
            </thead>
            <tbody>
              {recent.map((t) => (
                <tr key={t.id} className="border-t border-slate-700">
                  <td className="py-1 capitalize">{t.type}</td>
                  <td>{t.paymentMethod || "-"}</td>
                  <td className="text-right">{formatINR(t.total)}</td>
                  <td className="text-right text-slate-400">{new Date(t.createdAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

