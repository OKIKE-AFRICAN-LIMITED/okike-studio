import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireStudioAdmin } from "@/lib/admin-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database, EnquiryStatus } from "@/lib/supabase/types";
import crypto from "node:crypto";

const VALID_STATUSES = new Set([
  "new",
  "reviewed",
  "discovery_scheduled",
  "proposal_sent",
  "won",
  "archived",
]);

function slugifyProjectName(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "studio-project"}-${suffix}`;
}

export const DEFAULT_PROJECT_MILESTONES = [
  {
    title: "Discovery & Strategic Blueprint",
    description:
      "Scope alignment, technical architecture, sitemap, and creative direction sign-off.",
    order_index: 0,
    status: "in_progress",
  },
  {
    title: "Brand System & UI Architecture",
    description:
      "High-fidelity Figma design system, responsive interface prototypes, and design token handoff.",
    order_index: 1,
    status: "pending",
  },
  {
    title: "Engineering & Core Build",
    description:
      "Production frontend/backend development, CMS integration, animations, and interactive staging preview.",
    order_index: 2,
    status: "pending",
  },
  {
    title: "QA, Performance & Production Handover",
    description:
      "Cross-device QA, Lighthouse optimization, domain deployment, and final asset vault transfer.",
    order_index: 3,
    status: "pending",
  },
] as const;

export async function PATCH(request: Request) {
  try {
    const auth = await requireStudioAdmin();
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json(
        { ok: false, error: "Enquiry ID is required." },
        { status: 400 }
      );
    }

    const updates: Database["public"]["Tables"]["enquiries"]["Update"] = {
      updated_at: new Date().toISOString(),
    };

    if (typeof body?.status === "string") {
      if (!VALID_STATUSES.has(body.status)) {
        return NextResponse.json(
          { ok: false, error: "Invalid enquiry status." },
          { status: 400 }
        );
      }
      updates.status = body.status as EnquiryStatus;
    }

    if (typeof body?.admin_notes === "string") {
      updates.admin_notes = body.admin_notes;
    }

    const adminSupabase = createAdminClient();
    const { data, error } = await adminSupabase
      .from("enquiries")
      .update(updates)
      .eq("id", id)
      .select("id, status, admin_notes")
      .single();

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500 }
      );
    }

    try {
      revalidatePath("/admin");
      revalidatePath("/admin/enquiries");
      revalidatePath("/portal");
      revalidatePath("/portal/enquiries");
    } catch {
      // Non-fatal in dev
    }

    return NextResponse.json({ ok: true, enquiry: data });
  } catch (err) {
    console.error("Admin enquiry update error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to update enquiry." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireStudioAdmin();
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const enquiryId = typeof body?.enquiryId === "string" ? body.enquiryId.trim() : "";
    const customProjectName =
      typeof body?.projectName === "string" ? body.projectName.trim() : "";

    if (!enquiryId) {
      return NextResponse.json(
        { ok: false, error: "Enquiry ID is required to convert." },
        { status: 400 }
      );
    }

    const adminSupabase = createAdminClient();

    // 1. Fetch the enquiry
    const { data: enquiry, error: fetchError } = await adminSupabase
      .from("enquiries")
      .select("*")
      .eq("id", enquiryId)
      .single();

    if (fetchError || !enquiry) {
      return NextResponse.json(
        { ok: false, error: "Enquiry not found." },
        { status: 404 }
      );
    }

    // 2. Resolve or provision the client profile ID
    let clientId: string | null = enquiry.user_id || null;
    const normalizedEmail = String(enquiry.client_email || "").trim().toLowerCase();

    if (!clientId && normalizedEmail) {
      const { data: existingProfile } = await adminSupabase
        .from("profiles")
        .select("id")
        .ilike("email", normalizedEmail)
        .maybeSingle();

      if (existingProfile?.id) {
        clientId = existingProfile.id;
      }
    }

    if (!clientId && normalizedEmail) {
      // Check auth.users or provision a client account so their portal space is immediately ready
      const { data: usersList } = await adminSupabase.auth.admin.listUsers({
        perPage: 1000,
      });
      const existingAuthUser = usersList?.users?.find(
        (u) => u.email?.toLowerCase() === normalizedEmail
      );

      if (existingAuthUser) {
        clientId = existingAuthUser.id;
        await adminSupabase.from("profiles").upsert(
          {
            id: existingAuthUser.id,
            email: normalizedEmail,
            full_name: enquiry.client_name || "",
            company_name: enquiry.client_company || "",
            role: "client",
          },
          { onConflict: "id" }
        );
      } else {
        const tempPassword = crypto.randomBytes(18).toString("hex");
        const { data: created, error: createErr } =
          await adminSupabase.auth.admin.createUser({
            email: normalizedEmail,
            password: tempPassword,
            email_confirm: true,
            user_metadata: {
              full_name: enquiry.client_name || "",
              company_name: enquiry.client_company || "",
              role: "client",
            },
          });

        if (createErr || !created?.user) {
          return NextResponse.json(
            {
              ok: false,
              error: `Could not provision client workspace account: ${createErr?.message || "Unknown error"}`,
            },
            { status: 500 }
          );
        }

        clientId = created.user.id;
        await adminSupabase.from("profiles").upsert(
          {
            id: clientId,
            email: normalizedEmail,
            full_name: enquiry.client_name || "",
            company_name: enquiry.client_company || "",
            role: "client",
          },
          { onConflict: "id" }
        );
      }
    }

    if (!clientId) {
      return NextResponse.json(
        { ok: false, error: "Client email is missing; cannot create a client workspace." },
        { status: 400 }
      );
    }

    // 3. Create the active client_project
    const servicesList = Array.isArray(enquiry.services)
      ? (enquiry.services as string[])
      : [];
    const fallbackTitle = enquiry.client_company
      ? `${enquiry.client_company} — ${enquiry.package_selected || servicesList[0] || "Digital Product"}`
      : `${enquiry.client_name} — ${enquiry.package_selected || servicesList[0] || "Studio Project"}`;
    const projectName = customProjectName || fallbackTitle;
    const slug = slugifyProjectName(projectName);

    const startDate = new Date().toISOString().slice(0, 10);
    const targetDate = new Date(Date.now() + 42 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const { data: project, error: projectErr } = await adminSupabase
      .from("client_projects")
      .insert({
        client_id: clientId,
        name: projectName,
        slug,
        current_phase: "Phase 1: Discovery & Strategic Blueprint",
        status: "active",
        start_date: startDate,
        target_completion_date: targetDate,
      })
      .select("*")
      .single();

    if (projectErr || !project) {
      return NextResponse.json(
        { ok: false, error: projectErr?.message || "Failed to create client project." },
        { status: 500 }
      );
    }

    // 4. Seed the 4 default milestones
    const milestoneRows = DEFAULT_PROJECT_MILESTONES.map((m, idx) => {
      const due = new Date(Date.now() + (idx + 1) * 10 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      return {
        project_id: project.id,
        title: m.title,
        description: m.description,
        order_index: m.order_index,
        status: m.status,
        due_date: due,
      };
    });

    await adminSupabase.from("milestones").insert(milestoneRows);

    // 5. Mark enquiry as won and link user_id
    await adminSupabase
      .from("enquiries")
      .update({
        status: "won",
        user_id: clientId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", enquiryId);

    try {
      revalidatePath("/admin");
      revalidatePath("/admin/enquiries");
      revalidatePath("/admin/clients");
      revalidatePath("/portal");
      revalidatePath("/portal/milestones");
      revalidatePath("/portal/deliverables");
      revalidatePath("/portal/enquiries");
    } catch {
      // Non-fatal in dev
    }

    return NextResponse.json({
      ok: true,
      project,
      message: `Created active project "${project.name}" with 4 sprint milestones.`,
    });
  } catch (err) {
    console.error("Convert enquiry error:", err);
    return NextResponse.json(
      { ok: false, error: "Unexpected error converting enquiry to project." },
      { status: 500 }
    );
  }
}
