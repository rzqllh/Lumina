-- A status capability is always scoped to an explicit item inventory.
ALTER TABLE public_share_links ADD COLUMN selection_json TEXT
  CHECK (selection_json IS NULL OR (json_valid(selection_json) AND json_type(selection_json)='array'));

-- Any older all-project capability is deliberately disabled; brief links are unchanged.
UPDATE public_share_links SET is_active=0, revoked_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE purpose='status_page' AND is_active=1;

DROP INDEX idx_public_share_links_active_purpose;
CREATE UNIQUE INDEX idx_public_share_links_active_purpose ON public_share_links(project_id,purpose)
WHERE is_active=1 AND purpose='brief_intake';
CREATE INDEX idx_public_share_links_project_status ON public_share_links(project_id,workspace_id,purpose,is_active);
