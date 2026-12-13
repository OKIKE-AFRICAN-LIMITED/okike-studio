import { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedStudioUser } from "@/lib/admin-auth";
import { PortalLayoutShell } from "@/components/portal/portal-layout-shell";

export const metadata = {
  title: "Client Workspace | OKIKE Studio",
  description: "Private client workspace for project milestones, deliverables, and proposals.",
};

export default async function PortalLayout({ children }: { children: ReactNode }) {
  const { user, isAdmin, profile } = await getAuthenticatedStudioUser();

  if (!user) {
    redirect("/login?redirectTo=/portal");
  }

  const userEmail = user.email || "";
  const companyName = profile?.company_name || "Client Workspace";
  const fullName = profile?.full_name || userEmail.split("@")[0] || "Client Partner";

  return (
    <PortalLayoutShell
      userEmail={userEmail}
      companyName={companyName}
      fullName={fullName}
      isAdmin={isAdmin}
    >
      {children}
    </PortalLayoutShell>
  );
}
