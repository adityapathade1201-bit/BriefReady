import Link from "next/link";
import {
  ArrowRight,
  CheckSquare,
  FileSearch,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <SiteHeader activePath="/" />

      <main className="flex-1">
        <section className="border-b border-slate-200 bg-[#0b192c] px-4 py-14 text-white sm:px-6 sm:py-20">
          <div className="mx-auto max-w-5xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold tracking-wide text-teal-200">
              Evidence-Based Project Brief Builder
            </p>
            <h1 className="mt-5 max-w-3xl text-3xl font-bold tracking-tight text-white sm:text-5xl">
              Turn vague client requests into verified, editable project briefs.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
              BriefReady helps freelancers, agencies, and small project teams
              separate what a client explicitly confirmed from what is
              ambiguous, conditional, or missing—backed by exact source
              quotations.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/workspace"
                className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-500"
              >
                Open Workspace
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/api/health"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-400/40 px-4 py-3 text-sm font-medium text-slate-100 transition-colors hover:bg-white/10"
              >
                System Health
              </Link>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="workflow-heading"
          className="mx-auto max-w-5xl px-4 py-12 sm:px-6"
        >
          <h2
            id="workflow-heading"
            className="text-xl font-semibold text-[#0b192c]"
          >
            How the Evidence-Backed Workflow Works
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0b192c] text-xs font-bold text-white">
                1
              </div>
              <h3 className="mt-3 text-base font-semibold text-[#0b192c]">
                Paste Client Request
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Enter raw discovery notes, emails, or chat messages. Your
                original text is preserved verbatim as an immutable source.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-xs font-bold text-white">
                2
              </div>
              <h3 className="mt-3 text-base font-semibold text-[#0b192c]">
                Source &amp; Semantic Verification
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Every extracted claim is checked for exact verbatim quotation
                offsets and semantically verified against exclusions,
                ambiguities, and contradictions.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0b192c] text-xs font-bold text-white">
                3
              </div>
              <h3 className="mt-3 text-base font-semibold text-[#0b192c]">
                Inspect Evidence &amp; Blockers
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Click any requirement to highlight its exact source text, review
                confirmed deliverables, and send prioritized clarification
                questions.
              </p>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="classification-heading"
          className="border-t border-slate-200 bg-white px-4 py-12 sm:px-6"
        >
          <div className="mx-auto max-w-5xl">
            <h2
              id="classification-heading"
              className="text-xl font-semibold text-[#0b192c]"
            >
              Requirement Classification
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Every requirement is labeled with accessible status text and
              strictly separated from unverified assumptions.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
              <article className="rounded-xl border border-slate-200 bg-slate-50/50 p-5">
                <StatusBadge status="Confirmed" />
                <h3 className="mt-3 text-base font-semibold text-[#0b192c]">
                  Explicitly Stated &amp; Verified
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Backed by unique verbatim quotations and semantic entailment
                  without unresolved contradictions.
                </p>
              </article>

              <article className="rounded-xl border border-slate-200 bg-slate-50/50 p-5">
                <StatusBadge status="Unclear" />
                <h3 className="mt-3 text-base font-semibold text-[#0b192c]">
                  Ambiguous, Optional, or Conflicting
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Preserves the client&apos;s wording while flagging vague
                  modifiers, conditional features, or contradictions for
                  clarification.
                </p>
              </article>

              <article className="rounded-xl border border-slate-200 bg-slate-50/50 p-5">
                <StatusBadge status="Missing" />
                <h3 className="mt-3 text-base font-semibold text-[#0b192c]">
                  Important Unstated Decision
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Highlights absent project decisions (such as budget, deadline,
                  or acceptance criteria) with zero fabricated quotations.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="responsibility-heading"
          className="border-t border-slate-200 bg-slate-50 px-4 py-10 sm:px-6"
        >
          <div className="mx-auto flex max-w-5xl flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <UserCheck
                className="mt-0.5 h-5 w-5 shrink-0 text-teal-700"
                aria-hidden="true"
              />
              <div>
                <h2
                  id="responsibility-heading"
                  className="text-sm font-semibold text-[#0b192c]"
                >
                  Human Review Required
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  AI-assisted extraction and semantic verification reduce
                  unsupported assumptions, but project teams remain responsible
                  for reviewing all requirements and confirming final scope with
                  the client.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-4 w-4 text-teal-600" aria-hidden="true" />
                Evidence-gated
              </span>
              <span className="inline-flex items-center gap-1">
                <FileSearch className="h-4 w-4 text-teal-600" aria-hidden="true" />
                Offset-verified
              </span>
              <span className="inline-flex items-center gap-1">
                <CheckSquare className="h-4 w-4 text-teal-600" aria-hidden="true" />
                Exclusions isolated
              </span>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-100 px-4 py-6 text-center text-xs text-slate-600 sm:px-6">
        BriefReady &bull; Team Apex_Legends &bull; MeetAndHack Hackathon 2026-2027
      </footer>
    </div>
  );
}
