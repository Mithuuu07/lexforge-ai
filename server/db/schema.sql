-- LexForge PostgreSQL Production Reference Schema
-- Matches the relational entities managed by the LexForge persistence layer.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'counsel',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  input_payload JSONB NOT NULL,
  selected_document_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  latest_analysis_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS corpus_documents (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
  document_name TEXT NOT NULL,
  statute TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  framework TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size_bytes INTEGER NOT NULL,
  page_count INTEGER NOT NULL,
  chunk_count INTEGER NOT NULL,
  uploaded_by TEXT NOT NULL,
  is_demonstration BOOLEAN NOT NULL DEFAULT FALSE,
  is_hypothetical_amendment BOOLEAN NOT NULL DEFAULT FALSE,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS statutory_chunks (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES corpus_documents(id) ON DELETE CASCADE,
  document_name TEXT NOT NULL,
  statute TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  framework TEXT NOT NULL,
  section_number TEXT NOT NULL,
  title TEXT NOT NULL,
  page_number INTEGER NOT NULL,
  content TEXT NOT NULL,
  keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_demonstration BOOLEAN NOT NULL DEFAULT FALSE,
  is_hypothetical_amendment BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_chunks_jurisdiction ON statutory_chunks(jurisdiction);
CREATE INDEX IF NOT EXISTS idx_chunks_document ON statutory_chunks(document_id);

CREATE TABLE IF NOT EXISTS compliance_analyses (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  model_used TEXT NOT NULL,
  is_hypothetical_simulation BOOLEAN NOT NULL DEFAULT FALSE,
  result_payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS amendment_simulations (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  baseline_analysis_id TEXT NOT NULL REFERENCES compliance_analyses(id),
  simulated_analysis_id TEXT NOT NULL REFERENCES compliance_analyses(id),
  amendment_payload JSONB NOT NULL,
  diff_payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_email TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
