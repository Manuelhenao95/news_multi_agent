"use client";

import { Badge } from "@/components/ui/badge";
import { ReportStatus } from "@/lib/supabase";

const config: Record<ReportStatus, { label: string; className: string }> = {
  pending:    { label: "Pending",     className: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" },
  in_progress:{ label: "In Progress", className: "bg-blue-500/20 text-blue-400 border-blue-500/30 animate-pulse" },
  completed:  { label: "Completed",   className: "bg-green-500/20 text-green-400 border-green-500/30" },
  failed:     { label: "Failed",      className: "bg-red-500/20 text-red-400 border-red-500/30" },
};

export function StatusBadge({ status }: { status: ReportStatus }) {
  const { label, className } = config[status] ?? config.pending;
  return (
    <Badge variant="outline" className={className}>
      {label}
    </Badge>
  );
}
