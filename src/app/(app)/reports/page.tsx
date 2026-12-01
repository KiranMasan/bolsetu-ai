"use client";
import { useEffect, useState, useCallback } from "react";
import { periodReport, salesTrend, paymentBreakdown, topProducts } from "@/services/reports";
import { Card } from "@/components/ui";
import { formatINR } from "@/lib/utils";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

export default function ReportsPage() {
  const [days, setDays] = useState(7);
  const [period, setPeriod] = useState<any>(null);
  const [trend, setTrend] = useState<any[]>([]);
  const [pie, setPie] = useState<any[]>([]);
  const [top, setTop] = useState<any[]>([]);

  const load = useCallback(async () => {
    setPeriod(await periodReport(days));
    setTrend(await salesTrend(days > 7 ? 14 : 7));
    setPie(await paymentBreakdown());
    setTop(await topProducts(8));
  }, [days]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-4 pb-16 md:pb-0">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Reports</h1>
        <select value={days} onChange={(e) => setDays(parseInt(e.target.value))} className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2">
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>

      {period && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            { label: "Sales", value: formatINR(period.sales) },
            { label: "COGS", value: formatINR(period.cogs) },
            { label: "Expenses", value: formatINR(period.expenses) },
            { label: "Gross Profit", value: formatINR(period.gross) },
            { label: "Net Profit", value: formatINR(period.net) },
          ].map((c) => (
            <Card key={c.label}><div className="text-xs text-slate-400">{c.label}</div><div className="text-lg font-bold mt-1">{c.value}</div></Card>
          ))}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <h2 className="font-semibold mb-3">Sales Trend</h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={trend}>
              <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} />
              <Tooltip />
              <Bar dataKey="sales" fill="#10b981" />
              <Bar dataKey="expenses" fill="#ef4444" />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card>
          <h2 className="font-semibold mb-3">Payment Breakdown</h2>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={pie} dataKey="value" nameKey="name" outerRadius={90} label>
                {pie.map((_, i) => <Cell key={i} fill={["#10b981", "#06b6d4", "#f59e0b"][i % 3]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <Card>
        <h2 className="font-semibold mb-3">Top Products</h2>
        <div className="space-y-2">
          {top.map((p, i) => (
            <div key={i} className="flex items-center justify-between text-sm">
              <span>{p.product}</span>
              <span className="text-slate-400">Qty {p.qty}</span>
              <span className="text-emerald-400">{formatINR(p.revenue)}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

