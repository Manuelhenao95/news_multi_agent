"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { LogEntry, ReportStatus } from "@/lib/supabase";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const iconMap: Record<string, string> = {
  status:        "🟡",
  tool_call:     "🔧",
  tool_response: "✅",
  text:          "💬",
  error:         "❌",
  done:          "🏁",
};

function LogLine({ entry }: { entry: LogEntry }) {
  const icon = entry.type === "tool_response" && entry.ok === false
    ? "⚠️"
    : (iconMap[entry.type] ?? "•");

  const color =
    entry.type === "error"     ? "text-red-400" :
    entry.type === "done"      ? "text-green-400" :
    entry.type === "tool_call" ? "text-blue-400" :
    "text-zinc-300";

  return (
    <div className={`flex gap-2 text-sm font-mono ${color}`}>
      <span className="shrink-0">{icon}</span>
      <span className="break-words min-w-0">{entry.message}</span>
    </div>
  );
}

interface Props {
  reportId: string;
  initialStatus: ReportStatus;
  initialLogs: LogEntry[];
}

export function LogStream({ reportId, initialStatus, initialLogs }: Props) {
  const router              = useRouter();
  const [logs, setLogs]     = useState<LogEntry[]>(initialLogs);
  const [status, setStatus] = useState<ReportStatus>(initialStatus);
  const bottomRef           = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  // Poll the API to sync status when SSE is unavailable
  const syncStatus = useCallback(async () => {
    try {
      const res  = await fetch(`${API}/reports/${reportId}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.status === "completed" || data.status === "failed") {
        setStatus(data.status);
        if (data.logs?.length) setLogs(data.logs);
        router.refresh();
      }
    } catch {
      // ignore
    }
  }, [reportId]);

  useEffect(() => {
    if (status === "completed" || status === "failed") return;

    let es: EventSource;
    let retryTimeout: ReturnType<typeof setTimeout>;

    function connect() {
      es = new EventSource(`${API}/run/${reportId}/stream`);

      es.onmessage = (e) => {
        const entry: LogEntry = JSON.parse(e.data);
        if (entry.type === "done") {
          setStatus((entry.status as ReportStatus) ?? "completed");
          es.close();
          router.refresh(); // re-fetch server data to load content
          return;
        }
        setLogs((prev) => [...prev, entry]);
      };

      es.onerror = () => {
        es.close();
        // Check if the run already finished before deciding to reconnect
        syncStatus().then(() => {
          setStatus((current) => {
            if (current === "completed" || current === "failed") return current;
            // Still running — reconnect after 2s
            retryTimeout = setTimeout(connect, 2000);
            return current;
          });
        });
      };
    }

    connect();

    return () => {
      es?.close();
      clearTimeout(retryTimeout);
    };
  }, [reportId, status, syncStatus]);

  const isLive = status === "pending" || status === "in_progress";

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xs text-zinc-500 uppercase tracking-wider">Agent Logs</span>
        {isLive && (
          <span className="flex items-center gap-1 text-xs text-blue-400">
            <span className="inline-block h-2 w-2 rounded-full bg-blue-400 animate-pulse" />
            Live
          </span>
        )}
      </div>

      <div className="bg-zinc-950 rounded-lg border border-zinc-800 p-4 max-h-[500px] overflow-y-auto flex flex-col gap-2">
        {logs.length === 0 && isLive && (
          <span className="text-zinc-600 text-sm font-mono animate-pulse">
            Waiting for agent to start…
          </span>
        )}
        {logs.length === 0 && !isLive && (
          <span className="text-zinc-600 text-sm font-mono">
            No logs were recorded for this run.
          </span>
        )}
        {logs.map((entry, i) => (
          <LogLine key={i} entry={entry} />
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
