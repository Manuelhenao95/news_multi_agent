"use client";

import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ReportContent } from "@/components/ReportContent";
import { LogStream } from "@/components/LogStream";
import { Report } from "@/lib/supabase";

interface Props {
  report: Pick<Report, "id" | "status" | "content" | "logs">;
}

export function ReportTabs({ report }: Props) {
  const [activeTab, setActiveTab] = useState(
    report.status === "completed" ? "report" : "logs"
  );

  // When server refreshes and status becomes "completed", switch to Report tab
  useEffect(() => {
    if (report.status === "completed") {
      setActiveTab("report");
    }
  }, [report.status]);

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab}>
      <TabsList
        variant="line"
        className="w-full justify-start gap-6 border-b border-zinc-800 rounded-none h-auto pb-0 bg-transparent"
      >
        <TabsTrigger
          value="report"
          className="pb-3 px-0 text-sm rounded-none border-0 data-active:text-zinc-100 text-zinc-500 hover:text-zinc-300"
        >
          Report
        </TabsTrigger>
        <TabsTrigger
          value="logs"
          className="pb-3 px-0 text-sm rounded-none border-0 data-active:text-zinc-100 text-zinc-500 hover:text-zinc-300"
        >
          Logs
        </TabsTrigger>
      </TabsList>

      <TabsContent value="report" className="mt-6">
        <ReportContent content={report.content ?? {}} />
      </TabsContent>

      <TabsContent value="logs" className="mt-6">
        <LogStream
          reportId={report.id}
          initialStatus={report.status}
          initialLogs={report.logs ?? []}
        />
      </TabsContent>
    </Tabs>
  );
}
