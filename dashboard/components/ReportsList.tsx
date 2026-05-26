"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase, Report } from "@/lib/supabase";
import { StatusBadge } from "@/components/StatusBadge";
import { Card, CardContent } from "@/components/ui/card";

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(iso));
}

export function ReportsList({ initial }: { initial: Report[] }) {
  const [reports, setReports] = useState<Report[]>(initial);

  useEffect(() => {
    const channel = supabase
      .channel("reports-list")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reports" },
        (payload) => {
          setReports((prev) => {
            if (payload.eventType === "INSERT") {
              return [payload.new as Report, ...prev];
            }
            if (payload.eventType === "UPDATE") {
              return prev.map((r) =>
                r.id === (payload.new as Report).id
                  ? { ...r, ...(payload.new as Report) }
                  : r
              );
            }
            return prev;
          });
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  if (reports.length === 0) {
    return (
      <p className="text-muted-foreground text-sm mt-8 text-center">
        No reports yet. Run the agent to generate the first one.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {reports.map((report) => (
        <Link key={report.id} href={`/reports/${report.id}`}>
          <Card className="bg-zinc-900 border-zinc-800 hover:border-zinc-600 transition-colors cursor-pointer">
            <CardContent className="flex items-center justify-between py-4 px-5">
              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-sm font-medium text-zinc-100 truncate">
                  {report.subject ?? "Generating report…"}
                </span>
                <span className="text-xs text-zinc-500">
                  {formatDate(report.created_at)}
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0 ml-4">
                {report.email_sent && (
                  <span className="text-xs text-zinc-500">✉ Sent</span>
                )}
                <StatusBadge status={report.status} />
              </div>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
