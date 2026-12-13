import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireStudioAdmin } from "@/lib/admin-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database, ProjectStatus, MilestoneStatus } from "@/lib/supabase/types";
import { DEFAULT_PROJECT_MILESTONES } from "@/app/api/admin/enquiries/route";

const VALID_PROJECT_STATUSES = new Set([
  "onboarding",
  "active",
  "in_review",
  "completed",
  "on_hold",
]);
const VALID_MILESTONE_STATUSES = new Set([
  "pending",
  "in_progress",
  "in_review",
  "completed",
]);
const VALID_DELIVERABLE_CATEGORIES = new Set([
  "brand",
  "figma",
  "staging",
  "code",
  "document",
  "asset",
]);
const VALID_FEEDBACK_STATUSES = new Set([
  "open",
  "in_review",
  "resolved",
  "dismissed",
]);

function revalidateWorkspacePaths() {
  try {
    revalidatePath("/admin");
    revalidatePath("/admin/clients");
    revalidatePath("/portal");
    revalidatePath("/portal/milestones");
    revalidatePath("/portal/deliverables");
  } catch {
    // Non-fatal in dev
  }
}

function slugifyName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "project"}-${suffix}`;
}

export async function POST(request: Request) {
  try {
    const auth = await requireStudioAdmin();
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const action = typeof body?.action === "string" ? body.action : "";
    const adminSupabase = createAdminClient();

    if (action === "create_project") {
      const clientId = typeof body?.clientId === "string" ? body.clientId.trim() : "";
      const name = typeof body?.name === "string" ? body.name.trim() : "";
      const currentPhase =
        typeof body?.currentPhase === "string" && body.currentPhase.trim()
          ? body.currentPhase.trim()
          : "Phase 1: Discovery & Strategic Blueprint";
      const targetCompletionDate =
        typeof body?.targetCompletionDate === "string" && body.targetCompletionDate.trim()
          ? body.targetCompletionDate.trim()
          : new Date(Date.now() + 42 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

      if (!clientId || !name) {
        return NextResponse.json(
          { ok: false, error: "Client account and project name are required." },
          { status: 400 }
        );
      }

      const { data: project, error } = await adminSupabase
        .from("client_projects")
        .insert({
          client_id: clientId,
          name,
          slug: slugifyName(name),
          current_phase: currentPhase,
          status: "active",
          start_date: new Date().toISOString().slice(0, 10),
          target_completion_date: targetCompletionDate,
        })
        .select("*")
        .single();

      if (error || !project) {
        return NextResponse.json(
          { ok: false, error: error?.message || "Failed to create project." },
          { status: 500 }
        );
      }

      const milestoneRows = DEFAULT_PROJECT_MILESTONES.map((m, idx) => ({
        project_id: project.id,
        title: m.title,
        description: m.description,
        order_index: m.order_index,
        status: m.status,
        due_date: new Date(Date.now() + (idx + 1) * 10 * 24 * 60 * 60 * 1000)
          .toISOString()
          .slice(0, 10),
      }));

      const { data: milestones } = await adminSupabase
        .from("milestones")
        .insert(milestoneRows)
        .select("*")
        .order("order_index", { ascending: true });

      revalidateWorkspacePaths();
      return NextResponse.json({
        ok: true,
        project,
        milestones: milestones || [],
      });
    }

    if (action === "add_milestone") {
      const projectId = typeof body?.projectId === "string" ? body.projectId.trim() : "";
      const title = typeof body?.title === "string" ? body.title.trim() : "";
      const description =
        typeof body?.description === "string" ? body.description.trim() : null;
      const dueDate =
        typeof body?.dueDate === "string" && body.dueDate.trim()
          ? body.dueDate.trim()
          : null;
      const status =
        typeof body?.status === "string" && VALID_MILESTONE_STATUSES.has(body.status)
          ? body.status
          : "pending";
      const orderIndex = typeof body?.orderIndex === "number" ? body.orderIndex : 0;

      if (!projectId || !title) {
        return NextResponse.json(
          { ok: false, error: "Project ID and milestone title are required." },
          { status: 400 }
        );
      }

      const { data: milestone, error } = await adminSupabase
        .from("milestones")
        .insert({
          project_id: projectId,
          title,
          description,
          due_date: dueDate,
          status,
          order_index: orderIndex,
        })
        .select("*")
        .single();

      if (error || !milestone) {
        return NextResponse.json(
          { ok: false, error: error?.message || "Failed to create milestone." },
          { status: 500 }
        );
      }

      revalidateWorkspacePaths();
      return NextResponse.json({ ok: true, milestone });
    }

    if (action === "add_deliverable") {
      const projectId = typeof body?.projectId === "string" ? body.projectId.trim() : "";
      const title = typeof body?.title === "string" ? body.title.trim() : "";
      const category =
        typeof body?.category === "string" &&
        VALID_DELIVERABLE_CATEGORIES.has(body.category)
          ? body.category
          : "asset";
      const externalUrl =
        typeof body?.externalUrl === "string" && body.externalUrl.trim()
          ? body.externalUrl.trim()
          : null;
      const fileUrl =
        typeof body?.fileUrl === "string" && body.fileUrl.trim()
          ? body.fileUrl.trim()
          : null;
      const notes =
        typeof body?.notes === "string" && body.notes.trim()
          ? body.notes.trim()
          : null;
      const isFinal = Boolean(body?.isFinal);

      if (!projectId || !title || (!externalUrl && !fileUrl)) {
        return NextResponse.json(
          {
            ok: false,
            error: "Project ID, deliverable title, and either a link or uploaded file are required.",
          },
          { status: 400 }
        );
      }

      const { data: deliverable, error } = await adminSupabase
        .from("deliverables")
        .insert({
          project_id: projectId,
          title,
          category,
          external_url: externalUrl,
          file_url: fileUrl,
          notes,
          is_final: isFinal,
        })
        .select("*")
        .single();

      if (error || !deliverable) {
        return NextResponse.json(
          { ok: false, error: error?.message || "Failed to add deliverable." },
          { status: 500 }
        );
      }

      revalidateWorkspacePaths();
      return NextResponse.json({ ok: true, deliverable });
    }

    return NextResponse.json(
      { ok: false, error: "Unsupported action." },
      { status: 400 }
    );
  } catch (err) {
    console.error("Admin clients POST error:", err);
    return NextResponse.json(
      { ok: false, error: "Unexpected error processing request." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireStudioAdmin();
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const action = typeof body?.action === "string" ? body.action : "";
    const adminSupabase = createAdminClient();

    if (action === "update_project") {
      const id = typeof body?.id === "string" ? body.id.trim() : "";
      if (!id) {
        return NextResponse.json({ ok: false, error: "Project ID is required." }, { status: 400 });
      }

      const updates: Database["public"]["Tables"]["client_projects"]["Update"] = {
        updated_at: new Date().toISOString(),
      };
      if (typeof body?.status === "string" && VALID_PROJECT_STATUSES.has(body.status)) {
        updates.status = body.status as ProjectStatus;
      }
      if (typeof body?.currentPhase === "string" && body.currentPhase.trim()) {
        updates.current_phase = body.currentPhase.trim();
      }
      if (typeof body?.targetCompletionDate === "string") {
        updates.target_completion_date = body.targetCompletionDate.trim() || null;
      }

      const { data, error } = await adminSupabase
        .from("client_projects")
        .update(updates)
        .eq("id", id)
        .select("*")
        .single();

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      }

      revalidateWorkspacePaths();
      return NextResponse.json({ ok: true, project: data });
    }

    if (action === "update_milestone") {
      const id = typeof body?.id === "string" ? body.id.trim() : "";
      if (!id) {
        return NextResponse.json({ ok: false, error: "Milestone ID is required." }, { status: 400 });
      }

      const updates: Database["public"]["Tables"]["milestones"]["Update"] = {};
      if (typeof body?.status === "string" && VALID_MILESTONE_STATUSES.has(body.status)) {
        updates.status = body.status as MilestoneStatus;
        updates.completed_at = body.status === "completed" ? new Date().toISOString() : null;
      }
      if (typeof body?.dueDate === "string") {
        updates.due_date = body.dueDate.trim() || null;
      }
      if (typeof body?.title === "string" && body.title.trim()) {
        updates.title = body.title.trim();
      }

      const { data, error } = await adminSupabase
        .from("milestones")
        .update(updates)
        .eq("id", id)
        .select("*")
        .single();

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      }

      revalidateWorkspacePaths();
      return NextResponse.json({ ok: true, milestone: data });
    }

    if (action === "update_feedback") {
      const id = typeof body?.id === "string" ? body.id.trim() : "";
      const status = typeof body?.status === "string" ? body.status.trim() : "";
      if (!id || !VALID_FEEDBACK_STATUSES.has(status)) {
        return NextResponse.json(
          { ok: false, error: "Valid feedback ID and status are required." },
          { status: 400 }
        );
      }

      const { data, error } = await adminSupabase
        .from("project_feedback")
        .update({ status })
        .eq("id", id)
        .select("*")
        .single();

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      }

      revalidateWorkspacePaths();
      return NextResponse.json({ ok: true, feedback: data });
    }

    return NextResponse.json({ ok: false, error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    console.error("Admin clients PATCH error:", err);
    return NextResponse.json(
      { ok: false, error: "Unexpected error updating workspace." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireStudioAdmin();
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const id = searchParams.get("id");

    if (!id || !type) {
      return NextResponse.json(
        { ok: false, error: "Both type and id query parameters are required." },
        { status: 400 }
      );
    }

    const adminSupabase = createAdminClient();
    let error: { message: string } | null = null;

    if (type === "milestone") {
      ({ error } = await adminSupabase.from("milestones").delete().eq("id", id));
    } else if (type === "deliverable") {
      ({ error } = await adminSupabase.from("deliverables").delete().eq("id", id));
    } else if (type === "project") {
      ({ error } = await adminSupabase.from("client_projects").delete().eq("id", id));
    } else {
      return NextResponse.json({ ok: false, error: "Invalid delete type." }, { status: 400 });
    }

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    revalidateWorkspacePaths();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Admin clients DELETE error:", err);
    return NextResponse.json(
      { ok: false, error: "Unexpected error deleting item." },
      { status: 500 }
    );
  }
}
