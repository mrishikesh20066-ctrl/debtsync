"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/utils";
import { Send } from "lucide-react";

type BorrowedLoan = {
  id: string;
  lender_id: string;
  principal_amount: number;
  remaining_principal: number;
  reason: string;
  due_date: string;
  status: string;
  lender?: { full_name: string; username: string };
};

export default function BorrowingPage() {
  const supabase = createClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [loans, setLoans] = useState<BorrowedLoan[]>([]);
  const [payingLoan, setPayingLoan] = useState<BorrowedLoan | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("UPI");
  const [txRef, setTxRef] = useState("");
  const [saving, setSaving] = useState(false);

  async function loadData() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const { data } = await supabase
      .from("loans")
      .select(`
        id, lender_id, principal_amount, remaining_principal, reason, due_date, status,
        lender:profiles!loans_lender_id_fkey(full_name, username)
      `)
      .eq("borrower_id", user.id)
      .order("created_at", { ascending: false });

    setLoans((data as unknown as BorrowedLoan[]) || []);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !payingLoan) return;
    setSaving(true);

    const payAmount = Number(amount);
    const { data: payment, error } = await supabase
      .from("payments")
      .insert({
        loan_id: payingLoan.id,
        payer_id: userId,
        receiver_id: payingLoan.lender_id,
        amount: payAmount,
        payment_method: method,
        transaction_ref: txRef.trim() || null,
        status: "pending",
      })
      .select()
      .single();

    if (!error && payment) {
      await supabase.from("approval_requests").insert({
        loan_id: payingLoan.id,
        requested_by: userId,
        approver_id: payingLoan.lender_id,
        request_type: "payment_confirmation",
        proposed_changes: {
          payment_id: payment.id,
          amount: payAmount,
          method,
          transaction_ref: txRef.trim() || null,
        },
        reason: `Repayment of ${formatCurrency(payAmount)} via ${method}`,
      });

      await supabase.from("notifications").insert({
        user_id: payingLoan.lender_id,
        title: "Payment Confirmation Needed",
        body: `Confirm repayment of ${formatCurrency(payAmount)} for "${payingLoan.reason}".`,
        notification_type: "payment_confirmation",
        reference_id: payingLoan.id,
      });
    }

    setSaving(false);
    setPayingLoan(null);
    setAmount("");
    setTxRef("");
    loadData();
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">My Borrowing (Money I Received)</h1>
        <p className="text-sm text-zinc-500">Track active debts and record partial or full repayments.</p>
      </div>

      {payingLoan && (
        <form onSubmit={handleRecordPayment} className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 space-y-4">
          <h2 className="font-semibold text-sm">Record Payment for &quot;{payingLoan.reason}&quot;</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input type="number" required min="1" max={payingLoan.remaining_principal} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (INR)" className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm" />
            <select value={method} onChange={(e) => setMethod(e.target.value)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm">
              <option value="UPI">UPI</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Cash">Cash</option>
              <option value="Other">Other</option>
            </select>
            <input type="text" value={txRef} onChange={(e) => setTxRef(e.target.value)} placeholder="UTR / Reference ID (optional)" className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPayingLoan(null)} className="rounded-xl border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-medium disabled:opacity-50">
              <Send className="h-3.5 w-3.5" /> {saving ? "Submitting..." : "Submit for Confirmation"}
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-4">
        {loans.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center text-sm text-zinc-500">
            You have no borrowed loans.
          </div>
        ) : (
          loans.map((loan) => (
            <div key={loan.id} className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-semibold">{loan.reason}</p>
                <p className="text-xs text-zinc-500">
                  Lender: {loan.lender?.full_name} (@{loan.lender?.username}) • Due {loan.due_date}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="font-semibold text-lg">{formatCurrency(Number(loan.remaining_principal))}</p>
                  <p className="text-[11px] text-zinc-500">of {formatCurrency(Number(loan.principal_amount))} remaining</p>
                </div>
                {(loan.status === "active" || loan.status === "partially_paid") && (
                  <button
                    onClick={() => { setPayingLoan(loan); setAmount(String(loan.remaining_principal)); }}
                    className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 text-xs font-medium"
                  >
                    Record Payment
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
