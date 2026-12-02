import { Suspense } from "react";
import LoginClient from "@/components/LoginClient";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-12">
          <div className="h-96 animate-pulse rounded-3xl bg-white" />
        </div>
      }
    >
      <LoginClient />
    </Suspense>
  );
}
