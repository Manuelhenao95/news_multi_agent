"""Research Agent Dashboard — FastAPI Backend.

Endpoints:
  GET  /reports           — list all reports
  GET  /reports/{id}      — get single report
  POST /run               — trigger agent run (background)
  GET  /run/{id}/stream   — SSE stream of real-time agent logs
"""

import asyncio
import json
import os
import sys
import time
from contextlib import asynccontextmanager
from typing import AsyncGenerator

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

load_dotenv()

# Add project root to path so research_agent can be imported
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from api.supabase_client import supabase

# In-memory queues for active SSE streams: report_id -> asyncio.Queue
_streams: dict[str, asyncio.Queue] = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    # Clean up any orphaned queues on shutdown
    _streams.clear()


app = FastAPI(title="Research Agent Dashboard API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _append_log(report_id: str, log: dict) -> None:
    """Append a log entry to the report's logs array in Supabase, with retries."""
    for attempt in range(4):
        try:
            current = (
                supabase.table("reports")
                .select("logs")
                .eq("id", report_id)
                .single()
                .execute()
            )
            logs = current.data.get("logs", []) or []
            logs.append(log)
            supabase.table("reports").update({"logs": logs}).eq("id", report_id).execute()
            return
        except Exception:
            if attempt < 3:
                time.sleep(0.4 * (attempt + 1))  # 0.4s, 0.8s, 1.2s
            # Last attempt failed — give up silently


def _update_status(report_id: str, status: str, extra: dict | None = None) -> None:
    payload = {"status": status, **(extra or {})}
    supabase.table("reports").update(payload).eq("id", report_id).execute()


async def _push_event(report_id: str, event: dict) -> None:
    """Save event to Supabase and push to active SSE queue.

    Supabase write failures are intentionally swallowed so that a transient
    network hiccup (e.g. EAGAIN / errno 35 on macOS) never kills the agent run.
    The in-memory SSE queue always receives the event regardless.
    """
    loop = asyncio.get_event_loop()
    try:
        await loop.run_in_executor(None, _append_log, report_id, event)
    except Exception:
        pass
    if report_id in _streams:
        await _streams[report_id].put(event)


# ---------------------------------------------------------------------------
# Background agent runner
# ---------------------------------------------------------------------------

async def _run_agent_background(report_id: str) -> None:
    from google.adk.runners import Runner
    from google.adk.sessions import InMemorySessionService
    from google.genai import types
    from research_agent.agent import root_agent

    TRIGGER_PROMPT = (
        "Execute your full intelligence gathering workflow now. "
        "Discover the latest advances across all three pillars "
        "(Tech News, Product Engineering, Agentic AI & Frameworks), "
        "curate the top 3 findings per pillar, synthesize your analysis, "
        "and deliver the report via email."
    )

    try:
        _update_status(report_id, "in_progress")
        await _push_event(report_id, {"type": "status", "message": "Agent started"})

        session_service = InMemorySessionService()
        runner = Runner(
            agent=root_agent,
            app_name="research_delivery_agent",
            session_service=session_service,
        )
        session = await session_service.create_session(
            app_name="research_delivery_agent",
            user_id="dashboard_user",
        )
        user_message = types.Content(
            role="user",
            parts=[types.Part(text=TRIGGER_PROMPT)],
        )

        subject = None
        report_text_parts: list[str] = []
        report_structured: dict | None = None

        async for event in runner.run_async(
            user_id="dashboard_user",
            session_id=session.id,
            new_message=user_message,
        ):
            if event.content and event.content.parts:
                for part in event.content.parts:
                    if part.text:
                        report_text_parts.append(part.text)
                        await _push_event(
                            report_id,
                            {"type": "text", "message": part.text},
                        )
                    if part.function_call:
                        fc = part.function_call
                        # Capture structured report data from send_report_email args
                        if fc.name == "send_report_email" and report_structured is None:
                            try:
                                args = fc.args or {}
                                raw_json = args.get("report_json", "")
                                if raw_json:
                                    report_structured = json.loads(raw_json)
                            except Exception:
                                pass
                        await _push_event(
                            report_id,
                            {
                                "type": "tool_call",
                                "message": f"Calling: {fc.name}()",
                                "tool": fc.name,
                            },
                        )
                    if part.function_response:
                        resp = part.function_response
                        ok = "success" in str(resp).lower()
                        # Capture email subject from send_report_email response
                        if resp.name == "send_report_email":
                            try:
                                resp_output = resp.response or {}
                                if isinstance(resp_output, dict):
                                    raw = resp_output.get("subject", "")
                                    parts = raw.split("|", 2)
                                    subject = parts[2].strip() if len(parts) == 3 else raw
                            except Exception:
                                pass
                        await _push_event(
                            report_id,
                            {
                                "type": "tool_response",
                                "message": f"Response from: {resp.name}",
                                "tool": resp.name,
                                "ok": ok,
                            },
                        )

        content: dict = {"report": "\n\n".join(report_text_parts)}
        if report_structured:
            content["structured"] = report_structured

        _update_status(
            report_id,
            "completed",
            {
                "subject": subject,
                "email_sent": True,
                "content": content,
            },
        )
        await _push_event(report_id, {"type": "done", "status": "completed"})

    except Exception as exc:
        _update_status(report_id, "failed")
        await _push_event(
            report_id,
            {"type": "error", "message": str(exc), "status": "failed"},
        )
    finally:
        # Signal SSE stream to close
        if report_id in _streams:
            await _streams[report_id].put(None)


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.get("/reports")
async def list_reports():
    result = (
        supabase.table("reports")
        .select("id,created_at,status,subject,email_sent")
        .order("created_at", desc=True)
        .execute()
    )
    return result.data


@app.get("/reports/{report_id}")
async def get_report(report_id: str):
    result = (
        supabase.table("reports")
        .select("*")
        .eq("id", report_id)
        .single()
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Report not found")
    return result.data


@app.post("/run")
async def run_agent():
    result = supabase.table("reports").insert({"status": "pending", "logs": []}).execute()
    report_id = result.data[0]["id"]

    _streams[report_id] = asyncio.Queue()
    asyncio.create_task(_run_agent_background(report_id))

    return {"report_id": report_id}


@app.get("/run/{report_id}/stream")
async def stream_logs(report_id: str):
    async def event_generator() -> AsyncGenerator[str, None]:
        # If queue exists, use it (run was triggered from this server instance)
        if report_id in _streams:
            queue = _streams[report_id]
            while True:
                event = await queue.get()
                if event is None:
                    break
                yield f"data: {json.dumps(event)}\n\n"
            _streams.pop(report_id, None)
        else:
            # Fallback: poll Supabase (e.g., page refresh mid-run)
            seen = 0
            while True:
                result = (
                    supabase.table("reports")
                    .select("status,logs")
                    .eq("id", report_id)
                    .single()
                    .execute()
                )
                data = result.data
                logs = data.get("logs") or []
                for log in logs[seen:]:
                    yield f"data: {json.dumps(log)}\n\n"
                seen = len(logs)
                if data["status"] in ("completed", "failed"):
                    yield f"data: {json.dumps({'type': 'done', 'status': data['status']})}\n\n"
                    break
                await asyncio.sleep(1)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
