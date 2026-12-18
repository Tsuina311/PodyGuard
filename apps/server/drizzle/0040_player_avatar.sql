ALTER TABLE "user_accounts" ADD COLUMN IF NOT EXISTS "avatar" text NOT NULL DEFAULT 'initial';
