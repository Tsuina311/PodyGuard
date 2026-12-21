ALTER TABLE "user_accounts" ADD COLUMN IF NOT EXISTS "mythic_totals" jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE "user_accounts" ADD COLUMN IF NOT EXISTS "previous_results" jsonb;
