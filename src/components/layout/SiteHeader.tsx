import Link from "next/link";
import { FileCheck2 } from "lucide-react";

interface SiteHeaderProps {
  activePath?: "/" | "/workspace";
}

export function SiteHeader({ activePath = "/" }: SiteHeaderProps) {
  return (
    <header className="no-print border-b border-slate-800/40 bg-[#0B192C] text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-md font-semibold tracking-tight text-white hover:text-teal-300"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0D897B] text-white">
            <FileCheck2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-lg">BriefReady</span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-1 sm:gap-3"
        >
          {activePath === "/" && (
            <div className="hidden items-center gap-1 md:flex">
              <a
                href="#how-it-works"
                className="rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-200 transition-colors hover:bg-[#132C52] hover:text-white"
              >
                How it works
              </a>
              <a
                href="#features"
                className="rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-200 transition-colors hover:bg-[#132C52] hover:text-white"
              >
                Features
              </a>
              <a
                href="#demos"
                className="rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-200 transition-colors hover:bg-[#132C52] hover:text-white"
              >
                Try a demo
              </a>
            </div>
          )}
          <Link
            href="/"
            className={`hidden rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors sm:inline-flex ${
              activePath === "/"
                ? "bg-[#132C52] text-teal-300"
                : "text-slate-200 hover:bg-[#132C52] hover:text-white"
            }`}
          >
            Overview
          </Link>
          <Link
            href="/workspace"
            className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors sm:px-3 sm:text-sm ${
              activePath === "/workspace"
                ? "bg-[#0D897B] text-white"
                : "bg-[#0D897B] text-white hover:bg-[#0A6E62]"
            }`}
          >
            Open Workspace
          </Link>
        </nav>
      </div>
    </header>
  );
}
