CREATE TABLE event_creation_keys (
  key_hash text PRIMARY KEY NOT NULL,
  fingerprint text NOT NULL,
  event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
