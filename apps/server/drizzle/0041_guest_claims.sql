ALTER TABLE "guest_profiles" ADD COLUMN IF NOT EXISTS "claim_digest" text;
--> statement-breakpoint
ALTER TABLE "guest_profiles" ADD COLUMN IF NOT EXISTS "claim_expires_at" timestamptz;
--> statement-breakpoint
UPDATE game_record_participants p
SET user_account_id = g.linked_user_account_id
FROM guest_profiles g, game_records r
WHERE p.guest_profile_id = g.id AND p.game_record_id = r.id
  AND r.source = 'PODYGUARD' AND r.playgroup_id = g.playgroup_id
  AND p.user_account_id IS NULL AND g.linked_user_account_id IS NOT NULL;
