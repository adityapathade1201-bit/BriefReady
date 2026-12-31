import { AlertTriangle, CheckCircle2, HelpCircle } from "lucide-react";
import type { RequirementStatus } from "@/types/brief";

interface StatusBadgeProps {
  status: RequirementStatus;
}

const STATUS_STYLES: Record<
  RequirementStatus,
  { container: string; icon: typeof CheckCircle2; label: string }
> = {
  Confirmed: {
    container: "border-emerald-300 bg-emerald-50 text-emerald-900",
    icon: CheckCircle2,
    label: "Confirmed",
  },
  Unclear: {
    container: "border-amber-300 bg-amber-50 text-amber-900",
    icon: AlertTriangle,
    label: "Unclear",
  },
  Missing: {
    container: "border-red-300 bg-red-50 text-red-900",
    icon: HelpCircle,
    label: "Missing",
  },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_STYLES[status];
  const Icon = config.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${config.container}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  );
}
