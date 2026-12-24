"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  updateProfile,
  uploadProfileAvatar,
  uploadBusinessLogo,
  updateCalendarLink,
  updateFreelancerDefaultBrandColor,
} from "@/lib/actions/profile";
import {
  addCustomPortalDomain,
  refreshCustomPortalDomain,
  removeCustomPortalDomain,
  updatePortalSubdomain,
} from "@/lib/actions/portal-domains";
import {
  customDomainDnsName,
  getPortalRootDomain,
  VERCEL_CNAME_TARGET,
} from "@/lib/portal-domains";
import {
  BrandColorFieldGroup,
  DEFAULT_BRAND_COLOR_HEX,
} from "@/components/brand-color-field";
import { saveFreelancerDashboardNotificationPreferences } from "@/lib/actions/freelancer-notification-preferences";
import { MarketingEmailConsent } from "@/components/marketing-email-consent";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { BillingPageClient } from "@/components/billing/billing-page-client";
import { WorkspaceMembersSettings } from "@/components/workspace-members-settings";
import { cn } from "@/lib/utils";

export function SettingsPageClient({
  initialProfile,
  initialTab = "profile",
  initialPortalDomains = null,
  billing = null,
}) {
  const isFreelancer = (initialProfile?.role ?? "freelancer") !== "client";
  const sub = billing?.initialSubscription;
  const isProPlan =
    Boolean(sub) &&
    String(sub.plan_key ?? "").toLowerCase() === "pro" &&
    ["active", "trialing", "past_due"].includes(
      String(sub.status ?? "").toLowerCase()
    );
  const router = useRouter();

  // Profile & Business Information State (seeded from server)
  const [profileInfo, setProfileInfo] = useState(() => ({
    name: initialProfile?.name ?? "",
    email: initialProfile?.email ?? "",
    phone: initialProfile?.phone ?? "",
    avatar: initialProfile?.avatar ?? "",
    title: initialProfile?.title ?? "",
    location: initialProfile?.location ?? "",
  }));

  const [profileSaving, setProfileSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);

  // Branding State
  const [branding, setBranding] = useState({
    logo:
      (typeof initialProfile?.businessLogoUrl === "string" &&
        initialProfile.businessLogoUrl) ||
      "",
    brandColor: initialProfile?.defaultBrandColor ?? DEFAULT_BRAND_COLOR_HEX,
    businessName:
      typeof initialProfile?.businessName === "string" ? initialProfile.businessName : "",
  });
  const [brandingSaving, setBrandingSaving] = useState(false);
  const portalRootDomain = getPortalRootDomain();
  const [subdomainSlug, setSubdomainSlug] = useState(
    initialPortalDomains?.subdomain?.subdomain_slug || ""
  );
  const [savedSubdomainSlug, setSavedSubdomainSlug] = useState(
    initialPortalDomains?.subdomain?.subdomain_slug || ""
  );
  const [subdomainSaving, setSubdomainSaving] = useState(false);

  const customDomain = initialPortalDomains?.customDomain ?? null;
  const [customDomainInput, setCustomDomainInput] = useState("");
  const [customDomainStatus, setCustomDomainStatus] = useState(customDomain?.status || "pending");
  const [customDomainTxt, setCustomDomainTxt] = useState([]);
  const [customDomainBusy, setCustomDomainBusy] = useState(false);
  const [customDomainHost, setCustomDomainHost] = useState(customDomain?.hostname || "");

  const handleAddCustomDomain = async () => {
    setCustomDomainBusy(true);
    const res = await addCustomPortalDomain(customDomainInput);
    setCustomDomainBusy(false);
    if (!res.ok) {
      toast.error(res.error || "Could not add domain");
      return;
    }
    setCustomDomainHost(res.hostname);
    setCustomDomainStatus("pending");
    setCustomDomainTxt(res.dns?.txt || []);
    setCustomDomainInput("");
    toast.success("Domain added. Add the DNS record, then click Check status.");
    router.refresh();
  };

  const handleCheckCustomDomain = async () => {
    setCustomDomainBusy(true);
    const res = await refreshCustomPortalDomain();
    setCustomDomainBusy(false);
    if (!res.ok) {
      toast.error(res.error || "Could not check domain");
      return;
    }
    setCustomDomainStatus(res.status);
    setCustomDomainTxt(res.dns?.txt || []);
    if (res.status === "active") {
      toast.success("Custom domain is live");
    } else {
      toast.message("Still waiting for DNS. This can take up to an hour.");
    }
    router.refresh();
  };

  const handleRemoveCustomDomain = async () => {
    setCustomDomainBusy(true);
    const res = await removeCustomPortalDomain();
    setCustomDomainBusy(false);
    if (!res.ok) {
      toast.error(res.error || "Could not remove domain");
      return;
    }
    setCustomDomainHost("");
    setCustomDomainStatus("pending");
    setCustomDomainTxt([]);
    toast.success("Custom domain removed");
    router.refresh();
  };

  const handleSaveSubdomain = async () => {
    setSubdomainSaving(true);
    const res = await updatePortalSubdomain(subdomainSlug);
    setSubdomainSaving(false);
    if (!res.ok) {
      toast.error(res.error || "Could not update subdomain");
      return;
    }
    setSubdomainSlug(res.slug);
    setSavedSubdomainSlug(res.slug);
    toast.success(`Portal subdomain updated to ${res.hostname}`);
  };
  const [logoUploading, setLogoUploading] = useState(false);

  useEffect(() => {
    setBranding((prev) => ({
      ...prev,
      ...(initialProfile?.defaultBrandColor
        ? { brandColor: initialProfile.defaultBrandColor }
        : {}),
      businessName:
        typeof initialProfile?.businessName === "string"
          ? initialProfile.businessName
          : "",
      logo:
        typeof initialProfile?.businessLogoUrl === "string"
          ? initialProfile.businessLogoUrl
          : prev.logo,
    }));
  }, [
    initialProfile?.defaultBrandColor,
    initialProfile?.businessName,
    initialProfile?.businessLogoUrl,
  ]);

  const np = initialProfile?.notificationPreferences;

  useEffect(() => {
    if (!np) return;
    setNotifications({
      clientOpenedPortal: np.clientOpenedPortal !== false,
      projectCreated: np.projectCreated !== false,
      paymentReceived: np.paymentReceived !== false,
      invoiceOverdue: np.invoiceOverdue !== false,
      marketingEmails: np.marketingEmails === true,
    });
  }, [
    np?.clientOpenedPortal,
    np?.projectCreated,
    np?.paymentReceived,
    np?.invoiceOverdue,
    np?.marketingEmails,
  ]);

  // Notification Preferences State (merged with portal prefs on the same profile row)
  const [notifications, setNotifications] = useState({
    clientOpenedPortal: np?.clientOpenedPortal !== false,
    projectCreated: np?.projectCreated !== false,
    paymentReceived: np?.paymentReceived !== false,
    invoiceOverdue: np?.invoiceOverdue !== false,
    marketingEmails: np?.marketingEmails === true,
  });

  // Calendar & Availability State (seeded from profiles.calendar_link)
  const [calendar, setCalendar] = useState(() => ({
    calendarLink: initialProfile?.calendarLink ?? "",
  }));

  const [calendarSaving, setCalendarSaving] = useState(false);

  // Client Portal Defaults State
  const [portalDefaults, setPortalDefaults] = useState({
    welcomeMessage: "Welcome! I'm excited to work with you on this project. Here's everything you need to stay updated on our progress.",
  });

  const handleProfileAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);
    setAvatarUploading(true);
    const result = await uploadProfileAvatar(formData);
    setAvatarUploading(false);

    if (!result.ok) {
      toast.error(result.error || "Could not upload photo");
      return;
    }

    setProfileInfo((prev) => ({ ...prev, avatar: result.publicUrl }));
    toast.success("Photo updated");
    router.refresh();
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);
    setLogoUploading(true);
    const result = await uploadBusinessLogo(formData);
    setLogoUploading(false);

    if (!result.ok) {
      toast.error(result.error || "Could not upload logo");
      return;
    }

    setBranding((prev) => ({ ...prev, logo: result.publicUrl }));
    toast.success("Logo updated");
    router.refresh();
  };

  const handleSaveProfile = async () => {
    setProfileSaving(true);
    const result = await updateProfile({
      fullName: profileInfo.name,
      phone: profileInfo.phone,
      title: profileInfo.title,
      location: profileInfo.location,
    });
    setProfileSaving(false);

    if (!result.ok) {
      toast.error(result.error || "Could not save profile");
      return;
    }

    toast.success("Profile saved");
    router.refresh();
  };

  const handleSaveBranding = async () => {
    setBrandingSaving(true);
    const result = await updateFreelancerDefaultBrandColor({
      brandColor: branding.brandColor,
      businessName: branding.businessName,
    });
    setBrandingSaving(false);

    if (!result.ok) {
      toast.error(result.error || "Could not save branding");
      return;
    }

    toast.success("Branding settings updated");
    router.refresh();
  };

  const handleSaveNotifications = async () => {
    const r = await saveFreelancerDashboardNotificationPreferences(notifications);
    if (!r.ok) {
      toast.error(r.error || "Could not save notification preferences");
      return;
    }
    toast.success("Notification preferences updated");
    router.refresh();
  };

  const handleSaveCalendar = async () => {
    setCalendarSaving(true);
    const result = await updateCalendarLink({
      calendarLink: calendar.calendarLink,
    });
    setCalendarSaving(false);

    if (!result.ok) {
      toast.error(result.error || "Could not save calendar link");
      return;
    }

    toast.success("Calendar link saved");
    router.refresh();
  };

  const handleSavePortalDefaults = () => {
    // TODO: Save to database
    toast.success("Portal defaults updated successfully");
  };

  return (
    <>
        {/* Header */}
        <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-2 px-4 sm:h-16 sm:px-6 lg:px-8">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-2 h-4" />
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem className="hidden sm:block">
                  <BreadcrumbLink href="/projects">Projects</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="hidden sm:block" />
                <BreadcrumbItem>
                  <BreadcrumbPage>Settings</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1">
          <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-8 lg:max-w-4xl lg:px-8">
            {/* Tabs */}
            <Tabs defaultValue={initialTab} className="w-full">
              <div className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:overflow-visible sm:px-0">
                <TabsList
                  className={cn(
                    "inline-flex h-auto w-max flex-nowrap gap-1 p-1",
                    billing
                      ? "sm:grid sm:w-fit sm:grid-cols-3 lg:grid-cols-7"
                      : "sm:grid sm:w-fit sm:grid-cols-2 lg:grid-cols-6"
                  )}
                >
                  <TabsTrigger value="profile" className="shrink-0">
                    Profile
                  </TabsTrigger>
                  {billing ? (
                    <TabsTrigger value="subscription" className="shrink-0">
                      Subscription
                    </TabsTrigger>
                  ) : null}
                  <TabsTrigger value="branding" className="shrink-0">
                    Branding
                  </TabsTrigger>
                  <TabsTrigger value="notifications" className="shrink-0">
                    Notifications
                  </TabsTrigger>
                  <TabsTrigger value="calendar" className="shrink-0">
                    Calendar
                  </TabsTrigger>
                  <TabsTrigger value="members" className="shrink-0">
                    Team
                  </TabsTrigger>
                  <TabsTrigger value="portal" className="shrink-0">
                    Portal
                  </TabsTrigger>
                </TabsList>
              </div>

              {/* Profile & Business Information Tab */}
              <TabsContent value="profile">
                <Card>
                  <CardHeader>
                    <CardTitle>Profile & Business Information</CardTitle>
                    <CardDescription>
                      Update your personal and professional information
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Profile Picture */}
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
                      <Avatar className="h-24 w-24 shrink-0">
                        <AvatarImage
                          src={profileInfo.avatar || undefined}
                          alt="Profile"
                        />
                        <AvatarFallback>
                          {(profileInfo.name || "?").charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <input
                          type="file"
                          id="profile-avatar-upload"
                          className="hidden"
                          accept="image/*"
                          onChange={handleProfileAvatarUpload}
                        />
                        <Button
                          variant="outline"
                          type="button"
                          disabled={avatarUploading}
                          onClick={() =>
                            document.getElementById("profile-avatar-upload")?.click()
                          }
                        >
                          <Upload className="h-4 w-4 mr-2" />
                          {avatarUploading ? "Uploading…" : "Change Photo"}
                        </Button>
                        <p className="text-sm text-muted-foreground mt-2">
                          JPG, PNG or GIF, max 5MB
                        </p>
                      </div>
                    </div>

                    <Separator />

                    {/* Name & Email */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="name">Full Name</Label>
                        <Input
                          id="name"
                          value={profileInfo.name}
                          onChange={(e) =>
                            setProfileInfo({ ...profileInfo, name: e.target.value })
                          }
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="email">Email</Label>
                        <Input
                          id="email"
                          type="email"
                          value={profileInfo.email}
                          disabled
                          className="bg-muted"
                        />
                        <p className="text-xs text-muted-foreground">
                          Sign-in email is managed by your account. It stays in sync with
                          your profile for clients.
                        </p>
                      </div>
                    </div>

                    {/* Phone & Title */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="phone">Phone Number</Label>
                        <Input
                          id="phone"
                          type="tel"
                          value={profileInfo.phone}
                          onChange={(e) =>
                            setProfileInfo({ ...profileInfo, phone: e.target.value })
                          }
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="title">Professional Title</Label>
                        <Input
                          id="title"
                          placeholder="e.g. UI/UX Designer"
                          value={profileInfo.title}
                          onChange={(e) =>
                            setProfileInfo({ ...profileInfo, title: e.target.value })
                          }
                        />
                      </div>
                    </div>

                    {/* Location */}
                    <div className="space-y-2">
                      <Label htmlFor="location">Location</Label>
                      <Input
                        id="location"
                        placeholder="e.g. New York, USA"
                        value={profileInfo.location}
                        onChange={(e) =>
                          setProfileInfo({ ...profileInfo, location: e.target.value })
                        }
                      />
                    </div>

                    <Button onClick={handleSaveProfile} disabled={profileSaving}>
                      {profileSaving ? "Saving…" : "Save Changes"}
                    </Button>
                  </CardContent>
                </Card>
              </TabsContent>

              {billing ? (
                <TabsContent value="subscription">
                  <Card>
                    <CardHeader>
                      <CardTitle>Subscription</CardTitle>
                      <CardDescription>
                        {billing.preferFoundingCheckout && billing.foundingPricing?.available
                          ? "You came from early pricing — choose a plan below to lock in 75% off forever while founding spots last."
                          : "Your Mably plan and Polar-powered checkout. Status may take a few seconds after payment while webhooks sync."}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <BillingPageClient
                        polarConfigured={billing.polarConfigured}
                        initialSubscription={billing.initialSubscription}
                        autoSyncFromPolar={billing.autoSyncFromPolar}
                        foundingPricing={billing.foundingPricing}
                        preferFoundingCheckout={billing.preferFoundingCheckout}
                        checkoutPlan={billing.checkoutPlan}
                        onSubscriptionSynced={() => router.refresh()}
                      />
                    </CardContent>
                  </Card>
                </TabsContent>
              ) : null}

              {/* Branding & Customization Tab */}
              <TabsContent value="branding">
                <Card>
                  <CardHeader>
                    <CardTitle>Branding & Customization</CardTitle>
                    <CardDescription>
                      Customize how your brand appears in client portals.
                      {isProPlan
                        ? " Your notification emails use this business name and logo — Mably is not shown."
                        : " Upgrade to Pro to send white-label notification emails with your business name and logo (Starter and Growth keep Mably branding)."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Logo Upload */}
                    <div className="flex items-center gap-6">
                      <Avatar className="h-24 w-24 rounded-lg">
                        <AvatarImage src={branding.logo || undefined} alt="Logo" />
                        <AvatarFallback className="rounded-lg">
                          Logo
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <input
                          type="file"
                          id="logo-upload"
                          className="hidden"
                          accept="image/*"
                          onChange={(e) => void handleLogoUpload(e)}
                        />
                        <Button
                          variant="outline"
                          type="button"
                          disabled={logoUploading || brandingSaving}
                          onClick={() =>
                            document.getElementById("logo-upload")?.click()
                          }
                        >
                          <Upload className="h-4 w-4 mr-2" />
                          {logoUploading ? "Uploading…" : "Change Logo"}
                        </Button>
                        <p className="text-sm text-muted-foreground mt-2">
                          {isProPlan
                            ? "Shown in the header of your client notification emails."
                            : "Saved for branding. On Pro, this replaces the Mably logo on notification emails."}
                        </p>
                      </div>
                    </div>

                    <Separator />

                    <div className="space-y-2">
                      <Label htmlFor="businessName">Business name</Label>
                      <Input
                        id="businessName"
                        value={branding.businessName}
                        maxLength={120}
                        placeholder="e.g. Your Studio"
                        disabled={brandingSaving}
                        onChange={(e) =>
                          setBranding((prev) => ({
                            ...prev,
                            businessName: e.target.value,
                          }))
                        }
                      />
                      <p className="text-sm text-muted-foreground">
                        {isProPlan
                          ? "Shown to clients in portals and as the sender name on notification emails."
                          : "Shown to clients in portals. On Pro, also used as the sender name on notification emails."}
                      </p>
                    </div>

                    <BrandColorFieldGroup
                      value={branding.brandColor}
                      onChange={(brandColor) =>
                        setBranding((prev) => ({ ...prev, brandColor }))
                      }
                      disabled={brandingSaving}
                      description="Default for new projects. Used for buttons, links, headers, and highlights in client portals."
                    />

                    <Button
                      onClick={() => void handleSaveBranding()}
                      disabled={brandingSaving}
                    >
                      {brandingSaving ? "Saving…" : "Save Changes"}
                    </Button>

                    <Separator />

                    {/* Portal Subdomain */}
                    <div className="space-y-2">
                      <Label htmlFor="portalSubdomain">Client portal subdomain</Label>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <div className="flex flex-1 items-center rounded-md border border-input bg-background focus-within:ring-2 focus-within:ring-ring">
                          <Input
                            id="portalSubdomain"
                            value={subdomainSlug}
                            maxLength={32}
                            placeholder="your-studio"
                            disabled={subdomainSaving}
                            onChange={(e) =>
                              setSubdomainSlug(e.target.value.toLowerCase())
                            }
                            className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                          />
                          <span className="shrink-0 select-none border-l border-input bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                            .{portalRootDomain}
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={
                            subdomainSaving ||
                            !subdomainSlug.trim() ||
                            subdomainSlug.trim() === savedSubdomainSlug
                          }
                          onClick={() => void handleSaveSubdomain()}
                        >
                          {subdomainSaving ? "Saving…" : "Save Subdomain"}
                        </Button>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Clients access your portals at{" "}
                        <span className="font-medium text-foreground">
                          https://{savedSubdomainSlug || "your-studio"}.{portalRootDomain}
                        </span>
                        . Your freelancer dashboard stays on{" "}
                        <span className="font-medium text-foreground">app.{portalRootDomain}</span>.
                      </p>
                    </div>

                    <Separator />

                    {/* Custom domain (Pro) */}
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Label htmlFor="customDomain">Custom domain</Label>
                        {!isProPlan ? (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                            Pro
                          </span>
                        ) : null}
                      </div>

                      {!isProPlan ? (
                        <p className="text-sm text-muted-foreground">
                          Serve client portals from your own domain, such as portal.yourstudio.com. Available on the Pro plan.
                        </p>
                      ) : customDomainHost ? (
                        <div className="space-y-3 rounded-md border p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium">{customDomainHost}</span>
                            <span
                              className={
                                customDomainStatus === "active"
                                  ? "rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800"
                                  : "rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800"
                              }
                            >
                              {customDomainStatus === "active" ? "Active" : "Waiting for DNS"}
                            </span>
                          </div>

                          {customDomainStatus !== "active" ? (
                            <div className="space-y-2 text-sm">
                              <p className="text-muted-foreground">
                                Add this record at your domain provider:
                              </p>
                              <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-xs">
                                <span className="text-muted-foreground">Type</span>
                                <span>CNAME</span>
                                <span className="text-muted-foreground">Name</span>
                                <span>{customDomainDnsName(customDomainHost)}</span>
                                <span className="text-muted-foreground">Value</span>
                                <span>{VERCEL_CNAME_TARGET}</span>
                              </div>
                              {customDomainTxt.length > 0 ? (
                                <div className="space-y-1 pt-2">
                                  <p className="text-muted-foreground">
                                    Also add this verification TXT record:
                                  </p>
                                  {customDomainTxt.map((t, i) => (
                                    <div key={i} className="grid grid-cols-[auto_1fr] gap-x-4 font-mono text-xs break-all">
                                      <span className="text-muted-foreground">{t.type}</span>
                                      <span>{t.name} → {t.value}</span>
                                    </div>
                                  ))}
                                </div>
                              ) : null}
                              <p className="text-muted-foreground">
                                DNS changes can take up to an hour. Then click Check status.
                              </p>
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground">
                              Clients can open portals at{" "}
                              <span className="font-medium text-foreground">https://{customDomainHost}</span>.
                            </p>
                          )}

                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={customDomainBusy}
                              onClick={() => void handleCheckCustomDomain()}
                            >
                              {customDomainBusy ? "Checking…" : "Check status"}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={customDomainBusy}
                              onClick={() => void handleRemoveCustomDomain()}
                            >
                              Remove domain
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <Input
                            id="customDomain"
                            value={customDomainInput}
                            placeholder="portal.yourstudio.com"
                            disabled={customDomainBusy}
                            onChange={(e) => setCustomDomainInput(e.target.value)}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            disabled={customDomainBusy || !customDomainInput.trim()}
                            onClick={() => void handleAddCustomDomain()}
                          >
                            {customDomainBusy ? "Adding…" : "Add domain"}
                          </Button>
                        </div>
                      )}

                      {isProPlan && !customDomainHost ? (
                        <p className="text-sm text-muted-foreground">
                          Use a subdomain like portal.yourstudio.com. Your root domain can keep its website.
                        </p>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Notification Preferences Tab (freelancer dashboard email toggles) */}
              <TabsContent value="notifications">
                <Card>
                  <CardHeader>
                    <CardTitle>Notification Preferences</CardTitle>
                    <CardDescription>
                      {isFreelancer
                        ? "Choose what updates you want to receive via email"
                        : "Email preferences for your freelancer account are managed when you sign in as a freelancer."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {isFreelancer ? (
                      <>
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                              <Label htmlFor="clientOpenedPortal">
                                Client Opened Portal
                              </Label>
                              <p className="text-sm text-muted-foreground">
                                Get notified when a client opens their project portal for the first time
                              </p>
                            </div>
                            <Switch
                              id="clientOpenedPortal"
                              checked={notifications.clientOpenedPortal}
                              onCheckedChange={(checked) =>
                                setNotifications({
                                  ...notifications,
                                  clientOpenedPortal: checked,
                                })
                              }
                            />
                          </div>

                          <Separator />

                          <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                              <Label htmlFor="projectCreated">New Project Created</Label>
                              <p className="text-sm text-muted-foreground">
                                Get notified when you create a new project
                              </p>
                            </div>
                            <Switch
                              id="projectCreated"
                              checked={notifications.projectCreated}
                              onCheckedChange={(checked) =>
                                setNotifications({
                                  ...notifications,
                                  projectCreated: checked,
                                })
                              }
                            />
                          </div>

                          <Separator />

                          <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                              <Label htmlFor="paymentReceived">Payment Received</Label>
                              <p className="text-sm text-muted-foreground">
                                Get notified when you receive a payment from a client
                              </p>
                            </div>
                            <Switch
                              id="paymentReceived"
                              checked={notifications.paymentReceived}
                              onCheckedChange={(checked) =>
                                setNotifications({
                                  ...notifications,
                                  paymentReceived: checked,
                                })
                              }
                            />
                          </div>

                          <Separator />

                          <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                              <Label htmlFor="invoiceOverdue">Invoice Overdue</Label>
                              <p className="text-sm text-muted-foreground">
                                Get a daily email when an unpaid invoice is past its due date. Production
                                should call the secured invoice overdue cron endpoint on a schedule.
                              </p>
                            </div>
                            <Switch
                              id="invoiceOverdue"
                              checked={notifications.invoiceOverdue}
                              onCheckedChange={(checked) =>
                                setNotifications({
                                  ...notifications,
                                  invoiceOverdue: checked,
                                })
                              }
                            />
                          </div>
                        </div>

                        <Separator />

                        <MarketingEmailConsent
                          variant="settings"
                          checked={notifications.marketingEmails}
                          onCheckedChange={(checked) =>
                            setNotifications((prev) => ({
                              ...prev,
                              marketingEmails: checked,
                            }))
                          }
                        />

                        <Button onClick={handleSaveNotifications}>
                          Save Preferences
                        </Button>
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        These options apply to freelancer accounts. Client portal notification settings
                        (library, chat, invoices) are controlled separately inside each project portal.
                      </p>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Calendar & Availability Tab */}
              <TabsContent value="calendar">
                <Card>
                  <CardHeader>
                    <CardTitle>Calendar & Availability</CardTitle>
                    <CardDescription>
                      Connect your calendar for easy client booking
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="space-y-2">
                      <Label htmlFor="calendarLink">Calendar Link</Label>
                      <Input
                        id="calendarLink"
                        type="url"
                        placeholder="https://calendly.com/your-username"
                        value={calendar.calendarLink}
                        onChange={(e) =>
                          setCalendar({ ...calendar, calendarLink: e.target.value })
                        }
                      />
                      <p className="text-sm text-muted-foreground">
                        This link will be shown to clients for booking calls with you
                        (e.g., Calendly, Cal.com, Google Calendar)
                      </p>
                    </div>

                    <Button onClick={handleSaveCalendar} disabled={calendarSaving}>
                      {calendarSaving ? "Saving…" : "Save Changes"}
                    </Button>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Workspace Members Tab */}
              <TabsContent value="members">
                <WorkspaceMembersSettings />
              </TabsContent>

              {/* Client Portal Defaults Tab */}
              <TabsContent value="portal">
                <Card>
                  <CardHeader>
                    <CardTitle>Client Portal Defaults</CardTitle>
                    <CardDescription>
                      Set default settings for new client portals
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="space-y-2">
                      <Label htmlFor="welcomeMessage">
                        Default Welcome Message
                      </Label>
                      <Textarea
                        id="welcomeMessage"
                        rows={4}
                        placeholder="Enter your default welcome message for new clients..."
                        value={portalDefaults.welcomeMessage}
                        onChange={(e) =>
                          setPortalDefaults({
                            ...portalDefaults,
                            welcomeMessage: e.target.value,
                          })
                        }
                      />
                      <p className="text-sm text-muted-foreground">
                        This message will be shown to clients when they first enter
                        their project portal. You can customize it for each project.
                      </p>
                    </div>

                    <Button onClick={handleSavePortalDefaults}>
                      Save Defaults
                    </Button>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
    </>
  );
}
