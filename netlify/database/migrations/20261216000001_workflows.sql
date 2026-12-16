CREATE TABLE IF NOT EXISTS admin_sessions (token_hash text PRIMARY KEY, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS verification_links (token_hash text PRIMARY KEY, email text NOT NULL, expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS verification_links_email_idx ON verification_links(email);
CREATE TABLE IF NOT EXISTS site_settings (key text PRIMARY KEY, value text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS mail_outbox (id uuid PRIMARY KEY, business_id uuid NOT NULL REFERENCES businesses(id), recipient text NOT NULL, subject text NOT NULL, body text NOT NULL, button_label text NOT NULL, button_url text NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','sent')), attempts integer NOT NULL DEFAULT 0, last_error text, created_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz, claimed_at timestamptz);
CREATE INDEX IF NOT EXISTS mail_outbox_pending_idx ON mail_outbox(status,created_at);
CREATE TABLE IF NOT EXISTS oauth_states (token_hash text PRIMARY KEY, admin_token_hash text NOT NULL, expires_at timestamptz NOT NULL);
