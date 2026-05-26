# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Project Is

A two-layer system: a **Python AI agent** (Google ADK + Gemini) that autonomously discovers, curates, and emails daily intelligence reports, and a **Next.js 16 dashboard** that exposes that agent via a FastAPI backend with live run-streaming and report browsing.

---

## Running the Project

### Python agent (CLI trigger)
```bash
source .venv/bin/activate
python main.py
```

### ADK Web UI (interactive debugging)
```bash
source .venv/bin/activate
adk web
```

### FastAPI backend
```bash
source .venv/bin/activate
uvicorn api.main:app --reload
```
The API runs on `http://localhost:8000`. CORS is whitelisted for `http://localhost:3000`.

### Next.js dashboard
```bash
cd dashboard
npm run dev      # dev server on :3000
npm run build    # production build
npm run lint     # ESLint
```

---

## Environment Variables

Copy `.env.example` → `.env` and fill in:

| Variable | Purpose |
|---|---|
| `GOOGLE_API_KEY` | Gemini model access (Google AI Studio) |
| `RESEND_API_KEY` | Email delivery via Resend |
| `RECIPIENT_EMAIL` | Report delivery address |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Supabase anon/public key |

The `.env` file is gitignored. Both the Python backend and Next.js frontend read from it.

---

## Architecture

### Data flow
```
CLI / Dashboard UI
  → POST /run (FastAPI)
    → _run_agent_background() launches ADK Runner
      → research_delivery_agent (Google ADK Agent)
          ├── search_hacker_news()       HN Firebase API
          ├── scrape_tech_sources()      RSS feeds (TechCrunch, VentureBeat, The Verge)
          ├── search_arxiv()             arXiv cs.AI
          ├── get_code_insights()        Papers with Code API
          ├── check_duplicate()          In-session deduplication (dict in memory)
          ├── mark_processed()
          └── send_report_email()        Jinja2 → report.html → Resend API
  → SSE stream (/run/{id}/stream) pushes live tool_call/text/done events
  → Supabase `reports` table persists status, logs (JSONB), structured content (JSONB)
```

### Key layer: `research_agent/`
- `agent.py` — ADK `Agent` definition wiring the model, system instruction, and tools
- `prompt.py` — Full system instruction: 6-step workflow (Discover → Dedup → Score → Select → Synthesize → Email), JSON schema for `send_report_email`, scoring criteria, and per-pillar classification rules
- `tools/` — Each file is a standalone callable registered as an ADK tool; no shared state between tools (persistence uses a module-level `set`)

### Key layer: `api/`
- `main.py` — FastAPI app; `_streams` dict maps `report_id → asyncio.Queue` for in-process SSE; falls back to Supabase polling if the queue is gone (e.g. page refresh)
- `supabase_client.py` — Singleton Supabase client; reads `SUPABASE_URL` + `SUPABASE_ANON_KEY` from env

### Key layer: `dashboard/` (Next.js 16 + React 19)
- `app/page.tsx` — Root dashboard page
- `app/reports/` — Report detail route
- `components/` — `RunButton`, `LogStream` (SSE consumer), `ReportContent`, `ReportTabs`, `ReportsList`, `StatusBadge`
- Uses shadcn/ui, Tailwind CSS v4, TanStack Table, Recharts, and Sonner for toasts

### Database: Supabase (`supabase/migration.sql`)
Single table `reports`:
- `status`: `pending | in_progress | completed | failed`
- `logs`: JSONB array of `{type, message, tool?, ok?}` events
- `content`: JSONB with `{report: string, structured: {...}}` — `structured` matches the agent's output JSON schema
- Realtime publication enabled for live UI updates

---

## Important Next.js Note

The dashboard uses **Next.js 16** which has breaking changes from earlier versions. Before modifying dashboard code, read the relevant guide in `dashboard/node_modules/next/dist/docs/`. The `dashboard/AGENTS.md` (referenced via `@AGENTS.md` in `dashboard/CLAUDE.md`) enforces this.
