"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export function RunButton() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleRun() {
    setLoading(true);
    try {
      const res = await fetch(`${API}/run`, { method: "POST" });
      const { report_id } = await res.json();
      router.push(`/reports/${report_id}`);
    } catch (err) {
      console.error("Failed to start agent:", err);
      setLoading(false);
    }
  }

  return (
    <Button
      onClick={handleRun}
      disabled={loading}
      className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6"
    >
      {loading ? (
        <span className="flex items-center gap-2">
          <span className="inline-block h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
          Starting...
        </span>
      ) : (
        "☕ Run Agent"
      )}
    </Button>
  );
}
