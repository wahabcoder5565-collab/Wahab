import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import ListingDetailClient from "@/components/ListingDetailClient";

async function ListingDetailLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: listing, error }, { data: authData }] = await Promise.all([
    supabase
      .from("olx_listings")
      .select(
        `
        *,
        category:olx_categories(id, name, slug, icon),
        seller:olx_profiles(id, full_name, username, city, avatar_url, is_verified, is_demo, rating, total_sales, created_at)
      `
      )
      .eq("id", id)
      .single(),
    supabase.auth.getUser(),
  ]);

  if (error || !listing) {
    notFound();
  }

  // Increment view counter safely
  await supabase.rpc("olx_increment_views", { p_listing_id: id });

  let initiallySaved = false;
  if (authData.user) {
    const { data: fav } = await supabase
      .from("olx_favorites")
      .select("id")
      .eq("user_id", authData.user.id)
      .eq("listing_id", id)
      .maybeSingle();
    initiallySaved = Boolean(fav);
  }

  return (
    <ListingDetailClient
      listing={listing}
      currentUserId={authData.user?.id ?? null}
      initiallySaved={initiallySaved}
    />
  );
}

export default function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="h-96 animate-pulse rounded-3xl bg-white" />
        </div>
      }
    >
      <ListingDetailLoader params={params} />
    </Suspense>
  );
}
