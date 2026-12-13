"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export function AuthNavLink({
  index,
  mobile = false,
}: {
  index: number;
  mobile?: boolean;
}) {
  const [isSignedIn, setIsSignedIn] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let mounted = true;

    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (mounted) setIsSignedIn(Boolean(data.user));
      })
      .catch(() => {
        // Ignore if auth is not configured
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) setIsSignedIn(Boolean(session?.user));
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const className = mobile
    ? "flex items-baseline gap-[18px] border-b border-[rgb(31_33_8_/_30%)] py-[11.5px] text-[36px]/[44px] font-extrabold tracking-[-1.2px] [&_span:last-child]:hover:underline [&_span:last-child]:hover:underline-offset-4"
    : "flex h-14 w-[144px] flex-col justify-center border-l border-[#d9d9d4] px-5 text-[16px]/[22px] font-medium [&_span:last-child]:hover:underline [&_span:last-child]:hover:underline-offset-4";

  const numberLabel = String(index + 1).padStart(2, "0");

  if (isSignedIn) {
    return (
      <a href="/portal" className={className}>
        <span aria-hidden="true" className={mobile ? "text-[12px] leading-normal" : "text-[10px]"}>
          {numberLabel}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-2 rounded-full bg-lime ring-1 ring-ink/20" aria-hidden="true" />
          <span>Dashboard</span>
        </span>
      </a>
    );
  }

  return (
    <Link href="/login" className={className}>
      <span aria-hidden="true" className={mobile ? "text-[12px] leading-normal" : "text-[10px]"}>
        {numberLabel}
      </span>
      <span>Sign in</span>
    </Link>
  );
}
