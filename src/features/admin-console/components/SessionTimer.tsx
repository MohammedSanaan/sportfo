"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Clears the member's details from the screen the moment access ends. */
export function SessionTimer({ expiresAt }: { expiresAt: string }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setTimeout(() => router.refresh(), Math.max(0, Date.parse(expiresAt) - Date.now()) + 500);
    return () => clearTimeout(timer);
  }, [expiresAt, router]);
  return null;
}
