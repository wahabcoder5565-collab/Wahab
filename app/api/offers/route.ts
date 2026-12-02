import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("olx_offers")
    .select(
      `
      *,
      listing:olx_listings(id, title, price, currency, images),
      buyer:olx_profiles!olx_offers_buyer_id_fkey(id, full_name, city),
      seller:olx_profiles!olx_offers_seller_id_fkey(id, full_name, city)
    `
    )
    .or(`buyer_id.eq.${authData.user.id},seller_id.eq.${authData.user.id}`)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ offers: data ?? [] });
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Please sign in to make an offer." }, { status: 401 });
  }

  const user = authData.user;
  const body = await request.json();
  const listingId = String(body.listingId ?? "");
  const amount = Number(body.amount);
  const message = String(body.message ?? "").trim();

  if (!listingId || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Valid listing and offer amount required." }, { status: 400 });
  }

  const { data: listing } = await supabase
    .from("olx_listings")
    .select("id, seller_id, title, price")
    .eq("id", listingId)
    .single();

  if (!listing) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }
  if (listing.seller_id === user.id) {
    return NextResponse.json({ error: "You cannot make an offer on your own listing." }, { status: 400 });
  }

  await supabase.from("olx_profiles").upsert(
    {
      id: user.id,
      full_name: (user.user_metadata?.full_name as string) || user.email?.split("@")[0] || "Buyer",
    },
    { onConflict: "id", ignoreDuplicates: true }
  );

  const { data: offer, error } = await supabase
    .from("olx_offers")
    .insert({
      listing_id: listingId,
      buyer_id: user.id,
      seller_id: listing.seller_id,
      amount,
      message,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Also ensure a chat thread exists and post the offer as a chat message
  const { data: existingChat } = await supabase
    .from("olx_chats")
    .select("id")
    .eq("listing_id", listingId)
    .eq("buyer_id", user.id)
    .maybeSingle();

  let chatId = existingChat?.id;
  if (!chatId) {
    const { data: newChat } = await supabase
      .from("olx_chats")
      .insert({
        listing_id: listingId,
        buyer_id: user.id,
        seller_id: listing.seller_id,
      })
      .select("id")
      .single();
    chatId = newChat?.id;
  }

  if (chatId) {
    await supabase.from("olx_messages").insert({
      chat_id: chatId,
      sender_id: user.id,
      offer_amount: amount,
      content: message
        ? `Sent an offer of PKR ${amount.toLocaleString()}: "${message}"`
        : `Sent an offer of PKR ${amount.toLocaleString()} for ${listing.title}.`,
    });
  }

  return NextResponse.json({ offer, chatId }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { offerId, status } = await request.json();
  if (!offerId || !["accepted", "rejected", "withdrawn"].includes(status)) {
    return NextResponse.json({ error: "Invalid offer update." }, { status: 400 });
  }

  const { data: offer, error } = await supabase
    .from("olx_offers")
    .update({ status })
    .eq("id", offerId)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (status === "accepted" && offer.seller_id === authData.user.id) {
    await supabase
      .from("olx_listings")
      .update({ status: "reserved" })
      .eq("id", offer.listing_id)
      .eq("seller_id", authData.user.id);
  }

  return NextResponse.json({ offer });
}
