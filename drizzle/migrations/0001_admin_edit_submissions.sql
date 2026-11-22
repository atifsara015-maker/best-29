GRANT UPDATE ON public.submissions TO authenticated;

CREATE POLICY "Admins update submissions"
ON public.submissions
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE FUNCTION public.lock_submission_identity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.member_id := OLD.member_id;
  NEW.created_at := OLD.created_at;
  NEW.id := OLD.id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER submissions_lock_identity
BEFORE UPDATE ON public.submissions
FOR EACH ROW EXECUTE FUNCTION public.lock_submission_identity();

CREATE POLICY "Admins upload member photos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'member-photos' AND public.has_role(auth.uid(), 'admin'::app_role));