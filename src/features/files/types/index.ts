export type FileProvider = 'app_storage' | 'google_drive' | 'external_url';

export interface FileReference {
  id: string;
  workspace_id: string;
  project_id: string;
  deliverable_id: string | null;
  revision_id: string | null;
  provider: FileProvider;
  display_name: string;
  url_or_path: string;
  mime_type: string | null;
  size_bytes: number | null;
  is_client_visible: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateFileReferenceInput {
  workspace_id: string;
  project_id: string;
  deliverable_id?: string | null;
  revision_id?: string | null;
  provider: FileProvider;
  display_name: string;
  url_or_path: string;
  mime_type?: string | null;
  size_bytes?: number | null;
  is_client_visible?: boolean;
  notes?: string | null;
}

export interface UpdateFileReferenceInput {
  deliverable_id?: string | null;
  provider?: FileProvider;
  display_name?: string;
  url_or_path?: string;
  is_client_visible?: boolean;
  notes?: string | null;
}

export type ShareItemKind = 'file' | 'stage' | 'session' | 'deliverable';
export type ShareItem = { kind: ShareItemKind; id: string };
export type ShareExpiry = 1 | 7 | 30 | null;
export type SelectedShare = { link_id: string; created_at: string; expires_at: string | null; items: ShareItem[] };
export type GeneratedShare = { link_id: string; raw_token: string; is_existing: false; expires_at: string | null };
export type SharedItem =
  | (ShareItem & { kind: 'file'; label: string; href: string })
  | (ShareItem & { kind: 'stage'; label: string; status: string })
  | (ShareItem & { kind: 'session'; label: string; status: string; date: string; start_time: string | null; end_time: string | null })
  | (ShareItem & { kind: 'deliverable'; label: string; status: string; deadline: string | null });
export interface PublicStatusPortalData { items: SharedItem[] }
