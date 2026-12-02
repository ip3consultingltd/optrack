ALTER TABLE follow_ups
  ADD COLUMN IF NOT EXISTS decision text,
  ADD COLUMN IF NOT EXISTS detail_notes text;
