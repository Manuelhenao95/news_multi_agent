import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(url, key);

export type ReportStatus = "pending" | "in_progress" | "completed" | "failed";

export interface Report {
  id: string;
  created_at: string;
  status: ReportStatus;
  subject: string | null;
  content: {
    report?: string;
    structured?: {
      top_signal?: string;
      tldr_bullets?: string[];
      tech_news?: ReportItem[];
      product_eng?: ReportItem[];
      agentic_ai?: ReportItem[];
    };
  } | null;
  logs: LogEntry[];
  email_sent: boolean;
}

export interface ReportSource {
  name: string;
  url: string;
}

export interface ReportItem {
  title: string;
  url: string;
  score: number;
  tldr: string;
  deep_dive: string;
  analogy: string;
  sources?: ReportSource[];
}

export interface LogEntry {
  type: "status" | "text" | "tool_call" | "tool_response" | "error" | "done";
  message: string;
  tool?: string;
  ok?: boolean;
  status?: string;
}
