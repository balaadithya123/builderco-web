-- Add deleted_at column to user_profiles for 7-day account hold flow.
-- When a user deletes their account, the row is marked with deleted_at.
-- The user can sign in within 7 days to cancel (reset deleted_at to null).
-- After 7 days a scheduled job permanently removes their data, files and login.

alter table public.user_profiles add column if not exists deleted_at timestamptz;

-- Update existing rows that don't have deleted_at set
update public.user_profiles set deleted_at = null where deleted_at is null;

-- RLS: allow service role to see deleted_at for the scheduled job
-- (no change to authenticated user policies - users still only see their own row)