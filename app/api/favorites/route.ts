import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    return NextResponse.json({ favorites: [], listingIds: [] });
  }

  const { data, error } = await supabase
    .from("olx_favorites")
    .select("id, listing_id, created_at")
    .eq("user_id", authData.user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    favorites: data ?? [],
    listingIds: (data ?? []).map((f) => f.listing_id),
  });
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Sign in to save favorites" }, { status: 401 });
  }

  const { listingId } = await request.json();
  if (!listingId) {
    return NextResponse.json({ error: "listingId is required" }, { status: 400 });
  }

  await supabase.from("olx_profiles").upsert(
    {
      id: authData.user.id,
      full_name: (authData.user.user_metadata?.full_name as string) || authData.user.email?.split("@")[0] || "User",
    },
    { onConflict: "id", ignoreDuplicates: true }
  );

  const { data: existing } = await supabase
    .from("olx_favorites")
    .select("id")
    .eq("user_id", authData.user.id)
    .eq("listing_id", listingId)
    .maybeSingle();

  if (existing) {
    await supabase.from("olx_favorites").delete().eq("id", existing.id);
    return NextResponse.json({ saved: false });
  }

  const { error } = await supabase.from("olx_favorites").insert({
    user_id: authData.user.id,
    listing_id: listingId,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ saved: true });
}
