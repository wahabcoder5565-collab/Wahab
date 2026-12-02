import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import DashboardClient from "@/components/DashboardClient";
import type { OlxListing, OlxOffer, OlxProfile } from "@/lib/types";

async function DashboardLoader() {
  await connection();
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();

  if (!authData.user) {
    redirect("/login?next=/dashboard");
  }

  const uid = authData.user.id;

  const [profileRes, myAdsRes, favRes, offersRes] = await Promise.all([
    supabase.from("olx_profiles").select("*").eq("id", uid).maybeSingle(),
    supabase
      .from("olx_listings")
      .select("*")
      .eq("seller_id", uid)
      .order("created_at", { ascending: false }),
    supabase
      .from("olx_favorites")
      .select("listing:olx_listings(*)")
      .eq("user_id", uid),
    supabase
      .from("olx_offers")
      .select(
        `
        *,
        listing:olx_listings(id, title, price, currency, images)
      `
      )
      .or(`buyer_id.eq.${uid},seller_id.eq.${uid}`)
      .order("created_at", { ascending: false }),
  ]);

  const savedListings = (favRes.data ?? [])
    .map((row) => (Array.isArray(row.listing) ? row.listing[0] : row.listing))
    .filter(Boolean) as OlxListing[];

  return (
    <DashboardClient
      userId={uid}
      initialProfile={(profileRes.data ?? null) as OlxProfile | null}
      initialMyListings={(myAdsRes.data ?? []) as OlxListing[]}
      initialSavedListings={savedListings}
      initialOffers={(offersRes.data ?? []) as OlxOffer[]}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="h-96 animate-pulse rounded-3xl bg-white" />
        </div>
      }
    >
      <DashboardLoader />
    </Suspense>
  );
}
