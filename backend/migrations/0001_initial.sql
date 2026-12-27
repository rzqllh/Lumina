-- Lumina fresh D1 database. Existing Supabase schema and data remain untouched.
PRAGMA foreign_keys = ON;
CREATE TABLE users (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
  google_sub TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  name TEXT,
  avatar_url TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;
CREATE TABLE auth_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;
CREATE INDEX idx_auth_sessions_user ON auth_sessions(user_id);
CREATE INDEX idx_auth_sessions_expiry ON auth_sessions(expires_at);
CREATE TABLE auth_oauth_states (
  state_hash TEXT PRIMARY KEY,
  code_verifier TEXT NOT NULL,
  nonce TEXT NOT NULL,
  return_to TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;
CREATE INDEX idx_auth_oauth_states_expiry ON auth_oauth_states(expires_at);


CREATE TABLE workspaces (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    name TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE workspace_members (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin', 'member')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    UNIQUE (workspace_id, user_id)
) STRICT;

CREATE TABLE clients (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL,
    client_type TEXT NOT NULL DEFAULT 'individual' CHECK (client_type IN ('individual', 'couple', 'organization', 'custom')),
    custom_type_label TEXT,
    email TEXT,
    phone TEXT,
    notes TEXT,
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0,1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE client_contacts (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    role_label TEXT,
    phone TEXT,
    email TEXT,
    notes TEXT,
    is_primary INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0,1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE services (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    default_unit_price INTEGER NOT NULL DEFAULT 0 CHECK (default_unit_price IS NULL OR default_unit_price BETWEEN -9007199254740991 AND 9007199254740991),
    description TEXT,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE packages (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE package_items (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    package_id TEXT NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
    service_id TEXT REFERENCES services(id) ON DELETE SET NULL,
    label TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_price INTEGER NOT NULL DEFAULT 0 CHECK (unit_price IS NULL OR unit_price BETWEEN -9007199254740991 AND 9007199254740991),
    description TEXT,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE projects (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
    title TEXT NOT NULL,
    project_number TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'closed', 'force_closed', 'archived')),
    currency TEXT NOT NULL DEFAULT 'IDR',
    client_approved_at TEXT,
    closed_at TEXT,
    force_closed_at TEXT,
    force_close_reason TEXT,
    reopened_at TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE project_contacts (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    client_contact_id TEXT NOT NULL REFERENCES client_contacts(id) ON DELETE CASCADE,
    role_label TEXT,
    is_primary INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0,1)),
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    UNIQUE (project_id, client_contact_id)
) STRICT;

CREATE TABLE project_services (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    description TEXT,
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_price INTEGER NOT NULL DEFAULT 0 CHECK (unit_price IS NULL OR unit_price BETWEEN -9007199254740991 AND 9007199254740991),
    subtotal INTEGER NOT NULL DEFAULT 0 CHECK (subtotal IS NULL OR subtotal BETWEEN -9007199254740991 AND 9007199254740991),
    adjustment_label TEXT,
    adjustment_amount INTEGER NOT NULL DEFAULT 0 CHECK (adjustment_amount IS NULL OR adjustment_amount BETWEEN -9007199254740991 AND 9007199254740991),
    source_package_id TEXT REFERENCES packages(id) ON DELETE SET NULL,
    source_service_id TEXT REFERENCES services(id) ON DELETE SET NULL,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE sessions (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    type TEXT NOT NULL DEFAULT 'shoot' CHECK (type IN ('shoot', 'meeting', 'pre_production', 'event_day', 'custom')),
    custom_type_label TEXT,
    title TEXT NOT NULL,
    date TEXT NOT NULL CHECK (date IS NULL OR (date(date) IS NOT NULL AND date(date) = date)),
    start_time TEXT CHECK (start_time IS NULL OR time(start_time) IS NOT NULL),
    end_time TEXT CHECK (end_time IS NULL OR time(end_time) IS NOT NULL),
    location TEXT,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
    google_calendar_event_id TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE workflow_templates (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE workflow_template_stages (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workflow_template_id TEXT NOT NULL REFERENCES workflow_templates(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE project_workflow_stages (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'active', 'completed', 'skipped')),
    source_template_id TEXT REFERENCES workflow_templates(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE tasks (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    stage_id TEXT REFERENCES project_workflow_stages(id) ON DELETE SET NULL,
    deliverable_id TEXT REFERENCES deliverables(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    due_date TEXT CHECK (due_date IS NULL OR (date(due_date) IS NOT NULL AND date(due_date) = due_date)),
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE brief_templates (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE brief_template_sections (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    brief_template_id TEXT NOT NULL REFERENCES brief_templates(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    instruction_text TEXT,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE brief_template_fields (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    section_id TEXT NOT NULL REFERENCES brief_template_sections(id) ON DELETE CASCADE,
    field_type TEXT NOT NULL,
    label TEXT NOT NULL,
    helper_text TEXT,
    is_required INTEGER NOT NULL DEFAULT 0 CHECK (is_required IN (0,1)),
    visibility TEXT NOT NULL DEFAULT 'client_can_fill' CHECK (visibility IN ('internal_only', 'client_can_view', 'client_can_fill', 'client_must_fill')),
    default_value TEXT CHECK (default_value IS NULL OR json_valid(default_value)),
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE briefs (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL UNIQUE REFERENCES projects(id) ON DELETE CASCADE,
    source_template_id TEXT REFERENCES brief_templates(id) ON DELETE SET NULL,
    title TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE brief_sections (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    brief_id TEXT NOT NULL REFERENCES briefs(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    instruction_text TEXT,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE brief_fields (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    section_id TEXT NOT NULL REFERENCES brief_sections(id) ON DELETE CASCADE,
    field_type TEXT NOT NULL,
    label TEXT NOT NULL,
    helper_text TEXT,
    is_required INTEGER NOT NULL DEFAULT 0 CHECK (is_required IN (0,1)),
    visibility TEXT NOT NULL DEFAULT 'client_can_fill' CHECK (visibility IN ('internal_only', 'client_can_view', 'client_can_fill', 'client_must_fill')),
    value TEXT CHECK (value IS NULL OR json_valid(value)),
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE brief_submissions (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    brief_id TEXT NOT NULL REFERENCES briefs(id) ON DELETE CASCADE,
    submitted_values TEXT NOT NULL CHECK (submitted_values IS NULL OR json_valid(submitted_values)),
    submitted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'reviewed')),
    reviewed_at TEXT
) STRICT;

CREATE TABLE brief_submission_reviews (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    submission_id TEXT NOT NULL REFERENCES brief_submissions(id) ON DELETE CASCADE,
    field_id TEXT NOT NULL REFERENCES brief_fields(id) ON DELETE CASCADE,
    decision TEXT NOT NULL CHECK (decision IN ('accepted', 'rejected')),
    decided_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    UNIQUE (submission_id, field_id)
) STRICT;

CREATE TABLE deliverables (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    quantity INTEGER,
    type_label TEXT,
    deadline TEXT CHECK (deadline IS NULL OR (date(deadline) IS NOT NULL AND date(deadline) = deadline)),
    status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'delivered', 'awaiting_review', 'approved', 'revision_requested')),
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE revisions (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    deliverable_id TEXT NOT NULL REFERENCES deliverables(id) ON DELETE CASCADE,
    revision_number INTEGER NOT NULL CHECK (revision_number > 0),
    requested_date TEXT NOT NULL CHECK (requested_date IS NULL OR (date(requested_date) IS NOT NULL AND date(requested_date) = requested_date)),
    due_date TEXT CHECK (due_date IS NULL OR (date(due_date) IS NOT NULL AND date(due_date) = due_date)),
    feedback TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'in_progress', 'delivered', 'awaiting_review', 'approved', 'changes_requested')),
    delivered_date TEXT CHECK (delivered_date IS NULL OR (date(delivered_date) IS NOT NULL AND date(delivered_date) = delivered_date)),
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    UNIQUE (deliverable_id, revision_number)
) STRICT;

CREATE TABLE payments (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    type TEXT NOT NULL DEFAULT 'installment' CHECK (type IN ('dp', 'installment', 'final', 'other')),
    label TEXT,
    amount INTEGER NOT NULL CHECK (amount > 0) CHECK (amount IS NULL OR amount BETWEEN -9007199254740991 AND 9007199254740991),
    due_date TEXT NOT NULL CHECK (due_date IS NULL OR (date(due_date) IS NOT NULL AND date(due_date) = due_date)),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid')),
    paid_date TEXT CHECK (paid_date IS NULL OR (date(paid_date) IS NOT NULL AND date(paid_date) = paid_date)),
    payment_method TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE expenses (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    amount INTEGER NOT NULL CHECK (amount >= 0) CHECK (amount IS NULL OR amount BETWEEN -9007199254740991 AND 9007199254740991),
    date TEXT NOT NULL CHECK (date IS NULL OR (date(date) IS NOT NULL AND date(date) = date)),
    category TEXT,
    receipt_file_id TEXT REFERENCES file_references(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE collaborators (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    specialty TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE collaborator_engagements (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    collaborator_id TEXT NOT NULL REFERENCES collaborators(id) ON DELETE RESTRICT,
    role_label TEXT NOT NULL,
    agreed_fee INTEGER NOT NULL DEFAULT 0 CHECK (agreed_fee >= 0) CHECK (agreed_fee IS NULL OR agreed_fee BETWEEN -9007199254740991 AND 9007199254740991),
    payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'partial', 'paid')),
    paid_amount INTEGER NOT NULL DEFAULT 0 CHECK (paid_amount >= 0) CHECK (paid_amount IS NULL OR paid_amount BETWEEN -9007199254740991 AND 9007199254740991),
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE file_references (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    deliverable_id TEXT REFERENCES deliverables(id) ON DELETE SET NULL,
    revision_id TEXT REFERENCES revisions(id) ON DELETE SET NULL,
    provider TEXT NOT NULL CHECK (provider IN ('app_storage', 'google_drive', 'external_url')),
    display_name TEXT NOT NULL,
    url_or_path TEXT NOT NULL,
    mime_type TEXT,
    size_bytes INTEGER CHECK (size_bytes IS NULL OR size_bytes BETWEEN -9007199254740991 AND 9007199254740991),
    is_client_visible INTEGER NOT NULL DEFAULT 0 CHECK (is_client_visible IN (0,1)),
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE public_share_links (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    purpose TEXT NOT NULL DEFAULT 'status_page' CHECK (purpose IN ('status_page', 'brief_intake')),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
    visible_sections TEXT CHECK (visible_sections IS NULL OR json_valid(visible_sections)),
    expires_at TEXT,
    revoked_at TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE audit_logs (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT,
    payload TEXT CHECK (payload IS NULL OR json_valid(payload)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE TABLE oauth_credentials (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab',(random() & 3)+1,1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6)))),
    workspace_id TEXT NOT NULL UNIQUE REFERENCES workspaces(id) ON DELETE CASCADE,
    provider TEXT NOT NULL DEFAULT 'google' CHECK (provider = 'google'),
    encrypted_refresh_token TEXT NOT NULL,
    access_token TEXT,
    access_token_expires_at TEXT,
    google_calendar_id TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
) STRICT;

CREATE INDEX idx_workspace_members_user ON workspace_members(user_id);
CREATE INDEX idx_workspace_members_workspace ON workspace_members(workspace_id);
CREATE INDEX idx_clients_workspace ON clients(workspace_id);
CREATE INDEX idx_client_contacts_client ON client_contacts(client_id);
CREATE INDEX idx_services_workspace ON services(workspace_id);
CREATE INDEX idx_packages_workspace ON packages(workspace_id);
CREATE INDEX idx_package_items_package ON package_items(package_id);
CREATE INDEX idx_projects_workspace_status ON projects(workspace_id, status);
CREATE INDEX idx_project_services_project ON project_services(project_id);
CREATE INDEX idx_sessions_workspace_date ON sessions(workspace_id, date);
CREATE INDEX idx_project_workflow_stages_project ON project_workflow_stages(project_id);
CREATE INDEX idx_tasks_workspace_status_due ON tasks(workspace_id, status, due_date);
CREATE INDEX idx_briefs_project ON briefs(project_id);
CREATE INDEX idx_brief_sections_brief ON brief_sections(brief_id);
CREATE INDEX idx_brief_fields_section ON brief_fields(section_id);
CREATE INDEX idx_brief_submissions_brief ON brief_submissions(brief_id);
CREATE INDEX idx_brief_submission_reviews_submission ON brief_submission_reviews(submission_id);
CREATE INDEX idx_deliverables_project ON deliverables(project_id);
CREATE INDEX idx_deliverables_workspace_status ON deliverables(workspace_id, status, deadline);
CREATE INDEX idx_revisions_deliverable ON revisions(deliverable_id);
CREATE INDEX idx_payments_project ON payments(project_id);
CREATE INDEX idx_payments_workspace_status_due ON payments(workspace_id, status, due_date);
CREATE INDEX idx_expenses_project ON expenses(project_id);
CREATE INDEX idx_collaborators_workspace ON collaborators(workspace_id);
CREATE INDEX idx_collaborator_engagements_project ON collaborator_engagements(project_id);
CREATE UNIQUE INDEX idx_public_share_links_active_purpose
ON public_share_links (project_id, purpose)
WHERE is_active = 1;
CREATE INDEX idx_file_references_project ON file_references(project_id);
CREATE INDEX idx_public_share_links_token_hash ON public_share_links(token_hash) WHERE is_active = 1;
CREATE INDEX idx_audit_logs_workspace_event ON audit_logs(workspace_id, event_type);
CREATE INDEX IF NOT EXISTS idx_client_contacts_workspace_client
ON client_contacts(workspace_id, client_id);
CREATE INDEX IF NOT EXISTS idx_project_services_project_position
  ON project_services(project_id, position);
CREATE INDEX IF NOT EXISTS idx_sessions_project_date_time ON sessions(project_id, date ASC, start_time ASC);
CREATE INDEX idx_project_contacts_workspace_d1 ON project_contacts(workspace_id);
CREATE INDEX idx_project_services_workspace_d1 ON project_services(workspace_id);
CREATE INDEX idx_workflow_templates_workspace_d1 ON workflow_templates(workspace_id);
CREATE INDEX idx_project_workflow_stages_workspace_d1 ON project_workflow_stages(workspace_id);
CREATE INDEX idx_brief_templates_workspace_d1 ON brief_templates(workspace_id);
CREATE INDEX idx_briefs_workspace_d1 ON briefs(workspace_id);
CREATE INDEX idx_revisions_workspace_d1 ON revisions(workspace_id);
CREATE INDEX idx_expenses_workspace_d1 ON expenses(workspace_id);
CREATE INDEX idx_collaborator_engagements_workspace_d1 ON collaborator_engagements(workspace_id);
CREATE INDEX idx_file_references_workspace_d1 ON file_references(workspace_id);
CREATE INDEX idx_public_share_links_workspace_d1 ON public_share_links(workspace_id);
CREATE INDEX idx_oauth_credentials_workspace_d1 ON oauth_credentials(workspace_id);

CREATE UNIQUE INDEX idx_client_contacts_single_primary ON client_contacts(client_id) WHERE is_primary = 1;

-- Relational and operational guards. Membership is enforced separately in the Worker.
CREATE TRIGGER guard_client_contacts_client_id_workspace_insert BEFORE INSERT ON client_contacts
WHEN NEW.client_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM clients p WHERE p.id = NEW.client_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_client_contacts_client_id_workspace_update BEFORE UPDATE ON client_contacts
WHEN NEW.client_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM clients p WHERE p.id = NEW.client_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_projects_client_id_workspace_insert BEFORE INSERT ON projects
WHEN NEW.client_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM clients p WHERE p.id = NEW.client_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_projects_client_id_workspace_update BEFORE UPDATE ON projects
WHEN NEW.client_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM clients p WHERE p.id = NEW.client_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_project_contacts_project_id_workspace_insert BEFORE INSERT ON project_contacts
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_project_contacts_project_id_workspace_update BEFORE UPDATE ON project_contacts
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_project_services_project_id_workspace_insert BEFORE INSERT ON project_services
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_project_services_project_id_workspace_update BEFORE UPDATE ON project_services
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_sessions_project_id_workspace_insert BEFORE INSERT ON sessions
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_sessions_project_id_workspace_update BEFORE UPDATE ON sessions
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_project_workflow_stages_project_id_workspace_insert BEFORE INSERT ON project_workflow_stages
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_project_workflow_stages_project_id_workspace_update BEFORE UPDATE ON project_workflow_stages
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_tasks_project_id_workspace_insert BEFORE INSERT ON tasks
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_tasks_project_id_workspace_update BEFORE UPDATE ON tasks
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_briefs_project_id_workspace_insert BEFORE INSERT ON briefs
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_briefs_project_id_workspace_update BEFORE UPDATE ON briefs
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_deliverables_project_id_workspace_insert BEFORE INSERT ON deliverables
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_deliverables_project_id_workspace_update BEFORE UPDATE ON deliverables
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_payments_project_id_workspace_insert BEFORE INSERT ON payments
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_payments_project_id_workspace_update BEFORE UPDATE ON payments
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_expenses_project_id_workspace_insert BEFORE INSERT ON expenses
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_expenses_project_id_workspace_update BEFORE UPDATE ON expenses
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_collaborator_engagements_project_id_workspace_insert BEFORE INSERT ON collaborator_engagements
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_collaborator_engagements_project_id_workspace_update BEFORE UPDATE ON collaborator_engagements
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_file_references_project_id_workspace_insert BEFORE INSERT ON file_references
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_file_references_project_id_workspace_update BEFORE UPDATE ON file_references
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_public_share_links_project_id_workspace_insert BEFORE INSERT ON public_share_links
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_public_share_links_project_id_workspace_update BEFORE UPDATE ON public_share_links
WHEN NEW.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = NEW.project_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_project_services_source_service_id_workspace_insert BEFORE INSERT ON project_services
WHEN NEW.source_service_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM services p WHERE p.id = NEW.source_service_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_project_services_source_service_id_workspace_update BEFORE UPDATE ON project_services
WHEN NEW.source_service_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM services p WHERE p.id = NEW.source_service_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_project_services_source_package_id_workspace_insert BEFORE INSERT ON project_services
WHEN NEW.source_package_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM packages p WHERE p.id = NEW.source_package_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_project_services_source_package_id_workspace_update BEFORE UPDATE ON project_services
WHEN NEW.source_package_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM packages p WHERE p.id = NEW.source_package_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_project_workflow_stages_source_template_id_workspace_insert BEFORE INSERT ON project_workflow_stages
WHEN NEW.source_template_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM workflow_templates p WHERE p.id = NEW.source_template_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_project_workflow_stages_source_template_id_workspace_update BEFORE UPDATE ON project_workflow_stages
WHEN NEW.source_template_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM workflow_templates p WHERE p.id = NEW.source_template_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_briefs_source_template_id_workspace_insert BEFORE INSERT ON briefs
WHEN NEW.source_template_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM brief_templates p WHERE p.id = NEW.source_template_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_briefs_source_template_id_workspace_update BEFORE UPDATE ON briefs
WHEN NEW.source_template_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM brief_templates p WHERE p.id = NEW.source_template_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_revisions_deliverable_id_workspace_insert BEFORE INSERT ON revisions
WHEN NEW.deliverable_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM deliverables p WHERE p.id = NEW.deliverable_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_revisions_deliverable_id_workspace_update BEFORE UPDATE ON revisions
WHEN NEW.deliverable_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM deliverables p WHERE p.id = NEW.deliverable_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_collaborator_engagements_collaborator_id_workspace_insert BEFORE INSERT ON collaborator_engagements
WHEN NEW.collaborator_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM collaborators p WHERE p.id = NEW.collaborator_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_collaborator_engagements_collaborator_id_workspace_update BEFORE UPDATE ON collaborator_engagements
WHEN NEW.collaborator_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM collaborators p WHERE p.id = NEW.collaborator_id AND p.workspace_id = NEW.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace reference'); END;

CREATE TRIGGER guard_project_contact_client_insert BEFORE INSERT ON project_contacts
WHEN NOT EXISTS (SELECT 1 FROM projects p JOIN client_contacts c ON c.client_id=p.client_id WHERE p.id=NEW.project_id AND c.id=NEW.client_contact_id AND c.workspace_id=p.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Contact belongs to another client'); END;

CREATE TRIGGER guard_project_contact_client_update BEFORE UPDATE ON project_contacts
WHEN NOT EXISTS (SELECT 1 FROM projects p JOIN client_contacts c ON c.client_id=p.client_id WHERE p.id=NEW.project_id AND c.id=NEW.client_contact_id AND c.workspace_id=p.workspace_id)
BEGIN SELECT RAISE(ABORT, 'Contact belongs to another client'); END;

CREATE TRIGGER guard_package_item_service_insert BEFORE INSERT ON package_items
WHEN NEW.service_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM packages p JOIN services s ON s.workspace_id=p.workspace_id WHERE p.id=NEW.package_id AND s.id=NEW.service_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace package service'); END;

CREATE TRIGGER guard_package_item_service_update BEFORE UPDATE ON package_items
WHEN NEW.service_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM packages p JOIN services s ON s.workspace_id=p.workspace_id WHERE p.id=NEW.package_id AND s.id=NEW.service_id)
BEGIN SELECT RAISE(ABORT, 'Cross-workspace package service'); END;

CREATE TRIGGER guard_task_stage_insert BEFORE INSERT ON tasks
WHEN NEW.stage_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM project_workflow_stages p WHERE p.id=NEW.stage_id AND p.project_id=NEW.project_id)
BEGIN SELECT RAISE(ABORT, 'Stage belongs to another project'); END;

CREATE TRIGGER guard_task_stage_update BEFORE UPDATE ON tasks
WHEN NEW.stage_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM project_workflow_stages p WHERE p.id=NEW.stage_id AND p.project_id=NEW.project_id)
BEGIN SELECT RAISE(ABORT, 'Stage belongs to another project'); END;

CREATE TRIGGER guard_task_deliverable_insert BEFORE INSERT ON tasks
WHEN NEW.deliverable_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM deliverables d WHERE d.id=NEW.deliverable_id AND d.project_id=NEW.project_id)
BEGIN SELECT RAISE(ABORT, 'Deliverable belongs to another project'); END;

CREATE TRIGGER guard_task_deliverable_update BEFORE UPDATE ON tasks
WHEN NEW.deliverable_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM deliverables d WHERE d.id=NEW.deliverable_id AND d.project_id=NEW.project_id)
BEGIN SELECT RAISE(ABORT, 'Deliverable belongs to another project'); END;

CREATE TRIGGER guard_file_deliverable_insert BEFORE INSERT ON file_references
WHEN NEW.deliverable_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM deliverables d WHERE d.id=NEW.deliverable_id AND d.project_id=NEW.project_id)
BEGIN SELECT RAISE(ABORT, 'File belongs to another project'); END;

CREATE TRIGGER guard_file_deliverable_update BEFORE UPDATE ON file_references
WHEN NEW.deliverable_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM deliverables d WHERE d.id=NEW.deliverable_id AND d.project_id=NEW.project_id)
BEGIN SELECT RAISE(ABORT, 'File belongs to another project'); END;

CREATE TRIGGER guard_file_revision_insert BEFORE INSERT ON file_references
WHEN NEW.revision_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM revisions r JOIN deliverables d ON d.id=r.deliverable_id WHERE r.id=NEW.revision_id AND d.project_id=NEW.project_id AND (NEW.deliverable_id IS NULL OR d.id=NEW.deliverable_id))
BEGIN SELECT RAISE(ABORT, 'Revision belongs to another project or deliverable'); END;

CREATE TRIGGER guard_file_revision_update BEFORE UPDATE ON file_references
WHEN NEW.revision_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM revisions r JOIN deliverables d ON d.id=r.deliverable_id WHERE r.id=NEW.revision_id AND d.project_id=NEW.project_id AND (NEW.deliverable_id IS NULL OR d.id=NEW.deliverable_id))
BEGIN SELECT RAISE(ABORT, 'Revision belongs to another project or deliverable'); END;

CREATE TRIGGER guard_expense_receipt_insert BEFORE INSERT ON expenses
WHEN NEW.receipt_file_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM file_references f WHERE f.id=NEW.receipt_file_id AND f.project_id=NEW.project_id)
BEGIN SELECT RAISE(ABORT, 'Receipt belongs to another project'); END;

CREATE TRIGGER guard_expense_receipt_update BEFORE UPDATE ON expenses
WHEN NEW.receipt_file_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM file_references f WHERE f.id=NEW.receipt_file_id AND f.project_id=NEW.project_id)
BEGIN SELECT RAISE(ABORT, 'Receipt belongs to another project'); END;

CREATE TRIGGER guard_review_field_insert BEFORE INSERT ON brief_submission_reviews
WHEN NOT EXISTS (SELECT 1 FROM brief_submissions s JOIN brief_sections bs ON bs.brief_id=s.brief_id JOIN brief_fields f ON f.section_id=bs.id WHERE s.id=NEW.submission_id AND f.id=NEW.field_id)
BEGIN SELECT RAISE(ABORT, 'Review field belongs to another brief'); END;

CREATE TRIGGER guard_review_field_update BEFORE UPDATE ON brief_submission_reviews
WHEN NOT EXISTS (SELECT 1 FROM brief_submissions s JOIN brief_sections bs ON bs.brief_id=s.brief_id JOIN brief_fields f ON f.section_id=bs.id WHERE s.id=NEW.submission_id AND f.id=NEW.field_id)
BEGIN SELECT RAISE(ABORT, 'Review field belongs to another brief'); END;

CREATE TRIGGER freeze_tasks_insert BEFORE INSERT ON tasks
WHEN EXISTS (SELECT 1 FROM projects p WHERE p.id=NEW.project_id AND p.status='force_closed')
BEGIN SELECT RAISE(ABORT, 'Project is force-closed'); END;

CREATE TRIGGER freeze_tasks_update BEFORE UPDATE ON tasks
WHEN EXISTS (SELECT 1 FROM projects p WHERE p.id=NEW.project_id AND p.status='force_closed')
BEGIN SELECT RAISE(ABORT, 'Project is force-closed'); END;

CREATE TRIGGER freeze_project_workflow_stages_insert BEFORE INSERT ON project_workflow_stages
WHEN EXISTS (SELECT 1 FROM projects p WHERE p.id=NEW.project_id AND p.status='force_closed')
BEGIN SELECT RAISE(ABORT, 'Project is force-closed'); END;

CREATE TRIGGER freeze_project_workflow_stages_update BEFORE UPDATE ON project_workflow_stages
WHEN EXISTS (SELECT 1 FROM projects p WHERE p.id=NEW.project_id AND p.status='force_closed')
BEGIN SELECT RAISE(ABORT, 'Project is force-closed'); END;

CREATE TRIGGER freeze_deliverables_insert BEFORE INSERT ON deliverables
WHEN EXISTS (SELECT 1 FROM projects p WHERE p.id=NEW.project_id AND p.status='force_closed')
BEGIN SELECT RAISE(ABORT, 'Project is force-closed'); END;

CREATE TRIGGER freeze_deliverables_update BEFORE UPDATE ON deliverables
WHEN EXISTS (SELECT 1 FROM projects p WHERE p.id=NEW.project_id AND p.status='force_closed')
BEGIN SELECT RAISE(ABORT, 'Project is force-closed'); END;

CREATE TRIGGER freeze_sessions_insert BEFORE INSERT ON sessions
WHEN EXISTS (SELECT 1 FROM projects p WHERE p.id=NEW.project_id AND p.status='force_closed')
BEGIN SELECT RAISE(ABORT, 'Project is force-closed'); END;

CREATE TRIGGER freeze_sessions_update BEFORE UPDATE ON sessions
WHEN EXISTS (SELECT 1 FROM projects p WHERE p.id=NEW.project_id AND p.status='force_closed')
BEGIN SELECT RAISE(ABORT, 'Project is force-closed'); END;

CREATE TRIGGER freeze_expenses_insert BEFORE INSERT ON expenses
WHEN EXISTS (SELECT 1 FROM projects p WHERE p.id=NEW.project_id AND p.status='force_closed')
BEGIN SELECT RAISE(ABORT, 'Project is force-closed'); END;

CREATE TRIGGER freeze_expenses_update BEFORE UPDATE ON expenses
WHEN EXISTS (SELECT 1 FROM projects p WHERE p.id=NEW.project_id AND p.status='force_closed')
BEGIN SELECT RAISE(ABORT, 'Project is force-closed'); END;

CREATE TRIGGER freeze_collaborator_engagements_insert BEFORE INSERT ON collaborator_engagements
WHEN EXISTS (SELECT 1 FROM projects p WHERE p.id=NEW.project_id AND p.status='force_closed')
BEGIN SELECT RAISE(ABORT, 'Project is force-closed'); END;

CREATE TRIGGER freeze_collaborator_engagements_update BEFORE UPDATE ON collaborator_engagements
WHEN EXISTS (SELECT 1 FROM projects p WHERE p.id=NEW.project_id AND p.status='force_closed')
BEGIN SELECT RAISE(ABORT, 'Project is force-closed'); END;

CREATE TRIGGER freeze_payments_insert BEFORE INSERT ON payments
WHEN EXISTS (SELECT 1 FROM projects p WHERE p.id=NEW.project_id AND p.status='force_closed')
BEGIN SELECT RAISE(ABORT, 'Project is force-closed'); END;

CREATE TRIGGER freeze_revisions_insert BEFORE INSERT ON revisions
WHEN EXISTS (SELECT 1 FROM deliverables d JOIN projects p ON p.id=d.project_id WHERE d.id=NEW.deliverable_id AND p.status='force_closed')
BEGIN SELECT RAISE(ABORT, 'Project is force-closed'); END;

CREATE TRIGGER freeze_revisions_update BEFORE UPDATE ON revisions
WHEN EXISTS (SELECT 1 FROM deliverables d JOIN projects p ON p.id=d.project_id WHERE d.id=NEW.deliverable_id AND p.status='force_closed')
BEGIN SELECT RAISE(ABORT, 'Project is force-closed'); END;

CREATE TRIGGER create_project_canonical_brief AFTER INSERT ON projects
BEGIN
  INSERT INTO briefs(workspace_id,project_id,title) VALUES(NEW.workspace_id,NEW.id,NEW.title || ' Brief')
  ON CONFLICT(project_id) DO NOTHING;
END;

CREATE TRIGGER project_service_subtotal_insert AFTER INSERT ON project_services
WHEN NEW.subtotal != NEW.quantity * NEW.unit_price
BEGIN UPDATE project_services SET subtotal=NEW.quantity * NEW.unit_price WHERE id=NEW.id; END;

CREATE TRIGGER project_service_subtotal_update AFTER UPDATE OF quantity,unit_price,subtotal ON project_services
WHEN NEW.subtotal != NEW.quantity * NEW.unit_price
BEGIN UPDATE project_services SET subtotal=NEW.quantity * NEW.unit_price WHERE id=NEW.id; END;
