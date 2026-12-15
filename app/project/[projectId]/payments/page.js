import { redirect } from "next/navigation";
import { listProjectInvoices } from "@/lib/actions/project-invoices";
import { getProjectPortalBundle } from "@/lib/data/project-portal";
import {
  isDemoProjectId,
  getDemoProjectPortalBundle,
} from "@/lib/data/demo-project";
import ProjectPayments from "./payments-page-client";

export default async function ProjectPaymentsPage({ params }) {
  const { projectId } = await params;
  const pid = String(projectId);

  const bundle = isDemoProjectId(pid)
    ? getDemoProjectPortalBundle(null)
    : await getProjectPortalBundle(pid);

  if (bundle?.meta?.hidePaymentsPage) {
    redirect(`/project/${pid}/dashboard`);
  }

  const initialData = await listProjectInvoices(pid);
  return <ProjectPayments initialData={initialData} />;
}
