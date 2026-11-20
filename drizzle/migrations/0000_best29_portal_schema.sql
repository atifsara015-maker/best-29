CREATE TYPE public.app_role AS ENUM ('admin');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE POLICY "Users read own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins read all roles" ON public.user_roles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.members TO authenticated;
GRANT ALL ON public.members TO service_role;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage members" ON public.members
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL UNIQUE REFERENCES public.members(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 120),
  date_of_birth date NOT NULL,
  phone text NOT NULL CHECK (char_length(phone) BETWEEN 7 AND 20),
  blood_group text NOT NULL CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  photo_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, DELETE ON public.submissions TO authenticated;
GRANT ALL ON public.submissions TO service_role;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read submissions" ON public.submissions
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete submissions" ON public.submissions
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Public roster: names + submitted flag only, never submission details.
CREATE OR REPLACE FUNCTION public.get_roster()
RETURNS TABLE (id uuid, name text, submitted boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.id, m.name, EXISTS (SELECT 1 FROM public.submissions s WHERE s.member_id = m.id)
  FROM public.members m
  ORDER BY m.name
$$;
GRANT EXECUTE ON FUNCTION public.get_roster() TO anon, authenticated, service_role;

-- Storage access for private member photos: admins only.
CREATE POLICY "Admins read member photos" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'member-photos' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete member photos" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'member-photos' AND public.has_role(auth.uid(), 'admin'));

INSERT INTO public.members (name) VALUES
('Abdullah Al Mamun'),('Afsana Mimi'),('Ahsan Habib'),('Anika Tabassum'),('Arif Hossain'),('Ayesha Siddiqua'),
('Fahim Rahman'),('Farhana Akter'),('Fatema Tuz Zohra'),('Hasan Mahmud'),('Imran Khan'),('Ishrat Jahan'),
('Jannatul Ferdous'),('Kamrul Islam'),('Mahbubur Rahman'),('Maliha Chowdhury'),('Mehedi Hasan'),('Mithila Sarker'),
('Mohammad Rakib'),('Muntasir Mamun'),('Nabila Haque'),('Nadia Islam'),('Naimul Karim'),('Nafisa Anjum'),
('Nusrat Jahan'),('Omar Faruq'),('Priya Das'),('Rafiul Alam'),('Raihan Kabir'),('Rashed Chowdhury'),
('Rifat Ahmed'),('Ruma Begum'),('Sabbir Hossain'),('Sadia Afrin'),('Saiful Islam'),('Sakib Hasan'),
('Samia Rahman'),('Shahriar Kabir'),('Shamima Nasrin'),('Shanto Mahmud'),('Sharmin Sultana'),('Tahmid Rahman'),
('Tamanna Akter'),('Tanvir Ahmed'),('Tasnim Hossain'),('Towhid Alam'),('Zahid Hasan'),('Zarin Tasnim');