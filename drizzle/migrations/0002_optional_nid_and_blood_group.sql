ALTER TABLE public.submissions ADD COLUMN IF NOT EXISTS nid text;
ALTER TABLE public.submissions ADD CONSTRAINT submissions_nid_format CHECK (nid IS NULL OR nid ~ '^([0-9]{10}|[0-9]{13}|[0-9]{17})$');
ALTER TABLE public.submissions ALTER COLUMN blood_group DROP NOT NULL;