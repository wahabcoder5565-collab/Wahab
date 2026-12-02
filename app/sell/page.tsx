import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import SellStudioClient from "@/components/SellStudioClient";
import type { OlxCategory } from "@/lib/types";

async function SellLoader() {
  await connection();
  const supabase = await createClient();
  const [{ data: authData }, { data: categories }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("olx_categories").select("*").order("sort_order", { ascending: true }),
  ]);

  if (!authData.user) {
    redirect("/login?next=/sell");
  }

  return (
    <SellStudioClient
      userId={authData.user.id}
      categories={(categories ?? []) as OlxCategory[]}
    />
  );
}

export default function SellPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-10">
          <div className="h-96 animate-pulse rounded-3xl bg-white" />
        </div>
      }
    >
      <SellLoader />
    </Suspense>
  );
}
