"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useGetCurrentUser } from "@/hooks/use-get-current-user";

/** Sends a signed-in owner straight to the dashboard; renders nothing. */
export default function RedirectIfSignedIn({ to = "/dashboard" }: { to?: string }) {
  const currentUser = useGetCurrentUser();
  const router = useRouter();

  useEffect(() => {
    if (currentUser.data) router.replace(to);
  }, [currentUser.data, router, to]);

  return null;
}
