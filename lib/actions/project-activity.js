"use server";

import { createClient } from "@/lib/supabase/server";
import { getUserFromClaims } from "@/lib/auth/current-user";
import { mapActivityEventRowToTimelineItem } from "@/lib/activity/map-project-activity-to-timeline";
import { overlayLiveUploaderIdentities } from "@/lib/auth/resolve-actor-identity";
import {
  isDemoProjectId,
  getDemoProjectActivityPageData,
  resolveDemoFreelancerFromSupabase,
} from "@/lib/data/demo-project";

function toShortDueLabel(iso) {
  if (!iso || typeof iso !== "string") return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "—";
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function formatTimelineRange(startIso, endIso) {
  const a = toShortDueLabel(startIso);
  const b = toShortDueLabel(endIso);
  if (a === "—" && b === "—") return "—";
  if (a === "—") return b;
  if (b === "—") return a;
  return `${a} — ${b}`;
}

function formatTotalFee(amount) {
  if (amount == null || amount === "") return "—";
  const n = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);
}

function sumMilestoneAmounts(milestones) {
  if (!Array.isArray(milestones)) return null;
  let sum = 0;
  let hasAmount = false;
  for (const m of milestones) {
    const n = parseFloat(m?.amount);
    if (!Number.isFinite(n)) continue;
    hasAmount = true;
    sum += n;
  }
  return hasAmount ? sum : null;
}

function mapMilestonesForSidebar(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map((m, i) => {
    const name = typeof m?.name === "string" ? m.name.trim() : "";
    const amount = m?.amount != null && m.amount !== "" ? String(m.amount) : "";
    const due = m?.dueDate != null && String(m.dueDate).trim() ? toShortDueLabel(String(m.dueDate)) : "";
    return {
      id: `m-${i}`,
      title: name || `Milestone ${i + 1}`,
      amount: amount.startsWith("$") ? amount : amount ? `$${amount}` : "—",
      delivery: due ? `Due ${due}` : "",
      completed: false,
    };
  });
}

function humanizeStatus(status) {
  const s = typeof status === "string" ? status.trim().toLowerCase() : "";
  if (!s) return "In progress";
  if (s === "active") return "In progress";
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * @param {string} projectId
 */
export async function getProjectActivityPageData(projectId) {
  const pid = typeof projectId === "string" ? projectId.trim() : "";
  if (!pid) {
    return { ok: false, error: "Missing project", project: null, activities: [] };
  }

  if (isDemoProjectId(pid)) {
    const supabase = await createClient();
    const user = await getUserFromClaims(supabase);
    const freelancer = await resolveDemoFreelancerFromSupabase(supabase, user);
    return getDemoProjectActivityPageData(freelancer);
  }

  const supabase = await createClient();
  const user = await getUserFromClaims(supabase);

  if (!user) {
    return { ok: false, error: "Not signed in", project: null, activities: [] };
  }

  const { data: projectRow, error: projectErr } = await supabase
    .from("projects")
    .select(
      "name, description, status, start_date, end_date, pricing_type, milestones, total_fee"
    )
    .eq("id", pid)
    .maybeSingle();

  if (projectErr || !projectRow) {
    return { ok: false, error: projectErr?.message || "Project not found", project: null, activities: [] };
  }

  const { data: events, error: eventsErr } = await supabase
    .from("project_activity_events")
    .select(
      "id, event_type, actor_id, actor_display_name, actor_avatar_url, payload, created_at"
    )
    .eq("project_id", pid)
    .order("created_at", { ascending: false })
    .limit(200);

  if (eventsErr) {
    return { ok: false, error: eventsErr.message, project: null, activities: [] };
  }

  const pricingType = projectRow.pricing_type === "milestone" ? "milestone" : "one-time";
  const milestones = mapMilestonesForSidebar(projectRow.milestones);
  const feeAmount =
    pricingType === "milestone"
      ? sumMilestoneAmounts(projectRow.milestones)
      : projectRow.total_fee;

  const project = {
    title: projectRow.name?.trim() || "Project",
    description: projectRow.description?.trim() || "",
    status: humanizeStatus(projectRow.status),
    dueDate: toShortDueLabel(projectRow.end_date),
    pricingType,
    sidebar: {
      status: humanizeStatus(projectRow.status),
      dueDate: toShortDueLabel(projectRow.end_date),
      milestones: pricingType === "milestone" ? milestones : undefined,
      timeline: formatTimelineRange(projectRow.start_date, projectRow.end_date),
      totalFee: formatTotalFee(feeAmount),
    },
  };

  const overlaidEvents = await overlayLiveUploaderIdentities(
    (events ?? []).map((row) => ({
      ...row,
      created_by: row.actor_id,
      created_by_display_name: row.actor_display_name,
      created_by_avatar_url: row.actor_avatar_url,
    })),
    supabase
  );

  const activities = overlaidEvents.map((row) =>
    mapActivityEventRowToTimelineItem(
      {
        ...row,
        actor_display_name: row.created_by_display_name,
        actor_avatar_url: row.created_by_avatar_url,
      },
      pid
    )
  );

  return { ok: true, error: null, project, activities };
}
