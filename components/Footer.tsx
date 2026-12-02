import Link from "next/link";
import { Sparkles, ShieldCheck, Zap, Database } from "lucide-react";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-[#dfe5e6] bg-[#002f34] text-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#23e5db]" />
            <span className="text-lg font-black">OLX.AI</span>
          </div>
          <p className="mt-2 text-sm text-white/75">
            Next-gen classifieds marketplace powered by Supabase Postgres, Auth, Storage, Realtime, Edge Functions, and Gemini AI.
          </p>
        </div>

        <div className="space-y-2 text-sm">
          <p className="font-bold text-[#23e5db]">Marketplace</p>
          <div className="flex flex-col gap-1.5 text-white/80">
            <Link href="/" className="hover:text-white">Browse All Ads</Link>
            <Link href="/sell" className="hover:text-white">AI Listing Studio</Link>
            <Link href="/chats" className="hover:text-white">Live Negotiation Inbox</Link>
            <Link href="/dashboard" className="hover:text-white">Seller & Buyer Dashboard</Link>
          </div>
        </div>

        <div className="space-y-2.5 text-sm">
          <p className="font-bold text-[#23e5db]">Architecture</p>
          <div className="flex items-center gap-2 text-white/80">
            <Database className="h-4 w-4 text-[#23e5db]" />
            <span>Supabase Postgres + RLS + Realtime</span>
          </div>
          <div className="flex items-center gap-2 text-white/80">
            <Zap className="h-4 w-4 text-[#ffce32]" />
            <span>Gemini 2.5 Flash Listing & Price AI</span>
          </div>
          <div className="flex items-center gap-2 text-white/80">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Verified Storage & Deal Analyzer</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
