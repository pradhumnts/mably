"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Calendar,
  CheckSquare2,
  ChevronDown,
  ChevronRight,
  CreditCard,
  ExternalLink,
  Folder,
  Loader2,
  MessageCircle,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { usePortalProject } from "../project-portal-shell";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { portalMobileNavBarClass } from "@/lib/ui/page-chrome";
import { BookCallCard } from "@/components/book-call-card";
import { PortalBrandBackdrop } from "@/components/portal-brand-backdrop";
import { getPortalHomeBriefing } from "@/lib/actions/project-portal-briefing";
import { savePortalDashboardCustomShortcuts } from "@/lib/actions/project-portal-settings";
import {
  MAX_DASHBOARD_CUSTOM_SHORTCUTS,
  normalizeDashboardShortcutHref,
} from "@/lib/portal/dashboard-custom-shortcuts";
import { stripSimpleRichTextHtml } from "@/lib/html/simple-rich-text";
import { ActionDescriptionView } from "@/components/actions/action-description-view";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

function greetingForNow() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/**
 * @param {string} type
 */
function attentionIcon(type) {
  if (type === "approval") return Folder;
  if (type === "invoice") return CreditCard;
  return CheckSquare2;
}

/**
 * @param {{ items: Array<{ id: string; type: string; title: string; subtitle: string; href: string }> }} props
 */
function AttentionList({ items }) {
  const scrollRef = useRef(/** @type {HTMLUListElement | null} */ (null));
  const [canScrollMore, setCanScrollMore] = useState(false);
  const scrollable = items.length > 5;

  useEffect(() => {
    if (!scrollable) {
      setCanScrollMore(false);
      return;
    }

    const el = scrollRef.current;
    if (!el) return;

    const update = () => {
      const remaining = el.scrollHeight - el.scrollTop - el.clientHeight;
      setCanScrollMore(remaining > 8);
    };

    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [scrollable, items]);

  const scrollForMore = () => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ top: Math.round(el.clientHeight * 0.75), behavior: "smooth" });
  };

  return (
    <div className="relative">
      <ul
        ref={scrollRef}
        className={cn(
          "divide-y divide-zinc-200/70",
          scrollable && "max-h-[22.5rem] overflow-y-auto overscroll-contain"
        )}
      >
        {items.map((item) => {
          const Icon = attentionIcon(item.type);
          return (
            <li key={item.id}>
              <Link
                href={item.href}
                className="flex items-center gap-3 px-5 py-4 transition-colors hover:bg-white/70"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-zinc-100/90 text-zinc-700">
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-zinc-900">
                    {item.title}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-zinc-500">
                    {item.subtitle}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
              </Link>
            </li>
          );
        })}
      </ul>

      <div
        aria-hidden={!canScrollMore}
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 h-16 transition-opacity duration-300",
          canScrollMore ? "opacity-100" : "opacity-0"
        )}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-white via-white/90 to-transparent" />
        <button
          type="button"
          tabIndex={canScrollMore ? 0 : -1}
          aria-label="Scroll for more items"
          onClick={scrollForMore}
          className={cn(
            "pointer-events-auto absolute bottom-2.5 left-1/2 inline-flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-600 shadow-[0_6px_18px_-8px_rgba(24,24,27,0.55)] transition-[transform,box-shadow] hover:scale-105 hover:text-zinc-900 hover:shadow-[0_8px_22px_-8px_rgba(24,24,27,0.6)]",
            !canScrollMore && "pointer-events-none"
          )}
        >
          <ChevronDown className="h-4 w-4" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}

/**
 * @param {{
 *   projectId: string;
 *   isFreelancer: boolean;
 *   isDemo?: boolean;
 *   greetName: string;
 *   otherPartyName: string;
 *   projectName: string;
 *   initialCustomShortcuts?: { id: string; label: string; href: string }[];
 *   homepageMessage?: string | null;
 *   initialBriefing?: any;
 * }} props
 */
function PortalHome({
  projectId,
  isFreelancer,
  isDemo = false,
  greetName,
  otherPartyName,
  projectName,
  initialCustomShortcuts = [],
  homepageMessage = null,
  initialBriefing,
}) {
  const router = useRouter();
  const hasInitialBriefing = Boolean(initialBriefing?.ok);
  const [loading, setLoading] = useState(!hasInitialBriefing);
  const [attention, setAttention] = useState(
    /** @type {() => any[]} */ (() => (hasInitialBriefing ? initialBriefing.attention || [] : []))
  );
  const [latest, setLatest] = useState(
    /** @type {() => null | { id: string; label: string; when: string; href: string }} */ (
      () => (hasInitialBriefing ? initialBriefing.latest || null : null)
    )
  );
  const [revealKey, setRevealKey] = useState(0);
  const [customShortcuts, setCustomShortcuts] = useState(
    () => (Array.isArray(initialCustomShortcuts) ? initialCustomShortcuts : [])
  );
  const [addOpen, setAddOpen] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newHref, setNewHref] = useState("");
  const [savingShortcut, setSavingShortcut] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(
    /** @type {null | { id: string; label: string }} */ (null)
  );

  useEffect(() => {
    setCustomShortcuts(Array.isArray(initialCustomShortcuts) ? initialCustomShortcuts : []);
  }, [initialCustomShortcuts]);

  useEffect(() => {
    if (hasInitialBriefing) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const res = await getPortalHomeBriefing(projectId, {
        demoAsClient: !isFreelancer,
      });
      if (cancelled) return;
      if (!res.ok) {
        setAttention([]);
        setLatest(null);
      } else {
        setAttention(res.attention || []);
        setLatest(res.latest || null);
      }
      setLoading(false);
      setRevealKey((k) => k + 1);
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId, isFreelancer, hasInitialBriefing]);

  const greeting = useMemo(() => greetingForNow(), []);
  const hasAttention = attention.length > 0;
  const name = greetName || "there";
  const other = otherPartyName || (isFreelancer ? "your client" : "your freelancer");
  const otherFirst = other.split(/\s+/)[0] || other;

  const emptyCopy = isFreelancer
    ? `Everything looks clear for now. You’re all caught up on ${projectName}.`
    : `Everything looks clear for now. ${other} will share the next update here.`;

  const attentionCopy = isFreelancer
    ? "A few things need your attention on this project."
    : "A few things need you to keep the project moving.";

  const homepageNote =
    typeof homepageMessage === "string" && stripSimpleRichTextHtml(homepageMessage)
      ? homepageMessage
      : "";

  const builtInShortcuts = [
    {
      id: "library",
      label: "Library",
      href: `/project/${projectId}/library/files`,
      Icon: Folder,
    },
    {
      id: "actions",
      label: "Actions",
      href: `/project/${projectId}/actions`,
      Icon: CheckSquare2,
    },
    {
      id: "message",
      label: `Message ${otherFirst}`,
      href: `/project/${projectId}/messages`,
      Icon: MessageCircle,
    },
    {
      id: "activity",
      label: "Activity",
      href: `/project/${projectId}/activity`,
      Icon: Calendar,
    },
  ];

  const customShortcutItems = customShortcuts.map((item) => ({
    ...item,
    Icon: ExternalLink,
    custom: true,
  }));

  const canAddCustom =
    isFreelancer && customShortcuts.length < MAX_DASHBOARD_CUSTOM_SHORTCUTS;

  const persistCustomShortcuts = async (next) => {
    setSavingShortcut(true);
    try {
      const r = await savePortalDashboardCustomShortcuts(projectId, next);
      if (!r.ok) {
        toast.error(r.error || "Could not save custom button");
        return false;
      }
      setCustomShortcuts(r.shortcuts || next);
      router.refresh();
      return true;
    } finally {
      setSavingShortcut(false);
    }
  };

  const handleAddCustom = async () => {
    const label = newLabel.trim().slice(0, 40);
    const href = normalizeDashboardShortcutHref(newHref);
    if (!label) {
      toast.error("Enter a label");
      return;
    }
    if (!href) {
      toast.error("Enter a valid link (https://… or /path)");
      return;
    }
    if (customShortcuts.length >= MAX_DASHBOARD_CUSTOM_SHORTCUTS) {
      toast.error(`You can add up to ${MAX_DASHBOARD_CUSTOM_SHORTCUTS} custom buttons`);
      return;
    }

    const next = [
      ...customShortcuts,
      {
        id:
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `custom-${Date.now()}`,
        label,
        href,
      },
    ];
    const ok = await persistCustomShortcuts(next);
    if (!ok) return;
    setNewLabel("");
    setNewHref("");
    setAddOpen(false);
    toast.success("Custom button added");
  };

  const handleConfirmRemoveCustom = async () => {
    if (!removeTarget) return;
    const next = customShortcuts.filter((s) => s.id !== removeTarget.id);
    const ok = await persistCustomShortcuts(next);
    if (!ok) return;
    setRemoveTarget(null);
    toast.success("Custom button removed");
  };

  const pillClass =
    "inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/70 px-4 py-2.5 text-sm font-medium text-zinc-800 shadow-[0_8px_24px_-18px_rgba(24,24,27,0.5)] backdrop-blur-md transition-[background-color,box-shadow,scale] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white hover:scale-[1.03] hover:shadow-[0_10px_28px_-16px_rgba(24,24,27,0.45)]";

  const enter = (delayClass = "") =>
    cn(
      "[animation-fill-mode:backwards] animate-in fade-in slide-in-from-bottom-3 duration-500 ease-out",
      delayClass
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-12 md:px-12 lg:px-20 lg:py-16">
      <div className="mx-auto w-full max-w-xl">
        <p className={cn("mb-2 text-sm font-medium text-zinc-600/90", enter())}>
          {projectName}
        </p>
        <h1
          className={cn(
            "text-pretty text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl",
            enter("delay-75")
          )}
        >
          {greeting}, {name}
        </h1>

        {loading ? (
          <div className={cn("mt-3 space-y-10", enter("delay-100"))}>
            <div className="h-5 max-w-md animate-pulse rounded-full bg-white/45" />
            <div className="space-y-3">
              <div className="h-28 animate-pulse rounded-[28px] bg-white/50" />
              <div className="h-12 animate-pulse rounded-full bg-white/40" />
            </div>
          </div>
        ) : (
          <div key={revealKey}>
            {homepageNote ? (
              <ActionDescriptionView
                html={homepageNote}
                projectId={projectId}
                emptyLabel=""
                className={cn(
                  "mt-3 text-base leading-relaxed text-zinc-700 sm:text-lg",
                  "[&_a:not(.action-mention-chip)]:text-zinc-900",
                  enter()
                )}
              />
            ) : null}

            {hasAttention || !homepageNote ? (
              <p
                className={cn(
                  homepageNote ? "mt-2" : "mt-3",
                  "text-base leading-relaxed text-zinc-600 sm:text-lg",
                  enter(homepageNote ? "delay-75" : "")
                )}
              >
                {hasAttention ? attentionCopy : emptyCopy}
              </p>
            ) : null}

            {hasAttention ? (
              <section
                className={cn(
                  "mt-10 overflow-hidden rounded-[28px] border border-white/70 bg-white/75 shadow-[0_12px_40px_-24px_rgba(24,24,27,0.35)] backdrop-blur-md",
                  enter("delay-100")
                )}
              >
                <div className="flex items-center gap-2 border-b border-zinc-200/70 px-5 py-4">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/15 text-amber-700">
                    <Sparkles className="h-3.5 w-3.5" strokeWidth={2} />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-zinc-900">
                      Needs your attention
                    </p>
                    <p className="text-xs text-zinc-500">
                      {attention.length === 1
                        ? "1 item"
                        : `${attention.length} items`}
                    </p>
                  </div>
                </div>
                <AttentionList items={attention} />
              </section>
            ) : null}

            {latest ? (
              <Link
                href={latest.href}
                className={cn(
                  "mt-4 flex items-start gap-3 rounded-[24px] border border-white/60 bg-white/55 px-5 py-4 shadow-sm backdrop-blur-md transition-colors hover:bg-white/75",
                  !hasAttention && "mt-10",
                  enter(hasAttention ? "delay-150" : "delay-100")
                )}
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-900/5 text-zinc-600">
                  <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium uppercase tracking-[0.12em] text-zinc-500">
                    Latest
                  </span>
                  <span className="mt-1 block text-sm font-medium leading-snug text-zinc-900">
                    {latest.label}
                  </span>
                  {latest.when ? (
                    <span className="mt-1 block text-xs text-zinc-500">
                      {latest.when}
                    </span>
                  ) : null}
                </span>
                <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-zinc-400" />
              </Link>
            ) : null}

            <div
              className={cn(
                "flex flex-wrap gap-2",
                hasAttention || latest ? "mt-8" : "mt-10",
                enter(
                  hasAttention && latest
                    ? "delay-200"
                    : hasAttention || latest
                      ? "delay-150"
                      : "delay-100"
                )
              )}
            >
              {builtInShortcuts.map((item) => {
                const Icon = item.Icon;
                return (
                  <Link key={item.id} href={item.href} className={pillClass}>
                    <Icon className="h-4 w-4 text-zinc-500" strokeWidth={1.75} />
                    {item.label}
                  </Link>
                );
              })}

              {customShortcutItems.map((item) => {
                const Icon = item.Icon;
                const isExternal = /^https?:\/\//i.test(item.href);
                return (
                  <span
                    key={item.id}
                    className="group/custom relative inline-flex"
                  >
                    <Link
                      href={item.href}
                      target={isExternal ? "_blank" : undefined}
                      rel={isExternal ? "noopener noreferrer" : undefined}
                      className={pillClass}
                    >
                      <Icon className="h-4 w-4 text-zinc-500" strokeWidth={1.75} />
                      {item.label}
                    </Link>
                    {isFreelancer ? (
                      <button
                        type="button"
                        aria-label={`Remove ${item.label}`}
                        disabled={savingShortcut}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setRemoveTarget({ id: item.id, label: item.label });
                        }}
                        className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 shadow-sm opacity-0 pointer-events-none transition-[opacity,background-color,color,transform] duration-200 ease-out group-hover/custom:opacity-100 group-hover/custom:pointer-events-auto group-focus-within/custom:opacity-100 group-focus-within/custom:pointer-events-auto hover:bg-zinc-50 hover:text-zinc-900 focus-visible:opacity-100 focus-visible:pointer-events-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400/40"
                      >
                        <X className="h-3 w-3" strokeWidth={2} />
                      </button>
                    ) : null}
                  </span>
                );
              })}

              {canAddCustom ? (
                <button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  disabled={savingShortcut || isDemo}
                  className={cn(
                    pillClass,
                    "border-dashed border-zinc-300/90 bg-white/45 text-zinc-600 hover:bg-white/70"
                  )}
                >
                  <Plus className="h-4 w-4 text-zinc-500" strokeWidth={1.75} />
                  Add custom button
                </button>
              ) : null}
            </div>
          </div>
        )}
      </div>

      <Dialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => {
          if (savingShortcut) return;
          if (!open) setRemoveTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Remove custom button?</DialogTitle>
            <DialogDescription>
              {removeTarget
                ? `“${removeTarget.label}” will be removed from this project’s home page.`
                : "This custom button will be removed from this project’s home page."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={savingShortcut}
              onClick={() => setRemoveTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={savingShortcut}
              onClick={() => void handleConfirmRemoveCustom()}
            >
              {savingShortcut ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Removing…
                </>
              ) : (
                "Remove"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={addOpen}
        onOpenChange={(open) => {
          if (savingShortcut) return;
          setAddOpen(open);
          if (!open) {
            setNewLabel("");
            setNewHref("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add custom button</DialogTitle>
            <DialogDescription>
              Add a label and link for a shortcut on this project’s home page.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="space-y-2">
              <Label htmlFor="customShortcutLabel">Label</Label>
              <Input
                id="customShortcutLabel"
                value={newLabel}
                maxLength={40}
                placeholder="e.g. Brand guidelines"
                onChange={(e) => setNewLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleAddCustom();
                  }
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="customShortcutHref">Link</Label>
              <Input
                id="customShortcutHref"
                value={newHref}
                placeholder="https://… or /project/…"
                onChange={(e) => setNewHref(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleAddCustom();
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={savingShortcut}
              onClick={() => setAddOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={savingShortcut}
              onClick={() => void handleAddCustom()}
            >
              {savingShortcut ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving…
                </>
              ) : (
                "Add button"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/**
 * @param {{ initialBriefing?: Awaited<ReturnType<typeof getPortalHomeBriefing>> | null }} props
 *   Server-loaded briefing (not for the demo, whose view is chosen client-side); when missing or
 *   failed, it loads on mount instead.
 */
export default function ProjectDashboard({ initialBriefing = null }) {
  const params = useParams();
  const projectId = String(params.projectId || "");
  const { sidebar, dashboard, meta } = usePortalProject();
  const isFreelancer = Boolean(meta?.isFreelancer);
  const isDemo = Boolean(meta?.isDemo);
  const calendarLink = dashboard.calendarLink?.trim() || "";
  const viewerFirst =
    (meta?.viewer?.name || dashboard.greetingName || "").trim().split(/\s+/)[0] || "there";
  const freelancerFirst =
    dashboard.freelancerName?.trim()?.split(/\s+/)[0] || "there";
  const freelancerName = dashboard.freelancerName?.trim() || "Freelancer";
  const clientName = sidebar.clientName?.trim() || "Client";
  const showBookCall = !isFreelancer && Boolean(calendarLink);
  const initialCustomShortcuts = Array.isArray(dashboard?.customShortcuts)
    ? dashboard.customShortcuts
    : [];
  const homepageMessage =
    typeof dashboard?.homepageMessage === "string" ? dashboard.homepageMessage : null;

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <PortalBrandBackdrop variant="dashboard" />

      <header className={portalMobileNavBarClass}>
        <SidebarTrigger className="-ml-1" />
        <span className="min-w-0 truncate text-sm font-semibold text-gray-900">
          {sidebar.projectName || "Project"}
        </span>
      </header>

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        {showBookCall ? (
          <div className="shrink-0 px-4 pt-4 [animation-fill-mode:backwards] animate-in fade-in slide-in-from-bottom-3 duration-500 ease-out md:absolute md:right-8 md:top-8 md:z-20 md:px-0 md:pt-0">
            <BookCallCard
              freelancerName={freelancerName}
              freelancerAvatar={dashboard.freelancerAvatar || undefined}
              calendarLink={calendarLink}
            />
          </div>
        ) : null}
        <PortalHome
          projectId={projectId}
          isFreelancer={isFreelancer}
          isDemo={isDemo}
          greetName={isFreelancer ? freelancerFirst : viewerFirst}
          otherPartyName={isFreelancer ? clientName : freelancerName}
          projectName={sidebar.projectName || "Your project"}
          initialCustomShortcuts={initialCustomShortcuts}
          homepageMessage={homepageMessage}
          initialBriefing={initialBriefing}
        />
      </div>
    </div>
  );
}
