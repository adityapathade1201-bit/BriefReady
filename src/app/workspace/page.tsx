import { SiteHeader } from "@/components/layout/SiteHeader";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import { getPublicAppConfig } from "@/config/env";

export default function WorkspacePage() {
  const { maxInputCharacters } = getPublicAppConfig();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <SiteHeader activePath="/workspace" />
      <main className="flex-1">
        <WorkspaceShell maxInputCharacters={maxInputCharacters} />
      </main>
    </div>
  );
}
