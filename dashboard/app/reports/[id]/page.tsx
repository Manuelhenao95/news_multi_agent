import { notFound } from "next/navigation";
import Link from "next/link";
import { Report } from "@/lib/supabase";
import { StatusBadge } from "@/components/StatusBadge";
import { ReportTabs } from "@/components/ReportTabs";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

async function getReport(id: string): Promise<Report | null> {
  try {
    const res = await fetch(`${API}/reports/${id}`, { cache: "no-store" });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(iso));
}

export default async function ReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const report = await getReport(id);

  if (!report) notFound();

  return (
    <main className="max-w-3xl mx-auto w-full px-4 py-10 flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <Link
            href="/"
            className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors mb-1"
          >
            ← Back to reports
          </Link>
          <h1 className="text-xl font-bold text-zinc-100 leading-snug">
            {report.subject ?? "Intelligence Report"}
          </h1>
          <div className="flex items-center gap-3 text-xs text-zinc-500">
            <span>{formatDate(report.created_at)}</span>
            {report.email_sent && <span>✉ Email sent</span>}
          </div>
        </div>
        <StatusBadge status={report.status} />
      </div>

      <ReportTabs report={report} />
    </main>
  );
}
