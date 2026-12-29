"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Search, UserPlus, Check, X, Copy, Link2, MessageSquare } from "lucide-react";
import Link from "next/link";

type Profile = {
  id: string;
  username: string;
  full_name: string;
  email: string | null;
  phone: string | null;
};

type Friendship = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted" | "blocked";
  requester?: Profile;
  addressee?: Profile;
};

export default function FriendsPage() {
  const supabase = createClient();
  const [me, setMe] = useState<Profile | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Profile[]>([]);
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [copied, setCopied] = useState(false);

  async function loadData() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, username, full_name, email, phone")
      .eq("id", user.id)
      .single();
    setMe(profile);

    const { data: rows } = await supabase
      .from("friendships")
      .select(`
        id, requester_id, addressee_id, status,
        requester:profiles!friendships_requester_id_fkey(id, username, full_name, email, phone),
        addressee:profiles!friendships_addressee_id_fkey(id, username, full_name, email, phone)
      `)
      .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

    setFriendships((rows as unknown as Friendship[]) || []);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim() || !me) return;
    const q = query.trim().toLowerCase();

    const { data } = await supabase
      .from("profiles")
      .select("id, username, full_name, email, phone")
      .neq("id", me.id)
      .or(`username.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`)
      .limit(10);

    setResults(data || []);
  }

  async function sendRequest(targetId: string) {
    if (!me) return;
    await supabase.from("friendships").insert({
      requester_id: me.id,
      addressee_id: targetId,
      status: "pending",
    });
    setResults((prev) => prev.filter((r) => r.id !== targetId));
    loadData();
  }

  async function updateStatus(friendshipId: string, status: "accepted" | "blocked") {
    await supabase.from("friendships").update({ status }).eq("id", friendshipId);

    if (status === "accepted") {
      await supabase.from("conversations").insert({ friendship_id: friendshipId });
    }
    loadData();
  }

  function copyInviteLink() {
    if (!me) return;
    const link = `${window.location.origin}/invite/${me.username}`;
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const incoming = friendships.filter((f) => f.status === "pending" && f.addressee_id === me?.id);
  const accepted = friendships.filter((f) => f.status === "accepted");

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Friends & Connections</h1>
          <p className="text-sm text-zinc-500">Connect via username, email, phone, or invite link.</p>
        </div>

        {me && (
          <button
            onClick={copyInviteLink}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Link2 className="h-4 w-4 text-blue-600" />
            {copied ? "Copied!" : `Copy invite link (@${me.username})`}
            <Copy className="h-3.5 w-3.5 text-zinc-400" />
          </button>
        )}
      </div>

      {/* Search Bar */}
      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by username, email, or phone..."
            className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-10 pr-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 text-sm font-medium"
        >
          Search
        </button>
      </form>

      {/* Search Results */}
      {results.length > 0 && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
          <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide">Search Results</h2>
          {results.map((u) => (
            <div key={u.id} className="flex items-center justify-between py-2 border-t border-zinc-100 dark:border-zinc-800 first:border-t-0">
              <div>
                <p className="font-medium text-sm">{u.full_name}</p>
                <p className="text-xs text-zinc-500">@{u.username}</p>
              </div>
              <button
                onClick={() => sendRequest(u.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 text-xs font-medium"
              >
                <UserPlus className="h-3.5 w-3.5" /> Add Friend
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Incoming Requests */}
      {incoming.length > 0 && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
          <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide">Pending Requests</h2>
          {incoming.map((f) => (
            <div key={f.id} className="flex items-center justify-between py-2 border-t border-zinc-100 dark:border-zinc-800 first:border-t-0">
              <div>
                <p className="font-medium text-sm">{f.requester?.full_name}</p>
                <p className="text-xs text-zinc-500">@{f.requester?.username}</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => updateStatus(f.id, "accepted")}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-medium"
                >
                  <Check className="h-3.5 w-3.5" /> Accept
                </button>
                <button
                  onClick={() => updateStatus(f.id, "blocked")}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-medium"
                >
                  <X className="h-3.5 w-3.5" /> Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Accepted Friends */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
        <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wide">
          Connected Friends ({accepted.length})
        </h2>
        {accepted.length === 0 ? (
          <p className="text-sm text-zinc-500 py-4 text-center">No friends connected yet. Search above or share your invite link.</p>
        ) : (
          accepted.map((f) => {
            const friend = f.requester_id === me?.id ? f.addressee : f.requester;
            return (
              <div key={f.id} className="flex items-center justify-between py-2.5 border-t border-zinc-100 dark:border-zinc-800 first:border-t-0">
                <div>
                  <p className="font-medium text-sm">{friend?.full_name}</p>
                  <p className="text-xs text-zinc-500">@{friend?.username}</p>
                </div>
                <Link
                  href="/messages"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 px-3 py-1.5 text-xs font-medium"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Open Chat
                </Link>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
