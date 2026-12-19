import { NextResponse } from "next/server";
import { createClientFromBearerRequest } from "@/lib/supabase/bearer";
import { notifyPortalChatMessage } from "@/lib/notifications/trigger-portal-email";
import { enqueueFreelancerInboxChatMessage } from "@/lib/notifications/trigger-freelancer-inbox";
import { notifyPortalChatPushMessage } from "@/lib/notifications/trigger-portal-push";
export const runtime = "nodejs";

function previewFromMessageBody(raw) {
  return String(raw ?? "")
    .replace(/@\[(?:file|link):[^|\]]+\|([^\]]+)\]/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Mobile chat notify: email + freelancer inbox + push after a successful insert.
 * Auth: Authorization Bearer <supabase access_token>
 * Body: { projectId, messageId, preview?, isVoice?, voiceDurationMs? }
 */
export async function POST(request) {
  try {
    const supabase = createClientFromBearerRequest(request);
    if (!supabase) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const projectId = String(body?.projectId || "").trim();
    const messageId = String(body?.messageId || "").trim();
    if (!projectId || !messageId) {
      return NextResponse.json(
        { ok: false, error: "projectId and messageId are required" },
        { status: 400 }
      );
    }

    const { data: message, error: msgErr } = await supabase
      .from("project_messages")
      .select(
        "id, conversation_id, author_id, author_display_name, author_avatar_url, body, created_at, voice_note_storage_path, voice_note_duration_ms"
      )
      .eq("id", messageId)
      .maybeSingle();

    if (msgErr || !message) {
      return NextResponse.json(
        { ok: false, error: msgErr?.message || "Message not found" },
        { status: 404 }
      );
    }

    if (message.author_id !== user.id) {
      return NextResponse.json(
        { ok: false, error: "You can only notify for your own messages" },
        { status: 403 }
      );
    }

    const { data: conv } = await supabase
      .from("project_conversations")
      .select("id, project_id")
      .eq("id", message.conversation_id)
      .maybeSingle();

    if (!conv || conv.project_id !== projectId) {
      return NextResponse.json({ ok: false, error: "Invalid conversation" }, { status: 400 });
    }

    const { data: project } = await supabase
      .from("projects")
      .select("id, freelancer_id, name")
      .eq("id", projectId)
      .maybeSingle();

    if (!project?.freelancer_id) {
      return NextResponse.json({ ok: false, error: "Project not found" }, { status: 404 });
    }

    const isVoice = Boolean(
      body?.isVoice || message.voice_note_storage_path
    );
    const voiceDurationMs =
      body?.voiceDurationMs != null
        ? Number(body.voiceDurationMs)
        : message.voice_note_duration_ms != null
          ? Number(message.voice_note_duration_ms)
          : null;

    const previewFromBody =
      typeof body?.preview === "string" ? body.preview.trim() : "";
    const preview =
      previewFromBody ||
      (isVoice
        ? "Voice note"
        : previewFromMessageBody(message.body) || "New message");

    const actorName =
      message.author_display_name?.trim() ||
      user.email?.split("@")[0] ||
      "Member";
    const actorAvatarUrl = message.author_avatar_url ?? null;

    void notifyPortalChatMessage({
      projectId,
      projectFreelancerId: project.freelancer_id,
      actorUserId: user.id,
      actorName,
      actorAvatarUrl,
      preview,
    });

    enqueueFreelancerInboxChatMessage({
      projectId,
      freelancerId: project.freelancer_id,
      messageId: message.id,
      actorUserId: user.id,
      actorName,
      actorAvatarUrl,
      preview,
      createdAt: message.created_at,
      projectName: project.name,
    });

    notifyPortalChatPushMessage({
      projectId,
      projectFreelancerId: project.freelancer_id,
      actorUserId: user.id,
      actorName,
      preview,
      isVoice,
      voiceDurationMs: Number.isFinite(voiceDurationMs) ? voiceDurationMs : null,
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[notify/chat-message]", e);
    return NextResponse.json(
      { ok: false, error: "Could not send notifications" },
      { status: 500 }
    );
  }
}
