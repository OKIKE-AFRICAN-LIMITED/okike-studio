import { createAdminClient } from "@/lib/supabase/admin";
import {
  ClientsManager,
  type AdminClientProject,
  type AdminFeedbackItem,
  type AdminProfileOption,
} from "@/components/admin/clients-manager";

export const metadata = {
  title: "Client Spaces | Studio Admin | OKIKE Studio",
  description: "Manage client accounts, project spaces, phases, and assets.",
};

export const dynamic = "force-dynamic";

export default async function AdminClientsPage() {
  let hydratedProjects: AdminClientProject[] = [];
  let profileOptions: AdminProfileOption[] = [];
  let unassignedFeedback: AdminFeedbackItem[] = [];

  try {
    const supabase = createAdminClient();

    const [
      { data: projectsData },
      { data: profilesData },
      { data: milestonesData },
      { data: deliverablesData },
      { data: feedbackData },
    ] = await Promise.all([
      supabase
        .from("client_projects")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("id, email, full_name, company_name")
        .order("created_at", { ascending: false }),
      supabase
        .from("milestones")
        .select("*")
        .order("order_index", { ascending: true }),
      supabase
        .from("deliverables")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("project_feedback")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

    profileOptions = (profilesData || []).map((p) => ({
      id: p.id,
      email: p.email,
      full_name: p.full_name,
      company_name: p.company_name,
    }));

    const profileMap = new Map(profileOptions.map((p) => [p.id, p]));
    const allFeedback = (feedbackData || []) as AdminFeedbackItem[];
    unassignedFeedback = allFeedback.filter((f) => !f.project_id);

    hydratedProjects = (projectsData || []).map((p) => {
      const clientProfile = profileMap.get(p.client_id);
      return {
        id: p.id,
        client_id: p.client_id,
        name: p.name,
        current_phase: p.current_phase,
        status: p.status,
        start_date: p.start_date,
        target_completion_date: p.target_completion_date,
        created_at: p.created_at,
        clientName:
          clientProfile?.full_name ||
          clientProfile?.email?.split("@")[0] ||
          "Client Partner",
        clientCompany: clientProfile?.company_name || p.name,
        clientEmail: clientProfile?.email || "",
        milestones: (milestonesData || []).filter((m) => m.project_id === p.id),
        deliverables: (deliverablesData || []).filter((d) => d.project_id === p.id),
        feedback: allFeedback.filter((f) => f.project_id === p.id),
      };
    });
  } catch {
    // Graceful clean slate fallback
  }

  return (
    <ClientsManager
      initialProjects={hydratedProjects}
      profiles={profileOptions}
      unassignedFeedback={unassignedFeedback}
    />
  );
}
