"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Eye,
  Heart,
  Loader2,
  MapPin,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  Star,
  Tag,
  TrendingUp,
} from "lucide-react";
import { CONDITION_LABELS, VERDICT_META, formatPrice } from "@/lib/format";
import RelativeTime from "./RelativeTime";
import type { ListingCondition, PriceVerdict } from "@/lib/types";

interface ListingDetailProps {
  listing: {
    id: string;
    seller_id: string;
    title: string;
    description: string;
    price: number;
    currency: string;
    is_negotiable: boolean;
    condition: ListingCondition;
    city: string;
    neighborhood: string;
    images: string[];
    tags: string[];
    attributes: Record<string, string>;
    status: string;
    views_count: number;
    ai_summary: string | null;
    ai_price_min: number | null;
    ai_price_max: number | null;
    ai_price_verdict: PriceVerdict | null;
    created_at: string;
    category: { id: string; name: string; slug: string; icon: string } | null;
    seller: {
      id: string;
      full_name: string;
      username: string | null;
      city: string;
      avatar_url: string | null;
      is_verified: boolean;
      is_demo: boolean;
      rating: number;
      total_sales: number;
      created_at: string;
    } | null;
  };
  currentUserId: string | null;
  initiallySaved: boolean;
}

interface PriceCheckResult {
  priceMin: number;
  priceMax: number;
  verdict: PriceVerdict;
  fairnessScore: number;
  suggestedOffer: number;
  reasoning: string;
  buyerTips: string[];
}

export default function ListingDetailClient({
  listing,
  currentUserId,
  initiallySaved,
}: ListingDetailProps) {
  const router = useRouter();
  const images = listing.images?.length
    ? listing.images
    : ["https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=900&auto=format&fit=crop&q=80"];

  const [activeImg, setActiveImg] = useState(0);
  const [saved, setSaved] = useState(initiallySaved);
  const [chatLoading, setChatLoading] = useState(false);

  // Offer Modal
  const [offerOpen, setOfferOpen] = useState(false);
  const [offerAmount, setOfferAmount] = useState(
    String(Math.round((Number(listing.price) * 0.92) / 500) * 500 || listing.price)
  );
  const [offerMessage, setOfferMessage] = useState("");
  const [offerLoading, setOfferLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Live Gemini Price Check
  const [priceCheck, setPriceCheck] = useState<PriceCheckResult | null>(null);
  const [priceCheckLoading, setPriceCheckLoading] = useState(false);
  const [priceCheckMode, setPriceCheckMode] = useState<string | null>(null);

  const isOwner = currentUserId === listing.seller_id;
  const verdict = listing.ai_price_verdict ? VERDICT_META[listing.ai_price_verdict] : null;

  async function toggleFavorite() {
    if (!currentUserId) {
      router.push(`/login?next=/listings/${listing.id}`);
      return;
    }
    const res = await fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId: listing.id }),
    });
    const data = await res.json();
    setSaved(Boolean(data.saved));
  }

  async function startChat() {
    if (!currentUserId) {
      router.push(`/login?next=/listings/${listing.id}`);
      return;
    }
    setChatLoading(true);
    try {
      const res = await fetch("/api/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: listing.id,
          initialMessage: `Hi ${listing.seller?.full_name ?? "there"}, is "${listing.title}" still available?`,
        }),
      });
      const data = await res.json();
      if (res.ok && data.chatId) {
        router.push(`/chats?chat=${data.chatId}`);
      } else {
        setFeedback(data.error || "Could not open chat.");
      }
    } finally {
      setChatLoading(false);
    }
  }

  async function submitOffer(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUserId) {
      router.push(`/login?next=/listings/${listing.id}`);
      return;
    }
    setOfferLoading(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: listing.id,
          amount: Number(offerAmount),
          message: offerMessage,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setOfferOpen(false);
        setFeedback("Offer sent! Redirecting to your chat...");
        setTimeout(() => {
          router.push(data.chatId ? `/chats?chat=${data.chatId}` : "/dashboard");
        }, 700);
      } else {
        setFeedback(data.error || "Failed to send offer.");
      }
    } finally {
      setOfferLoading(false);
    }
  }

  async function runLivePriceCheck() {
    setPriceCheckLoading(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "price_check",
          title: listing.title,
          category: listing.category?.name ?? "General",
          condition: listing.condition,
          city: listing.city,
          price: listing.price,
          attributes: listing.attributes,
        }),
      });
      const json = await res.json();
      if (json.ok && json.data) {
        setPriceCheck(json.data);
        setPriceCheckMode(json.mode ?? null);
        if (json.data.suggestedOffer) {
          setOfferAmount(String(json.data.suggestedOffer));
        }
      }
    } finally {
      setPriceCheckLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#5c7073] hover:text-[#002f34]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Marketplace
      </Link>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Gallery + Specs + Description */}
        <div className="space-y-6 lg:col-span-8">
          <div className="overflow-hidden rounded-3xl border border-[#dfe5e6] bg-white p-3 shadow-xs">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#002f34]">
              <Image
                src={images[activeImg]}
                alt={listing.title}
                fill
                sizes="(max-width: 1024px) 100vw, 66vw"
                className="object-contain"
                priority
              />
            </div>
            {images.length > 1 && (
              <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
                {images.map((img, idx) => (
                  <button
                    key={img + idx}
                    type="button"
                    onClick={() => setActiveImg(idx)}
                    className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                      activeImg === idx ? "border-[#00a49f]" : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <Image src={img} alt="" fill className="object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Key Specs & Description */}
          <div className="rounded-3xl border border-[#dfe5e6] bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              {listing.category && (
                <span className="rounded-full bg-[#e6f7f6] px-3 py-1 text-xs font-bold text-[#007a76]">
                  {listing.category.name}
                </span>
              )}
              <span className="rounded-full bg-[#f0f4f4] px-3 py-1 text-xs font-bold text-[#002f34]">
                {CONDITION_LABELS[listing.condition] ?? listing.condition}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-[#5c7073]">
                <Eye className="h-3.5 w-3.5" /> {listing.views_count} views
              </span>
              <span className="text-xs text-[#5c7073]">
                Posted <RelativeTime iso={listing.created_at} />
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-black tracking-tight text-[#002f34] sm:text-3xl">
              {listing.title}
            </h1>

            {Object.keys(listing.attributes ?? {}).length > 0 && (
              <div className="mt-5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#5c7073]">
                  Specifications
                </h2>
                <div className="mt-2 grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                  {Object.entries(listing.attributes).map(([k, v]) => (
                    <div
                      key={k}
                      className="rounded-xl border border-[#eef2f2] bg-[#f8fafa] px-3.5 py-2.5"
                    >
                      <p className="text-[11px] font-semibold text-[#5c7073]">{k}</p>
                      <p className="text-sm font-bold text-[#002f34]">{String(v)}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 border-t border-[#eef2f2] pt-5">
              <h2 className="text-sm font-extrabold text-[#002f34]">Description</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#2c4447]">
                {listing.description}
              </p>
            </div>

            {listing.tags?.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {listing.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full border border-[#dfe5e6] bg-[#f8fafa] px-2.5 py-1 text-xs font-medium text-[#5c7073]"
                  >
                    <Tag className="h-3 w-3 text-[#00a49f]" />
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Price, AI Deal Analyzer, Seller Card */}
        <div className="space-y-5 lg:col-span-4">
          {/* Price & CTA Card */}
          <div className="rounded-3xl border border-[#dfe5e6] bg-white p-6 shadow-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="tabular-nums text-3xl font-black text-[#002f34]">
                  {formatPrice(listing.price, listing.currency)}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#00a49f]">
                  {listing.is_negotiable ? "Price is negotiable" : "Fixed price"}
                </p>
              </div>
              <button
                type="button"
                onClick={toggleFavorite}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#dfe5e6] hover:bg-[#f5f7f7]"
                aria-label="Save listing"
              >
                <Heart
                  className={`h-5 w-5 ${saved ? "fill-rose-500 text-rose-500" : "text-[#002f34]"}`}
                />
              </button>
            </div>

            <div className="mt-3 flex items-center gap-1.5 text-sm text-[#5c7073]">
              <MapPin className="h-4 w-4 text-[#00a49f]" />
              {listing.neighborhood ? `${listing.neighborhood}, ` : ""}
              {listing.city}
            </div>

            {feedback && (
              <div className="mt-3 rounded-xl bg-[#e6f7f6] px-3 py-2 text-xs font-semibold text-[#007a76]">
                {feedback}
              </div>
            )}

            {!isOwner ? (
              <div className="mt-5 space-y-2.5">
                <button
                  type="button"
                  onClick={startChat}
                  disabled={chatLoading}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#002f34] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#00444b] disabled:opacity-60"
                >
                  {chatLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <MessageSquare className="h-4 w-4 text-[#23e5db]" />
                  )}
                  Chat with Seller
                </button>
                <button
                  type="button"
                  onClick={() => setOfferOpen(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#002f34] bg-white px-4 py-2.5 text-sm font-extrabold text-[#002f34] transition hover:bg-[#f5f7f7]"
                >
                  Make an Offer
                </button>
              </div>
            ) : (
              <Link
                href="/dashboard"
                className="mt-5 flex w-full items-center justify-center rounded-2xl bg-[#f0f4f4] px-4 py-3 text-sm font-bold text-[#002f34] hover:bg-[#e4ecec]"
              >
                Manage Your Listing
              </Link>
            )}
          </div>

          {/* AI Price & Deal Analyzer */}
          <div className="rounded-3xl border border-[#00a49f]/35 bg-gradient-to-br from-white to-[#eefaf9] p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#002f34]">
                <Sparkles className="h-4 w-4 text-[#00a49f]" />
                AI Deal &amp; Price Analyzer
              </div>
              {verdict && (
                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${verdict.badgeClass}`}>
                  {verdict.label}
                </span>
              )}
            </div>

            {listing.ai_price_min && listing.ai_price_max && (
              <div className="mt-3 rounded-2xl border border-[#dfe5e6] bg-white p-3">
                <p className="text-[11px] font-semibold text-[#5c7073]">Estimated Market Range</p>
                <p className="mt-0.5 tabular-nums text-sm font-extrabold text-[#002f34]">
                  {formatPrice(listing.ai_price_min)} – {formatPrice(listing.ai_price_max)}
                </p>
                {listing.ai_summary && (
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5c7073]">{listing.ai_summary}</p>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={runLivePriceCheck}
              disabled={priceCheckLoading}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#00a49f] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#008d88] disabled:opacity-60"
            >
              {priceCheckLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <TrendingUp className="h-4 w-4" />
              )}
              Run Live Gemini Price &amp; Negotiation Check
            </button>

            {priceCheck && (
              <div className="mt-4 space-y-3 border-t border-[#dfe5e6] pt-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#5c7073]">Fairness Score</span>
                  <span className="font-black text-[#002f34]">{priceCheck.fairnessScore}/100</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#5c7073]">Suggested Opening Offer</span>
                  <span className="font-black text-emerald-700">
                    {formatPrice(priceCheck.suggestedOffer)}
                  </span>
                </div>
                <p className="leading-relaxed text-[#2c4447]">{priceCheck.reasoning}</p>
                <div className="space-y-1">
                  <p className="font-bold text-[#002f34]">Smart Buyer Tips:</p>
                  <ul className="list-disc space-y-1 pl-4 text-[#5c7073]">
                    {priceCheck.buyerTips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </div>
                {priceCheckMode === "demo_fallback" && (
                  <p className="text-[10px] text-[#5c7073]">
                    Note: Using local valuation heuristic. Add <code>GEMINI_API_KEY</code> in <code>.env.local</code> for live Gemini 2.5 Flash analysis.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Seller Card */}
          {listing.seller && (
            <div className="rounded-3xl border border-[#dfe5e6] bg-white p-5 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="relative h-12 w-12 overflow-hidden rounded-full bg-[#e6f7f6]">
                  {listing.seller.avatar_url ? (
                    <Image
                      src={listing.seller.avatar_url}
                      alt={listing.seller.full_name}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-bold text-[#007a76]">
                      {listing.seller.full_name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate font-extrabold text-[#002f34]">
                      {listing.seller.full_name}
                    </p>
                    {listing.seller.is_verified && (
                      <BadgeCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-[#5c7073]">
                    <span className="flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {Number(listing.seller.rating).toFixed(1)}
                    </span>
                    <span>{listing.seller.total_sales} sales</span>
                    <span>{listing.seller.city}</span>
                  </div>
                </div>
              </div>
              {listing.seller.is_demo && (
                <p className="mt-3 rounded-xl bg-[#f8fafa] px-3 py-2 text-[11px] text-[#5c7073]">
                  Demo verified seller — send a chat message to test instant AI seller replies!
                </p>
              )}
            </div>
          )}

          {/* Safety tip */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#dfe5e6] bg-white p-4 text-xs text-[#5c7073]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <p>
              Meet in a public place, inspect the item thoroughly, and never transfer money before seeing the product in person.
            </p>
          </div>
        </div>
      </div>

      {/* Offer Modal */}
      {offerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-black text-[#002f34]">Make an Offer</h3>
            <p className="mt-1 text-xs text-[#5c7073]">
              Asking price: <strong>{formatPrice(listing.price)}</strong>
            </p>
            <form onSubmit={submitOffer} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#002f34]">
                  Your Offer (PKR)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={offerAmount}
                  onChange={(e) => setOfferAmount(e.target.value)}
                  className="w-full rounded-xl border border-[#cfd8da] px-3.5 py-2.5 text-sm font-bold text-[#002f34]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#002f34]">
                  Message to Seller (optional)
                </label>
                <textarea
                  rows={3}
                  value={offerMessage}
                  onChange={(e) => setOfferMessage(e.target.value)}
                  placeholder="Can inspect today and pay cash on spot..."
                  className="w-full rounded-xl border border-[#cfd8da] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setOfferOpen(false)}
                  className="flex-1 rounded-xl border border-[#cfd8da] py-2.5 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={offerLoading}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#002f34] py-2.5 text-sm font-bold text-white"
                >
                  {offerLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Send Offer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
