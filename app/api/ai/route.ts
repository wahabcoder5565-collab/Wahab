import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  fallbackGenerateListing,
  fallbackPriceCheck,
  fallbackSmartSearch,
} from "@/lib/ai-fallback";

const GEMINI_MODEL = "gemini-2.5-flash";

async function runGemini(
  apiKey: string,
  prompt: string,
  imageBase64?: string,
  imageMimeType?: string
) {
  const parts: Array<Record<string, unknown>> = [{ text: prompt }];
  if (imageBase64 && imageMimeType) {
    parts.push({ inline_data: { mime_type: imageMimeType, data: imageBase64 } });
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.35,
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
  return JSON.parse(raw);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const action = String(body?.action ?? "");
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const supabase = await createClient();

  if (geminiKey) {
    try {
      let prompt = "";
      if (action === "generate_listing") {
        prompt = `You are an expert OLX classifieds AI assistant (default currency PKR).
User notes: ${JSON.stringify(body.notes ?? "")}
Optional title: ${JSON.stringify(body.title ?? "")}
City: ${JSON.stringify(body.city ?? "Karachi")}
If an image is attached, inspect the product, brand, model, condition, and flaws carefully.
Return strict JSON:
{
  "title": string (<= 85 chars),
  "description": string (3-5 honest sentences with key specs),
  "categorySlug": "mobiles" | "vehicles" | "electronics" | "property" | "bikes" | "furniture" | "fashion" | "services",
  "condition": "new" | "like_new" | "good" | "fair" | "for_parts",
  "priceMin": number,
  "priceMax": number,
  "recommendedPrice": number,
  "tags": string[],
  "attributes": object,
  "aiSummary": string
}`;
      } else if (action === "price_check") {
        prompt = `You are an OLX market valuation AI. Evaluate this listing in PKR:
Title: ${JSON.stringify(body.title)}
Category: ${JSON.stringify(body.category)}
Condition: ${JSON.stringify(body.condition)}
City: ${JSON.stringify(body.city)}
Asking Price: ${Number(body.price || 0)} PKR
Specs: ${JSON.stringify(body.attributes ?? {})}
Return strict JSON:
{
  "priceMin": number,
  "priceMax": number,
  "verdict": "great_deal" | "fair_price" | "above_market",
  "fairnessScore": number,
  "suggestedOffer": number,
  "reasoning": string,
  "buyerTips": string[]
}`;
      } else if (action === "smart_search") {
        prompt = `Parse this marketplace buyer query into structured OLX filters: ${JSON.stringify(body.query ?? "")}.
Return strict JSON:
{
  "query": string,
  "categorySlug": "" | "mobiles" | "vehicles" | "electronics" | "property" | "bikes" | "furniture" | "fashion" | "services",
  "city": string,
  "condition": "" | "new" | "like_new" | "good" | "fair" | "for_parts",
  "minPrice": number | null,
  "maxPrice": number | null,
  "reasoning": string
}`;
      } else if (action === "negotiate_reply") {
        prompt = `You are a polite ${body.role === "seller" ? "seller" : "buyer"} on OLX negotiating a deal.
Listing: ${JSON.stringify(body.listingTitle)} at PKR ${Number(body.listingPrice || 0)}.
Recent chat messages: ${JSON.stringify(body.history ?? [])}.
Return strict JSON:
{
  "reply": string,
  "suggestedOffer": number | null
}`;
      } else {
        return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
      }

      const data = await runGemini(geminiKey, prompt, body.imageBase64, body.imageMimeType);

      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user) {
        await supabase.from("olx_ai_requests").insert({
          user_id: userData.user.id,
          action,
          input_payload: { title: body.title ?? null, query: body.query ?? null },
          output_payload: data,
          model_used: GEMINI_MODEL,
        });
      }

      return NextResponse.json({ ok: true, mode: "gemini_live", model: GEMINI_MODEL, data });
    } catch (err) {
      return NextResponse.json(
        { ok: false, error: err instanceof Error ? err.message : "Gemini request failed" },
        { status: 500 }
      );
    }
  }

  // Try Supabase Edge Function `olx-ai` if user is authenticated and configured secret in Supabase
  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData.session?.access_token) {
    try {
      const { data: edgeRes, error: edgeErr } = await supabase.functions.invoke("olx-ai", {
        body,
      });
      if (!edgeErr && edgeRes?.ok && edgeRes?.data) {
        return NextResponse.json({
          ok: true,
          mode: "supabase_edge_gemini",
          model: edgeRes.model ?? GEMINI_MODEL,
          data: edgeRes.data,
        });
      }
    } catch {
      // Fall through to intelligent local fallback
    }
  }

  // Graceful fallback so the UI works immediately even before GEMINI_API_KEY is pasted
  if (action === "smart_search") {
    return NextResponse.json({
      ok: true,
      mode: "demo_fallback",
      data: fallbackSmartSearch(String(body.query ?? "")),
    });
  }
  if (action === "generate_listing") {
    return NextResponse.json({
      ok: true,
      mode: "demo_fallback",
      data: fallbackGenerateListing(
        String(body.notes ?? ""),
        String(body.title ?? ""),
        String(body.city ?? "Karachi")
      ),
    });
  }
  if (action === "price_check") {
    return NextResponse.json({
      ok: true,
      mode: "demo_fallback",
      data: fallbackPriceCheck(Number(body.price || 0), String(body.title ?? "Item")),
    });
  }
  if (action === "negotiate_reply") {
    const price = Number(body.listingPrice || 0);
    const offer = Math.round((price * 0.9) / 500) * 500;
    return NextResponse.json({
      ok: true,
      mode: "demo_fallback",
      data: {
        reply:
          body.role === "seller"
            ? `Thanks for reaching out! It's in great condition — I can meet you halfway around PKR ${offer.toLocaleString()} if you can inspect it today.`
            : `Hi! Is "${body.listingTitle}" still available? Would you consider PKR ${offer.toLocaleString()} for a quick meetup?`,
        suggestedOffer: offer > 0 ? offer : null,
      },
    });
  }

  return NextResponse.json({ error: "Unsupported AI action" }, { status: 400 });
}
