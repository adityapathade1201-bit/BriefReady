import Link from "next/link";
import { FileCheck2 } from "lucide-react";

interface SiteHeaderProps {
  activePath?: "/" | "/workspace";
}

export function SiteHeader({ activePath = "/" }: SiteHeaderProps) {
  return (
    <header className="border-b border-slate-200 bg-[#0b192c] text-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-md font-semibold tracking-tight text-white hover:text-teal-300"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white">
            <FileCheck2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-lg">BriefReady</span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/"
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              activePath === "/"
                ? "bg-[#132c52] text-teal-300"
                : "text-slate-200 hover:bg-[#132c52] hover:text-white"
            }`}
          >
            Overview
          </Link>
          <Link
            href="/workspace"
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              activePath === "/workspace"
                ? "bg-teal-600 text-white"
                : "bg-teal-700/80 text-white hover:bg-teal-600"
            }`}
          >
            Workspace
          </Link>
        </nav>
      </div>
    </header>
  );
}
