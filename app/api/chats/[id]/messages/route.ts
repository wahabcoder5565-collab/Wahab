import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("olx_messages")
    .select("*")
    .eq("chat_id", id)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ messages: data ?? [] });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: chatId } = await context.params;
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const content = String(body.content ?? "").trim();
  const offerAmount = body.offerAmount ? Number(body.offerAmount) : null;

  if (!content) {
    return NextResponse.json({ error: "Message cannot be empty." }, { status: 400 });
  }

  const { data: message, error } = await supabase
    .from("olx_messages")
    .insert({
      chat_id: chatId,
      sender_id: authData.user.id,
      content,
      offer_amount: offerAmount && offerAmount > 0 ? offerAmount : null,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // If seller is a demo account, generate an instant AI Seller Reply so solo testing works live
  const { data: chat } = await supabase
    .from("olx_chats")
    .select(
      `
      id, buyer_id, seller_id,
      listing:olx_listings(title, price, city, is_negotiable),
      seller:olx_profiles!olx_chats_seller_id_fkey(id, full_name, is_demo)
    `
    )
    .eq("id", chatId)
    .single();

  const sellerProfile = Array.isArray(chat?.seller) ? chat.seller[0] : chat?.seller;
  const listingInfo = Array.isArray(chat?.listing) ? chat.listing[0] : chat?.listing;

  if (chat && sellerProfile?.is_demo && chat.buyer_id === authData.user.id && listingInfo) {
    let replyText = `Hi! Yes, "${listingInfo.title}" is available in ${listingInfo.city}. ${
      listingInfo.is_negotiable
        ? `Asking PKR ${Number(listingInfo.price).toLocaleString()}, slightly negotiable on spot.`
        : `Price is fixed at PKR ${Number(listingInfo.price).toLocaleString()}.`
    } When would you like to inspect it?`;

    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiKey) {
      try {
        const prompt = `You are ${sellerProfile.full_name}, a polite verified OLX seller in ${listingInfo.city}.
You are selling "${listingInfo.title}" for PKR ${listingInfo.price} (negotiable: ${listingInfo.is_negotiable}).
The buyer just messaged: "${content}".
Reply naturally in 1-2 short friendly sentences. Do not invent fake phone numbers. Return JSON: {"reply": string}`;
        const gRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: "application/json", temperature: 0.45 },
            }),
          }
        );
        if (gRes.ok) {
          const gJson = await gRes.json();
          const parsed = JSON.parse(gJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}");
          if (typeof parsed.reply === "string" && parsed.reply.trim()) {
            replyText = parsed.reply.trim();
          }
        }
      } catch {
        // Fallback to friendly deterministic seller reply
      }
    }

    await supabase.rpc("olx_post_demo_seller_reply", {
      p_chat_id: chatId,
      p_content: replyText,
    });
  }

  return NextResponse.json({ message }, { status: 201 });
}
