-- ============================================================================
-- ClinicFlow - Migration 001: Initial Schema
-- PostgreSQL 15+
-- ============================================================================

BEGIN;

-- Extensions required for UUID generation, trigram search, and exclusion constraints
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ----------------------------------------------------------------------------
-- ENUM types
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('admin', 'staff');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'appointment_status') THEN
    CREATE TYPE appointment_status AS ENUM ('pending', 'confirmed', 'cancelled');
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- Helper functions
-- ----------------------------------------------------------------------------

-- Automatic updated_at timestamp trigger function
CREATE OR REPLACE FUNCTION clinicflow_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

-- Immutable 30-minute half-open range [ts, ts + 30 min) in UTC.
-- Two intervals [t1, t1 + 30m) and [t2, t2 + 30m) overlap iff |t1 - t2| < 30 minutes.
CREATE OR REPLACE FUNCTION clinicflow_confirmed_window(ts TIMESTAMPTZ)
RETURNS tstzrange
LANGUAGE sql
IMMUTABLE
STRICT
AS $$
  SELECT tstzrange(
    ts,
    ((ts AT TIME ZONE 'UTC') + INTERVAL '30 minutes') AT TIME ZONE 'UTC',
    '[)'
  );
$$;

-- ----------------------------------------------------------------------------
-- Table: users
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name     VARCHAR(150) NOT NULL,
  email         VARCHAR(255) NOT NULL,
  password_hash TEXT NOT NULL,
  role          user_role NOT NULL DEFAULT 'staff',
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at    TIMESTAMPTZ NULL,

  CONSTRAINT chk_users_full_name_non_empty CHECK (length(btrim(full_name)) >= 2),
  CONSTRAINT chk_users_email_format CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_active
  ON users (LOWER(email))
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION clinicflow_set_updated_at();

-- ----------------------------------------------------------------------------
-- Table: patients
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS patients (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name   VARCHAR(150) NOT NULL,
  cin         VARCHAR(30) NOT NULL,
  phone       VARCHAR(30) NOT NULL,
  birth_date  DATE NOT NULL,
  address     TEXT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at  TIMESTAMPTZ NULL,

  CONSTRAINT chk_patients_full_name_non_empty CHECK (length(btrim(full_name)) >= 2),
  CONSTRAINT chk_patients_cin_non_empty CHECK (length(btrim(cin)) >= 3),
  CONSTRAINT chk_patients_phone_non_empty CHECK (length(btrim(phone)) >= 6),
  CONSTRAINT chk_patients_birth_date_valid CHECK (
    birth_date <= CURRENT_DATE AND birth_date >= DATE '1900-01-01'
  )
);

-- Unique CIN across all active (non-soft-deleted) patients, case-insensitive
CREATE UNIQUE INDEX IF NOT EXISTS uq_patients_cin_active
  ON patients (UPPER(cin))
  WHERE deleted_at IS NULL;

-- Fast ILIKE '%term%' search indexes on full_name and cin
CREATE INDEX IF NOT EXISTS idx_patients_full_name_trgm
  ON patients USING GIN (full_name gin_trgm_ops)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_patients_cin_trgm
  ON patients USING GIN (cin gin_trgm_ops)
  WHERE deleted_at IS NULL;

-- Fast ordered pagination index
CREATE INDEX IF NOT EXISTS idx_patients_created_at_active
  ON patients (created_at DESC)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_patients_updated_at ON patients;
CREATE TRIGGER trg_patients_updated_at
  BEFORE UPDATE ON patients
  FOR EACH ROW
  EXECUTE FUNCTION clinicflow_set_updated_at();

-- ----------------------------------------------------------------------------
-- Table: appointments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS appointments (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id       UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
  appointment_date TIMESTAMPTZ NOT NULL,
  status           appointment_status NOT NULL DEFAULT 'pending',
  reason           VARCHAR(255) NOT NULL,
  notes            TEXT NULL,
  created_by       UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at       TIMESTAMPTZ NULL,

  CONSTRAINT chk_appointments_reason_non_empty CHECK (length(btrim(reason)) >= 2),

  -- Mandatory business rule enforced at DB level:
  -- A patient cannot have 2 confirmed appointments within a 30-minute window.
  CONSTRAINT uq_no_confirmed_overlap_30min
    EXCLUDE USING gist (
      patient_id WITH =,
      clinicflow_confirmed_window(appointment_date) WITH &&
    )
    WHERE (status = 'confirmed' AND deleted_at IS NULL)
);

CREATE INDEX IF NOT EXISTS idx_appointments_date_status
  ON appointments (appointment_date, status)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_appointments_patient_date
  ON appointments (patient_id, appointment_date DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_appointments_status_active
  ON appointments (status)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_appointments_created_by
  ON appointments (created_by);

DROP TRIGGER IF EXISTS trg_appointments_updated_at ON appointments;
CREATE TRIGGER trg_appointments_updated_at
  BEFORE UPDATE ON appointments
  FOR EACH ROW
  EXECUTE FUNCTION clinicflow_set_updated_at();

-- ----------------------------------------------------------------------------
-- Table: audit_logs (Bonus Conception)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  action      VARCHAR(80) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id   UUID NULL,
  old_values  JSONB NULL,
  new_values  JSONB NULL,
  ip_address  VARCHAR(64) NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity
  ON audit_logs (entity_type, entity_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id
  ON audit_logs (user_id);

-- ----------------------------------------------------------------------------
-- Migration tracking table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS schema_migrations (
  version    VARCHAR(100) PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO schema_migrations (version)
VALUES ('001_initial_schema.sql')
ON CONFLICT (version) DO NOTHING;

COMMIT;

