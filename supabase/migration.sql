-- Research Agent Dashboard — Supabase Migration
-- Run this in: Supabase Dashboard → SQL Editor → New query

CREATE TABLE reports (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  status      TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'failed')),
  subject     TEXT,
  content     JSONB DEFAULT '{}'::jsonb,
  logs        JSONB DEFAULT '[]'::jsonb,
  email_sent  BOOLEAN DEFAULT FALSE
);

-- Enable Row Level Security
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

-- Allow all operations (localhost prototype — no auth required)
CREATE POLICY "Allow all" ON reports FOR ALL USING (true) WITH CHECK (true);

-- Enable Realtime for live updates
ALTER PUBLICATION supabase_realtime ADD TABLE reports;
