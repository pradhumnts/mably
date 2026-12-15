"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import dynamic from "next/dynamic";
import { MessageCircle } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { usePortalProject } from "../project-portal-shell";
import {
  getProjectChatBootstrap,
  markProjectChatRead,
} from "@/lib/actions/project-chat";
import { DEMO_CLIENT_USER_ID, isDemoProjectId } from "@/lib/data/demo-project";
import { toast } from "sonner";

const RealtimeChat = dynamic(
  () => import("@/components/realtime-chat").then((m) => m.RealtimeChat),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Loading chat…
      </div>
    ),
  }
);

export default function ProjectMessagesPage() {
  const params = useParams();
  const projectId = String(params.projectId || "");
  const { meta, sidebar, dashboard } = usePortalProject();
  const userRole = meta?.isFreelancer ? "freelancer" : "client";

  const [boot, setBoot] = useState(null);
  const [bootError, setBootError] = useState(null);
  const [loading, setLoading] = useState(true);

  const clientAvatar = (boot?.header?.clientAvatar ?? sidebar?.clientAvatar) ?? null;
  const freelancerAvatar =
    (boot?.header?.freelancerAvatar ?? dashboard?.freelancerAvatar) ?? null;
  const projectLogo = (boot?.header?.projectLogo ?? sidebar?.logo) ?? null;
  const clientName =
    boot?.header?.clientName?.trim() || sidebar?.clientName || "Client";
  const freelancerName =
    boot?.header?.freelancerName?.trim() ||
    dashboard?.freelancerName ||
    "Freelancer";
  const projectName =
    boot?.header?.projectName?.trim() || sidebar?.projectName || "Project";
  const viewerName =
    meta?.viewer?.name?.trim() ||
    (userRole === "client" ? clientName : freelancerName);
  const viewerAvatar =
    meta?.viewer?.avatar ??
    (userRole === "client" ? clientAvatar : freelancerAvatar);
  const senderDisplayName = userRole === "client" ? viewerName : freelancerName;
  const selfAvatarUrl = userRole === "client" ? viewerAvatar : freelancerAvatar;
  const headerName = userRole === "client" ? freelancerName : clientName;
  const headerAvatar = userRole === "client" ? freelancerAvatar : clientAvatar;

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    setLoading(true);
    setBootError(null);
    void (async () => {
      const r = await getProjectChatBootstrap(projectId);
      if (cancelled) return;
      if (!r.ok) {
        setBoot(null);
        setBootError(r.error || "Could not load messages");
        setLoading(false);
        toast.error(r.error || "Could not load messages");
        return;
      }
      setBoot(r);
      setLoading(false);
      if (r.conversationId) {
        const mark = await markProjectChatRead(projectId, String(r.conversationId));
        if (cancelled || !mark.ok) return;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId, userRole]);

  const onRemoteMessage = useCallback(() => {}, []);

  const initialMessages = useMemo(() => boot?.messages ?? [], [boot]);
  const isDemoChat = isDemoProjectId(projectId);
  const effectiveCurrentUserId =
    isDemoChat && userRole === "client"
      ? DEMO_CLIENT_USER_ID
      : (boot?.currentUserId ?? null);
  const chatDisabled = Boolean(bootError || !boot?.conversationId);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-background">
      <div className="flex shrink-0 items-center gap-3 border-b border-border/70 px-4 py-3 sm:px-5">
        <Avatar className="h-10 w-10 shrink-0 border border-border/80 sm:h-11 sm:w-11">
          <AvatarImage src={headerAvatar || undefined} alt={headerName} />
          <AvatarFallback>{headerName.charAt(0)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">
            {headerName}
          </p>
          <p className="truncate text-xs text-muted-foreground">{projectName}</p>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col">
        {bootError && !loading ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
            <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <MessageCircle className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-foreground">
              Couldn&apos;t load this chat
            </p>
            <p className="text-sm text-muted-foreground">{bootError}</p>
          </div>
        ) : loading || !boot?.conversationId ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            Loading chat…
          </div>
        ) : (
          <RealtimeChat
            key={isDemoChat ? `demo-${userRole}` : boot.conversationId}
            projectId={projectId}
            conversationId={boot.conversationId}
            currentUserId={effectiveCurrentUserId}
            initialMessages={initialMessages}
            userRole={userRole}
            clientAvatar={clientAvatar}
            freelancerAvatar={freelancerAvatar}
            projectLogo={projectLogo}
            senderDisplayName={senderDisplayName}
            selfAvatarUrl={selfAvatarUrl}
            onRemoteMessage={onRemoteMessage}
            disabled={chatDisabled}
            messagesLoading={loading && !Array.isArray(boot?.messages)}
            wideBubbles
          />
        )}
      </div>
    </div>
  );
}
