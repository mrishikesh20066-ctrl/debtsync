"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency } from "@/lib/utils";
import { Check, X, ShieldCheck } from "lucide-react";

type ApprovalRow = {
  id: string;
  loan_id: string;
  requested_by: string;
  approver_id: string;
  request_type: "new_loan" | "modify_loan" | "payment_confirmation";
  proposed_changes: Record<string, any>;
  reason: string | null;
  status: "pending" | "accepted" | "rejected";
  created_at: string;
  requester?: { full_name: string; username: string };
};

export default function ApprovalsPage() {
  const supabase = createClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [requests, setRequests] = useState<ApprovalRow[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function loadApprovals() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const { data } = await supabase
      .from("approval_requests")
      .select(`
        *,
        requester:profiles!approval_requests_requested_by_fkey(full_name, username)
      `)
      .or(`approver_id.eq.${user.id},requested_by.eq.${user.id}`)
      .order("created_at", { ascending: false });

    setRequests((data as unknown as ApprovalRow[]) || []);
  }

  useEffect(() => {
    loadApprovals();
  }, []);

  async function handleDecision(req: ApprovalRow, decision: "accepted" | "rejected") {
    if (!userId) return;
    setBusyId(req.id);

    // 1. Update approval request status
    await supabase
      .from("approval_requests")
      .update({ status: decision, resolved_at: new Date().toISOString() })
      .eq("id", req.id);

    // 2. Apply state change based on request type
    if (req.request_type === "new_loan") {
      await supabase
        .from("loans")
        .update({ status: decision === "accepted" ? "active" : "rejected" })
        .eq("id", req.loan_id);
    } else if (req.request_type === "modify_loan" && decision === "accepted") {
      const updates: Record<string, any> = {};
      if (req.proposed_changes.due_date) updates.due_date = req.proposed_changes.due_date;
      if (req.proposed_changes.principal_amount) {
        updates.principal_amount = Number(req.proposed_changes.principal_amount);
        updates.remaining_principal = Number(req.proposed_changes.principal_amount);
      }
      if (Object.keys(updates).length > 0) {
        await supabase.from("loans").update(updates).eq("id", req.loan_id);
      }
      if (req.proposed_changes.rate !== undefined) {
        await supabase
          .from("interest_settings")
          .update({ rate: Number(req.proposed_changes.rate) })
          .eq("loan_id", req.loan_id);
      }
    } else if (req.request_type === "payment_confirmation") {
      const paymentId = req.proposed_changes.payment_id;
      const paidAmount = Number(req.proposed_changes.amount || 0);

      if (paymentId) {
        await supabase
          .from("payments")
          .update({
            status: decision === "accepted" ? "confirmed" : "rejected",
            confirmed_at: new Date().toISOString(),
          })
          .eq("id", paymentId);
      }

      if (decision === "accepted" && paidAmount > 0) {
        const { data: loan } = await supabase
          .from("loans")
          .select("remaining_principal")
          .eq("id", req.loan_id)
          .single();

        if (loan) {
          const nextRemaining = Math.max(0, Number(loan.remaining_principal) - paidAmount);
          await supabase
            .from("loans")
            .update({
              remaining_principal: nextRemaining,
              status: nextRemaining === 0 ? "settled" : "partially_paid",
            })
            .eq("id", req.loan_id);
        }
      }
    }

    // 3. Record immutable audit trail
    await supabase.from("transaction_history").insert({
      loan_id: req.loan_id,
      actor_id: userId,
      action: `${req.request_type.toUpperCase()}_${decision.toUpperCase()}`,
      new_state: req.proposed_changes,
    });

    // 4. Notify requester
    await supabase.from("notifications").insert({
      user_id: req.requested_by,
      title: `Request ${decision === "accepted" ? "Approved" : "Rejected"}`,
      body: `Your ${req.request_type.replace("_", " ")} request was ${decision}.`,
      notification_type: "approval_update",
      reference_id: req.loan_id,
    });

    setBusyId(null);
    loadApprovals();
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-blue-600" />
          Mutual Approvals
        </h1>
        <p className="text-sm text-zinc-500">
          Every loan, modification, and repayment requires mutual confirmation before updating balances.
        </p>
      </div>

      {requests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center text-sm text-zinc-500">
          No approval requests yet.
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((r) => {
            const canDecide = r.status === "pending" && r.approver_id === userId;
            return (
              <div
                key={r.id}
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-block rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide">
                      {r.request_type.replace("_", " ")}
                    </span>
                    <p className="font-medium mt-2">{r.reason || "Proposed update"}</p>
                    <p className="text-xs text-zinc-500">
                      From {r.requester?.full_name} (@{r.requester?.username}) •{" "}
                      {new Date(r.created_at).toLocaleString()}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      r.status === "accepted"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                        : r.status === "rejected"
                        ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                        : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                    }`}
                  >
                    {r.status}
                  </span>
                </div>

                <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950 p-3 text-xs text-zinc-600 dark:text-zinc-300 flex flex-wrap gap-4">
                  {r.proposed_changes.principal_amount !== undefined && (
                    <span>Amount: <strong>{formatCurrency(Number(r.proposed_changes.principal_amount))}</strong></span>
                  )}
                  {r.proposed_changes.amount !== undefined && (
                    <span>Payment: <strong>{formatCurrency(Number(r.proposed_changes.amount))}</strong></span>
                  )}
                  {r.proposed_changes.rate !== undefined && (
                    <span>Rate: <strong>{r.proposed_changes.rate}%</strong></span>
                  )}
                  {r.proposed_changes.due_date && (
                    <span>Due: <strong>{r.proposed_changes.due_date}</strong></span>
                  )}
                </div>

                {canDecide && (
                  <div className="flex gap-2 pt-1">
                    <button
                      disabled={busyId === r.id}
                      onClick={() => handleDecision(r, "accepted")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-medium disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" /> Accept
                    </button>
                    <button
                      disabled={busyId === r.id}
                      onClick={() => handleDecision(r, "rejected")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700 px-4 py-2 text-xs font-medium disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
