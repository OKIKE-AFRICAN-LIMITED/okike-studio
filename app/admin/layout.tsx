import { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedStudioUser } from "@/lib/admin-auth";
import { AdminLayoutShell } from "@/components/admin/admin-layout-shell";

export const metadata = {
  title: "Studio Admin | OKIKE Studio",
  description: "Internal content management and lead pipeline command center.",
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { user, isAdmin } = await getAuthenticatedStudioUser();

  if (!user) {
    redirect("/login?role=admin&redirectTo=/admin");
  }

  if (!isAdmin) {
    redirect("/portal");
  }

  return (
    <AdminLayoutShell userEmail={user.email || "studio@okikeenterprises.com"}>
      {children}
    </AdminLayoutShell>
  );
}
