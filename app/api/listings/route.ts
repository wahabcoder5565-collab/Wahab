import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { computePriceVerdict } from "@/lib/format";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") || null;
  const categorySlug = searchParams.get("category") || null;
  const city = searchParams.get("city") && searchParams.get("city") !== "All Cities"
    ? searchParams.get("city")
    : null;
  const condition = searchParams.get("condition") || null;
  const minPrice = searchParams.get("minPrice") ? Number(searchParams.get("minPrice")) : null;
  const maxPrice = searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : null;
  const sort = searchParams.get("sort") || "newest";
  const limit = Number(searchParams.get("limit") || 24);
  const offset = Number(searchParams.get("offset") || 0);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("olx_search_listings", {
    p_query: query,
    p_category_slug: categorySlug,
    p_city: city,
    p_condition: condition,
    p_min_price: minPrice,
    p_max_price: maxPrice,
    p_sort: sort,
    p_limit: limit,
    p_offset: offset,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ listings: data ?? [] });
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Please sign in to post an ad." }, { status: 401 });
  }

  const user = authData.user;
  const body = await request.json();

  const title = String(body.title ?? "").trim();
  const description = String(body.description ?? "").trim();
  const price = Number(body.price);
  const categoryId = String(body.categoryId ?? "").trim();
  const condition = String(body.condition ?? "good");
  const city = String(body.city ?? "Karachi").trim();
  const neighborhood = String(body.neighborhood ?? "").trim();
  const isNegotiable = body.isNegotiable !== false;
  const images = Array.isArray(body.images) ? body.images.filter((u: unknown) => typeof u === "string" && u.length > 0) : [];
  const tags = Array.isArray(body.tags) ? body.tags.filter((t: unknown) => typeof t === "string" && t.length > 0) : [];
  const attributes = body.attributes && typeof body.attributes === "object" ? body.attributes : {};
  const aiSummary = typeof body.aiSummary === "string" ? body.aiSummary : null;
  const aiPriceMin = body.aiPriceMin ? Number(body.aiPriceMin) : null;
  const aiPriceMax = body.aiPriceMax ? Number(body.aiPriceMax) : null;

  if (title.length < 3 || description.length < 10 || !Number.isFinite(price) || price < 0 || !categoryId) {
    return NextResponse.json(
      { error: "Title (3+ chars), description (10+ chars), valid price, and category are required." },
      { status: 400 }
    );
  }

  // Ensure user has an olx_profiles row (handles pre-existing auth.users)
  await supabase.from("olx_profiles").upsert(
    {
      id: user.id,
      full_name:
        (user.user_metadata?.full_name as string) ||
        user.email?.split("@")[0] ||
        "Seller",
      city,
    },
    { onConflict: "id", ignoreDuplicates: true }
  );

  const verdict = computePriceVerdict(price, aiPriceMin, aiPriceMax);

  const { data: inserted, error } = await supabase
    .from("olx_listings")
    .insert({
      seller_id: user.id,
      category_id: categoryId,
      title,
      description,
      price,
      is_negotiable: isNegotiable,
      condition,
      city,
      neighborhood,
      images,
      tags,
      attributes,
      ai_summary: aiSummary,
      ai_price_min: aiPriceMin,
      ai_price_max: aiPriceMax,
      ai_price_verdict: verdict,
    })
    .select("id")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ id: inserted.id }, { status: 201 });
}
