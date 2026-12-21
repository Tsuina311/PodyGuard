CREATE TABLE IF NOT EXISTS "personal_history_removals" (
  "account_id" uuid NOT NULL REFERENCES "user_accounts"("id") ON DELETE CASCADE,
  "game_id" uuid NOT NULL REFERENCES "game_records"("id") ON DELETE CASCADE,
  PRIMARY KEY ("account_id", "game_id")
);
