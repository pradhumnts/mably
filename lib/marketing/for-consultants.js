/** Content + assets for /for/consultants — swap image paths later as needed. */

export const FOR_CONSULTANTS = {
  slug: "consultants",
  audience: "Consultants",
  keyword: "client portal for consultants",
  meta: {
    title: "Client Portal for Consultants | Mably",
    description:
      "A simple client portal for consultants — share decks, docs, and deliverables, collect feedback, and get clear sign-off in one branded link. 14-day free trial, no card required. From $12/month.",
  },
  hero: {
    eyebrow: "For consultants",
    h1: "Client portal for consultants",
    subhead:
      "Decks, docs, and deliverables in one branded place — so feedback and sign-off stop living in buried email threads.",
    micro: "14-day free trial · No card required · From $12/month",
    gallery: [
      { src: "/images/landing/management-consultant.webp", alt: "Consultant" },
      { src: "/images/landing/architect.webp", alt: "Advisor" },
      { src: "/images/landing/studio-owners.webp", alt: "Studio lead" },
      { src: "/images/landing/copywriter.webp", alt: "Writer" },
      { src: "/images/landing/marketing.webp", alt: "Marketer" },
      { src: "/images/landing/creative-director.webp", alt: "Director" },
      { src: "/images/landing/web-developer.webp", alt: "Technologist" },
      { src: "/images/landing/ux-designer.webp", alt: "Designer" },
      { src: "/images/landing/photographer.webp", alt: "Photographer" },
      { src: "/images/landing/video-editor.webp", alt: "Editor" },
    ],
  },
  problem: {
    eyebrow: "The consulting handoff mess",
    headline: "Deliverables shouldn’t disappear into inboxes.",
    items: [
      {
        title: "Decks buried in email",
        caption:
          "Strategy_v7_FINAL.pptx lands ten replies deep. Stakeholders open the wrong version and feedback starts from last week’s draft.",
        image: "/images/for/For%20Consultants%20-%20decks-buried-in-email.webp",
      },
      {
        title: "Feedback with no context",
        caption:
          "Comments arrive as Slack pings with no file attached — so you spend the afternoon reconstructing which slide they meant.",
        image: "/images/for/For%20Consultants%20-%20feedback-with-no-context.webp",
      },
      {
        title: "Sign-off that evaporates",
        caption:
          "A verbal “looks good” on a call isn’t proof when scope expands. Nobody can show who approved the deliverable.",
        image: "/images/for/For%20Consultants%20-%20sign-off-that-evaporates.webp",
      },
    ],
  },
  solution: {
    headline: "A calmer client experience for clear handoffs.",
    subhead:
      "Mably is a client experience tool that gives consultants a simple client portal — keep Notion and Drive, but give clients one calm place for decks, docs, feedback, and approvals.",
    chips: [
      "Decks",
      "Documents",
      "Feedback",
      "Approvals",
      "Multi-client access",
      "Shared links",
      "File library",
      "Activity",
      "Sign-off",
      "Handoffs",
    ],
  },
  stepsIntro:
    "Set up a branded client experience, invite stakeholders, and keep deliverables, feedback, and approvals in one place clients understand.",
  steps: [
    {
      title: "Create a client project.",
      copy: "Add your branding and welcome note — reviews feel professional, not like another shared folder.",
    },
    {
      title: "Send one link.",
      copy: "Invite the client — and other decision-makers — to open decks, docs, and links without a buried email thread.",
    },
    {
      title: "Share, review, approve.",
      copy: "Stack revisions and lock sign-off with a clear record before the next phase.",
    },
  ],
  workflows: {
    eyebrow: "Built for consulting delivery",
    headline: "Handoffs, without the chase.",
    items: [
      {
        title: "Decks in one place",
        caption: "Every revision stays stacked — clients always open the latest.",
        image: "/images/for/workflow-revisions-poster-square-clean-v2.webp",
      },
      {
        title: "Approvals on record",
        caption: "Deliverable signed off — proof when scope drifts.",
        image: "/images/for/workflow-discussion-threads-approvals-poster-square.webp",
      },
      {
        title: "Links clients stop requesting",
        caption: "Notion, Loom, and Drive links live where stakeholders look.",
        image: "/images/for/workflow-links-poster-square-v2.webp",
      },
    ],
  },
  features: {
    eyebrow: "The client experience",
    headline: "What clients need to review your work.",
    items: [
      {
        variant: "portrait",
        tag: "Branding",
        title: "Branded workspace",
        caption: "Your practice look — not a generic SaaS login.",
        image: "/images/landing/Carousel-Your%20Studio%20Your%20Saas.webp",
      },
      {
        variant: "landscape",
        theme: "dark",
        tag: "File library",
        title: "Versioned deliverables.",
        caption: "Decks and docs with clear revision history.",
        image: "/images/for/Library.webp",
      },
      {
        variant: "portrait",
        tag: "Feedback",
        title: "Feedback on the file",
        caption: "Comments stay with the deliverable.",
        image: "/images/landing/Carousel%20-%20Every%20Revision%20in%20one%20thread.webp",
      },
      {
        variant: "landscape",
        tag: "Activity",
        title: "Activity clients can follow.",
        caption: "Uploads, comments, and milestones in one timeline.",
        image: "/images/landing/Activity.webp",
      },
    ],
  },
  testimonial: {
    quote:
      "Having conversations, files, and links all in one place has made collaborating with my client much easier.",
    name: "Megan Chapman",
    role: "Savvy VA",
    website: "https://savvy-va.com/",
    avatar: "/images/landing/testimonial-megan.webp",
  },
  fit: {
    headline: "Is Mably right for you?",
    forTitle: "Right for consultants who",
    forItems: [
      "Ship decks, reports, or advisory deliverables",
      "Need clearer review and approval loops",
      "Want a polished client experience without building software",
    ],
    notTitle: "Not a replacement for",
    notItems: [
      "Notion, Google Docs, or your writing tools",
      "Full CRM or proposal suites",
      "Internal project management boards",
    ],
  },
  faqHeadline: "Client portals for consultants — answered",
  faqs: [
    {
      q: "Is Mably a client portal for consultants?",
      a: "Yes. Mably is a client experience tool — and a simple client portal for consultants — one branded link for decks, documents, feedback, and approvals. It’s the client-facing layer of your engagement.",
    },
    {
      q: "How do consultants use Mably with clients?",
      a: "Create a project for the engagement, add deliverables or links, and invite stakeholders. Need more than one person from the client side? Invite them from Settings → People — same portal.",
    },
    {
      q: "Can more than one stakeholder access a project?",
      a: "Yes. Invite extra clients or stakeholders from Settings → People. They get their own login to the same workspace.",
    },
    {
      q: "Can clients approve a specific deliverable?",
      a: "Yes. Request approval on a file and the status stays visible — useful before the next phase of work.",
    },
    {
      q: "Does Mably replace Notion or Drive?",
      a: "No. Keep drafting where you work. Put the shareable deliverables and decisions in Mably so clients have one front door.",
    },
    {
      q: "Is this for solo consultants or firms?",
      a: "Both. Solos use Growth for unlimited client engagements; firms use Agency for team seats, white-label branding, and a custom domain.",
    },
    {
      q: "Is Mably a HoneyBook alternative for consultants?",
      a: "If you mainly need a clean client portal for files, feedback, and approvals — yes, Mably is simpler. If you need full CRM, proposals, and contracts, those tools may still fit better.",
    },
  ],
  finalCta: {
    headline: "Give every client an experience worthy of the engagement.",
    accent: "Start with one project.",
    image: "/images/landing/management-consultant.webp",
  },
  footerBlurb: "A calmer client experience for consultants.",
};
