import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("olx_listings")
    .select(
      `
      *,
      category:olx_categories(id, name, slug, icon),
      seller:olx_profiles(id, full_name, username, city, avatar_url, is_verified, is_demo, rating, total_sales, created_at)
    `
    )
    .eq("id", id)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  }

  await supabase.rpc("olx_increment_views", { p_listing_id: id });
  return NextResponse.json({ listing: data });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const updates: Record<string, unknown> = {};
  if (typeof body.status === "string") updates.status = body.status;
  if (typeof body.price === "number" && body.price >= 0) updates.price = body.price;
  if (typeof body.title === "string" && body.title.trim().length >= 3) updates.title = body.title.trim();
  if (typeof body.description === "string" && body.description.trim().length >= 10) updates.description = body.description.trim();

  const { data, error } = await supabase
    .from("olx_listings")
    .update(updates)
    .eq("id", id)
    .eq("seller_id", authData.user.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ listing: data });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { error } = await supabase
    .from("olx_listings")
    .delete()
    .eq("id", id)
    .eq("seller_id", authData.user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ deleted: true });
}
