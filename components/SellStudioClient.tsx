"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Sparkles,
  UploadCloud,
  X,
  Loader2,
  Wand2,
  CheckCircle2,
  Plus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { CITIES, CONDITION_LABELS, formatPrice } from "@/lib/format";
import type { ListingCondition, OlxCategory } from "@/lib/types";

export default function SellStudioClient({
  userId,
  categories,
}: {
  userId: string;
  categories: OlxCategory[];
}) {
  const router = useRouter();
  const supabase = createClient();

  // AI Draft input
  const [aiNotes, setAiNotes] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiModeNote, setAiModeNote] = useState<string | null>(null);
  const [visionBase64, setVisionBase64] = useState<string | null>(null);
  const [visionMime, setVisionMime] = useState<string | null>(null);

  // Listing fields
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [condition, setCondition] = useState<ListingCondition>("like_new");
  const [price, setPrice] = useState("");
  const [isNegotiable, setIsNegotiable] = useState(true);
  const [city, setCity] = useState("Lahore");
  const [neighborhood, setNeighborhood] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [specs, setSpecs] = useState<Array<{ key: string; value: string }>>([
    { key: "Brand", value: "" },
    { key: "Warranty", value: "" },
  ]);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiPriceMin, setAiPriceMin] = useState<number | null>(null);
  const [aiPriceMax, setAiPriceMax] = useState<number | null>(null);

  // Storage images
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setError(null);
    try {
      for (const file of Array.from(files).slice(0, 5 - images.length)) {
        // Capture first image for Gemini Vision analysis
        if (!visionBase64) {
          const reader = new FileReader();
          reader.onload = () => {
            const res = String(reader.result || "");
            const commaIdx = res.indexOf(",");
            if (commaIdx !== -1) {
              setVisionBase64(res.slice(commaIdx + 1));
              setVisionMime(file.type || "image/jpeg");
            }
          };
          reader.readAsDataURL(file);
        }

        const ext = file.name.split(".").pop() || "jpg";
        const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("olx-images")
          .upload(path, file, { upsert: false });

        if (upErr) {
          throw new Error(upErr.message);
        }

        const { data: pub } = supabase.storage.from("olx-images").getPublicUrl(path);
        setImages((prev) => [...prev, pub.publicUrl]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleAiAutoFill() {
    if (!aiNotes.trim() && !visionBase64 && !title.trim()) {
      setError("Describe your item in a few words or upload a photo first.");
      return;
    }
    setAiLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_listing",
          notes: aiNotes,
          title,
          city,
          imageBase64: visionBase64,
          imageMimeType: visionMime,
        }),
      });
      const json = await res.json();
      if (!json.ok || !json.data) {
        throw new Error(json.error || "AI generation failed");
      }

      const d = json.data;
      if (d.title) setTitle(d.title);
      if (d.description) setDescription(d.description);
      if (d.condition && d.condition in CONDITION_LABELS) setCondition(d.condition);
      if (d.recommendedPrice) setPrice(String(d.recommendedPrice));
      if (Array.isArray(d.tags)) setTagsText(d.tags.join(", "));
      if (d.aiSummary) setAiSummary(d.aiSummary);
      if (d.priceMin) setAiPriceMin(Number(d.priceMin));
      if (d.priceMax) setAiPriceMax(Number(d.priceMax));

      if (d.categorySlug) {
        const matchedCat = categories.find((c) => c.slug === d.categorySlug);
        if (matchedCat) setCategoryId(matchedCat.id);
      }

      if (d.attributes && typeof d.attributes === "object") {
        const entries = Object.entries(d.attributes).map(([key, val]) => ({
          key,
          value: String(val ?? ""),
        }));
        if (entries.length > 0) setSpecs(entries);
      }

      setAiModeNote(
        json.mode === "demo_fallback"
          ? "Generated with smart local assistant (add GEMINI_API_KEY in .env.local for live Gemini 2.5 Vision)"
          : `Generated with ${json.model ?? "Gemini AI"}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run AI assistant.");
    } finally {
      setAiLoading(false);
    }
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const attributes: Record<string, string> = {};
      specs.forEach(({ key, value }) => {
        if (key.trim() && value.trim()) attributes[key.trim()] = value.trim();
      });

      const tags = tagsText
        .split(",")
        .map((t) => t.trim().toLowerCase().replace(/^#/, ""))
        .filter(Boolean);

      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          categoryId,
          condition,
          price: Number(price),
          isNegotiable,
          city,
          neighborhood,
          images,
          tags,
          attributes,
          aiSummary,
          aiPriceMin,
          aiPriceMax,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not publish listing.");
      }

      router.push(`/listings/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish.");
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f7f6] px-3 py-1 text-xs font-extrabold text-[#007a76]">
          <Sparkles className="h-3.5 w-3.5" />
          AI Listing Studio
        </span>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-[#002f34]">
          Post Your Ad in Seconds
        </h1>
        <p className="mt-1 text-sm text-[#5c7073]">
          Upload photos and drop quick notes — Gemini AI writes the listing, fills specs, and benchmarks the market price.
        </p>
      </div>

      {/* Step 1: AI Assistant Box */}
      <section className="mb-6 rounded-3xl border border-[#00a49f]/40 bg-gradient-to-br from-[#002f34] to-[#004b52] p-6 text-white shadow-md">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#23e5db]">
          <Wand2 className="h-4 w-4" />
          Gemini AI Auto-Writer &amp; Price Estimator
        </div>
        <textarea
          rows={3}
          value={aiNotes}
          onChange={(e) => setAiNotes(e.target.value)}
          placeholder='e.g. "iPhone 14 Pro 256GB Deep Purple, PTA approved, 91% battery health, original box, zero scratches in Gulberg Lahore"'
          className="mt-3 w-full rounded-2xl border border-white/20 bg-white/10 p-3.5 text-sm text-white placeholder:text-white/55 focus:border-[#23e5db] focus:outline-none"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {[
              "MacBook Air M2 16GB 512GB mint box Lahore",
              "Toyota Corolla Altis 2021 white 42k km Karachi",
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setAiNotes(sample)}
                className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-medium text-white/90 hover:bg-white/20"
              >
                Sample: {sample.slice(0, 32)}...
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleAiAutoFill}
            disabled={aiLoading}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#ffce32] px-5 py-2.5 text-sm font-black text-[#002f34] shadow-sm transition hover:brightness-105 disabled:opacity-60"
          >
            {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Auto-Fill with AI
          </button>
        </div>

        {aiModeNote && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-[#23e5db]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {aiModeNote}
          </p>
        )}
      </section>

      {error && (
        <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {error}
        </div>
      )}

      {/* Main Form */}
      <form onSubmit={handlePublish} className="space-y-6 rounded-3xl border border-[#dfe5e6] bg-white p-6 shadow-xs">
        {/* Photos Upload to Supabase Storage */}
        <div>
          <label className="block text-sm font-extrabold text-[#002f34]">
            Photos (up to 5 — stored in Supabase Storage)
          </label>
          <div className="mt-2 flex flex-wrap gap-3">
            {images.map((url, idx) => (
              <div
                key={url}
                className="relative h-24 w-28 overflow-hidden rounded-2xl border border-[#dfe5e6]"
              >
                <Image src={url} alt="" fill className="object-cover" />
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                  className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
            {images.length < 5 && (
              <label className="flex h-24 w-32 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#cfd8da] bg-[#f8fafa] text-xs font-semibold text-[#5c7073] hover:border-[#00a49f] hover:text-[#002f34]">
                {uploading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[#00a49f]" />
                ) : (
                  <UploadCloud className="h-5 w-5 text-[#00a49f]" />
                )}
                <span className="mt-1">{uploading ? "Uploading..." : "Add Photos"}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

        {/* Title & Category */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-bold text-[#002f34]">Ad Title *</label>
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. iPhone 15 Pro Max 256GB PTA Approved"
              className="w-full rounded-xl border border-[#cfd8da] px-3.5 py-2.5 text-sm font-semibold focus:border-[#00a49f] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#002f34]">Category *</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-xl border border-[#cfd8da] bg-white px-3.5 py-2.5 text-sm"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#002f34]">Condition *</label>
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as ListingCondition)}
              className="w-full rounded-xl border border-[#cfd8da] bg-white px-3.5 py-2.5 text-sm"
            >
              {Object.entries(CONDITION_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="mb-1 block text-xs font-bold text-[#002f34]">Description *</label>
          <textarea
            rows={4}
            required
            minLength={10}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Include condition, included accessories, usage duration, and any defects..."
            className="w-full rounded-xl border border-[#cfd8da] px-3.5 py-2.5 text-sm focus:border-[#00a49f] focus:outline-none"
          />
        </div>

        {/* Price & Location */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#002f34]">Price (PKR) *</label>
            <input
              type="number"
              required
              min={0}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="e.g. 245000"
              className="w-full rounded-xl border border-[#cfd8da] px-3.5 py-2.5 text-sm font-bold"
            />
            {aiPriceMin && aiPriceMax && (
              <p className="mt-1 text-[11px] font-semibold text-[#007a76]">
                AI fair range: {formatPrice(aiPriceMin)} – {formatPrice(aiPriceMax)}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#002f34]">City *</label>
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
            <label className="mb-1 block text-xs font-bold text-[#002f34]">Neighborhood</label>
            <input
              type="text"
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              placeholder="e.g. Gulberg III / DHA"
              className="w-full rounded-xl border border-[#cfd8da] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#002f34]">
          <input
            type="checkbox"
            checked={isNegotiable}
            onChange={(e) => setIsNegotiable(e.target.checked)}
            className="h-4 w-4 accent-[#00a49f]"
          />
          Price is negotiable
        </label>

        {/* Key Specs */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="text-xs font-bold text-[#002f34]">Key Specifications</label>
            <button
              type="button"
              onClick={() => setSpecs((prev) => [...prev, { key: "", value: "" }])}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#00a49f]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Spec
            </button>
          </div>
          <div className="space-y-2">
            {specs.map((spec, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  type="text"
                  value={spec.key}
                  onChange={(e) =>
                    setSpecs((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, key: e.target.value } : s))
                    )
                  }
                  placeholder="Spec (e.g. Storage)"
                  className="w-1/3 rounded-xl border border-[#cfd8da] px-3 py-2 text-xs font-semibold"
                />
                <input
                  type="text"
                  value={spec.value}
                  onChange={(e) =>
                    setSpecs((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, value: e.target.value } : s))
                    )
                  }
                  placeholder="Value (e.g. 256GB)"
                  className="flex-1 rounded-xl border border-[#cfd8da] px-3 py-2 text-xs"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Tags */}
        <div>
          <label className="mb-1 block text-xs font-bold text-[#002f34]">
            Search Tags (comma separated)
          </label>
          <input
            type="text"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="iphone, pta-approved, 256gb, apple"
            className="w-full rounded-xl border border-[#cfd8da] px-3.5 py-2.5 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || uploading}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#002f34] py-3.5 text-sm font-black text-white shadow-sm transition hover:bg-[#00444b] disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Publish Ad Now
        </button>
      </form>
    </div>
  );
}
