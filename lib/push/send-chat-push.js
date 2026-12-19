import { createAdminClient } from "@/lib/supabase/admin";
import { deliverPushPayload } from "@/lib/push/deliver-push";
import { deliverExpoPushToUsers } from "@/lib/push/deliver-expo-push";
import { formatChatPushBody } from "@/lib/push/format-chat-push-body";
import { resolvePushSiteOrigin } from "@/lib/push/site-origin";
import { fetchProjectNotificationTargets } from "@/lib/notifications/project-notification-targets";
import { resolveProjectEmailBranding } from "@/lib/email/resolve-project-email-branding";

/**
 * Send Web Push + Expo push for a new chat message to everyone on the project except the sender.
 *
 * @param {{
 *   projectId: string;
 *   projectFreelancerId: string;
 *   actorUserId: string;
 *   actorName: string;
 *   preview: string;
 *   isVoice?: boolean;
 *   voiceDurationMs?: number;
 * }} params
 */
export async function sendChatPushNotifications(params) {
  const admin = createAdminClient();
  if (!admin) {
    if (process.env.NODE_ENV === "development") {
      console.info("[push] Skipping chat push — set SUPABASE_SERVICE_ROLE_KEY.");
    }
    return;
  }

  const pid = String(params.projectId || "").trim();
  const actorUserId = String(params.actorUserId || "").trim();
  if (!pid || !actorUserId) return;

  const targets = await fetchProjectNotificationTargets(pid);
  const recipients = targets.filter(
    (t) =>
      t.userId &&
      t.userId !== actorUserId &&
      t.prefs?.newMessages !== false
  );

  if (!recipients.length) return;

  const userIds = [...new Set(recipients.map((r) => r.userId).filter(Boolean))];

  const [{ data: subs }, { data: project }, branding] = await Promise.all([
    admin
      .from("push_subscriptions")
      .select("id, user_id, endpoint, p256dh, auth")
      .in("user_id", userIds),
    admin.from("projects").select("name").eq("id", pid).maybeSingle(),
    resolveProjectEmailBranding(pid),
  ]);

  const projectName = (project?.name ?? "").trim() || "Project";
  const actorName = (params.actorName ?? "").trim() || "Someone";
  const body = formatChatPushBody(params.preview, {
    isVoice: params.isVoice,
    durationMs: params.voiceDurationMs,
  });
  const title = `${actorName} · ${projectName}`;
  const origin = resolvePushSiteOrigin();
  const url = `${origin}/project/${pid}/messages`;
  const icon = branding.whiteLabel
    ? branding.logoUrl || undefined
    : `${origin}/images/Logo-SVG.svg`;
  const webPayload = JSON.stringify({
    title,
    body,
    url,
    ...(icon ? { icon } : {}),
    tag: `mably-chat-${pid}`,
  });

  const expoData = {
    type: "unread_chat",
    projectId: pid,
    href: `/project/${pid}/messages`,
  };

  await Promise.all([
    subs?.length ? deliverPushPayload(webPayload, subs) : Promise.resolve(),
    deliverExpoPushToUsers(userIds, { title, body, data: expoData }),
  ]);
}
