"use client";

import { Report, ReportItem, ReportSource } from "@/lib/supabase";

type Content = Report["content"];

interface ReportContentProps {
  content: Content;
}

function Tag({ label, color }: { label: string; color: "orange" | "green" | "purple" }) {
  const styles = {
    orange: "bg-orange-500/15 text-orange-400",
    green: "bg-green-500/15 text-green-400",
    purple: "bg-purple-500/15 text-purple-400",
  };
  return (
    <span className={`inline-block text-[10px] font-semibold uppercase tracking-widest px-2 py-0.5 rounded ${styles[color]}`}>
      {label}
    </span>
  );
}

function ScoreBadge({ score }: { score: number }) {
  return (
    <span className="inline-block bg-blue-500/12 text-blue-400 text-[11px] font-bold px-2 py-0.5 rounded-full ml-2">
      {score}/10
    </span>
  );
}

function SourcesRow({ sources }: { sources: ReportSource[] }) {
  return (
    <div className="flex flex-wrap gap-2 pt-3 mt-3 border-t border-zinc-800">
      <span className="text-[10px] uppercase tracking-widest text-zinc-600 self-center">Sources</span>
      {sources.map((s, i) => (
        <a
          key={i}
          href={s.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[11px] text-zinc-400 hover:text-zinc-200 bg-zinc-800 hover:bg-zinc-700 px-2 py-0.5 rounded transition-colors"
        >
          {s.name} ↗
        </a>
      ))}
    </div>
  );
}

function ItemCard({ item, accentColor }: { item: ReportItem; accentColor: string }) {
  return (
    <div className={`bg-zinc-900 border rounded-lg p-4 mb-3 last:mb-0 ${accentColor}`}>
      <h3 className="text-sm font-semibold text-zinc-100 leading-snug mb-3">
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-400 hover:underline"
        >
          {item.title}
        </a>
        <ScoreBadge score={item.score} />
      </h3>

      <div className="flex flex-col gap-2">
        <div>
          <Tag label="TL;DR" color="orange" />
          <p className="text-zinc-400 text-[13px] leading-relaxed mt-1">{item.tldr}</p>
        </div>
        <div>
          <Tag label="Deep Dive" color="green" />
          <p className="text-zinc-400 text-[13px] leading-relaxed mt-1">{item.deep_dive}</p>
        </div>
        <div>
          <Tag label="Analogy" color="purple" />
          <p className="text-zinc-400 text-[13px] leading-relaxed mt-1">{item.analogy}</p>
        </div>
      </div>

      {item.sources && item.sources.length > 0 && (
        <SourcesRow sources={item.sources} />
      )}
    </div>
  );
}

function Pillar({
  emoji,
  title,
  items,
  titleColor,
  borderColor,
}: {
  emoji: string;
  title: string;
  items: ReportItem[];
  titleColor: string;
  borderColor: string;
}) {
  return (
    <section className="border-b border-zinc-800 pb-6 last:border-0">
      <h2 className={`flex items-center gap-2 text-xs font-bold uppercase tracking-widest mb-4 ${titleColor}`}>
        <span className="text-base">{emoji}</span>
        {title}
      </h2>
      {items.map((item, i) => (
        <ItemCard key={i} item={item} accentColor={borderColor} />
      ))}
    </section>
  );
}

export function ReportContent({ content }: ReportContentProps) {
  const structured = content?.structured;

  if (!structured) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-zinc-500">
        <span className="text-2xl">⏳</span>
        <p className="text-sm">Report content will appear here once the agent completes.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top Signal */}
      {structured.top_signal && (
        <div className="text-center border border-zinc-800 rounded-lg py-4 px-6 bg-zinc-900/50">
          <p className="text-zinc-400 text-xs uppercase tracking-widest mb-1">Top Signal</p>
          <p className="text-zinc-100 text-sm font-medium italic">"{structured.top_signal}"</p>
        </div>
      )}

      {/* The Big Picture */}
      {structured.tldr_bullets && structured.tldr_bullets.length > 0 && (
        <section className="border-b border-zinc-800 pb-6">
          <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest mb-4 text-orange-400">
            <span className="text-base">⚡</span>
            The Big Picture
          </h2>
          <ul className="flex flex-col gap-2">
            {structured.tldr_bullets.map((bullet, i) => (
              <li
                key={i}
                className="text-sm text-zinc-300 leading-relaxed px-4 py-2.5 bg-zinc-900 border-l-2 border-orange-500 rounded-r-md"
              >
                {bullet}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Tech News */}
      {structured.tech_news && structured.tech_news.length > 0 && (
        <Pillar
          emoji="🔵"
          title="Tech News — Top 3"
          items={structured.tech_news}
          titleColor="text-blue-400"
          borderColor="border-zinc-800"
        />
      )}

      {/* Product Engineering */}
      {structured.product_eng && structured.product_eng.length > 0 && (
        <Pillar
          emoji="🟢"
          title="Product Engineering — Top 3"
          items={structured.product_eng}
          titleColor="text-green-400"
          borderColor="border-zinc-800"
        />
      )}

      {/* Agentic AI */}
      {structured.agentic_ai && structured.agentic_ai.length > 0 && (
        <Pillar
          emoji="🟣"
          title="Agentic AI & Frameworks — Top 3"
          items={structured.agentic_ai}
          titleColor="text-purple-400"
          borderColor="border-zinc-800"
        />
      )}
    </div>
  );
}
