import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Download,
  FileSearch,
  GitCompare,
  History,
  MessageSquareText,
  PlayCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DEMO_SCENARIOS } from "@/lib/demo/scenarios";

const WORKFLOW_STEPS = [
  {
    step: "1",
    title: "Paste a client request",
    description:
      "Drop in discovery notes, emails, or chat threads. Your original wording is preserved verbatim.",
  },
  {
    step: "2",
    title: "Analyze & verify requirements",
    description:
      "AI extraction is gated by deterministic character-offset checks and semantic verification.",
  },
  {
    step: "3",
    title: "Resolve missing information",
    description:
      "Send prioritized questions, verify client replies against existing scope, and flag conflicts.",
  },
  {
    step: "4",
    title: "Export the structured brief",
    description:
      "Download Markdown or JSON, or print a clean A4 brief with full source-evidence provenance.",
  },
];

const KEY_FEATURES = [
  {
    icon: ShieldCheck,
    title: "Evidence-grounded requirements",
    description:
      "Confirmed items require exact verbatim source quotations and verified character offsets.",
  },
  {
    icon: Sparkles,
    title: "Explainable readiness",
    description:
      "Deterministic 8-category breakdown shows why a brief is ready or needs clarification.",
  },
  {
    icon: MessageSquareText,
    title: "Client clarification loop",
    description:
      "Verify new client replies against unresolved decisions and attach source-local evidence.",
  },
  {
    icon: AlertTriangle,
    title: "Conflict detection",
    description:
      "Contradictory deadlines or budgets are surfaced side-by-side instead of silently overwritten.",
  },
  {
    icon: History,
    title: "Editable briefs & version history",
    description:
      "Human edits are visibly marked and tracked across session snapshots with diff comparison.",
  },
  {
    icon: Download,
    title: "Professional export",
    description:
      "Copy checklists, download Markdown or JSON, or print an A4 client-ready brief.",
  },
];

export default function HomePage() {
  const previewDemo = DEMO_SCENARIOS[0].offlineSnapshot;

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8F6] text-[#0B192C]">
      <SiteHeader activePath="/" />

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-slate-800/40 bg-[#0B192C] px-4 py-14 text-white sm:px-6 lg:py-20">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-200">
                Evidence-First Project Brief Builder
              </p>
              <h1 className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-5xl">
                Turn vague requests into clear, actionable project briefs.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
                Identify confirmed requirements, uncover missing details, and
                ask the right client questions — with every confirmed
                requirement grounded in source evidence.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/workspace"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0D897B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0A6E62]"
                >
                  Create a brief
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href="#demos"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-400/40 px-4 py-3 text-sm font-medium text-slate-100 transition-colors hover:bg-white/10"
                >
                  Explore a demo
                </a>
              </div>
            </div>

            {/* Realistic Demonstration Preview */}
            <div className="lg:col-span-6">
              <div className="rounded-xl border border-white/15 bg-white p-5 text-[#0B192C] shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[#0D897B]">
                      Precomputed Demo Preview &bull; Restaurant Website
                    </span>
                    <div className="text-sm font-semibold text-[#0B192C]">
                      Evidence-Grounded Classification
                    </div>
                  </div>
                  <Link
                    href="/workspace?scenario=restaurant&mode=demo"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-[#0B192C] hover:bg-slate-100"
                  >
                    <PlayCircle className="h-3.5 w-3.5 text-[#0D897B]" aria-hidden="true" />
                    Open Demo
                  </Link>
                </div>

                <div className="mt-3 space-y-2.5 text-xs">
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#0B192C]">
                        {previewDemo.classifications.confirmed[1].title}
                      </span>
                      <StatusBadge status="Confirmed" />
                    </div>
                    <p className="mt-1 text-slate-700">
                      Source: &ldquo;
                      {previewDemo.classifications.confirmed[1].evidence[0].quotation}
                      &rdquo;
                    </p>
                  </div>

                  <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#0B192C]">
                        {previewDemo.classifications.unclear[0].title}
                      </span>
                      <StatusBadge status="Unclear" />
                    </div>
                    <p className="mt-1 text-slate-700">
                      Source: &ldquo;
                      {previewDemo.classifications.unclear[0].evidence[0].quotation}
                      &rdquo; — Subjective visual requirement.
                    </p>
                  </div>

                  <div className="rounded-lg border border-red-200 bg-red-50/60 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#0B192C]">
                        {previewDemo.classifications.missing[0].title}
                      </span>
                      <StatusBadge status="Missing" />
                    </div>
                    <p className="mt-1 text-slate-700">
                      No supporting quotation — flagged for client clarification.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4-Step Workflow */}
        <section
          id="how-it-works"
          aria-labelledby="workflow-heading"
          className="mx-auto max-w-7xl px-4 py-14 sm:px-6"
        >
          <div className="max-w-2xl">
            <h2
              id="workflow-heading"
              className="text-2xl font-bold tracking-tight text-[#0B192C]"
            >
              How BriefReady works
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              A structured four-step workflow that prevents AI assumptions from
              slipping into committed project scope.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-[#E2E6E0] bg-white p-5"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#0B192C] text-xs font-bold text-white">
                  {item.step}
                </span>
                <h3 className="mt-3 text-base font-semibold text-[#0B192C]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Key Features */}
        <section
          id="features"
          aria-labelledby="features-heading"
          className="border-t border-[#E2E6E0] bg-white px-4 py-14 sm:px-6"
        >
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl">
              <h2
                id="features-heading"
                className="text-2xl font-bold tracking-tight text-[#0B192C]"
              >
                Built for trustworthy scope review
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Every feature is designed around source transparency and
                human-in-the-loop verification.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {KEY_FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <article
                    key={feat.title}
                    className="rounded-xl border border-[#E2E6E0] bg-[#F7F8F6]/60 p-5"
                  >
                    <Icon
                      className="h-5 w-5 text-[#0D897B]"
                      aria-hidden="true"
                    />
                    <h3 className="mt-3 text-base font-semibold text-[#0B192C]">
                      {feat.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {feat.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Interactive Demo Scenarios */}
        <section
          id="demos"
          aria-labelledby="demos-heading"
          className="border-t border-[#E2E6E0] bg-[#F7F8F6] px-4 py-14 sm:px-6"
        >
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl">
              <h2
                id="demos-heading"
                className="text-2xl font-bold tracking-tight text-[#0B192C]"
              >
                Try a demonstration scenario
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Load a sample request into the workspace for live Gemini
                analysis, or open a precomputed offline snapshot immediately.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
              {DEMO_SCENARIOS.map((sc) => (
                <article
                  key={sc.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E2E6E0] bg-white p-5"
                >
                  <div>
                    <h3 className="text-base font-semibold text-[#0B192C]">
                      {sc.label}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">{sc.subtitle}</p>
                    <p className="mt-3 rounded-lg border border-slate-200 bg-[#F7F8F6] p-3 text-xs leading-relaxed text-slate-700">
                      &ldquo;{sc.rawText}&rdquo;
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      href={`/workspace?scenario=${sc.id}`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0B192C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#132C52]"
                    >
                      <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
                      Load for Live Analysis
                    </Link>
                    <Link
                      href={`/workspace?scenario=${sc.id}&mode=demo`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#0D897B] bg-white px-3 py-2 text-xs font-semibold text-[#0D897B] hover:bg-[#EEF8F6]"
                    >
                      <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                      Offline Demo
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E6E0] bg-white px-4 py-8 text-xs text-slate-600 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="font-semibold text-[#0B192C]">
              BriefReady &bull; Team Apex_Legends &bull; MeetAndHack Hackathon
              2026-2027
            </div>
            <p className="mt-1 text-slate-500">
              Session-only workspace (no database persistence). Teams remain
              responsible for reviewing AI-verified requirements before client
              sign-off.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <a
              href="https://github.com/adityapathade1201-bit/BriefReady"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-[#0D897B] hover:underline"
            >
              GitHub Repository
            </a>
            <Link
              href="/workspace"
              className="font-medium text-[#0B192C] hover:underline"
            >
              Workspace
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
