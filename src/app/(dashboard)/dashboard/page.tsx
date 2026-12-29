"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/utils";
import { ArrowUpRight, ArrowDownLeft, Clock, AlertTriangle } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

type LoanSummary = {
  id: string;
  lender_id: string;
  borrower_id: string;
  principal_amount: number;
  remaining_principal: number;
  reason: string;
  due_date: string;
  status: string;
};

export default function DashboardPage() {
  const supabase = createClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [loans, setLoans] = useState<LoanSummary[]>([]);
  const [today, setToday] = useState<string>("");

  useEffect(() => {
    setToday(new Date().toISOString().slice(0, 10));
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);

      const { data } = await supabase
        .from("loans")
        .select("id, lender_id, borrower_id, principal_amount, remaining_principal, reason, due_date, status")
        .or(`lender_id.eq.${user.id},borrower_id.eq.${user.id}`)
        .order("due_date", { ascending: true });

      setLoans((data as LoanSummary[]) || []);
    }
    load();
  }, []);

  const lent = loans.filter((l) => l.lender_id === userId && l.status !== "rejected");
  const borrowed = loans.filter((l) => l.borrower_id === userId && l.status !== "rejected");

  const totalLent = lent.reduce((s, l) => s + Number(l.principal_amount), 0);
  const totalBorrowed = borrowed.reduce((s, l) => s + Number(l.principal_amount), 0);
  const pendingReceivables = lent.reduce((s, l) => s + Number(l.remaining_principal), 0);
  const pendingPayables = borrowed.reduce((s, l) => s + Number(l.remaining_principal), 0);

  
  const overdue = loans.filter(
    (l) => l.remaining_principal > 0 && Boolean(today) && l.due_date < today && l.status !== "rejected"
  );

  const chartData = [
    { name: "Total Lent", amount: totalLent },
    { name: "Receivables", amount: pendingReceivables },
    { name: "Total Borrowed", amount: totalBorrowed },
    { name: "Payables", amount: pendingPayables },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-zinc-500">Your live peer-to-peer financial overview in INR.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 font-medium">
            <span>Total Money Lent</span>
            <ArrowUpRight className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-semibold mt-2">{formatCurrency(totalLent)}</p>
        </div>

        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 font-medium">
            <span>Pending Receivables</span>
            <Clock className="h-4 w-4 text-blue-500" />
          </div>
          <p className="text-2xl font-semibold mt-2">{formatCurrency(pendingReceivables)}</p>
        </div>

        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 font-medium">
            <span>Total Money Borrowed</span>
            <ArrowDownLeft className="h-4 w-4 text-amber-500" />
          </div>
          <p className="text-2xl font-semibold mt-2">{formatCurrency(totalBorrowed)}</p>
        </div>

        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5">
          <div className="flex items-center justify-between text-xs text-zinc-500 font-medium">
            <span>Pending Payables</span>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </div>
          <p className="text-2xl font-semibold mt-2">{formatCurrency(pendingPayables)}</p>
        </div>
      </div>

      {/* Chart + Overdue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6">
          <h2 className="font-semibold mb-4">Financial Summary</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val) => formatCurrency(Number(val ?? 0))} />
                <Bar dataKey="amount" fill="#2563eb" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-3">
          <h2 className="font-semibold">Overdue ({overdue.length})</h2>
          {overdue.length === 0 ? (
            <p className="text-sm text-zinc-500">No overdue transactions. You&apos;re on track!</p>
          ) : (
            overdue.map((l) => (
              <div key={l.id} className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20 p-3">
                <p className="font-medium text-sm">{l.reason}</p>
                <p className="text-xs text-red-600 dark:text-red-400">
                  {formatCurrency(Number(l.remaining_principal))} due {l.due_date}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}


