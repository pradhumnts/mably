import { createClient } from "@/lib/supabase/server";
import { listProjectsForCurrentUser } from "@/lib/data/projects";
import { getFreelancerPortalOrigin } from "@/lib/portal-domains-server";
import { ProjectsPageClient } from "./projects-page-client";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const supabase = await createClient();
  const [initialProjects, { data: { user } }] = await Promise.all([
    listProjectsForCurrentUser(),
    supabase.auth.getUser(),
  ]);
  const portalOrigin = user?.id ? await getFreelancerPortalOrigin(user.id) : "";

  return (
    <ProjectsPageClient
      initialProjects={initialProjects}
      portalOrigin={portalOrigin}
    />
  );
}
