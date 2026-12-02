export type ListingCondition = "new" | "like_new" | "good" | "fair" | "for_parts";
export type ListingStatus = "active" | "sold" | "reserved" | "archived";
export type PriceVerdict = "great_deal" | "fair_price" | "above_market";

export interface OlxCategory {
  id: string;
  slug: string;
  name: string;
  icon: string;
  description: string;
  sort_order: number;
}

export interface OlxProfile {
  id: string;
  full_name: string;
  username: string | null;
  phone: string | null;
  city: string;
  bio: string;
  avatar_url: string | null;
  is_verified: boolean;
  is_demo: boolean;
  rating: number;
  total_sales: number;
  created_at: string;
}

export interface OlxListing {
  id: string;
  seller_id: string;
  category_id: string;
  category_name?: string;
  category_slug?: string;
  seller_name?: string;
  seller_avatar?: string | null;
  seller_verified?: boolean;
  seller_rating?: number;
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
  status: ListingStatus;
  is_featured: boolean;
  views_count: number;
  ai_summary: string | null;
  ai_price_min: number | null;
  ai_price_max: number | null;
  ai_price_verdict: PriceVerdict | null;
  created_at: string;
  updated_at?: string;
}

export interface OlxChat {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  last_message: string;
  last_message_at: string;
  created_at: string;
  listing?: {
    id: string;
    title: string;
    price: number;
    currency: string;
    images: string[];
    status: ListingStatus;
    city: string;
  };
  buyer?: Pick<OlxProfile, "id" | "full_name" | "avatar_url" | "is_demo">;
  seller?: Pick<OlxProfile, "id" | "full_name" | "avatar_url" | "is_demo" | "is_verified">;
}

export interface OlxMessage {
  id: string;
  chat_id: string;
  sender_id: string;
  content: string;
  offer_amount: number | null;
  is_ai_generated: boolean;
  is_read: boolean;
  created_at: string;
}

export interface OlxOffer {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  amount: number;
  message: string;
  status: "pending" | "accepted" | "rejected" | "withdrawn";
  created_at: string;
  listing?: {
    id: string;
    title: string;
    price: number;
    currency: string;
    images: string[];
  };
  buyer?: Pick<OlxProfile, "id" | "full_name" | "city">;
  seller?: Pick<OlxProfile, "id" | "full_name" | "city">;
}
