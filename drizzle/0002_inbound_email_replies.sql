ALTER TABLE contact_replies
  ADD COLUMN direction varchar(12) NOT NULL DEFAULT 'outbound',
  ADD COLUMN sender_email varchar(255);

CREATE TABLE email_reply_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash varchar(64) NOT NULL UNIQUE,
  target_type varchar(16) NOT NULL
    CHECK (target_type IN ('thread', 'ticket', 'contact')),
  target_id uuid NOT NULL,
  expected_from varchar(255) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX email_reply_routes_target_idx
  ON email_reply_routes (target_type, target_id);

CREATE TABLE inbound_email_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resend_email_id varchar(255) NOT NULL UNIQUE,
  received_at timestamptz NOT NULL DEFAULT now()
);
