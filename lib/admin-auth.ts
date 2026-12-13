import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { User } from "@supabase/supabase-js";

const STUDIO_ADMIN_EMAILS = new Set([
  "okikeafricanlimited@gmail.com",
  "studio@okikeenterprises.com",
  "chukwuemeka@okikeenterprises.com",
]);

export function isStudioAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (STUDIO_ADMIN_EMAILS.has(normalized)) return true;
  const envEmail = process.env.ENQUIRY_TO_EMAIL?.trim().toLowerCase();
  if (envEmail && normalized === envEmail) return true;
  return false;
}

export async function getAuthenticatedStudioUser(): Promise<{
  user: User | null;
  isAdmin: boolean;
  profile: {
    id: string;
    email: string;
    full_name: string | null;
    company_name: string | null;
    role: string;
  } | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { user: null, isAdmin: false, profile: null };
  }

  let profile: {
    id: string;
    email: string;
    full_name: string | null;
    company_name: string | null;
    role: string;
  } | null = null;

  try {
    const adminSupabase = createAdminClient();
    const { data } = await adminSupabase
      .from("profiles")
      .select("id, email, full_name, company_name, role")
      .eq("id", user.id)
      .single();
    if (data) {
      profile = data;
    }
  } catch {
    // Non-fatal fallback
  }

  const isAdmin =
    profile?.role === "admin" ||
    user.user_metadata?.role === "admin" ||
    isStudioAdminEmail(user.email);

  return { user, isAdmin, profile };
}

export async function requireStudioAdmin(): Promise<
  | { ok: true; user: User }
  | { ok: false; response: NextResponse }
> {
  const { user, isAdmin } = await getAuthenticatedStudioUser();

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Unauthorized. Please sign in." },
        { status: 401 }
      ),
    };
  }

  if (!isAdmin) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: "Studio admin privileges required." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user };
}
