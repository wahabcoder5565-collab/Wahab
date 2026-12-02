import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Sparkles, ShieldCheck, MessageSquare, TrendingUp, ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import MarketplaceFeed from "@/components/MarketplaceFeed";
import type { OlxCategory, OlxListing } from "@/lib/types";

async function MarketplaceLoader() {
  await connection();
  const supabase = await createClient();

  const [catRes, listRes] = await Promise.all([
    supabase.from("olx_categories").select("*").order("sort_order", { ascending: true }),
    supabase.rpc("olx_search_listings", {
      p_limit: 24,
      p_offset: 0,
      p_sort: "newest",
    }),
  ]);

  const categories = (catRes.data ?? []) as OlxCategory[];
  const listings = (listRes.data ?? []) as OlxListing[];

  return <MarketplaceFeed initialCategories={categories} initialListings={listings} />;
}

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Hero Banner */}
      <section className="relative mb-8 overflow-hidden rounded-3xl bg-gradient-to-br from-[#002f34] via-[#00464d] to-[#00696f] p-6 text-white shadow-lg sm:p-10">
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#23e5db]/15 blur-3xl" />
        <div className="absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-[#ffce32]/15 blur-3xl" />

        <div className="relative grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#23e5db] ring-1 ring-white/20">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Local Classifieds
            </span>
            <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">
              Buy &amp; Sell Faster with{" "}
              <span className="text-[#23e5db]">Gemini AI</span> Intelligence
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
              Snap a photo or type quick notes to auto-generate polished ads, inspect AI fair-market price verdicts, search in natural language, and negotiate in real time.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/sell"
                className="inline-flex items-center gap-2 rounded-2xl bg-[#ffce32] px-5 py-3 text-sm font-extrabold text-[#002f34] shadow-sm transition hover:brightness-105"
              >
                <Sparkles className="h-4 w-4" />
                Post Ad with AI Studio
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/chats"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white backdrop-blur-xs transition hover:bg-white/20"
              >
                <MessageSquare className="h-4 w-4 text-[#23e5db]" />
                Live Negotiation Inbox
              </Link>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 lg:col-span-4 lg:grid-cols-1">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs">
              <div className="flex items-center gap-2 text-xs font-bold text-[#23e5db]">
                <TrendingUp className="h-4 w-4" />
                Instant Price Verdict
              </div>
              <p className="mt-1 text-xs text-white/80">
                Every listing is benchmarked as Great Deal, Fair Price, or Above Market.
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs">
              <div className="flex items-center gap-2 text-xs font-bold text-[#ffce32]">
                <ShieldCheck className="h-4 w-4" />
                Supabase RLS &amp; Realtime
              </div>
              <p className="mt-1 text-xs text-white/80">
                Protected Postgres backend, Storage image uploads, and live chat updates.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Marketplace Feed streamed inside Suspense for Next.js 16 Cache Components */}
      <Suspense
        fallback={
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        }
      >
        <MarketplaceLoader />
      </Suspense>
    </div>
  );
}
