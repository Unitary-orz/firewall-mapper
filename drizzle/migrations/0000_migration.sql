CREATE TABLE public.config_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE,
  owner_hash text NOT NULL,
  file_name text,
  content text NOT NULL,
  config_updated_at timestamptz,
  expires_at timestamptz NOT NULL,
  revoked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.config_shares TO service_role;
ALTER TABLE public.config_shares ENABLE ROW LEVEL SECURITY;
CREATE INDEX config_shares_owner_idx ON public.config_shares (owner_hash, created_at DESC);
CREATE INDEX config_shares_expires_idx ON public.config_shares (expires_at);