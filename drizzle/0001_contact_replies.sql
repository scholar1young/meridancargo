CREATE TABLE IF NOT EXISTS contact_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_submission_id uuid NOT NULL
    REFERENCES contact_submissions(id) ON DELETE CASCADE,
  staff_id uuid
    REFERENCES users(id) ON DELETE SET NULL,
  body text NOT NULL,
  email_outbox_id uuid
    REFERENCES email_outbox(id) ON DELETE SET NULL,
  delivery_status varchar(16) NOT NULL DEFAULT 'pending',
  delivery_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS contact_replies_submission_idx
  ON contact_replies (contact_submission_id, created_at);