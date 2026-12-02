"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Sparkles,
  Search,
  SlidersHorizontal,
  X,
  Loader2,
  Wand2,
} from "lucide-react";
import type { OlxCategory, OlxListing } from "@/lib/types";
import { CITIES, CONDITION_LABELS } from "@/lib/format";
import CategoryIcon from "./CategoryIcon";
import ListingCard from "./ListingCard";

const EXAMPLE_AI_QUERIES = [
  "iPhone under 350k in Lahore",
  "Automatic Honda Civic in Karachi",
  "Ergonomic chair in Islamabad",
  "PS5 gaming bundle under 150k",
];

export default function MarketplaceFeed({
  initialCategories,
  initialListings,
}: {
  initialCategories: OlxCategory[];
  initialListings: OlxListing[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [listings, setListings] = useState<OlxListing[]>(initialListings);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  // Filters
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [category, setCategory] = useState(searchParams.get("category") ?? "");
  const [city, setCity] = useState(searchParams.get("city") ?? "All Cities");
  const [condition, setCondition] = useState(searchParams.get("condition") ?? "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") ?? "");
  const [sort, setSort] = useState(searchParams.get("sort") ?? "newest");

  // AI Smart Search state
  const [aiMode, setAiMode] = useState(true);
  const [aiReasoning, setAiReasoning] = useState<string | null>(null);
  const [aiModeSource, setAiModeSource] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/favorites")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.listingIds)) {
          setSavedIds(new Set(d.listingIds));
        }
      })
      .catch(() => {});
  }, []);

  const fetchListings = useCallback(
    async (opts?: {
      q?: string;
      cat?: string;
      cty?: string;
      cond?: string;
      maxP?: string;
      srt?: string;
    }) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        const qVal = opts?.q ?? query;
        const catVal = opts?.cat ?? category;
        const ctyVal = opts?.cty ?? city;
        const condVal = opts?.cond ?? condition;
        const maxVal = opts?.maxP ?? maxPrice;
        const srtVal = opts?.srt ?? sort;

        if (qVal.trim()) params.set("q", qVal.trim());
        if (catVal) params.set("category", catVal);
        if (ctyVal && ctyVal !== "All Cities") params.set("city", ctyVal);
        if (condVal) params.set("condition", condVal);
        if (maxVal) params.set("maxPrice", maxVal);
        if (srtVal) params.set("sort", srtVal);

        const res = await fetch(`/api/listings?${params.toString()}`);
        const data = await res.json();
        if (Array.isArray(data.listings)) {
          setListings(data.listings);
        }
      } finally {
        setLoading(false);
      }
    },
    [query, category, city, condition, maxPrice, sort]
  );

  // Sync URL query params coming from Navbar search
  useEffect(() => {
    const urlQ = searchParams.get("q") ?? "";
    const urlCity = searchParams.get("city") ?? "All Cities";
    if (!urlQ && urlCity === "All Cities") return;

    let cancelled = false;
    const params = new URLSearchParams();
    if (urlQ.trim()) params.set("q", urlQ.trim());
    if (urlCity !== "All Cities") params.set("city", urlCity);

    fetch(`/api/listings?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setQuery(urlQ);
        setCity(urlCity);
        if (Array.isArray(data.listings)) {
          setListings(data.listings);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  async function handleSearchSubmit(e?: React.FormEvent, overrideQuery?: string) {
    if (e) e.preventDefault();
    const raw = (overrideQuery ?? query).trim();
    if (!raw) {
      setAiReasoning(null);
      await fetchListings({ q: "" });
      return;
    }

    if (aiMode) {
      setLoading(true);
      try {
        const aiRes = await fetch("/api/ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "smart_search", query: raw }),
        });
        const aiJson = await aiRes.json();
        if (aiJson.ok && aiJson.data) {
          const parsed = aiJson.data;
          const nextQ = parsed.query ?? "";
          const nextCat = parsed.categorySlug ?? "";
          const nextCity = parsed.city || "All Cities";
          const nextCond = parsed.condition ?? "";
          const nextMax = parsed.maxPrice ? String(parsed.maxPrice) : "";

          setQuery(nextQ);
          setCategory(nextCat);
          setCity(nextCity);
          setCondition(nextCond);
          setMaxPrice(nextMax);
          setAiReasoning(parsed.reasoning ?? null);
          setAiModeSource(aiJson.mode ?? null);

          await fetchListings({
            q: nextQ,
            cat: nextCat,
            cty: nextCity,
            cond: nextCond,
            maxP: nextMax,
          });
          return;
        }
      } catch {
        // Fallback to standard keyword search
      }
    }

    setAiReasoning(null);
    await fetchListings({ q: raw });
  }

  async function handleToggleSave(listingId: string) {
    const res = await fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId }),
    });
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    const data = await res.json();
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (data.saved) next.add(listingId);
      else next.delete(listingId);
      return next;
    });
    setToast(data.saved ? "Saved to your favorites" : "Removed from favorites");
    setTimeout(() => setToast(null), 2200);
  }

  function resetAll() {
    setQuery("");
    setCategory("");
    setCity("All Cities");
    setCondition("");
    setMaxPrice("");
    setSort("newest");
    setAiReasoning(null);
    setAiModeSource(null);
    fetchListings({ q: "", cat: "", cty: "All Cities", cond: "", maxP: "", srt: "newest" });
    router.replace("/");
  }

  return (
    <div className="space-y-8">
      {/* AI Smart Search Bar */}
      <section className="rounded-3xl border border-[#dfe5e6] bg-white p-4 shadow-sm sm:p-5">
        <form onSubmit={handleSearchSubmit} className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5c7073]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                aiMode
                  ? 'Ask AI: "gaming console under 150k in Lahore" or "brand new Samsung"...'
                  : "Search by keyword, model, or tag..."
              }
              className="w-full rounded-2xl border border-[#cfd8da] bg-[#f8fafa] py-3 pl-10 pr-4 text-sm text-[#002f34] placeholder:text-[#7f9396] focus:border-[#00a49f] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAiMode((v) => !v)}
              className={`flex items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-bold transition ${
                aiMode
                  ? "border-[#00a49f] bg-[#e6f7f6] text-[#007a76]"
                  : "border-[#cfd8da] bg-white text-[#5c7073]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              AI Smart Search {aiMode ? "ON" : "OFF"}
            </button>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className="flex items-center gap-1.5 rounded-2xl border border-[#cfd8da] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#002f34] hover:bg-[#f5f7f7]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
            </button>

            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 rounded-2xl bg-[#002f34] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#00444b] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4 text-[#23e5db]" />}
              Find Deals
            </button>
          </div>
        </form>

        {/* Quick AI prompt suggestions */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5c7073]">
            Try AI:
          </span>
          {EXAMPLE_AI_QUERIES.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setAiMode(true);
                setQuery(sample);
                handleSearchSubmit(undefined, sample);
              }}
              className="rounded-full border border-[#dfe5e6] bg-[#f8fafa] px-3 py-1 text-xs font-medium text-[#002f34] transition hover:border-[#00a49f] hover:bg-[#e6f7f6]"
            >
              {sample}
            </button>
          ))}
        </div>

        {/* AI Reasoning Chip */}
        {aiReasoning && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#00a49f]/30 bg-[#e6f7f6]/60 px-3.5 py-2 text-xs text-[#00444b]">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-[#00a49f]" />
              <span>
                <strong>AI Filter Match:</strong> {aiReasoning}
              </span>
              {aiModeSource === "demo_fallback" && (
                <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-[#5c7073]">
                  Local Parser (Add GEMINI_API_KEY for Gemini 2.5)
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1 font-semibold text-[#007a76] hover:underline"
            >
              <X className="h-3.5 w-3.5" /> Clear
            </button>
          </div>
        )}

        {/* Expandable Filters */}
        {showFilters && (
          <div className="mt-4 grid gap-3 border-t border-[#eef2f2] pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5c7073]">City</label>
              <select
                value={city}
                onChange={(e) => {
                  const val = e.target.value;
                  setCity(val);
                  fetchListings({ cty: val });
                }}
                className="w-full rounded-xl border border-[#cfd8da] bg-white px-3 py-2 text-sm"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5c7073]">Condition</label>
              <select
                value={condition}
                onChange={(e) => {
                  const val = e.target.value;
                  setCondition(val);
                  fetchListings({ cond: val });
                }}
                className="w-full rounded-xl border border-[#cfd8da] bg-white px-3 py-2 text-sm"
              >
                <option value="">Any Condition</option>
                {Object.entries(CONDITION_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5c7073]">Max Price (PKR)</label>
              <input
                type="number"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                onBlur={() => fetchListings({ maxP: maxPrice })}
                placeholder="e.g. 350000"
                className="w-full rounded-xl border border-[#cfd8da] bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5c7073]">Sort By</label>
              <select
                value={sort}
                onChange={(e) => {
                  const val = e.target.value;
                  setSort(val);
                  fetchListings({ srt: val });
                }}
                className="w-full rounded-xl border border-[#cfd8da] bg-white px-3 py-2 text-sm"
              >
                <option value="newest">Newest & Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="popular">Most Viewed</option>
              </select>
            </div>
          </div>
        )}
      </section>

      {/* Categories Strip */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-extrabold tracking-tight text-[#002f34]">
            Browse Categories
          </h2>
          {(category || query || city !== "All Cities" || condition || maxPrice) && (
            <button
              type="button"
              onClick={resetAll}
              className="text-xs font-semibold text-[#00a49f] hover:underline"
            >
              Reset all filters
            </button>
          )}
        </div>

        <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setCategory("");
              fetchListings({ cat: "" });
            }}
            className={`flex shrink-0 items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-bold transition ${
              category === ""
                ? "border-[#002f34] bg-[#002f34] text-white shadow-xs"
                : "border-[#dfe5e6] bg-white text-[#002f34] hover:border-[#00a49f]"
            }`}
          >
            All Categories
          </button>

          {initialCategories.map((cat) => {
            const active = category === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  const next = active ? "" : cat.slug;
                  setCategory(next);
                  fetchListings({ cat: next });
                }}
                className={`flex shrink-0 items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-bold transition ${
                  active
                    ? "border-[#002f34] bg-[#002f34] text-white shadow-xs"
                    : "border-[#dfe5e6] bg-white text-[#002f34] hover:border-[#00a49f]"
                }`}
              >
                <CategoryIcon name={cat.icon} className="h-4 w-4 text-[#00a49f]" />
                {cat.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* Listings Grid */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-extrabold tracking-tight text-[#002f34]">
            Fresh Recommendations
            <span className="ml-2 text-sm font-medium text-[#5c7073]">
              ({listings.length} {listings.length === 1 ? "ad" : "ads"})
            </span>
          </h2>
        </div>

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-80 animate-pulse rounded-2xl border border-[#dfe5e6] bg-white p-3"
              >
                <div className="h-44 rounded-xl bg-[#eef2f2]" />
                <div className="mt-3 h-5 w-1/2 rounded bg-[#eef2f2]" />
                <div className="mt-2 h-4 w-5/6 rounded bg-[#eef2f2]" />
                <div className="mt-4 h-3 w-2/3 rounded bg-[#eef2f2]" />
              </div>
            ))}
          </div>
        ) : listings.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#cfd8da] bg-white p-12 text-center">
            <Sparkles className="mx-auto h-10 w-10 text-[#00a49f]" />
            <h3 className="mt-3 text-lg font-bold text-[#002f34]">No matching ads found</h3>
            <p className="mt-1 text-sm text-[#5c7073]">
              Try widening your price range, switching cities, or resetting filters.
            </p>
            <button
              type="button"
              onClick={resetAll}
              className="mt-4 rounded-xl bg-[#002f34] px-4 py-2 text-sm font-bold text-white"
            >
              Show All Ads
            </button>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {listings.map((item) => (
              <ListingCard
                key={item.id}
                listing={item}
                isSaved={savedIds.has(item.id)}
                onToggleSave={handleToggleSave}
              />
            ))}
          </div>
        )}
      </section>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#002f34] px-4 py-2.5 text-sm font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
