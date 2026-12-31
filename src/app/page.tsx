import Link from "next/link";
import { ArrowRight, CheckSquare, FileSearch, ShieldCheck } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <SiteHeader activePath="/" />

      <main className="flex-1">
        <section className="border-b border-slate-200 bg-gradient-to-b from-[#0b192c] to-[#132c52] px-4 py-16 text-white sm:px-6 sm:py-20">
          <div className="mx-auto max-w-5xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold tracking-wide text-teal-200">
              Phase 0 Foundation &bull; Evidence-Based Brief Builder
            </p>
            <h1 className="mt-5 max-w-3xl text-3xl font-bold tracking-tight text-white sm:text-5xl">
              Turn vague client requests into verified, editable project briefs.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
              BriefReady helps freelancers, agencies, and project teams separate
              what the client explicitly confirmed from what is ambiguous or
              missing—before work begins.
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
                Check System Health
              </Link>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="classification-heading"
          className="mx-auto max-w-5xl px-4 py-12 sm:px-6"
        >
          <h2
            id="classification-heading"
            className="text-xl font-semibold text-[#0b192c]"
          >
            Evidence-First Requirement Classification
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Every extracted requirement is classified using visible labels and
            strict verification rules so unsupported assumptions never slip into
            confirmed scope.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
            <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <StatusBadge status="Confirmed" />
              <h3 className="mt-3 text-base font-semibold text-[#0b192c]">
                Verified by Source Evidence
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Backed by exact quotations and character offsets from the
                original client request.
              </p>
            </article>

            <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <StatusBadge status="Unclear" />
              <h3 className="mt-3 text-base font-semibold text-[#0b192c]">
                Needs Clarification
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                References original wording that is ambiguous, incomplete, or
                open to multiple interpretations.
              </p>
            </article>

            <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <StatusBadge status="Missing" />
              <h3 className="mt-3 text-base font-semibold text-[#0b192c]">
                Critical Gap Detected
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Expected project details (such as deadlines, budget, or
                acceptance criteria) absent from the request, with zero
                fabricated quotes.
              </p>
            </article>
          </div>
        </section>

        <section
          aria-labelledby="principles-heading"
          className="border-t border-slate-200 bg-white px-4 py-12 sm:px-6"
        >
          <div className="mx-auto max-w-5xl">
            <h2
              id="principles-heading"
              className="text-xl font-semibold text-[#0b192c]"
            >
              Core Architecture Principles
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="flex items-start gap-3">
                <ShieldCheck
                  className="mt-0.5 h-5 w-5 shrink-0 text-teal-600"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-sm font-semibold text-[#0b192c]">
                    Strict Evidence Gate
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Unresolved or unsupported AI claims cannot silently become
                    confirmed requirements.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <FileSearch
                  className="mt-0.5 h-5 w-5 shrink-0 text-teal-600"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-sm font-semibold text-[#0b192c]">
                    Immutable Original Request
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    The client&apos;s raw text is preserved unchanged, and human
                    edits remain clearly distinguishable.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CheckSquare
                  className="mt-0.5 h-5 w-5 shrink-0 text-teal-600"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-sm font-semibold text-[#0b192c]">
                    Safe Scope Boundaries
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Explicit exclusions are isolated so they never appear as
                    positive deliverables.
                  </p>
                </div>
              </div>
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
