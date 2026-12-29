"use client";

import { Suspense,  useEffect, useState  } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { UserPlus } from "lucide-react";

function InviteContent() {
  const { username } = useParams<{ username: string }>();
  const router = useRouter();
  const supabase = createClient();
  const [target, setTarget] = useState<{ id: string; full_name: string; username: string } | null>(null);
  const [status, setStatus] = useState<string>("loading");

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, username")
        .eq("username", username.toLowerCase())
        .single();

      if (!data) {
        setStatus("not_found");
        return;
      }
      setTarget(data);
      setStatus("ready");
    }
    load();
  }, [username]);

  async function handleConnect() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push(`/login?next=/invite/${username}`);
      return;
    }
    if (!target || target.id === user.id) {
      setStatus("self");
      return;
    }
    const { error } = await supabase.from("friendships").insert({
      requester_id: user.id,
      addressee_id: target.id,
      status: "pending",
    });
    if (error) {
      setStatus("exists");
      return;
    }
    setStatus("sent");
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 p-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center space-y-4">
        {status === "loading" && <p className="text-sm text-zinc-500">Loading invite...</p>}
        {status === "not_found" && <p className="text-sm text-red-500">User @{username} not found.</p>}
        {status === "ready" && target && (
          <>
            <div className="mx-auto h-12 w-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg">
              {target.full_name.charAt(0).toUpperCase()}
            </div>
            <h1 className="text-xl font-semibold">Connect with {target.full_name}</h1>
            <p className="text-sm text-zinc-500">@{target.username} invited you to DebtSync.</p>
            <button
              onClick={handleConnect}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white py-2.5 text-sm font-medium"
            >
              <UserPlus className="h-4 w-4" /> Send Friend Request
            </button>
          </>
        )}
        {status === "sent" && (
          <p className="text-sm text-emerald-600 font-medium">Friend request sent! Redirecting...</p>
        )}
        {status === "exists" && (
          <p className="text-sm text-zinc-500">You already have a connection or pending request with this user.</p>
        )}
        {status === "self" && (
          <p className="text-sm text-zinc-500">That&apos;s your own invite link! Share it with a friend.</p>
        )}
      </div>
    </div>
  );
}

export default function InvitePage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-zinc-500">Loading invite...</div>}>
      <InviteContent />
    </Suspense>
  );
}
