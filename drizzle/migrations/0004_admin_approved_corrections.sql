CREATE TABLE public.correction_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 submission_id uuid NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
 original jsonb NOT NULL,
 proposed jsonb NOT NULL,
 photo_data text,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
 created_at timestamptz NOT NULL DEFAULT now(),
 reviewed_at timestamptz,
 reviewed_by uuid
);
GRANT SELECT ON public.correction_requests TO authenticated;
GRANT ALL ON public.correction_requests TO service_role;
ALTER TABLE public.correction_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read correction requests" ON public.correction_requests FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE UNIQUE INDEX correction_one_pending ON public.correction_requests(submission_id) WHERE status='pending';
CREATE OR REPLACE FUNCTION public.review_correction(_request_id uuid, _approve boolean, _identity_verified boolean, _new_photo_path text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.correction_requests; s public.submissions; snapshot jsonb;
BEGIN
 IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN RAISE EXCEPTION 'Administrators only'; END IF;
 SELECT * INTO r FROM public.correction_requests WHERE id=_request_id FOR UPDATE;
 IF NOT FOUND OR r.status <> 'pending' THEN RAISE EXCEPTION 'Request already reviewed or missing'; END IF;
 IF _approve THEN
  IF NOT _identity_verified THEN RAISE EXCEPTION 'Verify requester on original phone first'; END IF;
  SELECT * INTO s FROM public.submissions WHERE id=r.submission_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Submission missing'; END IF;
  snapshot := jsonb_build_object('fullName',s.full_name,'dateOfBirth',s.date_of_birth::text,'phone',s.phone,'bloodGroup',s.blood_group,'nid',s.nid,'photoPath',s.photo_path);
  IF snapshot <> r.original THEN RAISE EXCEPTION 'Details changed since request; reject and request a new correction'; END IF;
  IF r.photo_data IS NOT NULL AND (_new_photo_path IS NULL OR _new_photo_path NOT LIKE s.member_id::text || '/%') THEN RAISE EXCEPTION 'Replacement photo required'; END IF;
  IF r.photo_data IS NULL AND _new_photo_path IS NOT NULL THEN RAISE EXCEPTION 'Unexpected replacement photo'; END IF;
  UPDATE public.submissions SET full_name=r.proposed->>'fullName', date_of_birth=(r.proposed->>'dateOfBirth')::date, phone=r.proposed->>'phone', blood_group=r.proposed->>'bloodGroup', nid=r.proposed->>'nid', photo_path=coalesce(_new_photo_path,s.photo_path) WHERE id=s.id;
 END IF;
 UPDATE public.correction_requests SET status=CASE WHEN _approve THEN 'approved' ELSE 'rejected' END, reviewed_at=now(), reviewed_by=auth.uid(), photo_data=NULL WHERE id=r.id;
END $$;
REVOKE ALL ON FUNCTION public.review_correction(uuid,boolean,boolean,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_correction(uuid,boolean,boolean,text) TO authenticated;