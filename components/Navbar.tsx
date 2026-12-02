"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Sparkles,
  Plus,
  MessageSquare,
  LayoutDashboard,
  LogIn,
  LogOut,
  Search,
  MapPin,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { CITIES } from "@/lib/format";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [city, setCity] = useState("All Cities");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  function handleQuickSearch(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchText.trim()) params.set("q", searchText.trim());
    if (city !== "All Cities") params.set("city", city);
    router.push(`/${params.toString() ? `?${params.toString()}` : ""}`);
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setMenuOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#dfe5e6] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <Link href="/" className="flex shrink-0 items-center gap-2 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#002f34] text-white shadow-sm transition-transform group-hover:scale-105">
            <Sparkles className="h-5 w-5 text-[#23e5db]" />
          </div>
          <div className="leading-none">
            <span className="text-xl font-black tracking-tight text-[#002f34]">
              OLX<span className="text-[#00a49f]">.AI</span>
            </span>
            <p className="hidden text-[10px] font-semibold uppercase tracking-wider text-[#5c7073] sm:block">
              Smart Marketplace
            </p>
          </div>
        </Link>

        {/* Compact City + Search Bar */}
        <form
          onSubmit={handleQuickSearch}
          className="hidden flex-1 items-center gap-2 rounded-xl border border-[#cfd8da] bg-[#f8fafa] p-1 focus-within:border-[#00a49f] focus-within:bg-white md:flex"
        >
          <div className="flex items-center gap-1.5 border-r border-[#dfe5e6] pl-2.5 pr-2">
            <MapPin className="h-4 w-4 text-[#00a49f]" />
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              aria-label="City"
              className="bg-transparent text-sm font-medium text-[#002f34] focus:outline-none"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder='Try "iPhone under 350k in Lahore" or "Honda Civic"...'
            className="flex-1 bg-transparent px-2 py-1.5 text-sm text-[#002f34] placeholder:text-[#7f9396] focus:outline-none"
          />
          <button
            type="submit"
            className="flex items-center gap-1.5 rounded-lg bg-[#002f34] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#00444b]"
          >
            <Search className="h-3.5 w-3.5" />
            Search
          </button>
        </form>

        {/* Actions */}
        <nav className="ml-auto flex items-center gap-2">
          <Link
            href="/chats"
            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
              pathname.startsWith("/chats")
                ? "bg-[#e6f7f6] text-[#007a76]"
                : "text-[#002f34] hover:bg-[#f0f4f4]"
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            <span className="hidden sm:inline">Chats</span>
          </Link>

          {userEmail ? (
            <>
              <Link
                href="/dashboard"
                className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                  pathname.startsWith("/dashboard")
                    ? "bg-[#e6f7f6] text-[#007a76]"
                    : "text-[#002f34] hover:bg-[#f0f4f4]"
                }`}
              >
                <LayoutDashboard className="h-4 w-4" />
                <span className="hidden lg:inline">My Ads</span>
              </Link>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[#e6f7f6] text-xs font-bold uppercase text-[#007a76] ring-1 ring-[#00a49f]/30"
                title={userEmail}
              >
                {userEmail.slice(0, 2)}
              </button>
              {menuOpen && (
                <div className="absolute right-4 top-16 w-56 rounded-2xl border border-[#dfe5e6] bg-white p-2 shadow-xl">
                  <div className="border-b border-[#eef2f2] px-3 py-2">
                    <p className="text-[11px] font-medium text-[#5c7073]">Signed in as</p>
                    <p className="truncate text-xs font-semibold text-[#002f34]">{userEmail}</p>
                  </div>
                  <Link
                    href="/dashboard"
                    onClick={() => setMenuOpen(false)}
                    className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium hover:bg-[#f5f7f7]"
                  >
                    <LayoutDashboard className="h-4 w-4 text-[#00a49f]" />
                    Seller & Buyer Hub
                  </Link>
                  <button
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </>
          ) : (
            <Link
              href="/login"
              className="flex items-center gap-1.5 rounded-xl border border-[#cfd8da] px-3 py-2 text-sm font-semibold text-[#002f34] transition hover:border-[#002f34] hover:bg-[#f5f7f7]"
            >
              <LogIn className="h-4 w-4" />
              <span>Login</span>
            </Link>
          )}

          <Link
            href="/sell"
            className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#002f34] to-[#00646b] px-4 py-2 text-sm font-bold text-white shadow-sm ring-2 ring-[#23e5db]/50 transition hover:brightness-110"
          >
            <Plus className="h-4 w-4 text-[#ffce32]" />
            <span>Sell with AI</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
