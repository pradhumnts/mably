import { redirect } from "next/navigation";
import { getProjectPortalBundle } from "@/lib/data/project-portal";
import { resolveProjectEmailBranding } from "@/lib/email/resolve-project-email-branding";
import { ProjectWelcome } from "@/components/project-welcome/project-welcome";

export async function generateMetadata({ params }) {
  const { projectId } = await params;
  const branding = await resolveProjectEmailBranding(projectId);
  return {
    title: branding.whiteLabel
      ? `Welcome - ${branding.brandName}`
      : "Welcome - Mably",
    description: "Welcome to your project portal",
  };
}

export default async function ProjectWelcomePage({ params }) {
  const { projectId } = await params;
  const [bundle, branding] = await Promise.all([
    getProjectPortalBundle(projectId),
    resolveProjectEmailBranding(projectId),
  ]);
  if (!bundle) {
    redirect("/");
  }

  const projectData = {
    id: bundle.welcome.id,
    clientName: bundle.welcome.clientName,
    hasQuestions: bundle.welcome.hasQuestions,
    questions: bundle.welcome.questions,
    welcomeMessage: bundle.welcome.welcomeMessage,
  };

  const welcomeBranding = branding.whiteLabel
    ? {
        whiteLabel: true,
        brandName: branding.brandName,
        logoUrl: branding.logoUrl,
      }
    : null;

  return <ProjectWelcome projectData={projectData} branding={welcomeBranding} />;
}
