import { NextResponse } from "next/server";
import { Webhook } from "standardwebhooks";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  extractEmailAddress,
  parseChatReplyToAddress,
  stripEmailReplyText,
} from "@/lib/email/reply-by-email-token";
import { fetchProjectNotificationTargets } from "@/lib/notifications/project-notification-targets";
import { notifyPortalChatMessage } from "@/lib/notifications/trigger-portal-email";
import { enqueueFreelancerInboxChatMessage } from "@/lib/notifications/trigger-freelancer-inbox";
import { notifyPortalChatPushMessage } from "@/lib/notifications/trigger-portal-push";

export const runtime = "nodejs";

/**
 * Fetch full received email body from Resend Receiving API when the webhook
 * payload only includes `email_id`.
 * @param {string} emailId
 */
async function fetchResendReceivedEmail(emailId) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey || !emailId) return null;
  try {
    const res = await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) {
      console.error("[resend-inbound] fetch received email failed:", res.status);
      return null;
    }
    return await res.json();
  } catch (e) {
    console.error("[resend-inbound] fetch received email error:", e);
    return null;
  }
}

/**
 * Resend Inbound webhook: turns email replies to `reply+<token>@<RESEND_INBOUND_DOMAIN>`
 * into project chat messages.
 */
export async function POST(request) {
  const rawBody = await request.text();

  const webhookSecret = process.env.RESEND_WEBHOOK_SECRET?.trim();
  if (!webhookSecret && process.env.NODE_ENV !== "development") {
    console.error("[resend-inbound] RESEND_WEBHOOK_SECRET is not set; rejecting request.");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  }
  if (webhookSecret) {
    try {
      const wh = new Webhook(webhookSecret);
      // Resend sends Svix-style headers; standardwebhooks reads webhook-* names.
      wh.verify(rawBody, {
        "webhook-id": request.headers.get("svix-id") || "",
        "webhook-timestamp": request.headers.get("svix-timestamp") || "",
        "webhook-signature": request.headers.get("svix-signature") || "",
      });
    } catch (e) {
      console.error("[resend-inbound] signature verification failed:", e?.message || e);
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Resend wraps inbound events as { type: "email.received", data: { ... } }
  if (payload?.type && payload.type !== "email.received") {
    return NextResponse.json({ ok: true, ignored: payload.type });
  }

  const data = payload?.data && typeof payload.data === "object" ? payload.data : payload;
  const toList = [
    ...(Array.isArray(data?.to) ? data.to : data?.to ? [data.to] : []),
    ...(Array.isArray(data?.cc) ? data.cc : data?.cc ? [data.cc] : []),
  ];

  const target = parseChatReplyToAddress(toList);
  if (!target) {
    return NextResponse.json({ ok: true, ignored: "no_valid_reply_token" });
  }

  const fromEmail = extractEmailAddress(data?.from);
  if (!fromEmail) {
    return NextResponse.json({ ok: true, ignored: "missing_from" });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Admin client unavailable" }, { status: 500 });
  }

  // Verify sender belongs to this project and matches the signed recipient userId.
  const targets = await fetchProjectNotificationTargets(target.projectId);
  const matchedMember = targets.find(
    (t) =>
      t.userId === target.userId &&
      t.email &&
      t.email.trim().toLowerCase() === fromEmail
  );

  if (!matchedMember) {
    console.warn(
      "[resend-inbound] sender mismatch or not a project member:",
      fromEmail,
      target.projectId
    );
    return NextResponse.json({ ok: true, ignored: "unauthorized_sender" });
  }

  // Fetch full text/html from Resend Receiving API if not inline in webhook payload.
  let rawText = typeof data?.text === "string" ? data.text : "";
  let rawHtml = typeof data?.html === "string" ? data.html : "";
  if (!rawText.trim() && !rawHtml.trim() && typeof data?.email_id === "string") {
    const full = await fetchResendReceivedEmail(data.email_id);
    if (full) {
      rawText = typeof full.text === "string" ? full.text : "";
      rawHtml = typeof full.html === "string" ? full.html : "";
    }
  }

  const body = stripEmailReplyText(rawText, rawHtml);
  if (!body) {
    return NextResponse.json({ ok: true, ignored: "empty_body" });
  }

  const [{ data: profile }, { data: project }] = await Promise.all([
    admin
      .from("profiles")
      .select("full_name, avatar_url")
      .eq("id", target.userId)
      .maybeSingle(),
    admin
      .from("projects")
      .select("id, freelancer_id, name")
      .eq("id", target.projectId)
      .maybeSingle(),
  ]);

  if (!project?.id || !project?.freelancer_id) {
    return NextResponse.json({ ok: true, ignored: "project_not_found" });
  }

  const authorDisplayName =
    (typeof profile?.full_name === "string" && profile.full_name.trim()) ||
    fromEmail.split("@")[0] ||
    "Member";
  const authorAvatarUrl =
    (typeof profile?.avatar_url === "string" && profile.avatar_url.trim()) || null;

  let { data: conv } = await admin
    .from("project_conversations")
    .select("id")
    .eq("project_id", project.id)
    .maybeSingle();

  if (!conv?.id) {
    const { data: createdConv, error: convErr } = await admin
      .from("project_conversations")
      .insert({ project_id: project.id })
      .select("id")
      .maybeSingle();
    if (convErr || !createdConv?.id) {
      console.error("[resend-inbound] create project_conversations:", convErr?.message);
      return NextResponse.json({ error: "Conversation lookup failed" }, { status: 500 });
    }
    conv = createdConv;
  }

  const { data: inserted, error: insertErr } = await admin
    .from("project_messages")
    .insert({
      conversation_id: conv.id,
      author_id: target.userId,
      author_display_name: authorDisplayName,
      author_avatar_url: authorAvatarUrl,
      body,
    })
    .select("id, created_at")
    .maybeSingle();

  if (insertErr) {
    console.error("[resend-inbound] insert project_messages:", insertErr.message);
    return NextResponse.json({ error: "Insert failed" }, { status: 500 });
  }

  const preview = body.length > 220 ? `${body.slice(0, 219).trim()}…` : body;

  void notifyPortalChatMessage({
    projectId: project.id,
    projectFreelancerId: project.freelancer_id,
    actorUserId: target.userId,
    actorName: authorDisplayName,
    actorAvatarUrl: authorAvatarUrl,
    preview,
  });

  enqueueFreelancerInboxChatMessage({
    projectId: project.id,
    freelancerId: project.freelancer_id,
    messageId: inserted?.id,
    actorUserId: target.userId,
    actorName: authorDisplayName,
    actorAvatarUrl: authorAvatarUrl,
    preview,
    createdAt: inserted?.created_at,
    projectName: project.name,
  });

  notifyPortalChatPushMessage({
    projectId: project.id,
    projectFreelancerId: project.freelancer_id,
    actorUserId: target.userId,
    actorName: authorDisplayName,
    preview,
  });

  return NextResponse.json({ ok: true, messageId: inserted?.id ?? null });
}
