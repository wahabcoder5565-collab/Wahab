import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import ChatsClient from "@/components/ChatsClient";
import type { OlxChat } from "@/lib/types";

async function ChatsLoader({
  searchParams,
}: {
  searchParams: Promise<{ chat?: string }>;
}) {
  await connection();
  const supabase = await createClient();
  const [{ data: authData }, sp] = await Promise.all([
    supabase.auth.getUser(),
    searchParams,
  ]);

  if (!authData.user) {
    redirect("/login?next=/chats");
  }

  const { data: chats } = await supabase
    .from("olx_chats")
    .select(
      `
      *,
      listing:olx_listings(id, title, price, currency, images, status, city),
      buyer:olx_profiles!olx_chats_buyer_id_fkey(id, full_name, avatar_url, is_demo),
      seller:olx_profiles!olx_chats_seller_id_fkey(id, full_name, avatar_url, is_demo, is_verified)
    `
    )
    .or(`buyer_id.eq.${authData.user.id},seller_id.eq.${authData.user.id}`)
    .order("last_message_at", { ascending: false });

  return (
    <ChatsClient
      userId={authData.user.id}
      initialChats={(chats ?? []) as OlxChat[]}
      initialChatId={sp.chat ?? null}
    />
  );
}

export default function ChatsPage({
  searchParams,
}: {
  searchParams: Promise<{ chat?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10">
          <div className="h-[70vh] animate-pulse rounded-3xl bg-white" />
        </div>
      }
    >
      <ChatsLoader searchParams={searchParams} />
    </Suspense>
  );
}
