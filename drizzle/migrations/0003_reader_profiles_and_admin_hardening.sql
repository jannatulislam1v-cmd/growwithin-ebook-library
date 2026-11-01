-- Close admin escalation: claim_first_admin now only reports the caller's existing role, never assigns one.
CREATE OR REPLACE FUNCTION public.claim_first_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN auth.uid() IS NULL THEN false ELSE public.has_role(auth.uid(), 'admin') END
$$;
COMMENT ON FUNCTION public.claim_first_admin() IS 'DEPRECATED: read-only admin check; never grants roles.';

-- Reader profiles: display name only.
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 60),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Readers read own profile" ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid());
CREATE POLICY "Readers update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE OR REPLACE FUNCTION public.profiles_touch()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); NEW.id = OLD.id; NEW.created_at = OLD.created_at; RETURN NEW; END $$;
CREATE TRIGGER profiles_touch BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.profiles_touch();

CREATE OR REPLACE FUNCTION public.handle_new_reader()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE dn text;
BEGIN
  dn := left(btrim(coalesce(NEW.raw_user_meta_data->>'display_name', '')), 60);
  IF dn = '' THEN dn := 'Reader'; END IF;
  INSERT INTO public.profiles (id, display_name) VALUES (NEW.id, dn) ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN others THEN RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.handle_new_reader() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_auth_user_created_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_reader();

INSERT INTO public.profiles (id, display_name) SELECT id, 'Reader' FROM auth.users ON CONFLICT (id) DO NOTHING;