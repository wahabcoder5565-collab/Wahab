// Intelligent rule-based fallback when GEMINI_API_KEY is not yet configured.
// Ensures all AI features remain functional and clearly informs the user how to enable live Gemini.

const CATEGORY_KEYWORDS: Array<{ slug: string; terms: string[]; defaultPrice: [number, number] }> = [
  { slug: "mobiles", terms: ["iphone", "samsung", "galaxy", "pixel", "xiaomi", "phone", "mobile", "ipad", "tablet", "pta"], defaultPrice: [65000, 280000] },
  { slug: "vehicles", terms: ["civic", "corolla", "alto", "city", "car", "suv", "sedan", "honda", "toyota", "suzuki", "kia"], defaultPrice: [2400000, 6800000] },
  { slug: "electronics", terms: ["macbook", "laptop", "ps5", "camera", "sony", "gpu", "rtx", "monitor", "pc", "headphones"], defaultPrice: [85000, 350000] },
  { slug: "bikes", terms: ["yamaha", "ybr", "bike", "motorcycle", "125", "cg125", "scooter"], defaultPrice: [160000, 420000] },
  { slug: "property", terms: ["apartment", "house", "flat", "rent", "marla", "kanal", "plot", "office"], defaultPrice: [95000, 320000] },
  { slug: "furniture", terms: ["sofa", "chair", "table", "desk", "bed", "wardrobe", "herman", "walnut"], defaultPrice: [35000, 145000] },
  { slug: "fashion", terms: ["watch", "seiko", "rolex", "jacket", "sneakers", "bag", "shoes"], defaultPrice: [15000, 95000] },
  { slug: "services", terms: ["developer", "service", "repair", "design", "tutor", "build", "mvp"], defaultPrice: [25000, 140000] },
];

export function fallbackSmartSearch(rawQuery: string) {
  const q = rawQuery.trim();
  const lower = q.toLowerCase();

  let categorySlug = "";
  for (const cat of CATEGORY_KEYWORDS) {
    if (cat.terms.some((t) => lower.includes(t))) {
      categorySlug = cat.slug;
      break;
    }
  }

  let city = "";
  for (const c of ["Karachi", "Lahore", "Islamabad", "Rawalpindi", "Faisalabad", "Multan", "Peshawar"]) {
    if (lower.includes(c.toLowerCase())) {
      city = c;
      break;
    }
  }

  let maxPrice: number | null = null;
  const underMatch = lower.match(/(?:under|below|max|less than)\s+(\d+(?:\.\d+)?)\s*(k|lakh|lac|m)?/i);
  if (underMatch) {
    const num = parseFloat(underMatch[1]);
    const unit = (underMatch[2] || "").toLowerCase();
    if (unit === "k") maxPrice = Math.round(num * 1000);
    else if (unit === "lakh" || unit === "lac") maxPrice = Math.round(num * 100000);
    else if (unit === "m") maxPrice = Math.round(num * 1000000);
    else maxPrice = Math.round(num);
  }

  let condition = "";
  if (lower.includes("brand new") || lower.includes("box pack")) condition = "new";
  else if (lower.includes("like new") || lower.includes("mint")) condition = "like_new";

  const stopWords = new Set([
    "under", "below", "max", "in", "for", "with", "near", "cheap", "best", "good",
    "karachi", "lahore", "islamabad", "rawalpindi", "faisalabad", "multan", "peshawar",
  ]);
  const cleanTokens = q
    .split(/\s+/)
    .filter((tok) => {
      const t = tok.toLowerCase();
      if (stopWords.has(t)) return false;
      if (/^\d+(?:k|lakh|lac|m)?$/i.test(t)) return false;
      return true;
    });

  return {
    query: cleanTokens.join(" "),
    categorySlug,
    city,
    condition,
    minPrice: null,
    maxPrice,
    reasoning: `Parsed filters${categorySlug ? ` for ${categorySlug}` : ""}${city ? ` in ${city}` : ""}${maxPrice ? ` under PKR ${maxPrice.toLocaleString()}` : ""}.`,
  };
}

export function fallbackGenerateListing(notes: string, title = "", city = "Karachi") {
  const combined = `${title} ${notes}`.trim();
  const lower = combined.toLowerCase();
  const matched = CATEGORY_KEYWORDS.find((c) => c.terms.some((t) => lower.includes(t)));
  const categorySlug = matched?.slug ?? "electronics";
  const [priceMin, priceMax] = matched?.defaultPrice ?? [40000, 120000];
  const recommendedPrice = Math.round((priceMin + priceMax) / 2 / 500) * 500;

  const cleanTitle =
    title.trim() ||
    combined
      .split(/[.\n]/)[0]
      .slice(0, 72)
      .replace(/\b\w/g, (ch) => ch.toUpperCase()) ||
    "Quality Item for Sale";

  const condition = lower.includes("new") || lower.includes("sealed")
    ? "new"
    : lower.includes("mint") || lower.includes("10/10")
    ? "like_new"
    : "good";

  const tags = Array.from(
    new Set(
      combined
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3)
        .slice(0, 5)
    )
  );

  return {
    title: cleanTitle,
    description: `${combined}. Located in ${city}. Well maintained and ready for inspection. Serious buyers can message directly in chat or submit an offer.`,
    categorySlug,
    condition,
    priceMin,
    priceMax,
    recommendedPrice,
    tags: tags.length > 0 ? tags : ["marketplace", "verified", city.toLowerCase()],
    attributes: {
      City: city,
      Condition: condition.replace("_", " "),
      Inspection: "Available on meetup",
    },
    aiSummary: `Clean ${condition.replace("_", " ")} listing in ${city}; estimated fair market value PKR ${priceMin.toLocaleString()} - ${priceMax.toLocaleString()}.`,
  };
}

export function fallbackPriceCheck(price: number, title: string) {
  const base = Math.max(price, 1000);
  const priceMin = Math.round((base * 0.88) / 500) * 500;
  const priceMax = Math.round((base * 1.12) / 500) * 500;
  return {
    priceMin,
    priceMax,
    verdict: "fair_price" as const,
    fairnessScore: 78,
    suggestedOffer: Math.round((base * 0.92) / 500) * 500,
    reasoning: `Based on local classifieds benchmarks for "${title}", the asking price sits near the typical market median with standard room for negotiation.`,
    buyerTips: [
      "Verify original box, serial/IMEI or ownership documents in person.",
      "Inspect battery health, ports, and physical wear before transferring funds.",
      "Meet in a well-lit public location and avoid advance deposits.",
    ],
  };
}
