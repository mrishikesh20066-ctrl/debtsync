"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  getOrCreateIdentityKeyPair,
  deriveSharedKey,
  encryptMessage,
  decryptMessage,
} from "@/lib/crypto/e2ee";
import { Send, Lock, MessageSquare } from "lucide-react";

type Profile = {
  id: string;
  username: string;
  full_name: string;
  public_key: string | null;
};

type ConversationItem = {
  id: string;
  friend: Profile;
};

type MessageRow = {
  id: string;
  conversation_id: string;
  sender_id: string;
  message_type: string;
  ciphertext: string | null;
  iv: string | null;
  reference_id: string | null;
  created_at: string;
  decryptedText?: string;
};

export default function MessagesPage() {
  const supabase = createClient();
  const [me, setMe] = useState<Profile | null>(null);
  const [privateKey, setPrivateKey] = useState<CryptoKey | null>(null);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConv, setActiveConv] = useState<ConversationItem | null>(null);
  const [sharedKey, setSharedKey] = useState<CryptoKey | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [draft, setDraft] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  // 1. Load current user, ensure E2EE keypair, load accepted friends' conversations
  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { publicKeyBase64, privateKey: priv } = await getOrCreateIdentityKeyPair(user.id);
      setPrivateKey(priv);

      // Sync public key to profile if missing
      const { data: myProfile } = await supabase
        .from("profiles")
        .select("id, username, full_name, public_key")
        .eq("id", user.id)
        .single();

      if (myProfile && !myProfile.public_key) {
        await supabase
          .from("profiles")
          .update({ public_key: publicKeyBase64 })
          .eq("id", user.id);
        myProfile.public_key = publicKeyBase64;
      }
      setMe(myProfile);

      // Load accepted friendships + their conversation IDs
      const { data: convRows } = await supabase
        .from("conversations")
        .select(`
          id,
          friendship:friendships!inner(
            requester_id,
            addressee_id,
            status,
            requester:profiles!friendships_requester_id_fkey(id, username, full_name, public_key),
            addressee:profiles!friendships_addressee_id_fkey(id, username, full_name, public_key)
          )
        `);

      const items: ConversationItem[] = [];
      for (const row of (convRows as any[]) || []) {
        const f = row.friendship;
        if (!f || f.status !== "accepted") continue;
        const friend = f.requester_id === user.id ? f.addressee : f.requester;
        if (friend) items.push({ id: row.id, friend });
      }
      setConversations(items);
    }
    init();
  }, []);

  // 2. When selecting a conversation, derive shared AES key, load history, subscribe to Realtime
  useEffect(() => {
    if (!activeConv || !privateKey) return;
    let activeKey: CryptoKey | null = null;
    let cancelled = false;

    async function setupChat() {
      if (activeConv!.friend.public_key) {
        activeKey = await deriveSharedKey(privateKey!, activeConv!.friend.public_key);
        if (!cancelled) setSharedKey(activeKey);
      } else {
        setSharedKey(null);
      }

      const { data } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", activeConv!.id)
        .order("created_at", { ascending: true });

      const decoded: MessageRow[] = [];
      for (const m of (data as MessageRow[]) || []) {
        if (m.ciphertext && m.iv && activeKey) {
          m.decryptedText = await decryptMessage(activeKey, m.ciphertext, m.iv);
        } else {
          m.decryptedText = m.ciphertext ? "[Waiting for peer public key]" : "";
        }
        decoded.push(m);
      }
      if (!cancelled) setMessages(decoded);
    }

    setupChat();

    const channel = supabase
      .channel(`conv-${activeConv.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${activeConv.id}`,
        },
        async (payload) => {
          const msg = payload.new as MessageRow;
          if (msg.ciphertext && msg.iv && activeKey) {
            msg.decryptedText = await decryptMessage(activeKey, msg.ciphertext, msg.iv);
          }
          setMessages((prev) => (prev.some((p) => p.id === msg.id) ? prev : [...prev, msg]));
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [activeConv, privateKey]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || !activeConv || !me || !sharedKey) return;

    const text = draft.trim();
    setDraft("");

    const { ciphertext, iv } = await encryptMessage(sharedKey, text);
    await supabase.from("messages").insert({
      conversation_id: activeConv.id,
      sender_id: me.id,
      message_type: "text",
      ciphertext,
      iv,
    });
  }

  return (
    <div className="h-[calc(100vh-7rem)] md:h-[calc(100vh-4rem)] rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden flex">
      {/* Left Sidebar: Conversations */}
      <div className={`w-full md:w-80 border-r border-zinc-200 dark:border-zinc-800 flex flex-col ${activeConv ? "hidden md:flex" : "flex"}`}>
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <h1 className="font-semibold text-lg">Messages</h1>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            <Lock className="h-3 w-3" /> E2EE
          </span>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
          {conversations.length === 0 ? (
            <p className="p-6 text-sm text-zinc-500 text-center">
              No chats yet. Accept a friend request on the Friends page to start messaging.
            </p>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                onClick={() => setActiveConv(c)}
                className={`w-full text-left p-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors ${
                  activeConv?.id === c.id ? "bg-blue-50/70 dark:bg-blue-950/40" : ""
                }`}
              >
                <p className="font-medium text-sm">{c.friend.full_name}</p>
                <p className="text-xs text-zinc-500">@{c.friend.username}</p>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Right Pane: Active Chat */}
      <div className={`flex-1 flex flex-col ${!activeConv ? "hidden md:flex" : "flex"}`}>
        {!activeConv ? (
          <div className="flex-1 flex flex-col items-center justify-center text-zinc-400 gap-2">
            <MessageSquare className="h-8 w-8" />
            <p className="text-sm">Select a friend to open an encrypted chat</p>
          </div>
        ) : (
          <>
            <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setActiveConv(null)}
                  className="md:hidden text-sm text-blue-600 font-medium"
                >
                  Back
                </button>
                <div>
                  <p className="font-semibold text-sm">{activeConv.friend.full_name}</p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <Lock className="h-3 w-3" />
                    {sharedKey ? "End-to-end encrypted" : "Waiting for friend to sign in once to sync keys"}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-zinc-50 dark:bg-zinc-950/40">
              {messages.map((m) => {
                const mine = m.sender_id === me?.id;
                return (
                  <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                        mine
                          ? "bg-blue-600 text-white rounded-br-sm"
                          : "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 rounded-bl-sm"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{m.decryptedText}</p>
                      <p className={`text-[10px] mt-1 ${mine ? "text-blue-100" : "text-zinc-400"}`}>
                        {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <form onSubmit={handleSend} className="p-3 border-t border-zinc-200 dark:border-zinc-800 flex gap-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={!sharedKey}
                placeholder={sharedKey ? "Type an encrypted message..." : "Waiting for encryption key..."}
                className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!sharedKey || !draft.trim()}
                className="rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2.5"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
