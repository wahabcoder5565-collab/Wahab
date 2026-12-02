"use client";

import { useSyncExternalStore } from "react";
import { formatRelativeTime } from "@/lib/format";

const emptySubscribe = () => () => {};

export default function RelativeTime({ iso }: { iso: string }) {
  const label = useSyncExternalStore(
    emptySubscribe,
    () => formatRelativeTime(iso),
    () =>
      new Date(iso).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      })
  );

  return <>{label}</>;
}
