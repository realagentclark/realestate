CREATE SCHEMA IF NOT EXISTS private_crm;
REVOKE ALL ON SCHEMA private_crm FROM PUBLIC;
CREATE TABLE IF NOT EXISTS private_crm.cl_leads(
 id uuid PRIMARY KEY, created timestamptz NOT NULL DEFAULT now(),
 data jsonb NOT NULL, stage text NOT NULL DEFAULT 'new', follow date,
 log jsonb NOT NULL DEFAULT '[]', alerts text NOT NULL DEFAULT 'none',
 mail text NOT NULL DEFAULT 'pending', rev int NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS private_crm.cl_sessions(token text PRIMARY KEY, expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS private_crm.cl_limits(key text PRIMARY KEY, hits int NOT NULL, expires timestamptz NOT NULL);
REVOKE ALL ON private_crm.cl_leads,private_crm.cl_sessions,private_crm.cl_limits FROM PUBLIC;
ALTER TABLE private_crm.cl_leads ADD COLUMN IF NOT EXISTS notion_id text;
ALTER TABLE private_crm.cl_leads ADD COLUMN IF NOT EXISTS notion_attempt timestamptz;
