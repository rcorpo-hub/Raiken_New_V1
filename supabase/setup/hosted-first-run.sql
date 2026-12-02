-- Raikan hosted test-project setup: first run only.
-- Run the ENTIRE file in your fresh Raikan Supabase project's SQL Editor.
-- This contains no API keys, passwords, local fixtures or client records.
-- It applies the 14 existing migrations atomically and records their history.
-- App content/form seeding and the owner account are separate next steps.
BEGIN;
SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '90s';
SET LOCAL search_path = public, extensions;
DO $raikan_fresh_guard$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind IN ('r','p')
  ) THEN
    RAISE EXCEPTION 'Stop: this project already has public tables. Do not run first-run setup here.';
  END IF;
END;
$raikan_fresh_guard$;
CREATE SCHEMA IF NOT EXISTS supabase_migrations;
CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations (
  version text PRIMARY KEY,
  statements text[],
  name text
);
ALTER TABLE supabase_migrations.schema_migrations ADD COLUMN IF NOT EXISTS statements text[];
ALTER TABLE supabase_migrations.schema_migrations ADD COLUMN IF NOT EXISTS name text;
REVOKE ALL ON SCHEMA supabase_migrations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON supabase_migrations.schema_migrations FROM PUBLIC, anon, authenticated;

-- BEGIN MIGRATION 20261102000000_initial_schema.sql
-- ============================================================================
-- RCorpo Platform Initial Schema Migration
-- Designed for Supabase PostgreSQL
-- IDEMPOTENT: Safe to run repeatedly without duplicate errors or data loss.
-- ============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- 2. HELPER FUNCTIONS FOR TIMESTAMPS
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. IDENTITY & ROLES
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'inactive')),
  last_admin_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS roles (
  id text PRIMARY KEY,
  name text NOT NULL,
  is_sensitive_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS permissions (
  code text PRIMARY KEY,
  description text NOT NULL
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id text REFERENCES roles(id) ON DELETE CASCADE,
  permission_code text REFERENCES permissions(code) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_code)
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  role_id text REFERENCES roles(id) ON DELETE CASCADE,
  granted_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role_id)
);

-- 4. BRANCHES & ACCESS
CREATE TABLE IF NOT EXISTS branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  timezone text NOT NULL DEFAULT 'Australia/Adelaide',
  address jsonb NOT NULL DEFAULT '{}'::jsonb,
  public_contacts jsonb NOT NULL DEFAULT '{}'::jsonb,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_branch_access (
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES branches(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, branch_id)
);

CREATE TABLE IF NOT EXISTS application_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('public', 'private', 'restricted')),
  updated_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. CONTENT & NAVIGATION (CMS)
CREATE TABLE IF NOT EXISTS content_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'page' CHECK (kind IN ('page', 'post', 'service', 'popup')),
  path text UNIQUE NOT NULL,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  published_revision_id uuid,
  published_at timestamptz DEFAULT now(),
  parent_id uuid REFERENCES content_items(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS content_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id uuid NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  revision integer NOT NULL,
  blocks jsonb NOT NULL DEFAULT '[]'::jsonb,
  seo jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (content_id, revision)
);

CREATE TABLE IF NOT EXISTS navigation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu text NOT NULL DEFAULT 'main' CHECK (menu IN ('main', 'footer', 'topbar')),
  parent_id uuid REFERENCES navigation_items(id) ON DELETE CASCADE,
  content_id uuid REFERENCES content_items(id) ON DELETE SET NULL,
  external_url text,
  label text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS redirects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_path text UNIQUE NOT NULL,
  target text NOT NULL,
  http_status smallint NOT NULL DEFAULT 301 CHECK (http_status IN (301, 302, 307, 308)),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. FORMS & ENGINE
CREATE TABLE IF NOT EXISTS forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  current_version_id uuid,
  owner_branch_id uuid REFERENCES branches(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS form_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id uuid NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  version integer NOT NULL,
  schema_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  schema_hash text NOT NULL,
  state text NOT NULL DEFAULT 'published' CHECK (state IN ('draft', 'published', 'archived')),
  is_partial_legacy boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  published_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  published_at timestamptz DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (form_id, version)
);

CREATE TABLE IF NOT EXISTS form_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_version_id uuid NOT NULL REFERENCES form_versions(id) ON DELETE CASCADE,
  field_key text NOT NULL,
  field_type text NOT NULL,
  label text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  classification text NOT NULL DEFAULT 'standard',
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (form_version_id, field_key)
);

CREATE TABLE IF NOT EXISTS form_bindings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id uuid NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  content_id uuid REFERENCES content_items(id) ON DELETE SET NULL,
  path text NOT NULL,
  placement text NOT NULL DEFAULT 'page',
  active boolean NOT NULL DEFAULT true,
  UNIQUE (path, placement)
);

CREATE TABLE IF NOT EXISTS form_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_version_id uuid NOT NULL REFERENCES form_versions(id) ON DELETE CASCADE,
  token_hash text UNIQUE NOT NULL,
  csrf_binding_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'submitted', 'expired', 'revoked')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. CUSTOMERS & CRM
CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'person' CHECK (kind IN ('person', 'company', 'trust')),
  display_name text NOT NULL,
  branch_id uuid REFERENCES branches(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'merged', 'inactive')),
  auth_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  merged_into_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('email', 'phone', 'mobile', 'address')),
  value text NOT NULL,
  normalised_value text NOT NULL,
  verified_at timestamptz,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_relationships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  to_customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  relationship_type text NOT NULL,
  valid_from date,
  valid_to date,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT no_self_relationship CHECK (from_customer_id <> to_customer_id)
);

-- 8. SUBMISSIONS & REVIEWS
CREATE TABLE IF NOT EXISTS submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text UNIQUE NOT NULL,
  form_id uuid NOT NULL REFERENCES forms(id) ON DELETE RESTRICT,
  form_version_id uuid NOT NULL REFERENCES form_versions(id) ON DELETE RESTRICT,
  form_session_id uuid REFERENCES form_sessions(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  branch_id uuid REFERENCES branches(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'under_review', 'action_required', 'processed', 'archived')),
  answers_ciphertext bytea,
  answers_json jsonb,
  encryption_key_ref text,
  encryption_meta jsonb,
  safe_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  received_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  legacy_status text,
  retention_until date,
  legal_hold boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS submission_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  author_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  status_from text,
  status_to text,
  note_ciphertext bytea,
  note_text text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 9. IDEMPOTENCY & RATE LIMITING
CREATE TABLE IF NOT EXISTS idempotency_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL,
  subject_hash text NOT NULL,
  request_key text NOT NULL,
  payload_hash text NOT NULL,
  result_type text,
  result_id uuid,
  state text NOT NULL DEFAULT 'completed' CHECK (state IN ('processing', 'completed', 'failed')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (scope, subject_hash, request_key)
);

CREATE TABLE IF NOT EXISTS rate_limit_buckets (
  key_hash text NOT NULL,
  window_start timestamptz NOT NULL,
  count integer NOT NULL DEFAULT 1,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (key_hash, window_start)
);

-- 10. FILES & UPLOADS
CREATE TABLE IF NOT EXISTS file_objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket text NOT NULL,
  object_key text NOT NULL,
  original_name text NOT NULL,
  declared_mime text NOT NULL,
  verified_mime text,
  bytes bigint CHECK (bytes >= 0),
  sha256 text,
  scan_status text NOT NULL DEFAULT 'clean' CHECK (scan_status IN ('pending', 'clean', 'infected', 'rejected', 'missing')),
  scan_engine text,
  scanned_at timestamptz,
  retention_until date,
  legal_hold boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bucket, object_key)
);

CREATE TABLE IF NOT EXISTS upload_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES form_sessions(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES file_objects(id) ON DELETE CASCADE,
  field_key text NOT NULL,
  repeat_path text[],
  max_bytes bigint NOT NULL DEFAULT 10485760,
  expires_at timestamptz NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'completed', 'expired', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS submission_files (
  submission_id uuid NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES file_objects(id) ON DELETE RESTRICT,
  field_key text NOT NULL,
  repeat_path text[],
  purpose text NOT NULL DEFAULT 'attachment',
  PRIMARY KEY (submission_id, file_id)
);

-- 11. NOTIFICATIONS & OUTBOX
CREATE TABLE IF NOT EXISTS notification_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key text UNIQUE NOT NULL,
  submission_id uuid REFERENCES submissions(id) ON DELETE SET NULL,
  appointment_id uuid,
  ticket_id uuid,
  channel text NOT NULL DEFAULT 'email' CHECK (channel IN ('email', 'sms', 'webhook')),
  recipient_ciphertext bytea,
  recipient_email text,
  payload_ciphertext bytea,
  payload_json jsonb,
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued', 'leased', 'sent', 'captured', 'failed', 'dead_letter')),
  attempt_count integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  lease_owner text,
  lease_until timestamptz,
  provider_message_id text,
  last_error_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notification_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES notification_jobs(id) ON DELETE CASCADE,
  provider text NOT NULL,
  provider_event_id text NOT NULL,
  status text NOT NULL CHECK (status IN ('accepted', 'delivered', 'bounced', 'complained', 'rejected')),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  safe_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (provider, provider_event_id)
);

-- 12. SCHEDULING (SERVICES, APPOINTMENTS, REQUESTS)
CREATE TABLE IF NOT EXISTS services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  duration_seconds integer NOT NULL DEFAULT 1800 CHECK (duration_seconds > 0),
  buffer_before_seconds integer NOT NULL DEFAULT 0 CHECK (buffer_before_seconds >= 0),
  buffer_after_seconds integer NOT NULL DEFAULT 0 CHECK (buffer_after_seconds >= 0),
  price numeric(14,2) NOT NULL DEFAULT 0.00 CHECK (price >= 0),
  currency char(3) NOT NULL DEFAULT 'AUD',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS staff_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  branch_id uuid NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  timezone text NOT NULL DEFAULT 'Australia/Adelaide',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  staff_id uuid NOT NULL REFERENCES staff_resources(id) ON DELETE RESTRICT,
  branch_id uuid NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  blocked_start_at timestamptz NOT NULL,
  blocked_end_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('held', 'pending', 'confirmed', 'cancelled', 'completed', 'expired')),
  hold_expires_at timestamptz,
  capability_token_hash text,
  source_timezone text NOT NULL DEFAULT 'Australia/Adelaide',
  legacy_status text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valid_appointment_times CHECK (start_at < end_at AND blocked_start_at <= start_at AND blocked_end_at >= end_at)
);

CREATE TABLE IF NOT EXISTS appointment_attendees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  persons integer NOT NULL DEFAULT 1 CHECK (persons > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS appointment_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid REFERENCES submissions(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  branch_id uuid REFERENCES branches(id) ON DELETE SET NULL,
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'contacted', 'booked', 'closed')),
  resolved_appointment_id uuid REFERENCES appointments(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 13. SUPPORT TICKETS
CREATE TABLE IF NOT EXISTS ticket_statuses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  label text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  is_closed boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS ticket_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  label text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS ticket_priorities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  label text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text UNIQUE NOT NULL,
  customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  branch_id uuid REFERENCES branches(id) ON DELETE SET NULL,
  status_id uuid NOT NULL REFERENCES ticket_statuses(id) ON DELETE RESTRICT,
  category_id uuid REFERENCES ticket_categories(id) ON DELETE SET NULL,
  priority_id uuid REFERENCES ticket_priorities(id) ON DELETE SET NULL,
  subject text NOT NULL,
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  author_customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  visibility text NOT NULL DEFAULT 'customer' CHECK (visibility IN ('customer', 'internal')),
  body text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now()
);

-- 14. NEWSLETTER & AUDIT
CREATE TABLE IF NOT EXISTS newsletter_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  normalised_email text UNIQUE NOT NULL,
  status text NOT NULL DEFAULT 'subscribed' CHECK (status IN ('subscribed', 'unsubscribed', 'suppressed')),
  source text NOT NULL DEFAULT 'website',
  confirmed_at timestamptz DEFAULT now(),
  unsubscribed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  branch_id uuid,
  request_id text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  safe_metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

-- 15. INDEXES (IDEMPOTENT)
CREATE INDEX IF NOT EXISTS idx_content_status_kind ON content_items(status, kind, published_at);
CREATE INDEX IF NOT EXISTS idx_submissions_form_date ON submissions(form_id, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_branch_status ON submissions(branch_id, status, received_at);
CREATE INDEX IF NOT EXISTS idx_submissions_customer ON submissions(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_contacts_lookup ON customer_contacts(kind, normalised_value);
CREATE INDEX IF NOT EXISTS idx_appointments_staff_start ON appointments(staff_id, start_at);
CREATE INDEX IF NOT EXISTS idx_appointments_branch_status ON appointments(branch_id, status, start_at);
CREATE INDEX IF NOT EXISTS idx_notification_jobs_state_attempt ON notification_jobs(state, next_attempt_at);
CREATE INDEX IF NOT EXISTS idx_audit_events_occurred ON audit_events(occurred_at DESC);

-- 16. SEED ESSENTIAL DATA (ON CONFLICT DO NOTHING)
-- Branches
INSERT INTO branches (code, name, timezone, address, public_contacts, active)
VALUES 
  ('ADE', 'Adelaide (Head Office)', 'Australia/Adelaide', '{"street": "Level 1, 100 King William St", "city": "Adelaide", "state": "SA", "postcode": "5000"}'::jsonb, '{"phone": "+61 8 8123 4567", "email": "adelaide@rcorpo.com"}'::jsonb, true),
  ('BNE', 'Brisbane', 'Australia/Brisbane', '{"street": "Level 5, 200 Queen St", "city": "Brisbane", "state": "QLD", "postcode": "4000"}'::jsonb, '{"phone": "+61 7 3123 4567", "email": "brisbane@rcorpo.com"}'::jsonb, true),
  ('PER', 'Perth', 'Australia/Perth', '{"street": "Level 3, 50 St Georges Tce", "city": "Perth", "state": "WA", "postcode": "6000"}'::jsonb, '{"phone": "+61 8 9123 4567", "email": "perth@rcorpo.com"}'::jsonb, true)
ON CONFLICT (code) DO NOTHING;

-- Roles & Permissions
INSERT INTO roles (id, name, is_sensitive_admin)
VALUES 
  ('admin', 'Super Administrator', true),
  ('staff', 'Staff Member', false),
  ('support_agent', 'Support Agent', false),
  ('bookly_admin', 'Booking Administrator', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO permissions (code, description)
VALUES 
  ('forms.publish', 'Ability to publish form schema versions'),
  ('submissions.read', 'Ability to view and review submissions'),
  ('submissions.export', 'Ability to trigger bulk exports of submissions'),
  ('bookings.manage', 'Ability to manage services, availability and bookings'),
  ('support.manage', 'Ability to manage tickets and post internal notes'),
  ('content.publish', 'Ability to edit and publish CMS content')
ON CONFLICT (code) DO NOTHING;

-- Ticket Statuses & Priorities
INSERT INTO ticket_statuses (code, label, position, is_closed)
VALUES
  ('open', 'Open', 10, false),
  ('in_progress', 'In Progress', 20, false),
  ('waiting_customer', 'Waiting on Customer', 30, false),
  ('resolved', 'Resolved', 40, true),
  ('closed', 'Closed', 50, true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO ticket_priorities (code, label, position)
VALUES
  ('low', 'Low', 10),
  ('medium', 'Medium', 20),
  ('high', 'High', 30),
  ('urgent', 'Urgent', 40)
ON CONFLICT (code) DO NOTHING;

-- Core Services
INSERT INTO services (name, duration_seconds, price, currency, active)
VALUES
  ('Accounting Consultation', 3600, 0.00, 'AUD', true),
  ('Conveyancing Consultation', 1800, 0.00, 'AUD', true),
  ('Taxation & TFN Advisory', 1800, 0.00, 'AUD', true),
  ('IT Services Estimate & Consultation', 1800, 0.00, 'AUD', true),
  ('Mortgage & Finance Consultation', 3600, 0.00, 'AUD', true)
ON CONFLICT DO NOTHING;

-- Seed Published Forms (Contact Us & Purchaser Form)
INSERT INTO forms (slug, title, status)
VALUES 
  ('contact-us', 'Contact Us Form (697)', 'published'),
  ('i-am-purchaser', 'New Client Purchaser Form (5116)', 'published'),
  ('i-am-vendor', 'New Client Vendor Form (5121)', 'published'),
  ('appointment-booking-form', 'Appointment Booking Form (5251)', 'published')
ON CONFLICT (slug) DO NOTHING;

-- Seed Form Bindings
DO $$
DECLARE
  v_contact_id uuid;
  v_purchaser_id uuid;
  v_vendor_id uuid;
  v_appointment_id uuid;
BEGIN
  SELECT id INTO v_contact_id FROM forms WHERE slug = 'contact-us';
  SELECT id INTO v_purchaser_id FROM forms WHERE slug = 'i-am-purchaser';
  SELECT id INTO v_vendor_id FROM forms WHERE slug = 'i-am-vendor';
  SELECT id INTO v_appointment_id FROM forms WHERE slug = 'appointment-booking-form';

  IF v_contact_id IS NOT NULL THEN
    INSERT INTO form_bindings (form_id, path, placement, active)
    VALUES (v_contact_id, '/', 'footer_enquiry', true)
    ON CONFLICT (path, placement) DO NOTHING;
  END IF;

  IF v_purchaser_id IS NOT NULL THEN
    INSERT INTO form_bindings (form_id, path, placement, active)
    VALUES (v_purchaser_id, '/nc/i-am-purchaser', 'page', true)
    ON CONFLICT (path, placement) DO NOTHING;
  END IF;

  IF v_vendor_id IS NOT NULL THEN
    INSERT INTO form_bindings (form_id, path, placement, active)
    VALUES (v_vendor_id, '/nc/i-am-vendor', 'page', true)
    ON CONFLICT (path, placement) DO NOTHING;
  END IF;

  IF v_appointment_id IS NOT NULL THEN
    INSERT INTO form_bindings (form_id, path, placement, active)
    VALUES (v_appointment_id, '/appointment-booking-form', 'page', true)
    ON CONFLICT (path, placement) DO NOTHING;
  END IF;
END $$;

-- 17. ROW LEVEL SECURITY (RLS)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE navigation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE redirects ENABLE ROW LEVEL SECURITY;
ALTER TABLE forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE form_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE form_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE form_bindings ENABLE ROW LEVEL SECURITY;
ALTER TABLE form_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE newsletter_subscriptions ENABLE ROW LEVEL SECURITY;

-- Idempotent RLS Policies:
-- 1. Public can read active branches
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'branches' AND policyname = 'Public can view active branches') THEN
    CREATE POLICY "Public can view active branches" ON branches FOR SELECT USING (active = true);
  END IF;
END $$;

-- 2. Public can read published content items
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'content_items' AND policyname = 'Public can view published content items') THEN
    CREATE POLICY "Public can view published content items" ON content_items FOR SELECT USING (status = 'published');
  END IF;
END $$;

-- 3. Public can read enabled navigation items
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'navigation_items' AND policyname = 'Public can view enabled navigation items') THEN
    CREATE POLICY "Public can view enabled navigation items" ON navigation_items FOR SELECT USING (enabled = true);
  END IF;
END $$;

-- 4. Public can read published forms and versions
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'forms' AND policyname = 'Public can view published forms') THEN
    CREATE POLICY "Public can view published forms" ON forms FOR SELECT USING (status = 'published');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'form_versions' AND policyname = 'Public can view published form versions') THEN
    CREATE POLICY "Public can view published form versions" ON form_versions FOR SELECT USING (state = 'published');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'form_fields' AND policyname = 'Public can view form fields for published versions') THEN
    CREATE POLICY "Public can view form fields for published versions" ON form_fields FOR SELECT USING (
      EXISTS (SELECT 1 FROM form_versions fv WHERE fv.id = form_fields.form_version_id AND fv.state = 'published')
    );
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'form_bindings' AND policyname = 'Public can view active form bindings') THEN
    CREATE POLICY "Public can view active form bindings" ON form_bindings FOR SELECT USING (active = true);
  END IF;
END $$;

-- 5. Public can view active services
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'services' AND policyname = 'Public can view active services') THEN
    CREATE POLICY "Public can view active services" ON services FOR SELECT USING (active = true);
  END IF;
END $$;

-- 6. Public can subscribe to newsletter
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'newsletter_subscriptions' AND policyname = 'Public can subscribe to newsletter') THEN
    CREATE POLICY "Public can subscribe to newsletter" ON newsletter_subscriptions FOR INSERT WITH CHECK (true);
  END IF;
END $$;

-- 7. Service role bypasses RLS automatically; Authenticated staff with roles can access management tables
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'submissions' AND policyname = 'Authenticated staff can view submissions') THEN
    CREATE POLICY "Authenticated staff can view submissions" ON submissions FOR SELECT TO authenticated USING (
      EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = auth.uid())
    );
  END IF;
END $$;

-- ============================================================================
-- End of Initial Schema Migration
-- ============================================================================
-- END MIGRATION 20261102000000_initial_schema.sql
INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES ('20261102000000','initial_schema',ARRAY[$raikan_history_20261102000000$-- ============================================================================
-- RCorpo Platform Initial Schema Migration
-- Designed for Supabase PostgreSQL
-- IDEMPOTENT: Safe to run repeatedly without duplicate errors or data loss.
-- ============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- 2. HELPER FUNCTIONS FOR TIMESTAMPS
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. IDENTITY & ROLES
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'inactive')),
  last_admin_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS roles (
  id text PRIMARY KEY,
  name text NOT NULL,
  is_sensitive_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS permissions (
  code text PRIMARY KEY,
  description text NOT NULL
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id text REFERENCES roles(id) ON DELETE CASCADE,
  permission_code text REFERENCES permissions(code) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_code)
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  role_id text REFERENCES roles(id) ON DELETE CASCADE,
  granted_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role_id)
);

-- 4. BRANCHES & ACCESS
CREATE TABLE IF NOT EXISTS branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  timezone text NOT NULL DEFAULT 'Australia/Adelaide',
  address jsonb NOT NULL DEFAULT '{}'::jsonb,
  public_contacts jsonb NOT NULL DEFAULT '{}'::jsonb,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_branch_access (
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES branches(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, branch_id)
);

CREATE TABLE IF NOT EXISTS application_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('public', 'private', 'restricted')),
  updated_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. CONTENT & NAVIGATION (CMS)
CREATE TABLE IF NOT EXISTS content_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'page' CHECK (kind IN ('page', 'post', 'service', 'popup')),
  path text UNIQUE NOT NULL,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  published_revision_id uuid,
  published_at timestamptz DEFAULT now(),
  parent_id uuid REFERENCES content_items(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS content_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id uuid NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  revision integer NOT NULL,
  blocks jsonb NOT NULL DEFAULT '[]'::jsonb,
  seo jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (content_id, revision)
);

CREATE TABLE IF NOT EXISTS navigation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu text NOT NULL DEFAULT 'main' CHECK (menu IN ('main', 'footer', 'topbar')),
  parent_id uuid REFERENCES navigation_items(id) ON DELETE CASCADE,
  content_id uuid REFERENCES content_items(id) ON DELETE SET NULL,
  external_url text,
  label text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS redirects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_path text UNIQUE NOT NULL,
  target text NOT NULL,
  http_status smallint NOT NULL DEFAULT 301 CHECK (http_status IN (301, 302, 307, 308)),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. FORMS & ENGINE
CREATE TABLE IF NOT EXISTS forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  current_version_id uuid,
  owner_branch_id uuid REFERENCES branches(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS form_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id uuid NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  version integer NOT NULL,
  schema_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  schema_hash text NOT NULL,
  state text NOT NULL DEFAULT 'published' CHECK (state IN ('draft', 'published', 'archived')),
  is_partial_legacy boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  published_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  published_at timestamptz DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (form_id, version)
);

CREATE TABLE IF NOT EXISTS form_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_version_id uuid NOT NULL REFERENCES form_versions(id) ON DELETE CASCADE,
  field_key text NOT NULL,
  field_type text NOT NULL,
  label text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  classification text NOT NULL DEFAULT 'standard',
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (form_version_id, field_key)
);

CREATE TABLE IF NOT EXISTS form_bindings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id uuid NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  content_id uuid REFERENCES content_items(id) ON DELETE SET NULL,
  path text NOT NULL,
  placement text NOT NULL DEFAULT 'page',
  active boolean NOT NULL DEFAULT true,
  UNIQUE (path, placement)
);

CREATE TABLE IF NOT EXISTS form_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_version_id uuid NOT NULL REFERENCES form_versions(id) ON DELETE CASCADE,
  token_hash text UNIQUE NOT NULL,
  csrf_binding_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'submitted', 'expired', 'revoked')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. CUSTOMERS & CRM
CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'person' CHECK (kind IN ('person', 'company', 'trust')),
  display_name text NOT NULL,
  branch_id uuid REFERENCES branches(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'merged', 'inactive')),
  auth_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  merged_into_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('email', 'phone', 'mobile', 'address')),
  value text NOT NULL,
  normalised_value text NOT NULL,
  verified_at timestamptz,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_relationships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  to_customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  relationship_type text NOT NULL,
  valid_from date,
  valid_to date,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT no_self_relationship CHECK (from_customer_id <> to_customer_id)
);

-- 8. SUBMISSIONS & REVIEWS
CREATE TABLE IF NOT EXISTS submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text UNIQUE NOT NULL,
  form_id uuid NOT NULL REFERENCES forms(id) ON DELETE RESTRICT,
  form_version_id uuid NOT NULL REFERENCES form_versions(id) ON DELETE RESTRICT,
  form_session_id uuid REFERENCES form_sessions(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  branch_id uuid REFERENCES branches(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'under_review', 'action_required', 'processed', 'archived')),
  answers_ciphertext bytea,
  answers_json jsonb,
  encryption_key_ref text,
  encryption_meta jsonb,
  safe_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  received_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  legacy_status text,
  retention_until date,
  legal_hold boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS submission_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  author_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  status_from text,
  status_to text,
  note_ciphertext bytea,
  note_text text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 9. IDEMPOTENCY & RATE LIMITING
CREATE TABLE IF NOT EXISTS idempotency_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL,
  subject_hash text NOT NULL,
  request_key text NOT NULL,
  payload_hash text NOT NULL,
  result_type text,
  result_id uuid,
  state text NOT NULL DEFAULT 'completed' CHECK (state IN ('processing', 'completed', 'failed')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (scope, subject_hash, request_key)
);

CREATE TABLE IF NOT EXISTS rate_limit_buckets (
  key_hash text NOT NULL,
  window_start timestamptz NOT NULL,
  count integer NOT NULL DEFAULT 1,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (key_hash, window_start)
);

-- 10. FILES & UPLOADS
CREATE TABLE IF NOT EXISTS file_objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket text NOT NULL,
  object_key text NOT NULL,
  original_name text NOT NULL,
  declared_mime text NOT NULL,
  verified_mime text,
  bytes bigint CHECK (bytes >= 0),
  sha256 text,
  scan_status text NOT NULL DEFAULT 'clean' CHECK (scan_status IN ('pending', 'clean', 'infected', 'rejected', 'missing')),
  scan_engine text,
  scanned_at timestamptz,
  retention_until date,
  legal_hold boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bucket, object_key)
);

CREATE TABLE IF NOT EXISTS upload_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES form_sessions(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES file_objects(id) ON DELETE CASCADE,
  field_key text NOT NULL,
  repeat_path text[],
  max_bytes bigint NOT NULL DEFAULT 10485760,
  expires_at timestamptz NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'completed', 'expired', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS submission_files (
  submission_id uuid NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  file_id uuid NOT NULL REFERENCES file_objects(id) ON DELETE RESTRICT,
  field_key text NOT NULL,
  repeat_path text[],
  purpose text NOT NULL DEFAULT 'attachment',
  PRIMARY KEY (submission_id, file_id)
);

-- 11. NOTIFICATIONS & OUTBOX
CREATE TABLE IF NOT EXISTS notification_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key text UNIQUE NOT NULL,
  submission_id uuid REFERENCES submissions(id) ON DELETE SET NULL,
  appointment_id uuid,
  ticket_id uuid,
  channel text NOT NULL DEFAULT 'email' CHECK (channel IN ('email', 'sms', 'webhook')),
  recipient_ciphertext bytea,
  recipient_email text,
  payload_ciphertext bytea,
  payload_json jsonb,
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued', 'leased', 'sent', 'captured', 'failed', 'dead_letter')),
  attempt_count integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  lease_owner text,
  lease_until timestamptz,
  provider_message_id text,
  last_error_code text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notification_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES notification_jobs(id) ON DELETE CASCADE,
  provider text NOT NULL,
  provider_event_id text NOT NULL,
  status text NOT NULL CHECK (status IN ('accepted', 'delivered', 'bounced', 'complained', 'rejected')),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  safe_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (provider, provider_event_id)
);

-- 12. SCHEDULING (SERVICES, APPOINTMENTS, REQUESTS)
CREATE TABLE IF NOT EXISTS services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  duration_seconds integer NOT NULL DEFAULT 1800 CHECK (duration_seconds > 0),
  buffer_before_seconds integer NOT NULL DEFAULT 0 CHECK (buffer_before_seconds >= 0),
  buffer_after_seconds integer NOT NULL DEFAULT 0 CHECK (buffer_after_seconds >= 0),
  price numeric(14,2) NOT NULL DEFAULT 0.00 CHECK (price >= 0),
  currency char(3) NOT NULL DEFAULT 'AUD',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS staff_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  branch_id uuid NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  timezone text NOT NULL DEFAULT 'Australia/Adelaide',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  staff_id uuid NOT NULL REFERENCES staff_resources(id) ON DELETE RESTRICT,
  branch_id uuid NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  blocked_start_at timestamptz NOT NULL,
  blocked_end_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('held', 'pending', 'confirmed', 'cancelled', 'completed', 'expired')),
  hold_expires_at timestamptz,
  capability_token_hash text,
  source_timezone text NOT NULL DEFAULT 'Australia/Adelaide',
  legacy_status text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valid_appointment_times CHECK (start_at < end_at AND blocked_start_at <= start_at AND blocked_end_at >= end_at)
);

CREATE TABLE IF NOT EXISTS appointment_attendees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  persons integer NOT NULL DEFAULT 1 CHECK (persons > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS appointment_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid REFERENCES submissions(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  branch_id uuid REFERENCES branches(id) ON DELETE SET NULL,
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'contacted', 'booked', 'closed')),
  resolved_appointment_id uuid REFERENCES appointments(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 13. SUPPORT TICKETS
CREATE TABLE IF NOT EXISTS ticket_statuses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  label text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  is_closed boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS ticket_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  label text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS ticket_priorities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  label text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text UNIQUE NOT NULL,
  customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  branch_id uuid REFERENCES branches(id) ON DELETE SET NULL,
  status_id uuid NOT NULL REFERENCES ticket_statuses(id) ON DELETE RESTRICT,
  category_id uuid REFERENCES ticket_categories(id) ON DELETE SET NULL,
  priority_id uuid REFERENCES ticket_priorities(id) ON DELETE SET NULL,
  subject text NOT NULL,
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  author_customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  visibility text NOT NULL DEFAULT 'customer' CHECK (visibility IN ('customer', 'internal')),
  body text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now()
);

-- 14. NEWSLETTER & AUDIT
CREATE TABLE IF NOT EXISTS newsletter_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  normalised_email text UNIQUE NOT NULL,
  status text NOT NULL DEFAULT 'subscribed' CHECK (status IN ('subscribed', 'unsubscribed', 'suppressed')),
  source text NOT NULL DEFAULT 'website',
  confirmed_at timestamptz DEFAULT now(),
  unsubscribed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  branch_id uuid,
  request_id text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  safe_metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

-- 15. INDEXES (IDEMPOTENT)
CREATE INDEX IF NOT EXISTS idx_content_status_kind ON content_items(status, kind, published_at);
CREATE INDEX IF NOT EXISTS idx_submissions_form_date ON submissions(form_id, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_branch_status ON submissions(branch_id, status, received_at);
CREATE INDEX IF NOT EXISTS idx_submissions_customer ON submissions(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_contacts_lookup ON customer_contacts(kind, normalised_value);
CREATE INDEX IF NOT EXISTS idx_appointments_staff_start ON appointments(staff_id, start_at);
CREATE INDEX IF NOT EXISTS idx_appointments_branch_status ON appointments(branch_id, status, start_at);
CREATE INDEX IF NOT EXISTS idx_notification_jobs_state_attempt ON notification_jobs(state, next_attempt_at);
CREATE INDEX IF NOT EXISTS idx_audit_events_occurred ON audit_events(occurred_at DESC);

-- 16. SEED ESSENTIAL DATA (ON CONFLICT DO NOTHING)
-- Branches
INSERT INTO branches (code, name, timezone, address, public_contacts, active)
VALUES 
  ('ADE', 'Adelaide (Head Office)', 'Australia/Adelaide', '{"street": "Level 1, 100 King William St", "city": "Adelaide", "state": "SA", "postcode": "5000"}'::jsonb, '{"phone": "+61 8 8123 4567", "email": "adelaide@rcorpo.com"}'::jsonb, true),
  ('BNE', 'Brisbane', 'Australia/Brisbane', '{"street": "Level 5, 200 Queen St", "city": "Brisbane", "state": "QLD", "postcode": "4000"}'::jsonb, '{"phone": "+61 7 3123 4567", "email": "brisbane@rcorpo.com"}'::jsonb, true),
  ('PER', 'Perth', 'Australia/Perth', '{"street": "Level 3, 50 St Georges Tce", "city": "Perth", "state": "WA", "postcode": "6000"}'::jsonb, '{"phone": "+61 8 9123 4567", "email": "perth@rcorpo.com"}'::jsonb, true)
ON CONFLICT (code) DO NOTHING;

-- Roles & Permissions
INSERT INTO roles (id, name, is_sensitive_admin)
VALUES 
  ('admin', 'Super Administrator', true),
  ('staff', 'Staff Member', false),
  ('support_agent', 'Support Agent', false),
  ('bookly_admin', 'Booking Administrator', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO permissions (code, description)
VALUES 
  ('forms.publish', 'Ability to publish form schema versions'),
  ('submissions.read', 'Ability to view and review submissions'),
  ('submissions.export', 'Ability to trigger bulk exports of submissions'),
  ('bookings.manage', 'Ability to manage services, availability and bookings'),
  ('support.manage', 'Ability to manage tickets and post internal notes'),
  ('content.publish', 'Ability to edit and publish CMS content')
ON CONFLICT (code) DO NOTHING;

-- Ticket Statuses & Priorities
INSERT INTO ticket_statuses (code, label, position, is_closed)
VALUES
  ('open', 'Open', 10, false),
  ('in_progress', 'In Progress', 20, false),
  ('waiting_customer', 'Waiting on Customer', 30, false),
  ('resolved', 'Resolved', 40, true),
  ('closed', 'Closed', 50, true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO ticket_priorities (code, label, position)
VALUES
  ('low', 'Low', 10),
  ('medium', 'Medium', 20),
  ('high', 'High', 30),
  ('urgent', 'Urgent', 40)
ON CONFLICT (code) DO NOTHING;

-- Core Services
INSERT INTO services (name, duration_seconds, price, currency, active)
VALUES
  ('Accounting Consultation', 3600, 0.00, 'AUD', true),
  ('Conveyancing Consultation', 1800, 0.00, 'AUD', true),
  ('Taxation & TFN Advisory', 1800, 0.00, 'AUD', true),
  ('IT Services Estimate & Consultation', 1800, 0.00, 'AUD', true),
  ('Mortgage & Finance Consultation', 3600, 0.00, 'AUD', true)
ON CONFLICT DO NOTHING;

-- Seed Published Forms (Contact Us & Purchaser Form)
INSERT INTO forms (slug, title, status)
VALUES 
  ('contact-us', 'Contact Us Form (697)', 'published'),
  ('i-am-purchaser', 'New Client Purchaser Form (5116)', 'published'),
  ('i-am-vendor', 'New Client Vendor Form (5121)', 'published'),
  ('appointment-booking-form', 'Appointment Booking Form (5251)', 'published')
ON CONFLICT (slug) DO NOTHING;

-- Seed Form Bindings
DO $$
DECLARE
  v_contact_id uuid;
  v_purchaser_id uuid;
  v_vendor_id uuid;
  v_appointment_id uuid;
BEGIN
  SELECT id INTO v_contact_id FROM forms WHERE slug = 'contact-us';
  SELECT id INTO v_purchaser_id FROM forms WHERE slug = 'i-am-purchaser';
  SELECT id INTO v_vendor_id FROM forms WHERE slug = 'i-am-vendor';
  SELECT id INTO v_appointment_id FROM forms WHERE slug = 'appointment-booking-form';

  IF v_contact_id IS NOT NULL THEN
    INSERT INTO form_bindings (form_id, path, placement, active)
    VALUES (v_contact_id, '/', 'footer_enquiry', true)
    ON CONFLICT (path, placement) DO NOTHING;
  END IF;

  IF v_purchaser_id IS NOT NULL THEN
    INSERT INTO form_bindings (form_id, path, placement, active)
    VALUES (v_purchaser_id, '/nc/i-am-purchaser', 'page', true)
    ON CONFLICT (path, placement) DO NOTHING;
  END IF;

  IF v_vendor_id IS NOT NULL THEN
    INSERT INTO form_bindings (form_id, path, placement, active)
    VALUES (v_vendor_id, '/nc/i-am-vendor', 'page', true)
    ON CONFLICT (path, placement) DO NOTHING;
  END IF;

  IF v_appointment_id IS NOT NULL THEN
    INSERT INTO form_bindings (form_id, path, placement, active)
    VALUES (v_appointment_id, '/appointment-booking-form', 'page', true)
    ON CONFLICT (path, placement) DO NOTHING;
  END IF;
END $$;

-- 17. ROW LEVEL SECURITY (RLS)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE navigation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE redirects ENABLE ROW LEVEL SECURITY;
ALTER TABLE forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE form_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE form_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE form_bindings ENABLE ROW LEVEL SECURITY;
ALTER TABLE form_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE newsletter_subscriptions ENABLE ROW LEVEL SECURITY;

-- Idempotent RLS Policies:
-- 1. Public can read active branches
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'branches' AND policyname = 'Public can view active branches') THEN
    CREATE POLICY "Public can view active branches" ON branches FOR SELECT USING (active = true);
  END IF;
END $$;

-- 2. Public can read published content items
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'content_items' AND policyname = 'Public can view published content items') THEN
    CREATE POLICY "Public can view published content items" ON content_items FOR SELECT USING (status = 'published');
  END IF;
END $$;

-- 3. Public can read enabled navigation items
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'navigation_items' AND policyname = 'Public can view enabled navigation items') THEN
    CREATE POLICY "Public can view enabled navigation items" ON navigation_items FOR SELECT USING (enabled = true);
  END IF;
END $$;

-- 4. Public can read published forms and versions
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'forms' AND policyname = 'Public can view published forms') THEN
    CREATE POLICY "Public can view published forms" ON forms FOR SELECT USING (status = 'published');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'form_versions' AND policyname = 'Public can view published form versions') THEN
    CREATE POLICY "Public can view published form versions" ON form_versions FOR SELECT USING (state = 'published');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'form_fields' AND policyname = 'Public can view form fields for published versions') THEN
    CREATE POLICY "Public can view form fields for published versions" ON form_fields FOR SELECT USING (
      EXISTS (SELECT 1 FROM form_versions fv WHERE fv.id = form_fields.form_version_id AND fv.state = 'published')
    );
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'form_bindings' AND policyname = 'Public can view active form bindings') THEN
    CREATE POLICY "Public can view active form bindings" ON form_bindings FOR SELECT USING (active = true);
  END IF;
END $$;

-- 5. Public can view active services
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'services' AND policyname = 'Public can view active services') THEN
    CREATE POLICY "Public can view active services" ON services FOR SELECT USING (active = true);
  END IF;
END $$;

-- 6. Public can subscribe to newsletter
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'newsletter_subscriptions' AND policyname = 'Public can subscribe to newsletter') THEN
    CREATE POLICY "Public can subscribe to newsletter" ON newsletter_subscriptions FOR INSERT WITH CHECK (true);
  END IF;
END $$;

-- 7. Service role bypasses RLS automatically; Authenticated staff with roles can access management tables
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'submissions' AND policyname = 'Authenticated staff can view submissions') THEN
    CREATE POLICY "Authenticated staff can view submissions" ON submissions FOR SELECT TO authenticated USING (
      EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = auth.uid())
    );
  END IF;
END $$;

-- ============================================================================
-- End of Initial Schema Migration
-- ============================================================================

$raikan_history_20261102000000$]);

-- BEGIN MIGRATION 20261117000000_owner_workspace.sql
-- Owner workspace. Apply after the original foundation migration.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

alter table public.profiles add column if not exists email text;
alter table public.submissions add column if not exists revision integer not null default 1;
alter table public.customers add column if not exists revision integer not null default 1;
alter table public.content_items add column if not exists revision integer not null default 0;
alter table public.forms add column if not exists revision integer not null default 0;
alter table public.forms add column if not exists draft_schema jsonb;
alter table public.content_items add column if not exists draft_blocks jsonb;
alter table public.content_items add column if not exists draft_seo jsonb;
alter table public.appointment_requests add column if not exists updated_at timestamptz not null default now();
alter table public.appointment_requests add column if not exists owner_note text not null default '';
alter table public.file_objects alter column scan_status set default 'pending';

create table if not exists public.user_permissions (
  user_id uuid references public.profiles(id) on delete cascade,
  permission_code text references public.permissions(code) on delete cascade,
  primary key(user_id, permission_code)
);
create table if not exists public.submission_corrections (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete restrict,
  revision integer not null,
  answers_ciphertext bytea not null,
  encryption_meta jsonb not null,
  reason text not null check(length(reason) between 5 and 2000),
  actor_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique(submission_id,revision)
);
create table if not exists public.legacy_import_batches (
  id uuid primary key default gen_random_uuid(), source_name text not null,
  status text not null default 'awaiting_approval' check(status in ('awaiting_approval','dry_run','approved','importing','completed','failed')),
  manifest_hash text, summary jsonb not null default '{}', approved_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create table if not exists public.legacy_mappings (
  source_system text not null, source_table text not null, source_id text not null,
  entity_type text not null, entity_id uuid not null,
  batch_id uuid not null references public.legacy_import_batches(id),
  source_hash text not null, created_at timestamptz not null default now(),
  primary key(source_system,source_table,source_id)
);

insert into public.roles(id,name,is_sensitive_admin) values
 ('owner','Owner',true),('content_editor','Website editor',false),('forms_editor','Form editor',false)
on conflict(id) do nothing;
insert into public.permissions(code,description) values
 ('dashboard.read','View the workspace overview'),('submissions.review','Update submission review status'),
 ('submissions.correct','Record corrections without replacing original answers'),('customers.read','View customer records'),
 ('customers.manage','Manage customer contact records'),('bookings.read','Read appointment requests'),
 ('documents.read','View document metadata'),('documents.download','Download verified clean documents'),
 ('content.edit','Save website content drafts'),('forms.edit','Save form drafts'),('users.manage','Manage staff access'),
 ('audit.read','Read the audit history'),('settings.manage','Manage approved website settings'),
 ('reports.read','View scoped business reports'),('migrations.manage','Review legacy migration readiness')
on conflict(code) do nothing;
insert into public.role_permissions(role_id,permission_code) select 'owner',code from public.permissions on conflict do nothing;
insert into public.role_permissions(role_id,permission_code) values
 ('content_editor','dashboard.read'),('content_editor','content.edit'),
 ('forms_editor','dashboard.read'),('forms_editor','forms.edit') on conflict do nothing;

-- Never trust user-editable Auth metadata to grant access.
create or replace function public.current_admin_access() returns jsonb
language sql stable security definer set search_path = '' as $$
 select jsonb_build_object('id',p.id,'name',p.display_name,'email',p.email,
 'owner',exists(select 1 from public.user_roles r where r.user_id=p.id and r.role_id='owner'),
 'permissions',coalesce((select jsonb_agg(code) from (
   select rp.permission_code code from public.user_roles ur join public.role_permissions rp on rp.role_id=ur.role_id where ur.user_id=p.id
   union select permission_code from public.user_permissions where user_id=p.id
 ) x),'[]'::jsonb),
 'branches',coalesce((select jsonb_agg(branch_id) from public.user_branch_access where user_id=p.id),'[]'::jsonb))
 from public.profiles p where p.id=auth.uid() and p.status='active'
 and (exists(select 1 from public.user_roles where user_id=p.id) or exists(select 1 from public.user_permissions where user_id=p.id));
$$;
create or replace function public.admin_can(capability text, scope_branch uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
 select coalesce(auth.jwt()->>'aal'='aal2',false) and exists(
 select 1 from public.profiles p where p.id=auth.uid() and p.status='active'
 and (exists(select 1 from public.user_roles ur join public.role_permissions rp on rp.role_id=ur.role_id where ur.user_id=p.id and rp.permission_code=capability)
 or exists(select 1 from public.user_permissions up where up.user_id=p.id and up.permission_code=capability))
 and (exists(select 1 from public.user_roles where user_id=p.id and role_id='owner')
 or (scope_branch is null and capability not in ('submissions.read','submissions.review','submissions.correct','submissions.export','customers.read','customers.manage','bookings.read','bookings.manage','documents.read','documents.download','audit.read'))
 or (scope_branch is not null and exists(select 1 from public.user_branch_access where user_id=p.id and branch_id=scope_branch))));
$$;
revoke all on function public.current_admin_access() from public,anon;
revoke all on function public.admin_can(text,uuid) from public,anon;
grant execute on function public.current_admin_access(),public.admin_can(text,uuid) to authenticated;

create or replace function private.new_auth_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,display_name,email) values(new.id,coalesce(new.raw_user_meta_data->>'display_name','Account'),new.email)
 on conflict(id) do update set email=excluded.email;
 return new;
end $$;
drop trigger if exists workspace_profile on auth.users;
create trigger workspace_profile after insert on auth.users for each row execute function private.new_auth_profile();
insert into public.profiles(id,display_name,email) select id,coalesce(raw_user_meta_data->>'display_name','Account'),email from auth.users
on conflict(id) do update set email=excluded.email;

-- Lock down every exposed application table, including join and operational tables
-- omitted by the first migration. Replace its overly broad "any staff" policy.
do $$ declare t text; pol record; begin
 for t in select tablename from pg_tables where schemaname='public' loop
   execute format('alter table public.%I enable row level security',t);
   for pol in select policyname from pg_policies where schemaname='public' and tablename=t loop
     execute format('drop policy %I on public.%I',pol.policyname,t);
   end loop;
   execute format('revoke all on table public.%I from anon, authenticated',t);
   execute format('grant all on table public.%I to service_role',t);
 end loop;
end $$;

grant select on public.branches,public.services,public.content_items,public.content_revisions,public.forms,public.form_versions,public.form_fields,public.form_bindings to anon,authenticated;
create policy public_branches on public.branches for select to anon,authenticated using(active);
create policy public_services on public.services for select to anon,authenticated using(active);
create policy public_content on public.content_items for select to anon,authenticated using(status='published');
create policy public_content_revision on public.content_revisions for select to anon,authenticated using(exists(select 1 from public.content_items i where i.published_revision_id=content_revisions.id and i.id=content_revisions.content_id and i.status='published'));
create policy public_forms on public.forms for select to anon,authenticated using(status='published');
create policy public_versions on public.form_versions for select to anon,authenticated using(state='published' and exists(select 1 from public.forms f where f.id=form_versions.form_id and f.current_version_id=form_versions.id and f.status='published'));
create policy public_fields on public.form_fields for select to anon,authenticated using(exists(select 1 from public.forms f where f.current_version_id=form_version_id and f.status='published'));
create policy public_bindings on public.form_bindings for select to anon,authenticated using(active);

-- Public reads must not expose draft content or field/routing configuration.
revoke select on public.content_items,public.forms from anon,authenticated;
grant select(id,kind,path,title,status,published_revision_id,published_at,parent_id,created_at,updated_at,revision) on public.content_items to anon,authenticated;
grant select(id,slug,title,status,current_version_id,owner_branch_id,created_at,updated_at,revision) on public.forms to anon,authenticated;

grant select on public.profiles,public.roles,public.permissions,public.role_permissions,public.user_roles,public.user_branch_access,public.user_permissions,public.customers,public.customer_contacts,public.submissions,public.submission_reviews,public.submission_corrections,public.file_objects,public.submission_files,public.appointments,public.appointment_requests,public.staff_resources,public.audit_events,public.notification_jobs,public.newsletter_subscriptions,public.legacy_import_batches,public.legacy_mappings to authenticated;
create policy own_profile on public.profiles for select to authenticated using(id=auth.uid() or public.admin_can('users.manage'));
do $$ declare t text; begin
 foreach t in array array['roles','permissions','role_permissions'] loop
 execute format('create policy access_catalog on public.%I for select to authenticated using(public.admin_can(''users.manage''))',t);
 end loop;
 foreach t in array array['user_roles','user_branch_access','user_permissions'] loop
 execute format('create policy own_access on public.%I for select to authenticated using(user_id=auth.uid() or public.admin_can(''users.manage''))',t);
 end loop;
end $$;
create policy admin_submissions on public.submissions for select to authenticated using(public.admin_can('submissions.read',branch_id));
create policy admin_customers on public.customers for select to authenticated using(public.admin_can('customers.read',branch_id));
create policy admin_contacts on public.customer_contacts for select to authenticated using(exists(select 1 from public.customers c where c.id=customer_id and public.admin_can('customers.read',c.branch_id)));
create policy admin_reviews on public.submission_reviews for select to authenticated using(exists(select 1 from public.submissions s where s.id=submission_id and public.admin_can('submissions.read',s.branch_id)));
create policy admin_corrections on public.submission_corrections for select to authenticated using(exists(select 1 from public.submissions s where s.id=submission_id and public.admin_can('submissions.read',s.branch_id)));
create policy admin_submission_files on public.submission_files for select to authenticated using(exists(select 1 from public.submissions s where s.id=submission_id and public.admin_can('documents.read',s.branch_id)));
create policy admin_files on public.file_objects for select to authenticated using(exists(select 1 from public.submission_files sf join public.submissions s on s.id=sf.submission_id where sf.file_id=file_objects.id and public.admin_can('documents.read',s.branch_id)));
create policy admin_appointments on public.appointments for select to authenticated using(public.admin_can('bookings.read',branch_id));
create policy admin_requests on public.appointment_requests for select to authenticated using(public.admin_can('bookings.read',branch_id));
create policy admin_staff_resources on public.staff_resources for select to authenticated using(public.admin_can('bookings.read',branch_id));
create policy admin_audit on public.audit_events for select to authenticated using(public.admin_can('audit.read',branch_id));
create policy admin_notifications on public.notification_jobs for select to authenticated using(public.admin_can('settings.manage'));
create policy admin_newsletter on public.newsletter_subscriptions for select to authenticated using(public.admin_can('reports.read'));
create policy admin_imports on public.legacy_import_batches for select to authenticated using(public.admin_can('migrations.manage'));
create policy admin_mappings on public.legacy_mappings for select to authenticated using(public.admin_can('migrations.manage'));
create policy admin_content on public.content_items for select to authenticated using(public.admin_can('content.edit'));
create policy admin_content_versions on public.content_revisions for select to authenticated using(public.admin_can('content.edit'));
create policy admin_forms on public.forms for select to authenticated using(public.admin_can('forms.edit'));
create policy admin_form_versions on public.form_versions for select to authenticated using(public.admin_can('forms.edit'));

-- Drafts are available only through this permission-checked projection.
create or replace function public.admin_draft(kind text, target uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if kind='content' and public.admin_can('content.edit') then
 return (select to_jsonb(c) from public.content_items c where id=target);
 elsif kind='forms' and public.admin_can('forms.edit') then
 return (select to_jsonb(f) from public.forms f where id=target);
 end if;
 raise exception 'Access denied' using errcode='42501';
end $$;

-- Atomic review/correction keeps original answers immutable and checks revision.
create or replace function public.admin_review_submission(target uuid, expected_revision integer, new_status text, note text, correction bytea default null, correction_meta jsonb default null) returns integer
language plpgsql security definer set search_path='' as $$
declare s public.submissions; v integer;
begin
 select * into s from public.submissions where id=target for update;
 if not found or not public.admin_can('submissions.review',s.branch_id) then raise exception 'Access denied' using errcode='42501'; end if;
 if s.revision<>expected_revision then raise exception 'Record changed; refresh before saving' using errcode='40001'; end if;
 if new_status not in ('received','under_review','action_required','processed','archived') or length(note)>2000 then raise exception 'Invalid review'; end if;
 if correction is not null and (not public.admin_can('submissions.correct',s.branch_id) or length(trim(note))<5) then raise exception 'Correction permission and reason required' using errcode='42501'; end if;
 v:=s.revision+1;
 if correction is not null then
 insert into public.submission_corrections(submission_id,revision,answers_ciphertext,encryption_meta,reason,actor_id) values(target,v,correction,correction_meta,note,auth.uid());
 end if;
 insert into public.submission_reviews(submission_id,author_id,status_from,status_to,note_text) values(target,auth.uid(),s.status,new_status,note);
 update public.submissions set status=new_status,revision=v,reviewed_by=auth.uid(),updated_at=now() where id=target;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,branch_id,safe_metadata) values(auth.uid(),case when correction is null then 'submission.reviewed' else 'submission.corrected' end,'submission',target,s.branch_id,jsonb_build_object('revision',v,'status',new_status));
 return v;
end $$;

create or replace function public.admin_save_content(target uuid, expected_revision integer, document jsonb, metadata jsonb, publish boolean default false) returns integer
language plpgsql security definer set search_path='' as $$
declare c public.content_items; v integer; r uuid;
begin
 if not public.admin_can('content.edit') or (publish and not public.admin_can('content.publish')) then raise exception 'Access denied' using errcode='42501'; end if;
 select * into c from public.content_items where id=target for update;
 if not found or c.revision<>expected_revision then raise exception 'Content changed; refresh before saving' using errcode='40001'; end if;
 if jsonb_typeof(document) not in ('array','object') or pg_column_size(document)>131072 or pg_column_size(metadata)>8192 then raise exception 'Invalid content'; end if;
 v:=c.revision+1;
 if publish then
 insert into public.content_revisions(content_id,revision,blocks,seo,created_by) values(target,v,document,metadata,auth.uid()) returning id into r;
 update public.content_items set published_revision_id=r,status='published',published_at=now(),draft_blocks=null,draft_seo=null,revision=v,updated_at=now() where id=target;
 else update public.content_items set draft_blocks=document,draft_seo=metadata,revision=v,updated_at=now() where id=target; end if;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,safe_metadata) values(auth.uid(),case when publish then 'content.published' else 'content.draft_saved' end,'content',target,jsonb_build_object('revision',v));
 return v;
end $$;

create or replace function public.admin_save_form(target uuid, expected_revision integer, definition jsonb, publish boolean default false) returns integer
language plpgsql security definer set search_path='' as $$
declare f public.forms; v integer; version_no integer; r uuid;
begin
 if not public.admin_can('forms.edit') or (publish and not public.admin_can('forms.publish')) then raise exception 'Access denied' using errcode='42501'; end if;
 select * into f from public.forms where id=target for update;
 if not found or f.revision<>expected_revision then raise exception 'Form changed; refresh before saving' using errcode='40001'; end if;
 if definition->>'engine'<>'managed' or jsonb_typeof(definition->'fields')<>'array' or jsonb_array_length(definition->'fields')>100 or pg_column_size(definition)>131072 then raise exception 'Invalid form definition'; end if;
 if publish and definition->>'reviewedLegacy'<>'true' then raise exception 'Original form review required before publishing'; end if;
 v:=f.revision+1;
 if publish then
 select coalesce(max(version),0)+1 into version_no from public.form_versions where form_id=target;
 insert into public.form_versions(form_id,version,schema_json,schema_hash,state,created_by,published_by) values(target,version_no,definition,encode(sha256(convert_to(definition::text,'UTF8')),'hex'),'published',auth.uid(),auth.uid()) returning id into r;
 update public.forms set current_version_id=r,status='published',draft_schema=null,revision=v,updated_at=now() where id=target;
 else update public.forms set draft_schema=definition,revision=v,updated_at=now() where id=target; end if;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,safe_metadata) values(auth.uid(),case when publish then 'form.published' else 'form.draft_saved' end,'form',target,jsonb_build_object('revision',v));
 return v;
end $$;

create or replace function public.admin_resolve_request(target uuid, new_status text, note text) returns void
language plpgsql security definer set search_path='' as $$
declare b uuid; begin
 select branch_id into b from public.appointment_requests where id=target for update;
 if not found or not public.admin_can('bookings.manage',b) then raise exception 'Access denied' using errcode='42501'; end if;
 -- A preference is not a reserved appointment. Booking requires the scheduling service.
 if new_status not in ('pending','contacted','closed') or length(note)>2000 then raise exception 'Invalid request status'; end if;
 update public.appointment_requests set status=new_status,owner_note=note,updated_at=now() where id=target;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,branch_id) values(auth.uid(),'appointment_request.updated','appointment_request',target,b);
end $$;

create or replace function public.admin_save_customer(target uuid, expected_revision integer, new_name text, new_status text, target_branch uuid) returns void
language plpgsql security definer set search_path='' as $$
declare c public.customers; begin
 select * into c from public.customers where id=target for update;
 if not found or not public.admin_can('customers.manage',c.branch_id) or not public.admin_can('customers.manage',target_branch) then raise exception 'Access denied' using errcode='42501'; end if;
 if c.revision<>expected_revision then raise exception 'Record changed; refresh' using errcode='40001'; end if;
 if length(trim(new_name)) not between 1 and 200 or new_status not in ('active','inactive') or target_branch is null then raise exception 'Invalid customer'; end if;
 update public.customers set display_name=new_name,status=new_status,branch_id=target_branch,revision=revision+1,updated_at=now() where id=target;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,branch_id) values(auth.uid(),'customer.updated','customer',target,target_branch);
end $$;

create or replace function public.admin_set_staff_access(target uuid, grants text[], branch_ids uuid[], enabled boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.admin_can('users.manage') or not exists(select 1 from public.user_roles where user_id=auth.uid() and role_id='owner') or target=auth.uid() or exists(select 1 from public.user_roles where user_id=target and role_id='owner') then raise exception 'Access denied; owner access cannot be changed here' using errcode='42501'; end if;
 if exists(select 1 from unnest(grants) g where not exists(select 1 from public.permissions p where p.code=g)) then raise exception 'Invalid permission'; end if;
 update public.profiles set status=case when enabled then 'active' else 'suspended' end where id=target;
 if not found then raise exception 'Account not found'; end if;
 delete from public.user_roles where user_id=target;
 delete from public.user_permissions where user_id=target;
 delete from public.user_branch_access where user_id=target;
 if enabled then
 insert into public.user_roles(user_id,role_id,granted_by) values(target,'staff',auth.uid());
 insert into public.user_permissions select target,g from unnest(grants) g;
 insert into public.user_branch_access select target,b from unnest(branch_ids) b;
 end if;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,safe_metadata) values(auth.uid(),'staff.access_changed','profile',target,jsonb_build_object('enabled',enabled,'permissions',grants,'branches',branch_ids));
end $$;

-- First owner is provisioned by an authenticated operator using the server key,
-- after creating the exact Auth account. No "first visitor becomes owner" path.
create or replace function public.bootstrap_workspace_owner(target uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(83712499);
 if exists(select 1 from public.user_roles where role_id='owner') then raise exception 'An owner already exists'; end if;
 if not exists(select 1 from auth.users where id=target and email_confirmed_at is not null) then raise exception 'Confirmed Auth account required'; end if;
 insert into public.profiles(id,display_name,email) select id,'Owner',email from auth.users where id=target on conflict(id) do update set status='active';
 insert into public.user_roles(user_id,role_id) values(target,'owner');
 insert into public.audit_events(actor_id,action,entity_type,entity_id) values(target,'owner.provisioned','profile',target);
end $$;

-- Public intake is a single service-only transaction: no partial receipt, contact
-- auto-merge or fake "form id as version id" fallback.
create or replace function public.accept_workspace_submission(p_form uuid,p_version uuid,p_branch uuid,p_reference text,p_summary jsonb,p_cipher bytea,p_meta jsonb,p_key text,p_hash text,p_preferences jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_id uuid; c uuid; previous public.idempotency_requests; begin
 if p_key is not null then
 perform pg_advisory_xact_lock(hashtextextended(p_key,0));
 select * into previous from public.idempotency_requests where scope='intake' and subject_hash=p_form::text and request_key=p_key;
 if found then
 if previous.payload_hash<>p_hash then raise exception 'Idempotency key reused with different data' using errcode='23505'; end if;
 return (select jsonb_build_object('id',id,'reference',reference) from public.submissions where id=previous.result_id);
 end if;
 end if;
 if not exists(select 1 from public.form_versions where id=p_version and form_id=p_form and state='published') or not exists(select 1 from public.branches where id=p_branch and active) then raise exception 'Invalid submission context'; end if;
 insert into public.customers(display_name,branch_id) values(p_summary->>'applicant_name',p_branch) returning id into c;
 insert into public.customer_contacts(customer_id,kind,value,normalised_value,is_primary) values(c,'email',p_summary->>'applicant_email',lower(trim(p_summary->>'applicant_email')),true);
 insert into public.submissions(reference,form_id,form_version_id,customer_id,branch_id,answers_ciphertext,encryption_meta,encryption_key_ref,safe_summary)
 values(p_reference,p_form,p_version,c,p_branch,p_cipher,p_meta,'env:v1',p_summary) returning id into v_id;
 if p_preferences is not null then insert into public.appointment_requests(submission_id,customer_id,branch_id,preferences) values(v_id,c,p_branch,p_preferences); end if;
 if p_key is not null then insert into public.idempotency_requests(scope,subject_hash,request_key,payload_hash,result_type,result_id,expires_at) values('intake',p_form::text,p_key,p_hash,'submission',v_id,now()+interval '1 day'); end if;
 insert into public.audit_events(action,entity_type,entity_id,branch_id) values('submission.received','submission',v_id,p_branch);
 return jsonb_build_object('id',v_id,'reference',p_reference);
end $$;

-- Revoke PostgreSQL's default PUBLIC execute on every app-owned function.
do $$ declare f record; begin
 for f in select p.proname name,p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('admin_draft','admin_review_submission','admin_save_content','admin_save_form','admin_resolve_request','admin_save_customer','admin_set_staff_access','bootstrap_workspace_owner','accept_workspace_submission') loop
 execute format('revoke all on function %s from public,anon,authenticated',f.signature);
 if f.name in ('bootstrap_workspace_owner','accept_workspace_submission') then execute format('grant execute on function %s to service_role',f.signature);
 else execute format('grant execute on function %s to authenticated',f.signature); end if;
 end loop;
end $$;

-- Correct the foundation's placeholder offices from the existing public website.
update public.branches set name='Adelaide',address='{"street":"Shop 3, 160 Hampstead Road","city":"Broadview","state":"SA","postcode":"5083"}',public_contacts='{"phone":"08 7076 9899","email":"info@rcorpo.com"}' where code='ADE';
update public.branches set address='{"street":"22 Van Dieren Road","city":"Pallara","state":"QLD","postcode":"4110"}',public_contacts='{"phone":"07 2102 9899","email":"info@rcorpo.com"}' where code='BNE';
update public.branches set address='{"street":"440A Morley Drive","city":"Morley","state":"WA","postcode":"6062"}',public_contacts='{"phone":"08 6373 5181","email":"info@rcorpo.com"}' where code='PER';
-- END MIGRATION 20261117000000_owner_workspace.sql
INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES ('20261117000000','owner_workspace',ARRAY[$raikan_history_20261117000000$-- Owner workspace. Apply after the original foundation migration.
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

alter table public.profiles add column if not exists email text;
alter table public.submissions add column if not exists revision integer not null default 1;
alter table public.customers add column if not exists revision integer not null default 1;
alter table public.content_items add column if not exists revision integer not null default 0;
alter table public.forms add column if not exists revision integer not null default 0;
alter table public.forms add column if not exists draft_schema jsonb;
alter table public.content_items add column if not exists draft_blocks jsonb;
alter table public.content_items add column if not exists draft_seo jsonb;
alter table public.appointment_requests add column if not exists updated_at timestamptz not null default now();
alter table public.appointment_requests add column if not exists owner_note text not null default '';
alter table public.file_objects alter column scan_status set default 'pending';

create table if not exists public.user_permissions (
  user_id uuid references public.profiles(id) on delete cascade,
  permission_code text references public.permissions(code) on delete cascade,
  primary key(user_id, permission_code)
);
create table if not exists public.submission_corrections (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete restrict,
  revision integer not null,
  answers_ciphertext bytea not null,
  encryption_meta jsonb not null,
  reason text not null check(length(reason) between 5 and 2000),
  actor_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique(submission_id,revision)
);
create table if not exists public.legacy_import_batches (
  id uuid primary key default gen_random_uuid(), source_name text not null,
  status text not null default 'awaiting_approval' check(status in ('awaiting_approval','dry_run','approved','importing','completed','failed')),
  manifest_hash text, summary jsonb not null default '{}', approved_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create table if not exists public.legacy_mappings (
  source_system text not null, source_table text not null, source_id text not null,
  entity_type text not null, entity_id uuid not null,
  batch_id uuid not null references public.legacy_import_batches(id),
  source_hash text not null, created_at timestamptz not null default now(),
  primary key(source_system,source_table,source_id)
);

insert into public.roles(id,name,is_sensitive_admin) values
 ('owner','Owner',true),('content_editor','Website editor',false),('forms_editor','Form editor',false)
on conflict(id) do nothing;
insert into public.permissions(code,description) values
 ('dashboard.read','View the workspace overview'),('submissions.review','Update submission review status'),
 ('submissions.correct','Record corrections without replacing original answers'),('customers.read','View customer records'),
 ('customers.manage','Manage customer contact records'),('bookings.read','Read appointment requests'),
 ('documents.read','View document metadata'),('documents.download','Download verified clean documents'),
 ('content.edit','Save website content drafts'),('forms.edit','Save form drafts'),('users.manage','Manage staff access'),
 ('audit.read','Read the audit history'),('settings.manage','Manage approved website settings'),
 ('reports.read','View scoped business reports'),('migrations.manage','Review legacy migration readiness')
on conflict(code) do nothing;
insert into public.role_permissions(role_id,permission_code) select 'owner',code from public.permissions on conflict do nothing;
insert into public.role_permissions(role_id,permission_code) values
 ('content_editor','dashboard.read'),('content_editor','content.edit'),
 ('forms_editor','dashboard.read'),('forms_editor','forms.edit') on conflict do nothing;

-- Never trust user-editable Auth metadata to grant access.
create or replace function public.current_admin_access() returns jsonb
language sql stable security definer set search_path = '' as $$
 select jsonb_build_object('id',p.id,'name',p.display_name,'email',p.email,
 'owner',exists(select 1 from public.user_roles r where r.user_id=p.id and r.role_id='owner'),
 'permissions',coalesce((select jsonb_agg(code) from (
   select rp.permission_code code from public.user_roles ur join public.role_permissions rp on rp.role_id=ur.role_id where ur.user_id=p.id
   union select permission_code from public.user_permissions where user_id=p.id
 ) x),'[]'::jsonb),
 'branches',coalesce((select jsonb_agg(branch_id) from public.user_branch_access where user_id=p.id),'[]'::jsonb))
 from public.profiles p where p.id=auth.uid() and p.status='active'
 and (exists(select 1 from public.user_roles where user_id=p.id) or exists(select 1 from public.user_permissions where user_id=p.id));
$$;
create or replace function public.admin_can(capability text, scope_branch uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
 select coalesce(auth.jwt()->>'aal'='aal2',false) and exists(
 select 1 from public.profiles p where p.id=auth.uid() and p.status='active'
 and (exists(select 1 from public.user_roles ur join public.role_permissions rp on rp.role_id=ur.role_id where ur.user_id=p.id and rp.permission_code=capability)
 or exists(select 1 from public.user_permissions up where up.user_id=p.id and up.permission_code=capability))
 and (exists(select 1 from public.user_roles where user_id=p.id and role_id='owner')
 or (scope_branch is null and capability not in ('submissions.read','submissions.review','submissions.correct','submissions.export','customers.read','customers.manage','bookings.read','bookings.manage','documents.read','documents.download','audit.read'))
 or (scope_branch is not null and exists(select 1 from public.user_branch_access where user_id=p.id and branch_id=scope_branch))));
$$;
revoke all on function public.current_admin_access() from public,anon;
revoke all on function public.admin_can(text,uuid) from public,anon;
grant execute on function public.current_admin_access(),public.admin_can(text,uuid) to authenticated;

create or replace function private.new_auth_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,display_name,email) values(new.id,coalesce(new.raw_user_meta_data->>'display_name','Account'),new.email)
 on conflict(id) do update set email=excluded.email;
 return new;
end $$;
drop trigger if exists workspace_profile on auth.users;
create trigger workspace_profile after insert on auth.users for each row execute function private.new_auth_profile();
insert into public.profiles(id,display_name,email) select id,coalesce(raw_user_meta_data->>'display_name','Account'),email from auth.users
on conflict(id) do update set email=excluded.email;

-- Lock down every exposed application table, including join and operational tables
-- omitted by the first migration. Replace its overly broad "any staff" policy.
do $$ declare t text; pol record; begin
 for t in select tablename from pg_tables where schemaname='public' loop
   execute format('alter table public.%I enable row level security',t);
   for pol in select policyname from pg_policies where schemaname='public' and tablename=t loop
     execute format('drop policy %I on public.%I',pol.policyname,t);
   end loop;
   execute format('revoke all on table public.%I from anon, authenticated',t);
   execute format('grant all on table public.%I to service_role',t);
 end loop;
end $$;

grant select on public.branches,public.services,public.content_items,public.content_revisions,public.forms,public.form_versions,public.form_fields,public.form_bindings to anon,authenticated;
create policy public_branches on public.branches for select to anon,authenticated using(active);
create policy public_services on public.services for select to anon,authenticated using(active);
create policy public_content on public.content_items for select to anon,authenticated using(status='published');
create policy public_content_revision on public.content_revisions for select to anon,authenticated using(exists(select 1 from public.content_items i where i.published_revision_id=content_revisions.id and i.id=content_revisions.content_id and i.status='published'));
create policy public_forms on public.forms for select to anon,authenticated using(status='published');
create policy public_versions on public.form_versions for select to anon,authenticated using(state='published' and exists(select 1 from public.forms f where f.id=form_versions.form_id and f.current_version_id=form_versions.id and f.status='published'));
create policy public_fields on public.form_fields for select to anon,authenticated using(exists(select 1 from public.forms f where f.current_version_id=form_version_id and f.status='published'));
create policy public_bindings on public.form_bindings for select to anon,authenticated using(active);

-- Public reads must not expose draft content or field/routing configuration.
revoke select on public.content_items,public.forms from anon,authenticated;
grant select(id,kind,path,title,status,published_revision_id,published_at,parent_id,created_at,updated_at,revision) on public.content_items to anon,authenticated;
grant select(id,slug,title,status,current_version_id,owner_branch_id,created_at,updated_at,revision) on public.forms to anon,authenticated;

grant select on public.profiles,public.roles,public.permissions,public.role_permissions,public.user_roles,public.user_branch_access,public.user_permissions,public.customers,public.customer_contacts,public.submissions,public.submission_reviews,public.submission_corrections,public.file_objects,public.submission_files,public.appointments,public.appointment_requests,public.staff_resources,public.audit_events,public.notification_jobs,public.newsletter_subscriptions,public.legacy_import_batches,public.legacy_mappings to authenticated;
create policy own_profile on public.profiles for select to authenticated using(id=auth.uid() or public.admin_can('users.manage'));
do $$ declare t text; begin
 foreach t in array array['roles','permissions','role_permissions'] loop
 execute format('create policy access_catalog on public.%I for select to authenticated using(public.admin_can(''users.manage''))',t);
 end loop;
 foreach t in array array['user_roles','user_branch_access','user_permissions'] loop
 execute format('create policy own_access on public.%I for select to authenticated using(user_id=auth.uid() or public.admin_can(''users.manage''))',t);
 end loop;
end $$;
create policy admin_submissions on public.submissions for select to authenticated using(public.admin_can('submissions.read',branch_id));
create policy admin_customers on public.customers for select to authenticated using(public.admin_can('customers.read',branch_id));
create policy admin_contacts on public.customer_contacts for select to authenticated using(exists(select 1 from public.customers c where c.id=customer_id and public.admin_can('customers.read',c.branch_id)));
create policy admin_reviews on public.submission_reviews for select to authenticated using(exists(select 1 from public.submissions s where s.id=submission_id and public.admin_can('submissions.read',s.branch_id)));
create policy admin_corrections on public.submission_corrections for select to authenticated using(exists(select 1 from public.submissions s where s.id=submission_id and public.admin_can('submissions.read',s.branch_id)));
create policy admin_submission_files on public.submission_files for select to authenticated using(exists(select 1 from public.submissions s where s.id=submission_id and public.admin_can('documents.read',s.branch_id)));
create policy admin_files on public.file_objects for select to authenticated using(exists(select 1 from public.submission_files sf join public.submissions s on s.id=sf.submission_id where sf.file_id=file_objects.id and public.admin_can('documents.read',s.branch_id)));
create policy admin_appointments on public.appointments for select to authenticated using(public.admin_can('bookings.read',branch_id));
create policy admin_requests on public.appointment_requests for select to authenticated using(public.admin_can('bookings.read',branch_id));
create policy admin_staff_resources on public.staff_resources for select to authenticated using(public.admin_can('bookings.read',branch_id));
create policy admin_audit on public.audit_events for select to authenticated using(public.admin_can('audit.read',branch_id));
create policy admin_notifications on public.notification_jobs for select to authenticated using(public.admin_can('settings.manage'));
create policy admin_newsletter on public.newsletter_subscriptions for select to authenticated using(public.admin_can('reports.read'));
create policy admin_imports on public.legacy_import_batches for select to authenticated using(public.admin_can('migrations.manage'));
create policy admin_mappings on public.legacy_mappings for select to authenticated using(public.admin_can('migrations.manage'));
create policy admin_content on public.content_items for select to authenticated using(public.admin_can('content.edit'));
create policy admin_content_versions on public.content_revisions for select to authenticated using(public.admin_can('content.edit'));
create policy admin_forms on public.forms for select to authenticated using(public.admin_can('forms.edit'));
create policy admin_form_versions on public.form_versions for select to authenticated using(public.admin_can('forms.edit'));

-- Drafts are available only through this permission-checked projection.
create or replace function public.admin_draft(kind text, target uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if kind='content' and public.admin_can('content.edit') then
 return (select to_jsonb(c) from public.content_items c where id=target);
 elsif kind='forms' and public.admin_can('forms.edit') then
 return (select to_jsonb(f) from public.forms f where id=target);
 end if;
 raise exception 'Access denied' using errcode='42501';
end $$;

-- Atomic review/correction keeps original answers immutable and checks revision.
create or replace function public.admin_review_submission(target uuid, expected_revision integer, new_status text, note text, correction bytea default null, correction_meta jsonb default null) returns integer
language plpgsql security definer set search_path='' as $$
declare s public.submissions; v integer;
begin
 select * into s from public.submissions where id=target for update;
 if not found or not public.admin_can('submissions.review',s.branch_id) then raise exception 'Access denied' using errcode='42501'; end if;
 if s.revision<>expected_revision then raise exception 'Record changed; refresh before saving' using errcode='40001'; end if;
 if new_status not in ('received','under_review','action_required','processed','archived') or length(note)>2000 then raise exception 'Invalid review'; end if;
 if correction is not null and (not public.admin_can('submissions.correct',s.branch_id) or length(trim(note))<5) then raise exception 'Correction permission and reason required' using errcode='42501'; end if;
 v:=s.revision+1;
 if correction is not null then
 insert into public.submission_corrections(submission_id,revision,answers_ciphertext,encryption_meta,reason,actor_id) values(target,v,correction,correction_meta,note,auth.uid());
 end if;
 insert into public.submission_reviews(submission_id,author_id,status_from,status_to,note_text) values(target,auth.uid(),s.status,new_status,note);
 update public.submissions set status=new_status,revision=v,reviewed_by=auth.uid(),updated_at=now() where id=target;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,branch_id,safe_metadata) values(auth.uid(),case when correction is null then 'submission.reviewed' else 'submission.corrected' end,'submission',target,s.branch_id,jsonb_build_object('revision',v,'status',new_status));
 return v;
end $$;

create or replace function public.admin_save_content(target uuid, expected_revision integer, document jsonb, metadata jsonb, publish boolean default false) returns integer
language plpgsql security definer set search_path='' as $$
declare c public.content_items; v integer; r uuid;
begin
 if not public.admin_can('content.edit') or (publish and not public.admin_can('content.publish')) then raise exception 'Access denied' using errcode='42501'; end if;
 select * into c from public.content_items where id=target for update;
 if not found or c.revision<>expected_revision then raise exception 'Content changed; refresh before saving' using errcode='40001'; end if;
 if jsonb_typeof(document) not in ('array','object') or pg_column_size(document)>131072 or pg_column_size(metadata)>8192 then raise exception 'Invalid content'; end if;
 v:=c.revision+1;
 if publish then
 insert into public.content_revisions(content_id,revision,blocks,seo,created_by) values(target,v,document,metadata,auth.uid()) returning id into r;
 update public.content_items set published_revision_id=r,status='published',published_at=now(),draft_blocks=null,draft_seo=null,revision=v,updated_at=now() where id=target;
 else update public.content_items set draft_blocks=document,draft_seo=metadata,revision=v,updated_at=now() where id=target; end if;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,safe_metadata) values(auth.uid(),case when publish then 'content.published' else 'content.draft_saved' end,'content',target,jsonb_build_object('revision',v));
 return v;
end $$;

create or replace function public.admin_save_form(target uuid, expected_revision integer, definition jsonb, publish boolean default false) returns integer
language plpgsql security definer set search_path='' as $$
declare f public.forms; v integer; version_no integer; r uuid;
begin
 if not public.admin_can('forms.edit') or (publish and not public.admin_can('forms.publish')) then raise exception 'Access denied' using errcode='42501'; end if;
 select * into f from public.forms where id=target for update;
 if not found or f.revision<>expected_revision then raise exception 'Form changed; refresh before saving' using errcode='40001'; end if;
 if definition->>'engine'<>'managed' or jsonb_typeof(definition->'fields')<>'array' or jsonb_array_length(definition->'fields')>100 or pg_column_size(definition)>131072 then raise exception 'Invalid form definition'; end if;
 if publish and definition->>'reviewedLegacy'<>'true' then raise exception 'Original form review required before publishing'; end if;
 v:=f.revision+1;
 if publish then
 select coalesce(max(version),0)+1 into version_no from public.form_versions where form_id=target;
 insert into public.form_versions(form_id,version,schema_json,schema_hash,state,created_by,published_by) values(target,version_no,definition,encode(sha256(convert_to(definition::text,'UTF8')),'hex'),'published',auth.uid(),auth.uid()) returning id into r;
 update public.forms set current_version_id=r,status='published',draft_schema=null,revision=v,updated_at=now() where id=target;
 else update public.forms set draft_schema=definition,revision=v,updated_at=now() where id=target; end if;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,safe_metadata) values(auth.uid(),case when publish then 'form.published' else 'form.draft_saved' end,'form',target,jsonb_build_object('revision',v));
 return v;
end $$;

create or replace function public.admin_resolve_request(target uuid, new_status text, note text) returns void
language plpgsql security definer set search_path='' as $$
declare b uuid; begin
 select branch_id into b from public.appointment_requests where id=target for update;
 if not found or not public.admin_can('bookings.manage',b) then raise exception 'Access denied' using errcode='42501'; end if;
 -- A preference is not a reserved appointment. Booking requires the scheduling service.
 if new_status not in ('pending','contacted','closed') or length(note)>2000 then raise exception 'Invalid request status'; end if;
 update public.appointment_requests set status=new_status,owner_note=note,updated_at=now() where id=target;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,branch_id) values(auth.uid(),'appointment_request.updated','appointment_request',target,b);
end $$;

create or replace function public.admin_save_customer(target uuid, expected_revision integer, new_name text, new_status text, target_branch uuid) returns void
language plpgsql security definer set search_path='' as $$
declare c public.customers; begin
 select * into c from public.customers where id=target for update;
 if not found or not public.admin_can('customers.manage',c.branch_id) or not public.admin_can('customers.manage',target_branch) then raise exception 'Access denied' using errcode='42501'; end if;
 if c.revision<>expected_revision then raise exception 'Record changed; refresh' using errcode='40001'; end if;
 if length(trim(new_name)) not between 1 and 200 or new_status not in ('active','inactive') or target_branch is null then raise exception 'Invalid customer'; end if;
 update public.customers set display_name=new_name,status=new_status,branch_id=target_branch,revision=revision+1,updated_at=now() where id=target;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,branch_id) values(auth.uid(),'customer.updated','customer',target,target_branch);
end $$;

create or replace function public.admin_set_staff_access(target uuid, grants text[], branch_ids uuid[], enabled boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.admin_can('users.manage') or not exists(select 1 from public.user_roles where user_id=auth.uid() and role_id='owner') or target=auth.uid() or exists(select 1 from public.user_roles where user_id=target and role_id='owner') then raise exception 'Access denied; owner access cannot be changed here' using errcode='42501'; end if;
 if exists(select 1 from unnest(grants) g where not exists(select 1 from public.permissions p where p.code=g)) then raise exception 'Invalid permission'; end if;
 update public.profiles set status=case when enabled then 'active' else 'suspended' end where id=target;
 if not found then raise exception 'Account not found'; end if;
 delete from public.user_roles where user_id=target;
 delete from public.user_permissions where user_id=target;
 delete from public.user_branch_access where user_id=target;
 if enabled then
 insert into public.user_roles(user_id,role_id,granted_by) values(target,'staff',auth.uid());
 insert into public.user_permissions select target,g from unnest(grants) g;
 insert into public.user_branch_access select target,b from unnest(branch_ids) b;
 end if;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,safe_metadata) values(auth.uid(),'staff.access_changed','profile',target,jsonb_build_object('enabled',enabled,'permissions',grants,'branches',branch_ids));
end $$;

-- First owner is provisioned by an authenticated operator using the server key,
-- after creating the exact Auth account. No "first visitor becomes owner" path.
create or replace function public.bootstrap_workspace_owner(target uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(83712499);
 if exists(select 1 from public.user_roles where role_id='owner') then raise exception 'An owner already exists'; end if;
 if not exists(select 1 from auth.users where id=target and email_confirmed_at is not null) then raise exception 'Confirmed Auth account required'; end if;
 insert into public.profiles(id,display_name,email) select id,'Owner',email from auth.users where id=target on conflict(id) do update set status='active';
 insert into public.user_roles(user_id,role_id) values(target,'owner');
 insert into public.audit_events(actor_id,action,entity_type,entity_id) values(target,'owner.provisioned','profile',target);
end $$;

-- Public intake is a single service-only transaction: no partial receipt, contact
-- auto-merge or fake "form id as version id" fallback.
create or replace function public.accept_workspace_submission(p_form uuid,p_version uuid,p_branch uuid,p_reference text,p_summary jsonb,p_cipher bytea,p_meta jsonb,p_key text,p_hash text,p_preferences jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_id uuid; c uuid; previous public.idempotency_requests; begin
 if p_key is not null then
 perform pg_advisory_xact_lock(hashtextextended(p_key,0));
 select * into previous from public.idempotency_requests where scope='intake' and subject_hash=p_form::text and request_key=p_key;
 if found then
 if previous.payload_hash<>p_hash then raise exception 'Idempotency key reused with different data' using errcode='23505'; end if;
 return (select jsonb_build_object('id',id,'reference',reference) from public.submissions where id=previous.result_id);
 end if;
 end if;
 if not exists(select 1 from public.form_versions where id=p_version and form_id=p_form and state='published') or not exists(select 1 from public.branches where id=p_branch and active) then raise exception 'Invalid submission context'; end if;
 insert into public.customers(display_name,branch_id) values(p_summary->>'applicant_name',p_branch) returning id into c;
 insert into public.customer_contacts(customer_id,kind,value,normalised_value,is_primary) values(c,'email',p_summary->>'applicant_email',lower(trim(p_summary->>'applicant_email')),true);
 insert into public.submissions(reference,form_id,form_version_id,customer_id,branch_id,answers_ciphertext,encryption_meta,encryption_key_ref,safe_summary)
 values(p_reference,p_form,p_version,c,p_branch,p_cipher,p_meta,'env:v1',p_summary) returning id into v_id;
 if p_preferences is not null then insert into public.appointment_requests(submission_id,customer_id,branch_id,preferences) values(v_id,c,p_branch,p_preferences); end if;
 if p_key is not null then insert into public.idempotency_requests(scope,subject_hash,request_key,payload_hash,result_type,result_id,expires_at) values('intake',p_form::text,p_key,p_hash,'submission',v_id,now()+interval '1 day'); end if;
 insert into public.audit_events(action,entity_type,entity_id,branch_id) values('submission.received','submission',v_id,p_branch);
 return jsonb_build_object('id',v_id,'reference',p_reference);
end $$;

-- Revoke PostgreSQL's default PUBLIC execute on every app-owned function.
do $$ declare f record; begin
 for f in select p.proname name,p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('admin_draft','admin_review_submission','admin_save_content','admin_save_form','admin_resolve_request','admin_save_customer','admin_set_staff_access','bootstrap_workspace_owner','accept_workspace_submission') loop
 execute format('revoke all on function %s from public,anon,authenticated',f.signature);
 if f.name in ('bootstrap_workspace_owner','accept_workspace_submission') then execute format('grant execute on function %s to service_role',f.signature);
 else execute format('grant execute on function %s to authenticated',f.signature); end if;
 end loop;
end $$;

-- Correct the foundation's placeholder offices from the existing public website.
update public.branches set name='Adelaide',address='{"street":"Shop 3, 160 Hampstead Road","city":"Broadview","state":"SA","postcode":"5083"}',public_contacts='{"phone":"08 7076 9899","email":"info@rcorpo.com"}' where code='ADE';
update public.branches set address='{"street":"22 Van Dieren Road","city":"Pallara","state":"QLD","postcode":"4110"}',public_contacts='{"phone":"07 2102 9899","email":"info@rcorpo.com"}' where code='BNE';
update public.branches set address='{"street":"440A Morley Drive","city":"Morley","state":"WA","postcode":"6062"}',public_contacts='{"phone":"08 6373 5181","email":"info@rcorpo.com"}' where code='PER';
commit;
$raikan_history_20261117000000$]);

-- BEGIN MIGRATION 20261117000001_workspace_commands.sql
create or replace function public.workspace_throttle(bucket text, ceiling integer default 30) returns boolean
language plpgsql security definer set search_path='' as $$
declare hits integer; win timestamptz:=date_trunc('minute',now()); begin
 insert into public.rate_limit_buckets(key_hash,window_start,count,expires_at) values(bucket,win,1,win+interval '2 minutes')
 on conflict(key_hash,window_start) do update set count=public.rate_limit_buckets.count+1 returning count into hits;
 return hits<=ceiling;
end $$;
revoke all on function public.workspace_throttle(text,integer) from public,anon,authenticated;
grant execute on function public.workspace_throttle(text,integer) to service_role;

create or replace function public.admin_record_access(kind text,target uuid,reason text default '') returns void
language plpgsql security definer set search_path='' as $$
declare branch uuid; begin
 if kind in ('submission.read_authorized','submission.summary_exported') then
 select branch_id into branch from public.submissions where id=target;
 if not found or not public.admin_can(case when kind='submission.summary_exported' then 'submissions.export' else 'submissions.read' end,branch) then raise exception 'Access denied' using errcode='42501'; end if;
 elsif kind='document.download_authorized' then
 select s.branch_id into branch from public.file_objects f join public.submission_files sf on sf.file_id=f.id join public.submissions s on s.id=sf.submission_id where f.id=target and f.scan_status='clean' and public.admin_can('documents.download',s.branch_id) limit 1;
 if not found then raise exception 'Only permitted clean files may be downloaded' using errcode='42501'; end if;
 else raise exception 'Invalid access event'; end if;
 if length(reason)>500 then raise exception 'Invalid reason'; end if;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,branch_id,safe_metadata) values(auth.uid(),kind,case when kind like 'document.%' then 'document' else 'submission' end,target,branch,jsonb_build_object('reason',reason));
end $$;
revoke all on function public.admin_record_access(text,uuid,text) from public,anon;
grant execute on function public.admin_record_access(text,uuid,text) to authenticated;

-- Published versions and original client answers must not be rewritten.
create or replace function private.reject_frozen_revision() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'Published revisions are immutable; publish a new version'; end $$;
drop trigger if exists immutable_content_revision on public.content_revisions;
create trigger immutable_content_revision before update or delete on public.content_revisions for each row execute function private.reject_frozen_revision();
drop trigger if exists immutable_published_form on public.form_versions;
create trigger immutable_published_form before update or delete on public.form_versions for each row when(old.state='published') execute function private.reject_frozen_revision();
create or replace function private.preserve_original_submission() returns trigger language plpgsql set search_path='' as $$
begin
 if new.answers_ciphertext is distinct from old.answers_ciphertext or new.answers_json is distinct from old.answers_json or new.encryption_meta is distinct from old.encryption_meta or new.form_version_id is distinct from old.form_version_id then raise exception 'Original answers and submitted version are immutable'; end if;
 return new;
end $$;
drop trigger if exists immutable_original_submission on public.submissions;
create trigger immutable_original_submission before update on public.submissions for each row execute function private.preserve_original_submission();
-- END MIGRATION 20261117000001_workspace_commands.sql
INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES ('20261117000001','workspace_commands',ARRAY[$raikan_history_20261117000001$begin;
create or replace function public.workspace_throttle(bucket text, ceiling integer default 30) returns boolean
language plpgsql security definer set search_path='' as $$
declare hits integer; win timestamptz:=date_trunc('minute',now()); begin
 insert into public.rate_limit_buckets(key_hash,window_start,count,expires_at) values(bucket,win,1,win+interval '2 minutes')
 on conflict(key_hash,window_start) do update set count=public.rate_limit_buckets.count+1 returning count into hits;
 return hits<=ceiling;
end $$;
revoke all on function public.workspace_throttle(text,integer) from public,anon,authenticated;
grant execute on function public.workspace_throttle(text,integer) to service_role;

create or replace function public.admin_record_access(kind text,target uuid,reason text default '') returns void
language plpgsql security definer set search_path='' as $$
declare branch uuid; begin
 if kind in ('submission.read_authorized','submission.summary_exported') then
 select branch_id into branch from public.submissions where id=target;
 if not found or not public.admin_can(case when kind='submission.summary_exported' then 'submissions.export' else 'submissions.read' end,branch) then raise exception 'Access denied' using errcode='42501'; end if;
 elsif kind='document.download_authorized' then
 select s.branch_id into branch from public.file_objects f join public.submission_files sf on sf.file_id=f.id join public.submissions s on s.id=sf.submission_id where f.id=target and f.scan_status='clean' and public.admin_can('documents.download',s.branch_id) limit 1;
 if not found then raise exception 'Only permitted clean files may be downloaded' using errcode='42501'; end if;
 else raise exception 'Invalid access event'; end if;
 if length(reason)>500 then raise exception 'Invalid reason'; end if;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,branch_id,safe_metadata) values(auth.uid(),kind,case when kind like 'document.%' then 'document' else 'submission' end,target,branch,jsonb_build_object('reason',reason));
end $$;
revoke all on function public.admin_record_access(text,uuid,text) from public,anon;
grant execute on function public.admin_record_access(text,uuid,text) to authenticated;

-- Published versions and original client answers must not be rewritten.
create or replace function private.reject_frozen_revision() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'Published revisions are immutable; publish a new version'; end $$;
drop trigger if exists immutable_content_revision on public.content_revisions;
create trigger immutable_content_revision before update or delete on public.content_revisions for each row execute function private.reject_frozen_revision();
drop trigger if exists immutable_published_form on public.form_versions;
create trigger immutable_published_form before update or delete on public.form_versions for each row when(old.state='published') execute function private.reject_frozen_revision();
create or replace function private.preserve_original_submission() returns trigger language plpgsql set search_path='' as $$
begin
 if new.answers_ciphertext is distinct from old.answers_ciphertext or new.answers_json is distinct from old.answers_json or new.encryption_meta is distinct from old.encryption_meta or new.form_version_id is distinct from old.form_version_id then raise exception 'Original answers and submitted version are immutable'; end if;
 return new;
end $$;
drop trigger if exists immutable_original_submission on public.submissions;
create trigger immutable_original_submission before update on public.submissions for each row execute function private.preserve_original_submission();
commit;
$raikan_history_20261117000001$]);

-- BEGIN MIGRATION 20261117000002_version_access.sql
create policy submitted_version_metadata on public.form_versions for select to authenticated
using(exists(select 1 from public.submissions s where s.form_version_id=form_versions.id and public.admin_can('submissions.read',s.branch_id)));
-- END MIGRATION 20261117000002_version_access.sql
INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES ('20261117000002','version_access',ARRAY[$raikan_history_20261117000002$begin;
create policy submitted_version_metadata on public.form_versions for select to authenticated
using(exists(select 1 from public.submissions s where s.form_version_id=form_versions.id and public.admin_can('submissions.read',s.branch_id)));
commit;
$raikan_history_20261117000002$]);

-- BEGIN MIGRATION 20261117000003_workspace_creation.sql
alter table public.forms add column if not exists directory_category text not null default 'General' check(directory_category in ('Registration','Taxation','Corporate','Trusts','Conveyancing','General'));
grant select(directory_category) on public.forms to anon,authenticated;
create or replace function public.admin_create_item(kind text,slug text,title text,category text default 'General') returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid; begin
 if slug!~'^[a-z][a-z0-9-]{0,79}$' or length(trim(title)) not between 1 and 160 then raise exception 'Invalid title or URL'; end if;
 if kind='form' then
  if not public.admin_can('forms.edit') then raise exception 'Access denied' using errcode='42501'; end if;
  insert into public.forms(slug,title,status,directory_category) values(slug,title,'draft',category) returning id into result;
 elsif kind in ('page','post') then
  if not public.admin_can('content.edit') then raise exception 'Access denied' using errcode='42501'; end if;
  insert into public.content_items(kind,path,title,status,published_at) values(kind,case when kind='page' then '/pages/' else '/blog/' end||slug,title,'draft',null) returning id into result;
 else raise exception 'Unsupported item type'; end if;
 insert into public.audit_events(actor_id,action,entity_type,entity_id) values(auth.uid(),kind||'.created',kind,result);
 return result;
end $$;
revoke all on function public.admin_create_item(text,text,text,text) from public,anon;
grant execute on function public.admin_create_item(text,text,text,text) to authenticated;
-- END MIGRATION 20261117000003_workspace_creation.sql
INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES ('20261117000003','workspace_creation',ARRAY[$raikan_history_20261117000003$begin;
alter table public.forms add column if not exists directory_category text not null default 'General' check(directory_category in ('Registration','Taxation','Corporate','Trusts','Conveyancing','General'));
grant select(directory_category) on public.forms to anon,authenticated;
create or replace function public.admin_create_item(kind text,slug text,title text,category text default 'General') returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid; begin
 if slug!~'^[a-z][a-z0-9-]{0,79}$' or length(trim(title)) not between 1 and 160 then raise exception 'Invalid title or URL'; end if;
 if kind='form' then
  if not public.admin_can('forms.edit') then raise exception 'Access denied' using errcode='42501'; end if;
  insert into public.forms(slug,title,status,directory_category) values(slug,title,'draft',category) returning id into result;
 elsif kind in ('page','post') then
  if not public.admin_can('content.edit') then raise exception 'Access denied' using errcode='42501'; end if;
  insert into public.content_items(kind,path,title,status,published_at) values(kind,case when kind='page' then '/pages/' else '/blog/' end||slug,title,'draft',null) returning id into result;
 else raise exception 'Unsupported item type'; end if;
 insert into public.audit_events(actor_id,action,entity_type,entity_id) values(auth.uid(),kind||'.created',kind,result);
 return result;
end $$;
revoke all on function public.admin_create_item(text,text,text,text) from public,anon;
grant execute on function public.admin_create_item(text,text,text,text) to authenticated;
commit;
$raikan_history_20261117000003$]);

-- BEGIN MIGRATION 20261117000004_published_titles.sql
create or replace function private.sync_form_title() returns trigger language plpgsql set search_path='' as $$
declare document jsonb; begin
 if new.current_version_id is distinct from old.current_version_id then
 select schema_json into document from public.form_versions where id=new.current_version_id and form_id=new.id;
 if document->>'engine'='managed' and length(document->>'title') between 1 and 160 then new.title:=document->>'title'; end if;
 end if;return new;
end $$;
create trigger sync_form_title before update on public.forms for each row execute function private.sync_form_title();
create or replace function private.sync_page_title() returns trigger language plpgsql set search_path='' as $$
declare document jsonb; begin
 if new.published_revision_id is distinct from old.published_revision_id and (new.kind='post' or new.path like '/pages/%') then
 select blocks into document from public.content_revisions where id=new.published_revision_id and content_id=new.id;
 if length(document->>'title') between 1 and 160 then new.title:=document->>'title'; end if;
 end if;return new;
end $$;
create trigger sync_page_title before update on public.content_items for each row execute function private.sync_page_title();
-- END MIGRATION 20261117000004_published_titles.sql
INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES ('20261117000004','published_titles',ARRAY[$raikan_history_20261117000004$begin;
create or replace function private.sync_form_title() returns trigger language plpgsql set search_path='' as $$
declare document jsonb; begin
 if new.current_version_id is distinct from old.current_version_id then
 select schema_json into document from public.form_versions where id=new.current_version_id and form_id=new.id;
 if document->>'engine'='managed' and length(document->>'title') between 1 and 160 then new.title:=document->>'title'; end if;
 end if;return new;
end $$;
create trigger sync_form_title before update on public.forms for each row execute function private.sync_form_title();
create or replace function private.sync_page_title() returns trigger language plpgsql set search_path='' as $$
declare document jsonb; begin
 if new.published_revision_id is distinct from old.published_revision_id and (new.kind='post' or new.path like '/pages/%') then
 select blocks into document from public.content_revisions where id=new.published_revision_id and content_id=new.id;
 if length(document->>'title') between 1 and 160 then new.title:=document->>'title'; end if;
 end if;return new;
end $$;
create trigger sync_page_title before update on public.content_items for each row execute function private.sync_page_title();
commit;
$raikan_history_20261117000004$]);

-- BEGIN MIGRATION 20261117000005_business_conflicts.sql
-- Business revision conflicts must not masquerade as retryable serialization errors.
-- PT409 is PostgREST's explicit HTTP 409 convention.
do $$ declare fn record; begin
 for fn in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname in ('admin_review_submission','admin_save_content','admin_save_form','admin_save_customer') loop
 execute replace(pg_get_functiondef(fn.oid),'''40001''','''PT409''');
 end loop;
end $$;
-- END MIGRATION 20261117000005_business_conflicts.sql
INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES ('20261117000005','business_conflicts',ARRAY[$raikan_history_20261117000005$-- Business revision conflicts must not masquerade as retryable serialization errors.
-- PT409 is PostgREST's explicit HTTP 409 convention.
begin;
do $$ declare fn record; begin
 for fn in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname in ('admin_review_submission','admin_save_content','admin_save_form','admin_save_customer') loop
 execute replace(pg_get_functiondef(fn.oid),'''40001''','''PT409''');
 end loop;
end $$;
commit;
$raikan_history_20261117000005$]);

-- BEGIN MIGRATION 20261117000006_document_verification.sql
-- New or legacy unverified file metadata must never imply a successful scan.
alter table public.file_objects alter column scan_status set default 'pending';
update public.file_objects set scan_status='pending'
where scan_status='clean' and (scan_engine is null or scanned_at is null or verified_mime is null);
create or replace function public.admin_record_access(kind text,target uuid,reason text default '') returns void
language plpgsql security definer set search_path='' as $$
declare branch uuid; begin
 if kind in ('submission.read_authorized','submission.summary_exported') then
 select branch_id into branch from public.submissions where id=target;
 if not found or not public.admin_can(case when kind='submission.summary_exported' then 'submissions.export' else 'submissions.read' end,branch) then raise exception 'Access denied' using errcode='42501'; end if;
 elsif kind='document.download_authorized' then
 select s.branch_id into branch from public.file_objects f join public.submission_files sf on sf.file_id=f.id join public.submissions s on s.id=sf.submission_id
 where f.id=target and f.scan_status='clean' and f.scan_engine is not null and f.scanned_at is not null and f.verified_mime is not null and f.bucket='verified-documents' and public.admin_can('documents.download',s.branch_id) limit 1;
 if not found then raise exception 'Only permitted verified files may be downloaded' using errcode='42501'; end if;
 else raise exception 'Invalid access event'; end if;
 if length(reason)>500 then raise exception 'Invalid reason'; end if;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,branch_id,safe_metadata) values(auth.uid(),kind,case when kind like 'document.%' then 'document' else 'submission' end,target,branch,jsonb_build_object('reason',reason));
end $$;
revoke all on function public.admin_record_access(text,uuid,text) from public,anon;
grant execute on function public.admin_record_access(text,uuid,text) to authenticated;
-- END MIGRATION 20261117000006_document_verification.sql
INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES ('20261117000006','document_verification',ARRAY[$raikan_history_20261117000006$begin;
-- New or legacy unverified file metadata must never imply a successful scan.
alter table public.file_objects alter column scan_status set default 'pending';
update public.file_objects set scan_status='pending'
where scan_status='clean' and (scan_engine is null or scanned_at is null or verified_mime is null);
create or replace function public.admin_record_access(kind text,target uuid,reason text default '') returns void
language plpgsql security definer set search_path='' as $$
declare branch uuid; begin
 if kind in ('submission.read_authorized','submission.summary_exported') then
 select branch_id into branch from public.submissions where id=target;
 if not found or not public.admin_can(case when kind='submission.summary_exported' then 'submissions.export' else 'submissions.read' end,branch) then raise exception 'Access denied' using errcode='42501'; end if;
 elsif kind='document.download_authorized' then
 select s.branch_id into branch from public.file_objects f join public.submission_files sf on sf.file_id=f.id join public.submissions s on s.id=sf.submission_id
 where f.id=target and f.scan_status='clean' and f.scan_engine is not null and f.scanned_at is not null and f.verified_mime is not null and f.bucket='verified-documents' and public.admin_can('documents.download',s.branch_id) limit 1;
 if not found then raise exception 'Only permitted verified files may be downloaded' using errcode='42501'; end if;
 else raise exception 'Invalid access event'; end if;
 if length(reason)>500 then raise exception 'Invalid reason'; end if;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,branch_id,safe_metadata) values(auth.uid(),kind,case when kind like 'document.%' then 'document' else 'submission' end,target,branch,jsonb_build_object('reason',reason));
end $$;
revoke all on function public.admin_record_access(text,uuid,text) from public,anon;
grant execute on function public.admin_record_access(text,uuid,text) to authenticated;
commit;
$raikan_history_20261117000006$]);

-- BEGIN MIGRATION 20261118000000_submission_form_metadata.sql
-- Reviewers may identify the forms behind submissions they can already read,
-- including retired forms. Existing column grants still exclude draft schemas.
create policy submitted_form_metadata on public.forms for select to authenticated
using(exists(select 1 from public.submissions s where s.form_id=forms.id and public.admin_can('submissions.read',s.branch_id)));
-- END MIGRATION 20261118000000_submission_form_metadata.sql
INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES ('20261118000000','submission_form_metadata',ARRAY[$raikan_history_20261118000000$begin;
-- Reviewers may identify the forms behind submissions they can already read,
-- including retired forms. Existing column grants still exclude draft schemas.
create policy submitted_form_metadata on public.forms for select to authenticated
using(exists(select 1 from public.submissions s where s.form_id=forms.id and public.admin_can('submissions.read',s.branch_id)));
commit;
$raikan_history_20261118000000$]);

-- BEGIN MIGRATION 20261118000001_conveyancing_livesign.sql
-- Unified conveyancing intake. Personal answers use the existing encrypted
-- submission store; provider IDs/statuses and durable work are linked by UUID.
create table public.conveyancing_sessions (
 id uuid primary key default gen_random_uuid(), token_hash text not null,
 form_version_id uuid not null references public.form_versions(id),
 answers_ciphertext bytea, encryption_meta jsonb, current_step integer not null default 1 check(current_step between 1 and 5),
 party_index integer not null default 0 check(party_index between 0 and 5), revision integer not null default 0,
 submitted_submission_id uuid references public.submissions(id), submitted_hash text,
 expires_at timestamptz not null default now()+interval '1 day', created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.conveyancing_cases (
 submission_id uuid primary key references public.submissions(id) on delete restrict,
 session_id uuid not null unique references public.conveyancing_sessions(id),
 send_status text not null default 'pending_send' check(send_status in ('pending_send','sent','send_error','needs_reconciliation')),
 send_phase text not null default 'queued' check(send_phase in ('queued','creating','created','starting','sent')),
 livesign_envelope_id uuid unique, envelope_status text,
 verification_status text not null default 'unverified' check(verification_status in ('unverified','verified','failed','needs_review')),
 aml_status text, aml_risk_rating text, last_synced_at timestamptz, error_code text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.conveyancing_people (
 id uuid primary key default gen_random_uuid(), submission_id uuid not null references public.conveyancing_cases(submission_id) on delete restrict,
 party_id text not null, party_index integer not null check(party_index between 0 and 5), livesign_customer_id uuid,
 status text not null default 'unverified' check(status in ('unverified','verified','failed','needs_review')),
 voi_outcome text, voi_review_status text, has_flagged_items boolean not null default false, updated_at timestamptz not null default now(),
 unique(submission_id,party_id), unique(submission_id,party_index)
);
create table public.conveyancing_jobs (
 id uuid primary key default gen_random_uuid(), submission_id uuid not null references public.conveyancing_cases(submission_id),
 event_key text not null unique, kind text not null check(kind in ('send','sync','email')), payload jsonb not null default '{}',
 state text not null default 'pending' check(state in ('pending','processing','done','failed','needs_reconciliation')),
 attempts integer not null default 0, run_after timestamptz not null default now(), lease_token uuid, lease_until timestamptz,
 error_code text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index conveyancing_jobs_due on public.conveyancing_jobs(run_after) where state in ('pending','processing');
create table public.conveyancing_events (
 id uuid primary key default gen_random_uuid(), submission_id uuid not null references public.conveyancing_cases(submission_id),
 event_key text not null unique, kind text not null, safe_metadata jsonb not null default '{}', created_at timestamptz not null default now()
);
do $$ declare t text; begin
 foreach t in array array['conveyancing_sessions','conveyancing_cases','conveyancing_people','conveyancing_jobs','conveyancing_events'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon,authenticated',t);
  execute format('grant all on public.%I to service_role',t);
 end loop;
 foreach t in array array['conveyancing_cases','conveyancing_people','conveyancing_jobs','conveyancing_events'] loop
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy scoped_conveyancing_read on public.%I for select to authenticated using (exists(select 1 from public.submissions s where s.id=submission_id and public.admin_can(''submissions.read'',s.branch_id)))',t);
 end loop;
end $$;

-- Register a dedicated renderer. Old definitions remain for historical records.
do $$ declare f uuid; v uuid; definition jsonb:='{"engine":"conveyancing-v1","title":"New Client Conveyancing Form","description":"Buying or selling a property. Complete one form for everyone involved.","fields":[]}'::jsonb; begin
 insert into public.forms(slug,title,status,directory_category)
 values('conveyancing-intake','New Client Conveyancing Form','draft','Conveyancing')
 on conflict(slug) do update set directory_category='Conveyancing' returning id into f;
 select current_version_id into v from public.forms where id=f;
 if v is null then
  insert into public.form_versions(form_id,version,state,schema_json,schema_hash)
  values(f,1,'published',definition,encode(sha256(convert_to(definition::text,'UTF8')),'hex')) returning id into v;
  update public.forms set current_version_id=v,status='published',revision=1 where id=f;
 end if;
 update public.forms set status='archived' where slug in ('i-am-purchaser','i-am-vendor');
end $$;

create function public.accept_conveyancing_submission(p_session uuid,p_token_hash text,p_hash text,p_reference text,p_summary jsonb,p_cipher bytea,p_meta jsonb,p_people jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare draft public.conveyancing_sessions; f uuid; branch uuid; accepted jsonb; person jsonb; idx integer:=0;
begin
 select * into draft from public.conveyancing_sessions where id=p_session and token_hash=p_token_hash and expires_at>now() for update;
 if not found then raise exception 'Session unavailable' using errcode='42501'; end if;
 if draft.submitted_submission_id is not null then
  if draft.submitted_hash<>p_hash then raise exception 'Conflicting retry' using errcode='23505'; end if;
  return (select jsonb_build_object('id',s.id,'reference',s.reference) from public.submissions s where s.id=draft.submitted_submission_id);
 end if;
 select id into f from public.forms where slug='conveyancing-intake' and status='published' and current_version_id=draft.form_version_id;
 select id into branch from public.branches where code='ADE' and active;
 if f is null or branch is null or jsonb_typeof(p_people)<>'array' or jsonb_array_length(p_people) not between 1 and 6 then raise exception 'Invalid intake context'; end if;
 accepted:=public.accept_workspace_submission(f,draft.form_version_id,branch,p_reference,p_summary,p_cipher,p_meta,p_session::text,p_hash,null);
 insert into public.conveyancing_cases(submission_id,session_id) values((accepted->>'id')::uuid,p_session);
 for person in select value from jsonb_array_elements(p_people) loop
  if length(person->>'id') not between 1 and 80 then raise exception 'Invalid person identifier'; end if;
  insert into public.conveyancing_people(submission_id,party_id,party_index) values((accepted->>'id')::uuid,person->>'id',idx);idx:=idx+1;
 end loop;
 insert into public.conveyancing_jobs(submission_id,event_key,kind) values((accepted->>'id')::uuid,'send:'||(accepted->>'id'),'send');
 insert into public.conveyancing_events(submission_id,event_key,kind) values((accepted->>'id')::uuid,'received:'||(accepted->>'id'),'form_received');
 update public.conveyancing_sessions set submitted_submission_id=(accepted->>'id')::uuid,submitted_hash=p_hash,answers_ciphertext=null,encryption_meta=null,updated_at=now() where id=p_session;
 return accepted;
end $$;

create function public.claim_conveyancing_jobs(p_limit integer default 1) returns setof public.conveyancing_jobs
language sql security definer set search_path='' as $$
 update public.conveyancing_jobs j set state='processing',attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',updated_at=now()
 where j.id in (select id from public.conveyancing_jobs where (state='pending' and run_after<=now()) or (state='processing' and lease_until<now()) order by run_after for update skip locked limit least(greatest(p_limit,1),3))
 returning j.*;
$$;
create function public.wake_conveyancing_sync(target uuid) returns void
language sql security definer set search_path='' as $$
 insert into public.conveyancing_jobs(submission_id,event_key,kind) select submission_id,'sync:'||submission_id,'sync' from public.conveyancing_cases where submission_id=target and livesign_envelope_id is not null
 on conflict(event_key) do update set state=case when conveyancing_jobs.state='processing' then 'processing' else 'pending' end,run_after=now(),updated_at=now();
$$;
-- Critical fields are implemented by the dedicated workflow, not the basic editor.
create function public.protect_conveyancing_definition() returns trigger language plpgsql set search_path='' as $$
begin
 if exists(select 1 from public.forms where id=new.form_id and slug='conveyancing-intake') and new.schema_json->>'engine' is distinct from 'conveyancing-v1' then raise exception 'The conveyancing workflow is protected' using errcode='42501'; end if;
 return new;
end $$;
create trigger protect_conveyancing_definition before insert or update on public.form_versions for each row execute function public.protect_conveyancing_definition();
-- No new corrections: status and private notes remain available. Historical
-- corrections are retained and still readable under existing branch permissions.
create or replace function public.admin_review_submission(target uuid,expected_revision integer,new_status text,note text,correction bytea default null,correction_meta jsonb default null) returns integer
language plpgsql security definer set search_path='' as $$
declare s public.submissions; v integer; begin
 if correction is not null or correction_meta is not null then raise exception 'Submitted answers are read only' using errcode='42501'; end if;
 select * into s from public.submissions where id=target for update;
 if not found or not public.admin_can('submissions.review',s.branch_id) then raise exception 'Access denied' using errcode='42501'; end if;
 if s.revision<>expected_revision then raise exception 'Revision conflict' using errcode='PT409'; end if;
 if new_status not in ('received','under_review','action_required','processed','archived') or length(note)>2000 then raise exception 'Invalid review'; end if;
 v:=s.revision+1;
 insert into public.submission_reviews(submission_id,author_id,status_from,status_to,note_text) values(target,auth.uid(),s.status,new_status,note);
 update public.submissions set status=new_status,revision=v,reviewed_by=auth.uid(),updated_at=now() where id=target;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,branch_id,safe_metadata) values(auth.uid(),'submission.reviewed','submission',target,s.branch_id,jsonb_build_object('revision',v,'status',new_status));
 return v;
end $$;
delete from public.role_permissions where permission_code='submissions.correct';
delete from public.user_permissions where permission_code='submissions.correct';
delete from public.permissions where code='submissions.correct';
do $$ declare f record; begin
 for f in select p.oid::regprocedure signature,p.proname name from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('accept_conveyancing_submission','claim_conveyancing_jobs','wake_conveyancing_sync','protect_conveyancing_definition') loop
  execute format('revoke all on function %s from public,anon,authenticated',f.signature);
  execute format('grant execute on function %s to service_role',f.signature);
 end loop;
end $$;

-- Approved retirement must also hold through direct authenticated form RPCs.
create function public.protect_retired_conveyancing_forms() returns trigger language plpgsql set search_path='' as $$
begin
 if old.slug in ('i-am-purchaser','i-am-vendor') and new.status='published' then raise exception 'This form is retired' using errcode='42501'; end if;
 return new;
end $$;
create trigger protect_retired_conveyancing_forms before update on public.forms for each row execute function public.protect_retired_conveyancing_forms();
revoke all on function public.protect_retired_conveyancing_forms() from public,anon,authenticated;
grant execute on function public.protect_retired_conveyancing_forms() to service_role;
-- END MIGRATION 20261118000001_conveyancing_livesign.sql
INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES ('20261118000001','conveyancing_livesign',ARRAY[$raikan_history_20261118000001$-- Unified conveyancing intake. Personal answers use the existing encrypted
-- submission store; provider IDs/statuses and durable work are linked by UUID.
create table public.conveyancing_sessions (
 id uuid primary key default gen_random_uuid(), token_hash text not null,
 form_version_id uuid not null references public.form_versions(id),
 answers_ciphertext bytea, encryption_meta jsonb, current_step integer not null default 1 check(current_step between 1 and 5),
 party_index integer not null default 0 check(party_index between 0 and 5), revision integer not null default 0,
 submitted_submission_id uuid references public.submissions(id), submitted_hash text,
 expires_at timestamptz not null default now()+interval '1 day', created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.conveyancing_cases (
 submission_id uuid primary key references public.submissions(id) on delete restrict,
 session_id uuid not null unique references public.conveyancing_sessions(id),
 send_status text not null default 'pending_send' check(send_status in ('pending_send','sent','send_error','needs_reconciliation')),
 send_phase text not null default 'queued' check(send_phase in ('queued','creating','created','starting','sent')),
 livesign_envelope_id uuid unique, envelope_status text,
 verification_status text not null default 'unverified' check(verification_status in ('unverified','verified','failed','needs_review')),
 aml_status text, aml_risk_rating text, last_synced_at timestamptz, error_code text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.conveyancing_people (
 id uuid primary key default gen_random_uuid(), submission_id uuid not null references public.conveyancing_cases(submission_id) on delete restrict,
 party_id text not null, party_index integer not null check(party_index between 0 and 5), livesign_customer_id uuid,
 status text not null default 'unverified' check(status in ('unverified','verified','failed','needs_review')),
 voi_outcome text, voi_review_status text, has_flagged_items boolean not null default false, updated_at timestamptz not null default now(),
 unique(submission_id,party_id), unique(submission_id,party_index)
);
create table public.conveyancing_jobs (
 id uuid primary key default gen_random_uuid(), submission_id uuid not null references public.conveyancing_cases(submission_id),
 event_key text not null unique, kind text not null check(kind in ('send','sync','email')), payload jsonb not null default '{}',
 state text not null default 'pending' check(state in ('pending','processing','done','failed','needs_reconciliation')),
 attempts integer not null default 0, run_after timestamptz not null default now(), lease_token uuid, lease_until timestamptz,
 error_code text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index conveyancing_jobs_due on public.conveyancing_jobs(run_after) where state in ('pending','processing');
create table public.conveyancing_events (
 id uuid primary key default gen_random_uuid(), submission_id uuid not null references public.conveyancing_cases(submission_id),
 event_key text not null unique, kind text not null, safe_metadata jsonb not null default '{}', created_at timestamptz not null default now()
);
do $$ declare t text; begin
 foreach t in array array['conveyancing_sessions','conveyancing_cases','conveyancing_people','conveyancing_jobs','conveyancing_events'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon,authenticated',t);
  execute format('grant all on public.%I to service_role',t);
 end loop;
 foreach t in array array['conveyancing_cases','conveyancing_people','conveyancing_jobs','conveyancing_events'] loop
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy scoped_conveyancing_read on public.%I for select to authenticated using (exists(select 1 from public.submissions s where s.id=submission_id and public.admin_can(''submissions.read'',s.branch_id)))',t);
 end loop;
end $$;

-- Register a dedicated renderer. Old definitions remain for historical records.
do $$ declare f uuid; v uuid; definition jsonb:='{"engine":"conveyancing-v1","title":"New Client Conveyancing Form","description":"Buying or selling a property. Complete one form for everyone involved.","fields":[]}'::jsonb; begin
 insert into public.forms(slug,title,status,directory_category)
 values('conveyancing-intake','New Client Conveyancing Form','draft','Conveyancing')
 on conflict(slug) do update set directory_category='Conveyancing' returning id into f;
 select current_version_id into v from public.forms where id=f;
 if v is null then
  insert into public.form_versions(form_id,version,state,schema_json,schema_hash)
  values(f,1,'published',definition,encode(sha256(convert_to(definition::text,'UTF8')),'hex')) returning id into v;
  update public.forms set current_version_id=v,status='published',revision=1 where id=f;
 end if;
 update public.forms set status='archived' where slug in ('i-am-purchaser','i-am-vendor');
end $$;

create function public.accept_conveyancing_submission(p_session uuid,p_token_hash text,p_hash text,p_reference text,p_summary jsonb,p_cipher bytea,p_meta jsonb,p_people jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare draft public.conveyancing_sessions; f uuid; branch uuid; accepted jsonb; person jsonb; idx integer:=0;
begin
 select * into draft from public.conveyancing_sessions where id=p_session and token_hash=p_token_hash and expires_at>now() for update;
 if not found then raise exception 'Session unavailable' using errcode='42501'; end if;
 if draft.submitted_submission_id is not null then
  if draft.submitted_hash<>p_hash then raise exception 'Conflicting retry' using errcode='23505'; end if;
  return (select jsonb_build_object('id',s.id,'reference',s.reference) from public.submissions s where s.id=draft.submitted_submission_id);
 end if;
 select id into f from public.forms where slug='conveyancing-intake' and status='published' and current_version_id=draft.form_version_id;
 select id into branch from public.branches where code='ADE' and active;
 if f is null or branch is null or jsonb_typeof(p_people)<>'array' or jsonb_array_length(p_people) not between 1 and 6 then raise exception 'Invalid intake context'; end if;
 accepted:=public.accept_workspace_submission(f,draft.form_version_id,branch,p_reference,p_summary,p_cipher,p_meta,p_session::text,p_hash,null);
 insert into public.conveyancing_cases(submission_id,session_id) values((accepted->>'id')::uuid,p_session);
 for person in select value from jsonb_array_elements(p_people) loop
  if length(person->>'id') not between 1 and 80 then raise exception 'Invalid person identifier'; end if;
  insert into public.conveyancing_people(submission_id,party_id,party_index) values((accepted->>'id')::uuid,person->>'id',idx);idx:=idx+1;
 end loop;
 insert into public.conveyancing_jobs(submission_id,event_key,kind) values((accepted->>'id')::uuid,'send:'||(accepted->>'id'),'send');
 insert into public.conveyancing_events(submission_id,event_key,kind) values((accepted->>'id')::uuid,'received:'||(accepted->>'id'),'form_received');
 update public.conveyancing_sessions set submitted_submission_id=(accepted->>'id')::uuid,submitted_hash=p_hash,answers_ciphertext=null,encryption_meta=null,updated_at=now() where id=p_session;
 return accepted;
end $$;

create function public.claim_conveyancing_jobs(p_limit integer default 1) returns setof public.conveyancing_jobs
language sql security definer set search_path='' as $$
 update public.conveyancing_jobs j set state='processing',attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '5 minutes',updated_at=now()
 where j.id in (select id from public.conveyancing_jobs where (state='pending' and run_after<=now()) or (state='processing' and lease_until<now()) order by run_after for update skip locked limit least(greatest(p_limit,1),3))
 returning j.*;
$$;
create function public.wake_conveyancing_sync(target uuid) returns void
language sql security definer set search_path='' as $$
 insert into public.conveyancing_jobs(submission_id,event_key,kind) select submission_id,'sync:'||submission_id,'sync' from public.conveyancing_cases where submission_id=target and livesign_envelope_id is not null
 on conflict(event_key) do update set state=case when conveyancing_jobs.state='processing' then 'processing' else 'pending' end,run_after=now(),updated_at=now();
$$;
-- Critical fields are implemented by the dedicated workflow, not the basic editor.
create function public.protect_conveyancing_definition() returns trigger language plpgsql set search_path='' as $$
begin
 if exists(select 1 from public.forms where id=new.form_id and slug='conveyancing-intake') and new.schema_json->>'engine' is distinct from 'conveyancing-v1' then raise exception 'The conveyancing workflow is protected' using errcode='42501'; end if;
 return new;
end $$;
create trigger protect_conveyancing_definition before insert or update on public.form_versions for each row execute function public.protect_conveyancing_definition();
-- No new corrections: status and private notes remain available. Historical
-- corrections are retained and still readable under existing branch permissions.
create or replace function public.admin_review_submission(target uuid,expected_revision integer,new_status text,note text,correction bytea default null,correction_meta jsonb default null) returns integer
language plpgsql security definer set search_path='' as $$
declare s public.submissions; v integer; begin
 if correction is not null or correction_meta is not null then raise exception 'Submitted answers are read only' using errcode='42501'; end if;
 select * into s from public.submissions where id=target for update;
 if not found or not public.admin_can('submissions.review',s.branch_id) then raise exception 'Access denied' using errcode='42501'; end if;
 if s.revision<>expected_revision then raise exception 'Revision conflict' using errcode='PT409'; end if;
 if new_status not in ('received','under_review','action_required','processed','archived') or length(note)>2000 then raise exception 'Invalid review'; end if;
 v:=s.revision+1;
 insert into public.submission_reviews(submission_id,author_id,status_from,status_to,note_text) values(target,auth.uid(),s.status,new_status,note);
 update public.submissions set status=new_status,revision=v,reviewed_by=auth.uid(),updated_at=now() where id=target;
 insert into public.audit_events(actor_id,action,entity_type,entity_id,branch_id,safe_metadata) values(auth.uid(),'submission.reviewed','submission',target,s.branch_id,jsonb_build_object('revision',v,'status',new_status));
 return v;
end $$;
delete from public.role_permissions where permission_code='submissions.correct';
delete from public.user_permissions where permission_code='submissions.correct';
delete from public.permissions where code='submissions.correct';
do $$ declare f record; begin
 for f in select p.oid::regprocedure signature,p.proname name from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('accept_conveyancing_submission','claim_conveyancing_jobs','wake_conveyancing_sync','protect_conveyancing_definition') loop
  execute format('revoke all on function %s from public,anon,authenticated',f.signature);
  execute format('grant execute on function %s to service_role',f.signature);
 end loop;
end $$;

-- Approved retirement must also hold through direct authenticated form RPCs.
create function public.protect_retired_conveyancing_forms() returns trigger language plpgsql set search_path='' as $$
begin
 if old.slug in ('i-am-purchaser','i-am-vendor') and new.status='published' then raise exception 'This form is retired' using errcode='42501'; end if;
 return new;
end $$;
create trigger protect_retired_conveyancing_forms before update on public.forms for each row execute function public.protect_retired_conveyancing_forms();
revoke all on function public.protect_retired_conveyancing_forms() from public,anon,authenticated;
grant execute on function public.protect_retired_conveyancing_forms() to service_role;
$raikan_history_20261118000001$]);

-- BEGIN MIGRATION 20261119000000_curated_public_forms.sql
-- Approved public menu: six Individual, two Company, two Trust,
-- one combined Conveyancing intake and Appointment booking.
-- Archive registrations only: retain definitions, submissions and their history.
update public.forms set status='archived',updated_at=now()
where slug in (
 'i-am-purchaser','i-am-vendor','residential-property','form-for-vendor-sales',
 'buyer-form','quote-calculator','tax-declaration-form','shiva-family-trust',
 'shree-ashapuri-unit-trust','paarthav-family-trust','digital-signature',
 'contact-us','support'
) and status<>'archived';

drop trigger protect_retired_conveyancing_forms on public.forms;
drop function public.protect_retired_conveyancing_forms();

create function public.protect_retired_public_forms() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.status='published' and new.slug in (
  'i-am-purchaser','i-am-vendor','residential-property','form-for-vendor-sales',
  'buyer-form','quote-calculator','tax-declaration-form','shiva-family-trust',
  'shree-ashapuri-unit-trust','paarthav-family-trust','digital-signature',
  'contact-us','support'
 ) then raise exception 'This form is retired; earlier submissions remain available' using errcode='42501'; end if;
 return new;
end $$;
create trigger protect_retired_public_forms before insert or update on public.forms
for each row execute function public.protect_retired_public_forms();
revoke all on function public.protect_retired_public_forms() from public,anon,authenticated;
grant execute on function public.protect_retired_public_forms() to service_role;
-- END MIGRATION 20261119000000_curated_public_forms.sql
INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES ('20261119000000','curated_public_forms',ARRAY[$raikan_history_20261119000000$-- Approved public menu: six Individual, two Company, two Trust,
-- one combined Conveyancing intake and Appointment booking.
-- Archive registrations only: retain definitions, submissions and their history.
update public.forms set status='archived',updated_at=now()
where slug in (
 'i-am-purchaser','i-am-vendor','residential-property','form-for-vendor-sales',
 'buyer-form','quote-calculator','tax-declaration-form','shiva-family-trust',
 'shree-ashapuri-unit-trust','paarthav-family-trust','digital-signature',
 'contact-us','support'
) and status<>'archived';

drop trigger protect_retired_conveyancing_forms on public.forms;
drop function public.protect_retired_conveyancing_forms();

create function public.protect_retired_public_forms() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.status='published' and new.slug in (
  'i-am-purchaser','i-am-vendor','residential-property','form-for-vendor-sales',
  'buyer-form','quote-calculator','tax-declaration-form','shiva-family-trust',
  'shree-ashapuri-unit-trust','paarthav-family-trust','digital-signature',
  'contact-us','support'
 ) then raise exception 'This form is retired; earlier submissions remain available' using errcode='42501'; end if;
 return new;
end $$;
create trigger protect_retired_public_forms before insert or update on public.forms
for each row execute function public.protect_retired_public_forms();
revoke all on function public.protect_retired_public_forms() from public,anon,authenticated;
grant execute on function public.protect_retired_public_forms() to service_role;
$raikan_history_20261119000000$]);

-- BEGIN MIGRATION 20261119000001_delete_unused_forms.sql
-- Delete the explicitly removed form definitions. Never silently erase submissions on a hosted project.
do $$ begin
 if exists(select 1 from public.submissions s join public.forms f on f.id=s.form_id where f.slug in ('i-am-purchaser','i-am-vendor','residential-property','form-for-vendor-sales','buyer-form','quote-calculator','tax-declaration-form','shiva-family-trust','shree-ashapuri-unit-trust','paarthav-family-trust','digital-signature','contact-us','support')) then
  raise exception 'Removed forms still have submissions. Clean up only approved test data before applying this migration.';
 end if;
end $$;
alter table public.form_versions disable trigger immutable_published_form;
delete from public.forms where slug in ('i-am-purchaser','i-am-vendor','residential-property','form-for-vendor-sales','buyer-form','quote-calculator','tax-declaration-form','shiva-family-trust','shree-ashapuri-unit-trust','paarthav-family-trust','digital-signature','contact-us','support');
alter table public.form_versions enable trigger immutable_published_form;
-- END MIGRATION 20261119000001_delete_unused_forms.sql
INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES ('20261119000001','delete_unused_forms',ARRAY[$raikan_history_20261119000001$-- Delete the explicitly removed form definitions. Never silently erase submissions on a hosted project.
do $$ begin
 if exists(select 1 from public.submissions s join public.forms f on f.id=s.form_id where f.slug in ('i-am-purchaser','i-am-vendor','residential-property','form-for-vendor-sales','buyer-form','quote-calculator','tax-declaration-form','shiva-family-trust','shree-ashapuri-unit-trust','paarthav-family-trust','digital-signature','contact-us','support')) then
  raise exception 'Removed forms still have submissions. Clean up only approved test data before applying this migration.';
 end if;
end $$;
alter table public.form_versions disable trigger immutable_published_form;
delete from public.forms where slug in ('i-am-purchaser','i-am-vendor','residential-property','form-for-vendor-sales','buyer-form','quote-calculator','tax-declaration-form','shiva-family-trust','shree-ashapuri-unit-trust','paarthav-family-trust','digital-signature','contact-us','support');
alter table public.form_versions enable trigger immutable_published_form;
$raikan_history_20261119000001$]);

-- BEGIN MIGRATION 20261130000000_client_content_updates.sql
-- Client-approved office and team changes. Preserve branch IDs and immutable
-- historical revisions; publish corrected copies rather than rewriting history.
update public.branches set active=false,address='{}'::jsonb,public_contacts='{}'::jsonb,updated_at=now() where code='PER';

create function private.patch_client_content(document jsonb,content_path text) returns jsonb
language plpgsql set search_path='' as $$
declare members text;
begin
 if document is null or jsonb_typeof(document)<>'object' then return document; end if;
 if content_path='/contact-us' then document:=document-'perthAddress'-'perthPhone'; end if;
 if content_path='/team' and jsonb_typeof(document->'members')='string' then
  select string_agg(case trim(split_part(line,'|',1))
   when 'Kashvi Gurnani' then 'Kashvi Gurnani | Client support'
   when 'Prachi Naik' then 'Prachi Naik | Bookkeeper'
   else line end,E'\n' order by position) into members
  from regexp_split_to_table(document->>'members',E'\n') with ordinality as entry(line,position)
  where trim(split_part(line,'|',1)) not in ('Khushbu Gangwani','Varsha Nayak');
  document:=jsonb_set(document,'{members}',to_jsonb(coalesce(members,'')));
 end if;
 if jsonb_typeof(document->'body')='string' then
  document:=jsonb_set(document,'{body}',to_jsonb(replace(replace(document->>'body','Adelaide, Brisbane, or Perth offices','Adelaide or Brisbane offices'),'Adelaide, Brisbane, and Perth','Adelaide and Brisbane')));
 end if;
 return document;
end $$;

do $$ declare item record; current_blocks jsonb; current_seo jsonb; corrected jsonb; corrected_draft jsonb; published_id uuid; next_revision integer;
begin
 for item in select * from public.content_items where path in ('/team','/contact-us') or path like '/blog/%' for update loop
  current_blocks:=null;current_seo:='{}'::jsonb;published_id:=item.published_revision_id;
  if published_id is not null then select blocks,seo into current_blocks,current_seo from public.content_revisions where id=published_id; end if;
  corrected:=private.patch_client_content(current_blocks,item.path);
  corrected_draft:=private.patch_client_content(item.draft_blocks,item.path);
  if corrected is distinct from current_blocks or corrected_draft is distinct from item.draft_blocks then
   next_revision:=item.revision+1;
   if corrected is distinct from current_blocks and corrected is not null then
    insert into public.content_revisions(content_id,revision,blocks,seo) values(item.id,next_revision,corrected,coalesce(current_seo,'{}'::jsonb)) returning id into published_id;
   end if;
   update public.content_items set published_revision_id=published_id,draft_blocks=corrected_draft,revision=next_revision,updated_at=now() where id=item.id;
  end if;
 end loop;
end $$;
drop function private.patch_client_content(jsonb,text);
-- END MIGRATION 20261130000000_client_content_updates.sql
INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES ('20261130000000','client_content_updates',ARRAY[$raikan_history_20261130000000$-- Client-approved office and team changes. Preserve branch IDs and immutable
-- historical revisions; publish corrected copies rather than rewriting history.
begin;
update public.branches set active=false,address='{}'::jsonb,public_contacts='{}'::jsonb,updated_at=now() where code='PER';

create function private.patch_client_content(document jsonb,content_path text) returns jsonb
language plpgsql set search_path='' as $$
declare members text;
begin
 if document is null or jsonb_typeof(document)<>'object' then return document; end if;
 if content_path='/contact-us' then document:=document-'perthAddress'-'perthPhone'; end if;
 if content_path='/team' and jsonb_typeof(document->'members')='string' then
  select string_agg(case trim(split_part(line,'|',1))
   when 'Kashvi Gurnani' then 'Kashvi Gurnani | Client support'
   when 'Prachi Naik' then 'Prachi Naik | Bookkeeper'
   else line end,E'\n' order by position) into members
  from regexp_split_to_table(document->>'members',E'\n') with ordinality as entry(line,position)
  where trim(split_part(line,'|',1)) not in ('Khushbu Gangwani','Varsha Nayak');
  document:=jsonb_set(document,'{members}',to_jsonb(coalesce(members,'')));
 end if;
 if jsonb_typeof(document->'body')='string' then
  document:=jsonb_set(document,'{body}',to_jsonb(replace(replace(document->>'body','Adelaide, Brisbane, or Perth offices','Adelaide or Brisbane offices'),'Adelaide, Brisbane, and Perth','Adelaide and Brisbane')));
 end if;
 return document;
end $$;

do $$ declare item record; current_blocks jsonb; current_seo jsonb; corrected jsonb; corrected_draft jsonb; published_id uuid; next_revision integer;
begin
 for item in select * from public.content_items where path in ('/team','/contact-us') or path like '/blog/%' for update loop
  current_blocks:=null;current_seo:='{}'::jsonb;published_id:=item.published_revision_id;
  if published_id is not null then select blocks,seo into current_blocks,current_seo from public.content_revisions where id=published_id; end if;
  corrected:=private.patch_client_content(current_blocks,item.path);
  corrected_draft:=private.patch_client_content(item.draft_blocks,item.path);
  if corrected is distinct from current_blocks or corrected_draft is distinct from item.draft_blocks then
   next_revision:=item.revision+1;
   if corrected is distinct from current_blocks and corrected is not null then
    insert into public.content_revisions(content_id,revision,blocks,seo) values(item.id,next_revision,corrected,coalesce(current_seo,'{}'::jsonb)) returning id into published_id;
   end if;
   update public.content_items set published_revision_id=published_id,draft_blocks=corrected_draft,revision=next_revision,updated_at=now() where id=item.id;
  end if;
 end loop;
end $$;
drop function private.patch_client_content(jsonb,text);
commit;
$raikan_history_20261130000000$]);

-- BEGIN MIGRATION 20261202000000_remove_two_personal_forms.sql
-- Client-approved retirement of two Personal tax forms. Never erase submitted answers.
set local lock_timeout = '10s';
lock table public.forms in share row exclusive mode;
lock table public.form_versions in share row exclusive mode;
do $$ begin
 if exists(select 1 from public.submissions s join public.forms f on f.id=s.form_id
  where f.slug in ('new-client-questionnaire-form','rideshare-taxi-gst')) then
  raise exception 'These forms have submissions. Review record retention before deleting their definitions.';
 end if;
end $$;
alter table public.form_versions disable trigger immutable_published_form;
delete from public.forms where slug in ('new-client-questionnaire-form','rideshare-taxi-gst');
alter table public.form_versions enable trigger immutable_published_form;

create or replace function public.protect_retired_public_forms() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.status='published' and new.slug in (
  'i-am-purchaser',
  'i-am-vendor',
  'residential-property',
  'form-for-vendor-sales',
  'buyer-form',
  'quote-calculator',
  'tax-declaration-form',
  'shiva-family-trust',
  'shree-ashapuri-unit-trust',
  'paarthav-family-trust',
  'digital-signature',
  'contact-us',
  'support',
  'new-client-questionnaire-form',
  'rideshare-taxi-gst'
 ) then raise exception 'This form is retired; earlier submissions remain available' using errcode='42501'; end if;
 return new;
end $$;
revoke all on function public.protect_retired_public_forms() from public,anon,authenticated;
grant execute on function public.protect_retired_public_forms() to service_role;
notify pgrst, 'reload schema';
-- END MIGRATION 20261202000000_remove_two_personal_forms.sql
INSERT INTO supabase_migrations.schema_migrations (version, name, statements) VALUES ('20261202000000', 'remove_two_personal_forms', ARRAY[$raikan_history_20261202000000$
-- Client-approved retirement of two Personal tax forms. Never erase submitted answers.
begin;
set local lock_timeout = '10s';
lock table public.forms in share row exclusive mode;
lock table public.form_versions in share row exclusive mode;
do $$ begin
 if exists(select 1 from public.submissions s join public.forms f on f.id=s.form_id
  where f.slug in ('new-client-questionnaire-form','rideshare-taxi-gst')) then
  raise exception 'These forms have submissions. Review record retention before deleting their definitions.';
 end if;
end $$;
alter table public.form_versions disable trigger immutable_published_form;
delete from public.forms where slug in ('new-client-questionnaire-form','rideshare-taxi-gst');
alter table public.form_versions enable trigger immutable_published_form;

create or replace function public.protect_retired_public_forms() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.status='published' and new.slug in (
  'i-am-purchaser',
  'i-am-vendor',
  'residential-property',
  'form-for-vendor-sales',
  'buyer-form',
  'quote-calculator',
  'tax-declaration-form',
  'shiva-family-trust',
  'shree-ashapuri-unit-trust',
  'paarthav-family-trust',
  'digital-signature',
  'contact-us',
  'support',
  'new-client-questionnaire-form',
  'rideshare-taxi-gst'
 ) then raise exception 'This form is retired; earlier submissions remain available' using errcode='42501'; end if;
 return new;
end $$;
revoke all on function public.protect_retired_public_forms() from public,anon,authenticated;
grant execute on function public.protect_retired_public_forms() to service_role;
notify pgrst, 'reload schema';
commit;
$raikan_history_20261202000000$]);

-- Schema changes and their history are committed together.
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT 'Raikan schema setup complete; content seed and owner login are next.' AS result,
 (SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE') AS application_tables,
 (SELECT count(*) FROM supabase_migrations.schema_migrations) AS recorded_migrations;
