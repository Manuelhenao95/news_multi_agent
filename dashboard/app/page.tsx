import { ReportsList } from "@/components/ReportsList";
import { RunButton } from "@/components/RunButton";
import { Report } from "@/lib/supabase";

async function getReports(): Promise<Report[]> {
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"}/reports`,
      { cache: "no-store" }
    );
    if (!res.ok) return [];
    return res.json();
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const reports = await getReports();

  return (
    <main className="max-w-3xl mx-auto w-full px-4 py-10 flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-100">☕ Research Agent</h1>
          <p className="text-sm text-zinc-500 mt-1">Intelligence reports dashboard</p>
        </div>
        <RunButton />
      </div>

      <ReportsList initial={reports} />
    </main>
  );
}
