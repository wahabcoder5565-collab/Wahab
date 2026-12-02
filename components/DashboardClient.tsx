"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  CheckCircle2,
  Eye,
  Heart,
  Loader2,
  Package,
  Plus,
  Trash2,
  User,
  BadgeDollarSign,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { CITIES, formatPrice } from "@/lib/format";
import RelativeTime from "./RelativeTime";
import type { OlxListing, OlxOffer, OlxProfile } from "@/lib/types";

export default function DashboardClient({
  userId,
  initialProfile,
  initialMyListings,
  initialSavedListings,
  initialOffers,
}: {
  userId: string;
  initialProfile: OlxProfile | null;
  initialMyListings: OlxListing[];
  initialSavedListings: OlxListing[];
  initialOffers: OlxOffer[];
}) {
  const supabase = createClient();
  const [tab, setTab] = useState<"ads" | "saved" | "offers" | "profile">("ads");
  const [myListings, setMyListings] = useState(initialMyListings);
  const [savedListings, setSavedListings] = useState(initialSavedListings);
  const [offers, setOffers] = useState(initialOffers);

  // Profile form
  const [fullName, setFullName] = useState(initialProfile?.full_name ?? "");
  const [city, setCity] = useState(initialProfile?.city ?? "Karachi");
  const [phone, setPhone] = useState(initialProfile?.phone ?? "");
  const [bio, setBio] = useState(initialProfile?.bio ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function updateListingStatus(id: string, status: "active" | "reserved" | "sold") {
    const res = await fetch(`/api/listings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setMyListings((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
      setNotice(`Listing marked as ${status}.`);
    }
  }

  async function deleteListing(id: string) {
    const res = await fetch(`/api/listings/${id}`, { method: "DELETE" });
    if (res.ok) {
      setMyListings((prev) => prev.filter((l) => l.id !== id));
      setNotice("Listing deleted.");
    }
  }

  async function removeSaved(listingId: string) {
    await fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId }),
    });
    setSavedListings((prev) => prev.filter((l) => l.id !== listingId));
  }

  async function updateOffer(offerId: string, status: "accepted" | "rejected" | "withdrawn") {
    const res = await fetch("/api/offers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ offerId, status }),
    });
    if (res.ok) {
      setOffers((prev) => prev.map((o) => (o.id === offerId ? { ...o, status } : o)));
      setNotice(`Offer ${status}.`);
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setNotice(null);
    const { error } = await supabase
      .from("olx_profiles")
      .upsert({ id: userId, full_name: fullName, city, phone, bio });
    setSavingProfile(false);
    setNotice(error ? error.message : "Profile updated!");
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-[#002f34]">
            Marketplace Hub
          </h1>
          <p className="text-sm text-[#5c7073]">
            Manage your ads, saved deals, incoming/outgoing offers, and seller profile.
          </p>
        </div>
        <Link
          href="/sell"
          className="inline-flex items-center gap-2 rounded-2xl bg-[#002f34] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#00444b]"
        >
          <Plus className="h-4 w-4 text-[#ffce32]" /> Post New Ad
        </Link>
      </div>

      {notice && (
        <div className="mb-5 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {[
          { key: "ads", label: `My Ads (${myListings.length})`, icon: Package },
          { key: "saved", label: `Saved (${savedListings.length})`, icon: Heart },
          { key: "offers", label: `Offers (${offers.length})`, icon: BadgeDollarSign },
          { key: "profile", label: "Profile Settings", icon: User },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key as typeof tab)}
            className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-extrabold transition ${
              tab === key
                ? "border-[#002f34] bg-[#002f34] text-white"
                : "border-[#dfe5e6] bg-white text-[#002f34] hover:border-[#00a49f]"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab 1: My Ads */}
      {tab === "ads" && (
        <div className="space-y-4">
          {myListings.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#cfd8da] bg-white p-12 text-center">
              <p className="font-bold text-[#002f34]">You haven&apos;t posted any ads yet.</p>
              <Link
                href="/sell"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#002f34] px-4 py-2.5 text-xs font-bold text-white"
              >
                Create Your First AI Listing
              </Link>
            </div>
          ) : (
            myListings.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-4 rounded-2xl border border-[#dfe5e6] bg-white p-4 sm:flex-row sm:items-center"
              >
                <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-xl bg-[#eef2f2]">
                  <Image
                    src={
                      item.images?.[0] ||
                      "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=400&auto=format&fit=crop&q=80"
                    }
                    alt={item.title}
                    fill
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                        item.status === "active"
                          ? "bg-emerald-100 text-emerald-700"
                          : item.status === "reserved"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {item.status}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-[#5c7073]">
                      <Eye className="h-3.5 w-3.5" /> {item.views_count} views
                    </span>
                  </div>
                  <Link
                    href={`/listings/${item.id}`}
                    className="mt-1 block truncate text-base font-extrabold text-[#002f34] hover:text-[#00a49f]"
                  >
                    {item.title}
                  </Link>
                  <p className="tabular-nums text-sm font-black text-[#007a76]">
                    {formatPrice(item.price, item.currency)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <select
                    value={item.status}
                    onChange={(e) =>
                      updateListingStatus(
                        item.id,
                        e.target.value as "active" | "reserved" | "sold"
                      )
                    }
                    className="rounded-xl border border-[#cfd8da] bg-white px-3 py-1.5 text-xs font-bold"
                  >
                    <option value="active">Active</option>
                    <option value="reserved">Reserved</option>
                    <option value="sold">Sold</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteListing(item.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 2: Saved Favorites */}
      {tab === "saved" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {savedListings.length === 0 ? (
            <div className="col-span-full rounded-3xl border border-dashed border-[#cfd8da] bg-white p-12 text-center text-sm text-[#5c7073]">
              No saved listings yet. Tap the heart icon on any ad to bookmark it.
            </div>
          ) : (
            savedListings.map((item) => (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#dfe5e6] bg-white p-4"
              >
                <Link href={`/listings/${item.id}`} className="font-extrabold text-[#002f34] hover:text-[#00a49f]">
                  {item.title}
                </Link>
                <p className="mt-1 tabular-nums text-base font-black text-[#007a76]">
                  {formatPrice(item.price, item.currency)}
                </p>
                <p className="mt-1 text-xs text-[#5c7073]">{item.city}</p>
                <button
                  type="button"
                  onClick={() => removeSaved(item.id)}
                  className="mt-3 self-start text-xs font-bold text-rose-600 hover:underline"
                >
                  Remove
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Offers */}
      {tab === "offers" && (
        <div className="space-y-3">
          {offers.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#cfd8da] bg-white p-12 text-center text-sm text-[#5c7073]">
              No offers sent or received yet.
            </div>
          ) : (
            offers.map((offer) => {
              const isSeller = offer.seller_id === userId;
              return (
                <div
                  key={offer.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#dfe5e6] bg-white p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#e6f7f6] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#007a76]">
                        {isSeller ? "Received Offer" : "Sent Offer"}
                      </span>
                      <span className="rounded-full bg-[#f0f4f4] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#002f34]">
                        {offer.status}
                      </span>
                      <span className="text-xs text-[#5c7073]">
                        <RelativeTime iso={offer.created_at} />
                      </span>
                    </div>
                    <p className="mt-1 font-extrabold text-[#002f34]">
                      {offer.listing?.title ?? "Listing"} —{" "}
                      <span className="text-[#007a76]">{formatPrice(offer.amount)}</span>
                    </p>
                    {offer.message && (
                      <p className="text-xs text-[#5c7073]">&ldquo;{offer.message}&rdquo;</p>
                    )}
                  </div>

                  {offer.status === "pending" && (
                    <div className="flex gap-2">
                      {isSeller ? (
                        <>
                          <button
                            type="button"
                            onClick={() => updateOffer(offer.id, "accepted")}
                            className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => updateOffer(offer.id, "rejected")}
                            className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-600"
                          >
                            Decline
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updateOffer(offer.id, "withdrawn")}
                          className="rounded-xl border border-[#cfd8da] px-3 py-1.5 text-xs font-bold"
                        >
                          Withdraw
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 4: Profile */}
      {tab === "profile" && (
        <form
          onSubmit={saveProfile}
          className="max-w-xl space-y-4 rounded-3xl border border-[#dfe5e6] bg-white p-6 shadow-xs"
        >
          <div>
            <label className="mb-1 block text-xs font-bold text-[#002f34]">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-[#cfd8da] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-[#002f34]">City</label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full rounded-xl border border-[#cfd8da] bg-white px-3.5 py-2.5 text-sm"
            >
              {CITIES.filter((c) => c !== "All Cities").map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-[#002f34]">Phone (optional)</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+92 300 1234567"
              className="w-full rounded-xl border border-[#cfd8da] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-[#002f34]">Seller Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border border-[#cfd8da] px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#002f34] px-5 py-2.5 text-sm font-bold text-white"
          >
            {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Profile
          </button>
        </form>
      )}
    </div>
  );
}
