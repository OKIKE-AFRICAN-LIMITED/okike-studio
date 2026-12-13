import { createAdminClient } from "@/lib/supabase/admin";
import { EnquiriesManager, type EnquiryItem } from "@/components/admin/enquiries-manager";

export const metadata = {
  title: "Inquiries CRM | Studio Admin | OKIKE Studio",
  description: "Lead triage, proposals, and project onboarding pipeline.",
};

export const dynamic = "force-dynamic";

export default async function AdminEnquiriesPage({
  searchParams,
}: {
  searchParams?: Promise<{ id?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : {};
  const initialSelectedId = resolvedParams?.id || undefined;
  let leads: EnquiryItem[] = [];

  try {
    const supabase = createAdminClient();
    const { data: dbLeads } = await supabase
      .from("enquiries")
      .select("*")
      .order("created_at", { ascending: false });

    if (dbLeads && dbLeads.length > 0) {
      leads = dbLeads.map((row) => ({
        id: row.id,
        client_name: row.client_name,
        client_email: row.client_email,
        client_company: row.client_company,
        services: Array.isArray(row.services) ? (row.services as string[]) : [],
        package_selected: row.package_selected,
        scope_answers: (row.scope_answers as Record<string, string>) || {},
        budget_range: row.budget_range,
        timeline: row.timeline,
        status: row.status as EnquiryItem["status"],
        admin_notes: row.admin_notes,
        ai_summary: row.ai_summary,
        ai_tags: (row.ai_tags as Record<string, unknown>) || null,
        ai_spam_score: row.ai_spam_score,
        assistant_used: row.assistant_used,
        ai_recommended_package: row.ai_recommended_package,
        created_at: new Date(row.created_at).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
      }));
    }
  } catch {
    // Graceful fallback to clean empty list
  }

  return (
    <EnquiriesManager
      initialEnquiries={leads}
      initialSelectedId={initialSelectedId}
    />
  );
}
