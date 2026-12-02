"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart, MapPin, ShieldCheck, Sparkles, Eye } from "lucide-react";
import type { OlxListing } from "@/lib/types";
import { CONDITION_LABELS, VERDICT_META, formatPrice } from "@/lib/format";
import RelativeTime from "./RelativeTime";

const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=800&auto=format&fit=crop&q=80";

export default function ListingCard({
  listing,
  isSaved = false,
  onToggleSave,
}: {
  listing: OlxListing;
  isSaved?: boolean;
  onToggleSave?: (id: string) => void;
}) {
  const imageSrc = listing.images?.[0] || FALLBACK_IMG;
  const verdict = listing.ai_price_verdict ? VERDICT_META[listing.ai_price_verdict] : null;

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#dfe5e6] bg-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#00a49f]/50 hover:shadow-lg">
      {/* Image */}
      <Link href={`/listings/${listing.id}`} className="relative aspect-[4/3] w-full overflow-hidden bg-[#eef2f2]">
        <Image
          src={imageSrc}
          alt={listing.title}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className="object-cover transition duration-300 group-hover:scale-105"
        />

        {/* Top badges */}
        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          {listing.is_featured && (
            <span className="rounded-md bg-[#ffce32] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#002f34] shadow-xs">
              Featured
            </span>
          )}
          <span className="rounded-md bg-[#002f34]/80 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
            {CONDITION_LABELS[listing.condition] ?? listing.condition}
          </span>
        </div>

        {/* Bottom AI Verdict Pill */}
        {verdict && (
          <div className="absolute bottom-2.5 left-2.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full border bg-white/95 px-2.5 py-0.5 text-[11px] font-bold shadow-xs backdrop-blur-xs ${verdict.badgeClass}`}
            >
              <Sparkles className="h-3 w-3" />
              {verdict.label}
            </span>
          </div>
        )}
      </Link>

      {/* Favorite button */}
      {onToggleSave && (
        <button
          type="button"
          onClick={() => onToggleSave(listing.id)}
          aria-label={isSaved ? "Remove from favorites" : "Save to favorites"}
          className="absolute right-2.5 top-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#002f34] shadow-sm backdrop-blur-xs transition hover:scale-110"
        >
          <Heart
            className={`h-4 w-4 ${isSaved ? "fill-rose-500 text-rose-500" : "text-[#002f34]"}`}
          />
        </button>
      )}

      {/* Body */}
      <Link href={`/listings/${listing.id}`} className="flex flex-1 flex-col p-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="tabular-nums text-lg font-extrabold text-[#002f34]">
            {formatPrice(listing.price, listing.currency)}
          </p>
          {listing.is_negotiable && (
            <span className="text-[11px] font-medium text-[#00a49f]">Negotiable</span>
          )}
        </div>

        <h3 className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-[#002f34] group-hover:text-[#007a76]">
          {listing.title}
        </h3>

        {listing.ai_summary && (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#5c7073]">
            {listing.ai_summary}
          </p>
        )}

        <div className="mt-auto pt-3">
          <div className="flex items-center justify-between border-t border-[#eef2f2] pt-2.5 text-[11px] text-[#5c7073]">
            <span className="flex items-center gap-1 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#00a49f]" />
              {listing.neighborhood ? `${listing.neighborhood}, ` : ""}
              {listing.city}
            </span>
            <span className="shrink-0">
              <RelativeTime iso={listing.created_at} />
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#5c7073]">
            <span className="flex items-center gap-1 truncate font-medium text-[#002f34]">
              {listing.seller_verified && (
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              )}
              {listing.seller_name || "Verified Seller"}
            </span>
            <span className="flex items-center gap-1">
              <Eye className="h-3 w-3" />
              {listing.views_count}
            </span>
          </div>
        </div>
      </Link>
    </div>
  );
}
