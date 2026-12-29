"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/utils";
import {
  ArrowUpRight,
  ArrowDownLeft,
  Clock,
  AlertTriangle,
  Plus,
  BarChart3,
  CheckCircle2,
} from "lucide-react";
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

const cardVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: i * 0.06,
      duration: 0.3,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  }),
};

export default function DashboardPage() {
  const supabase = createClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [loans, setLoans] = useState<LoanSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState<string>("");

  useEffect(() => {
    setToday(new Date().toISOString().slice(0, 10));
    async function load() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;
        setUserId(user.id);

        const { data } = await supabase
          .from("loans")
          .select(
            "id, lender_id, borrower_id, principal_amount, remaining_principal, reason, due_date, status"
          )
          .or(`lender_id.eq.${user.id},borrower_id.eq.${user.id}`)
          .order("due_date", { ascending: true });

        setLoans((data as LoanSummary[]) || []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [supabase]);

  const lent = loans.filter(
    (l) => l.lender_id === userId && l.status !== "rejected"
  );
  const borrowed = loans.filter(
    (l) => l.borrower_id === userId && l.status !== "rejected"
  );

  const totalLent = lent.reduce((s, l) => s + Number(l.principal_amount), 0);
  const totalBorrowed = borrowed.reduce(
    (s, l) => s + Number(l.principal_amount),
    0
  );
  const pendingReceivables = lent.reduce(
    (s, l) => s + Number(l.remaining_principal),
    0
  );
  const pendingPayables = borrowed.reduce(
    (s, l) => s + Number(l.remaining_principal),
    0
  );

  const overdue = loans.filter(
    (l) =>
      l.remaining_principal > 0 &&
      Boolean(today) &&
      l.due_date < today &&
      l.status !== "rejected"
  );

  const hasChartData =
    totalLent > 0 ||
    pendingReceivables > 0 ||
    totalBorrowed > 0 ||
    pendingPayables > 0;

  const chartData = [
    { name: "Total Lent", amount: totalLent },
    { name: "Receivables", amount: pendingReceivables },
    { name: "Total Borrowed", amount: totalBorrowed },
    { name: "Payables", amount: pendingPayables },
  ];

  const kpis = [
    {
      label: "Total Money Lent",
      value: totalLent,
      icon: ArrowUpRight,
      iconColor: "text-emerald-400",
      iconBg: "bg-emerald-500/10 border-emerald-500/20",
      hoverBorder: "hover:border-emerald-500/40",
    },
    {
      label: "Pending Receivables",
      value: pendingReceivables,
      icon: Clock,
      iconColor: "text-emerald-400",
      iconBg: "bg-emerald-500/10 border-emerald-500/20",
      hoverBorder: "hover:border-blue-500/40",
    },
    {
      label: "Total Money Borrowed",
      value: totalBorrowed,
      icon: ArrowDownLeft,
      iconColor: "text-amber-400",
      iconBg: "bg-amber-500/10 border-amber-500/20",
      hoverBorder: "hover:border-amber-500/40",
    },
    {
      label: "Pending Payables",
      value: pendingPayables,
      icon: AlertTriangle,
      iconColor: "text-rose-400",
      iconBg: "bg-rose-500/10 border-rose-500/20",
      hoverBorder: "hover:border-rose-500/40",
    },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Dashboard
          </h1>
          <p className="text-sm text-zinc-400 mt-0.5">
            Your live peer-to-peer financial overview in INR.
          </p>
        </div>
        <Link
          href="/lending"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-zinc-950 font-semibold active:scale-[0.98] px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-emerald-500/25 transition-all"
        >
          <Plus className="h-4 w-4" />
          New Transaction
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, i) => {
          const Icon = kpi.icon;
          return (
            <motion.div
              key={kpi.label}
              custom={i}
              initial="hidden"
              animate="visible"
              variants={cardVariants}
              className={`group rounded-2xl border border-emerald-500/15 bg-[#08110d]/80 backdrop-blur-sm p-5 transition-colors duration-200 ${kpi.hoverBorder}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-400">
                  {kpi.label}
                </span>
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border ${kpi.iconBg} transition-transform duration-200 group-hover:scale-105`}
                >
                  <Icon className={`h-4 w-4 ${kpi.iconColor}`} />
                </div>
              </div>
              {loading ? (
                <div className="h-8 w-28 mt-3 rounded-lg bg-zinc-800/80 animate-pulse" />
              ) : (
                <p className="text-2xl font-semibold tracking-tight text-white mt-3 tabular-nums">
                  {formatCurrency(kpi.value)}
                </p>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Chart + Overdue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.22, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-2 rounded-2xl border border-emerald-500/15 bg-[#08110d]/80 backdrop-blur-sm p-6"
        >
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-semibold text-white">Financial Summary</h2>
            <span className="text-xs text-zinc-500 font-medium">INR (₹)</span>
          </div>

          {loading ? (
            <div className="h-64 w-full rounded-xl bg-zinc-800/40 animate-pulse" />
          ) : !hasChartData ? (
            <div className="h-64 flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 text-center px-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/10 border border-blue-500/20 mb-3">
                <BarChart3 className="h-6 w-6 text-emerald-400" />
              </div>
              <p className="text-sm font-medium text-zinc-200">
                No lending activity yet
              </p>
              <p className="text-xs text-zinc-500 mt-1 max-w-xs">
                Once you add your first loan or borrowing record, your live breakdown will appear here.
              </p>
              <Link
                href="/lending"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 px-3.5 py-2 text-xs font-medium text-white transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Add First Loan
              </Link>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barCategoryGap="24%">
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#27272a"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: "#a1a1aa" }}
                    axisLine={{ stroke: "#27272a" }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: "#a1a1aa" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(16, 185, 129, 0.08)" }}
                    formatter={(val) => [
                      formatCurrency(Number(val ?? 0)),
                      "Amount",
                    ]}
                    contentStyle={{
                      backgroundColor: "rgba(9, 9, 11, 0.92)",
                      border: "1px solid #27272a",
                      borderRadius: "12px",
                      boxShadow: "0 10px 30px rgba(0, 0, 0, 0.45)",
                      color: "#fafafa",
                      fontSize: "13px",
                    }}
                    labelStyle={{ color: "#a1a1aa", marginBottom: "4px" }}
                  />
                  <Bar
                    dataKey="amount"
                    fill="#10b981"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={56}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.28, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-2xl border border-emerald-500/15 bg-[#08110d]/80 backdrop-blur-sm p-6 flex flex-col"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-white">
              Overdue ({overdue.length})
            </h2>
            {overdue.length > 0 && (
              <span className="inline-flex items-center rounded-full bg-rose-500/10 border border-rose-500/20 px-2.5 py-0.5 text-[11px] font-medium text-rose-400">
                Action needed
              </span>
            )}
          </div>

          {loading ? (
            <div className="space-y-3">
              <div className="h-16 rounded-xl bg-zinc-800/50 animate-pulse" />
              <div className="h-16 rounded-xl bg-zinc-800/50 animate-pulse" />
            </div>
          ) : overdue.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 text-center px-4 py-10">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 border border-emerald-500/20 mb-2.5">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              </div>
              <p className="text-sm font-medium text-zinc-200">
                All caught up
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                No overdue transactions. You&apos;re on track!
              </p>
            </div>
          ) : (
            <div className="space-y-3 overflow-y-auto max-h-64 pr-1">
              {overdue.map((l) => (
                <div
                  key={l.id}
                  className="rounded-xl border border-rose-900/50 bg-rose-950/20 p-3.5 transition-colors hover:border-rose-700/60"
                >
                  <p className="font-medium text-sm text-zinc-100">
                    {l.reason}
                  </p>
                  <p className="text-xs text-rose-400 mt-1 tabular-nums">
                    {formatCurrency(Number(l.remaining_principal))} due{" "}
                    {l.due_date}
                  </p>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}

