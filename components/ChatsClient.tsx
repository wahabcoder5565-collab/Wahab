"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Send,
  Sparkles,
  Loader2,
  MessageSquare,
  ExternalLink,
  Bot,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatPrice } from "@/lib/format";
import RelativeTime from "./RelativeTime";
import type { OlxChat, OlxMessage } from "@/lib/types";

export default function ChatsClient({
  userId,
  initialChats,
  initialChatId,
}: {
  userId: string;
  initialChats: OlxChat[];
  initialChatId: string | null;
}) {
  const supabase = createClient();
  const [chats, setChats] = useState<OlxChat[]>(initialChats);
  const [activeId, setActiveId] = useState<string | null>(
    initialChatId || initialChats[0]?.id || null
  );
  const [messages, setMessages] = useState<OlxMessage[]>([]);
  const [loadedChatId, setLoadedChatId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [aiDrafting, setAiDrafting] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadingMsgs = Boolean(activeId && loadedChatId !== activeId);
  const activeChat = chats.find((c) => c.id === activeId) ?? null;

  useEffect(() => {
    if (!activeId) return;
    let cancelled = false;
    fetch(`/api/chats/${activeId}/messages`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && Array.isArray(d.messages)) setMessages(d.messages);
      })
      .finally(() => {
        if (!cancelled) setLoadedChatId(activeId);
      });

    // Subscribe to Supabase Realtime for live incoming messages
    const channel = supabase
      .channel(`olx-chat-${activeId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "olx_messages",
          filter: `chat_id=eq.${activeId}`,
        },
        (payload) => {
          const incoming = payload.new as OlxMessage;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
          );
          setChats((prev) =>
            prev.map((c) =>
              c.id === activeId
                ? {
                    ...c,
                    last_message: incoming.content,
                    last_message_at: incoming.created_at,
                  }
                : c
            )
          );
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [activeId, supabase]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!activeId || !text.trim() || sending) return;
    const content = text.trim();
    setText("");
    setSending(true);
    try {
      const res = await fetch(`/api/chats/${activeId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const data = await res.json();
      if (res.ok && data.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
        );
        // Fetch any AI demo-seller auto-reply
        setTimeout(async () => {
          const refresh = await fetch(`/api/chats/${activeId}/messages`);
          const rJson = await refresh.json();
          if (Array.isArray(rJson.messages)) setMessages(rJson.messages);
        }, 450);
      }
    } finally {
      setSending(false);
    }
  }

  async function handleAiDraft() {
    if (!activeChat) return;
    setAiDrafting(true);
    try {
      const role = activeChat.seller_id === userId ? "seller" : "buyer";
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "negotiate_reply",
          role,
          listingTitle: activeChat.listing?.title ?? "Item",
          listingPrice: activeChat.listing?.price ?? 0,
          history: messages.slice(-6).map((m) => ({
            sender: m.sender_id === userId ? "me" : "other",
            content: m.content,
          })),
        }),
      });
      const json = await res.json();
      if (json.ok && json.data?.reply) {
        setText(json.data.reply);
      }
    } finally {
      setAiDrafting(false);
    }
  }

  if (chats.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-[#dfe5e6] bg-white p-12 shadow-xs">
          <MessageSquare className="mx-auto h-12 w-12 text-[#00a49f]" />
          <h1 className="mt-4 text-2xl font-black text-[#002f34]">No Conversations Yet</h1>
          <p className="mt-2 text-sm text-[#5c7073]">
            Browse listings and click &ldquo;Chat with Seller&rdquo; or &ldquo;Make an Offer&rdquo; to start negotiating in real time.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center rounded-2xl bg-[#002f34] px-5 py-3 text-sm font-bold text-white"
          >
            Explore Marketplace
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <h1 className="mb-4 text-2xl font-black tracking-tight text-[#002f34]">
        Live Negotiation Inbox
      </h1>

      <div className="grid h-[74vh] min-h-[540px] overflow-hidden rounded-3xl border border-[#dfe5e6] bg-white shadow-sm md:grid-cols-12">
        {/* Thread List */}
        <aside className="overflow-y-auto border-r border-[#dfe5e6] md:col-span-4">
          {chats.map((chat) => {
            const isSelected = chat.id === activeId;
            const other =
              chat.buyer_id === userId ? chat.seller : chat.buyer;
            const thumb =
              chat.listing?.images?.[0] ||
              "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=300&auto=format&fit=crop&q=80";

            return (
              <button
                key={chat.id}
                type="button"
                onClick={() => setActiveId(chat.id)}
                className={`flex w-full items-center gap-3 border-b border-[#eef2f2] p-3.5 text-left transition ${
                  isSelected ? "bg-[#e6f7f6]/70" : "hover:bg-[#f8fafa]"
                }`}
              >
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#eef2f2]">
                  <Image src={thumb} alt="" fill className="object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-extrabold text-[#002f34]">
                      {other?.full_name || "Marketplace User"}
                    </p>
                    <span className="shrink-0 text-[10px] text-[#5c7073]">
                      <RelativeTime iso={chat.last_message_at} />
                    </span>
                  </div>
                  <p className="truncate text-xs font-semibold text-[#007a76]">
                    {chat.listing?.title}
                  </p>
                  <p className="truncate text-xs text-[#5c7073]">
                    {chat.last_message || "Start chatting..."}
                  </p>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Conversation Pane */}
        <section className="flex flex-col md:col-span-8">
          {activeChat && (
            <>
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[#dfe5e6] bg-[#f8fafa] px-5 py-3">
                <div>
                  <p className="text-sm font-extrabold text-[#002f34]">
                    {activeChat.listing?.title}
                  </p>
                  <p className="text-xs font-bold text-[#007a76]">
                    {activeChat.listing
                      ? formatPrice(activeChat.listing.price, activeChat.listing.currency)
                      : ""}
                  </p>
                </div>
                {activeChat.listing && (
                  <Link
                    href={`/listings/${activeChat.listing.id}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#cfd8da] bg-white px-3 py-1.5 text-xs font-bold text-[#002f34] hover:bg-[#f0f4f4]"
                  >
                    View Ad <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>

              {/* Messages */}
              <div className="flex-1 space-y-3 overflow-y-auto bg-[#f5f7f7] p-4">
                {loadingMsgs ? (
                  <div className="flex h-full items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-[#00a49f]" />
                  </div>
                ) : messages.length === 0 ? (
                  <p className="py-12 text-center text-xs text-[#5c7073]">
                    No messages yet. Say hello or click AI Draft Reply below!
                  </p>
                ) : (
                  messages.map((msg) => {
                    const mine = msg.sender_id === userId;
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${mine ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                            mine
                              ? "bg-[#002f34] text-white"
                              : "border border-[#dfe5e6] bg-white text-[#002f34]"
                          }`}
                        >
                          {msg.is_ai_generated && (
                            <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-[#e6f7f6] px-2 py-0.5 text-[10px] font-bold text-[#007a76]">
                              <Bot className="h-3 w-3" /> AI Seller Reply
                            </span>
                          )}
                          {msg.offer_amount && (
                            <p className="mb-1 text-xs font-extrabold text-[#ffce32]">
                              Offer: {formatPrice(msg.offer_amount)}
                            </p>
                          )}
                          <p className="leading-relaxed">{msg.content}</p>
                          <p
                            className={`mt-1 text-[10px] ${
                              mine ? "text-white/65" : "text-[#5c7073]"
                            }`}
                          >
                            <RelativeTime iso={msg.created_at} />
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={sendMessage}
                className="flex flex-wrap items-center gap-2 border-t border-[#dfe5e6] bg-white p-3"
              >
                <button
                  type="button"
                  onClick={handleAiDraft}
                  disabled={aiDrafting}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#00a49f]/40 bg-[#e6f7f6] px-3 py-2 text-xs font-extrabold text-[#007a76] hover:bg-[#d5f2f0]"
                >
                  {aiDrafting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  AI Draft
                </button>

                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Write a message or counter-offer..."
                  className="flex-1 rounded-xl border border-[#cfd8da] bg-[#f8fafa] px-3.5 py-2 text-sm focus:border-[#00a49f] focus:bg-white focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={sending || !text.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#002f34] px-4 py-2 text-sm font-bold text-white hover:bg-[#00444b] disabled:opacity-50"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4 text-[#23e5db]" />
                  )}
                  Send
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
