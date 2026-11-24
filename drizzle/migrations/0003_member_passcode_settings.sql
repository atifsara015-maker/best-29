CREATE TABLE public.portal_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  member_passcode_hash text,
  passcode_updated_at timestamptz,
  passcode_updated_by uuid
);
GRANT ALL ON public.portal_settings TO service_role;
ALTER TABLE public.portal_settings ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.portal_settings IS 'Single-row portal settings. Holds only the hashed member passcode; readable/writable solely by server code after an admin check (no client policies).';