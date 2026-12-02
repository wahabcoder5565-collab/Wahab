import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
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

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ chats: data ?? [] });
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Please sign in to chat with the seller." }, { status: 401 });
  }

  const user = authData.user;
  const { listingId, initialMessage } = await request.json();
  if (!listingId) {
    return NextResponse.json({ error: "listingId is required." }, { status: 400 });
  }

  const { data: listing } = await supabase
    .from("olx_listings")
    .select("id, seller_id, title")
    .eq("id", listingId)
    .single();

  if (!listing) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }
  if (listing.seller_id === user.id) {
    return NextResponse.json({ error: "This is your own listing." }, { status: 400 });
  }

  await supabase.from("olx_profiles").upsert(
    {
      id: user.id,
      full_name: (user.user_metadata?.full_name as string) || user.email?.split("@")[0] || "Buyer",
    },
    { onConflict: "id", ignoreDuplicates: true }
  );

  const { data: existing } = await supabase
    .from("olx_chats")
    .select("id")
    .eq("listing_id", listingId)
    .eq("buyer_id", user.id)
    .maybeSingle();

  let chatId = existing?.id;
  if (!chatId) {
    const { data: created, error } = await supabase
      .from("olx_chats")
      .insert({
        listing_id: listingId,
        buyer_id: user.id,
        seller_id: listing.seller_id,
      })
      .select("id")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    chatId = created.id;
  }

  if (typeof initialMessage === "string" && initialMessage.trim().length > 0 && chatId) {
    await supabase.from("olx_messages").insert({
      chat_id: chatId,
      sender_id: user.id,
      content: initialMessage.trim(),
    });
  }

  return NextResponse.json({ chatId }, { status: 201 });
}
