"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/utils";
import { calculateInterest, InterestType, CalculationMethod } from "@/lib/finance/interest-engine";
import { Plus, Calculator } from "lucide-react";

type Friend = { id: string; full_name: string; username: string };
type LoanRow = {
  id: string;
  principal_amount: number;
  remaining_principal: number;
  currency: string;
  reason: string;
  start_date: string;
  due_date: string;
  status: string;
  borrower?: Friend;
};

export default function LendingPage() {
  const supabase = createClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [loans, setLoans] = useState<LoanRow[]>([]);
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [friendId, setFriendId] = useState("");
  const [amount, setAmount] = useState("15000");
  const [reason, setReason] = useState("");
  const [startDate, setStartDate] = useState("");
  const [months, setMonths] = useState("3");
  const [interestType, setInterestType] = useState<InterestType>("percent_monthly");
  const [method, setMethod] = useState<CalculationMethod>("simple");
  const [rate, setRate] = useState("2");
  const [fixedAmount, setFixedAmount] = useState("0");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const preview = useMemo(
    () =>
      calculateInterest({
        principal: Number(amount) || 0,
        interestType,
        method,
        rate: Number(rate) || 0,
        fixedMonthlyAmount: Number(fixedAmount) || 0,
        months: Number(months) || 1,
      }),
    [amount, interestType, method, rate, fixedAmount, months]
  );

  async function loadData() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const { data: fRows } = await supabase
      .from("friendships")
      .select(`
        requester_id, addressee_id,
        requester:profiles!friendships_requester_id_fkey(id, full_name, username),
        addressee:profiles!friendships_addressee_id_fkey(id, full_name, username)
      `)
      .eq("status", "accepted")
      .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

    const list: Friend[] = [];
    for (const r of (fRows as any[]) || []) {
      const f = r.requester_id === user.id ? r.addressee : r.requester;
      if (f) list.push(f);
    }
    setFriends(list);

    const { data: loanRows } = await supabase
      .from("loans")
      .select(`
        id, principal_amount, remaining_principal, currency, reason, start_date, due_date, status,
        borrower:profiles!loans_borrower_id_fkey(id, full_name, username)
      `)
      .eq("lender_id", user.id)
      .order("created_at", { ascending: false });

    setLoans((loanRows as unknown as LoanRow[]) || []);
  }

  useEffect(() => {
    setStartDate(new Date().toISOString().slice(0, 10));
    loadData();
  }, []);

  async function handleCreateLoan(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !friendId) return;
    setSaving(true);
    setMsg(null);

    const due = new Date(startDate);
    due.setMonth(due.getMonth() + (Number(months) || 1));
    const dueDate = due.toISOString().slice(0, 10);

    const { data: loan, error } = await supabase
      .from("loans")
      .insert({
        lender_id: userId,
        borrower_id: friendId,
        principal_amount: Number(amount),
        remaining_principal: Number(amount),
        currency: "INR",
        reason: reason.trim() || "Personal loan",
        start_date: startDate,
        due_date: dueDate,
        status: "pending_approval",
        created_by: userId,
      })
      .select()
      .single();

    if (error || !loan) {
      setSaving(false);
      setMsg(error?.message || "Failed to create loan.");
      return;
    }

    await supabase.from("loan_participants").insert([
      { loan_id: loan.id, user_id: userId, role: "lender" },
      { loan_id: loan.id, user_id: friendId, role: "borrower" },
    ]);

    await supabase.from("interest_settings").insert({
      loan_id: loan.id,
      interest_type: interestType,
      calculation_method: method,
      rate: Number(rate) || 0,
      fixed_amount: Number(fixedAmount) || 0,
    });

    await supabase.from("approval_requests").insert({
      loan_id: loan.id,
      requested_by: userId,
      approver_id: friendId,
      request_type: "new_loan",
      proposed_changes: {
        principal_amount: Number(amount),
        interest_type: interestType,
        rate: Number(rate) || 0,
        due_date: dueDate,
      },
      reason: reason.trim() || "New loan agreement",
    });

    await supabase.from("notifications").insert({
      user_id: friendId,
      title: "New Loan Request",
      body: `You received a loan request of ${formatCurrency(Number(amount))}. Review and approve.`,
      notification_type: "loan_request",
      reference_id: loan.id,
    });

    setSaving(false);
    setShowForm(false);
    setReason("");
    loadData();
  }

  const totalLent = loans.reduce((acc, l) => acc + Number(l.principal_amount), 0);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">My Lending (Money I Gave)</h1>
          <p className="text-sm text-zinc-500">Total recorded: {formatCurrency(totalLent)}</p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 text-sm font-medium"
        >
          <Plus className="h-4 w-4" /> Record Loan
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreateLoan} className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4">
          {msg && <p className="text-sm text-red-500">{msg}</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Select Friend</label>
              <select
                required
                value={friendId}
                onChange={(e) => setFriendId(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm"
              >
                <option value="">Choose a friend...</option>
                {friends.map((f) => (
                  <option key={f.id} value={f.id}>{f.full_name} (@{f.username})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Principal Amount (INR)</label>
              <input type="number" required min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Reason</label>
              <input type="text" required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Personal loan" className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Start Date</label>
              <input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Duration (Months)</label>
              <input type="number" required min="1" max="120" value={months} onChange={(e) => setMonths(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Interest Type</label>
              <select value={interestType} onChange={(e) => setInterestType(e.target.value as InterestType)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm">
                <option value="none">No interest (0%)</option>
                <option value="percent_monthly">% Monthly</option>
                <option value="percent_annual">% Annual</option>
                <option value="fixed_monthly">Fixed Monthly (₹)</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            {interestType === "fixed_monthly" ? (
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1">Fixed Monthly Amount (₹)</label>
                <input type="number" min="0" value={fixedAmount} onChange={(e) => setFixedAmount(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm" />
              </div>
            ) : interestType !== "none" ? (
              <>
                <div>
                  <label className="block text-xs font-medium text-zinc-500 mb-1">Rate (%)</label>
                  <input type="number" step="0.01" min="0" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-500 mb-1">Calculation</label>
                  <select value={method} onChange={(e) => setMethod(e.target.value as CalculationMethod)} className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm">
                    <option value="simple">Simple Interest</option>
                    <option value="compound">Compound Interest</option>
                  </select>
                </div>
              </>
            ) : null}
          </div>

          {/* Live Interest Preview */}
          <div className="rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300 text-sm font-medium">
              <Calculator className="h-4 w-4" />
              <span>Estimated Interest: {formatCurrency(preview.totalInterest)}</span>
            </div>
            <div className="text-sm font-semibold text-blue-900 dark:text-blue-100">
              Total Payable: {formatCurrency(preview.totalPayable)}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-5 py-2 text-sm font-medium">
              {saving ? "Sending..." : "Send for Approval"}
            </button>
          </div>
        </form>
      )}

      {/* Loan List */}
      <div className="grid gap-4">
        {loans.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center text-sm text-zinc-500">
            No lending records yet. Click &quot;Record Loan&quot; to send a request.
          </div>
        ) : (
          loans.map((loan) => (
            <div key={loan.id} className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-semibold">{loan.reason}</p>
                <p className="text-xs text-zinc-500">
                  Borrower: {loan.borrower?.full_name} (@{loan.borrower?.username}) • Due {loan.due_date}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-lg">{formatCurrency(Number(loan.principal_amount))}</p>
                <span className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium bg-zinc-100 dark:bg-zinc-800">
                  {loan.status.replace("_", " ")}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

