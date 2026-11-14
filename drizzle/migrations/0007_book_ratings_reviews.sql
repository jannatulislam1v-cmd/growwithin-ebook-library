CREATE TABLE public.book_ratings (
 user_id uuid NOT NULL DEFAULT auth.uid(), book_id uuid NOT NULL REFERENCES public.ebooks(id) ON DELETE CASCADE,
 score integer NOT NULL CHECK (score BETWEEN 1 AND 5), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,book_id)
);
GRANT SELECT, INSERT, DELETE ON public.book_ratings TO authenticated;
GRANT UPDATE(score) ON public.book_ratings TO authenticated;
GRANT ALL ON public.book_ratings TO service_role;
ALTER TABLE public.book_ratings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Readers read own ratings" ON public.book_ratings FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE POLICY "Readers add own published ratings" ON public.book_ratings FOR INSERT TO authenticated WITH CHECK(user_id=auth.uid() AND EXISTS(SELECT 1 FROM public.ebooks e WHERE e.id=book_id AND e.is_published AND e.pdf_file_path IS NOT NULL));
CREATE POLICY "Readers update own published ratings" ON public.book_ratings FOR UPDATE TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid() AND EXISTS(SELECT 1 FROM public.ebooks e WHERE e.id=book_id AND e.is_published AND e.pdf_file_path IS NOT NULL));
CREATE POLICY "Readers remove own ratings" ON public.book_ratings FOR DELETE TO authenticated USING(user_id=auth.uid());
CREATE INDEX book_ratings_book ON public.book_ratings(book_id);
CREATE TABLE public.book_reviews (
 id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE, user_id uuid NOT NULL DEFAULT auth.uid(), book_id uuid NOT NULL,
 body text NOT NULL CHECK(char_length(body) BETWEEN 10 AND 2000 AND body=btrim(body)), is_hidden boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,book_id), FOREIGN KEY(user_id,book_id) REFERENCES public.book_ratings(user_id,book_id) ON DELETE CASCADE
);
GRANT SELECT, INSERT, DELETE ON public.book_reviews TO authenticated;
GRANT UPDATE(body) ON public.book_reviews TO authenticated;
GRANT ALL ON public.book_reviews TO service_role;
ALTER TABLE public.book_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Readers read own reviews" ON public.book_reviews FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE POLICY "Readers add own published reviews" ON public.book_reviews FOR INSERT TO authenticated WITH CHECK(user_id=auth.uid() AND NOT is_hidden AND EXISTS(SELECT 1 FROM public.ebooks e WHERE e.id=book_id AND e.is_published AND e.pdf_file_path IS NOT NULL));
CREATE POLICY "Readers edit own published reviews" ON public.book_reviews FOR UPDATE TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid() AND EXISTS(SELECT 1 FROM public.ebooks e WHERE e.id=book_id AND e.is_published AND e.pdf_file_path IS NOT NULL));
CREATE POLICY "Readers remove own reviews" ON public.book_reviews FOR DELETE TO authenticated USING(user_id=auth.uid());
CREATE INDEX book_reviews_book_date ON public.book_reviews(book_id,created_at DESC,id);
CREATE TABLE public.book_content_write_limits (
 user_id uuid PRIMARY KEY, window_start timestamptz NOT NULL, write_count integer NOT NULL, last_write timestamptz NOT NULL
);
GRANT ALL ON public.book_content_write_limits TO service_role;
ALTER TABLE public.book_content_write_limits ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.book_content_write_limits IS 'Private rate-limit counters for Phase 4 mutations; no client access or account attributes.';
CREATE FUNCTION public.guard_book_content() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE lim public.book_content_write_limits; uid uuid:=auth.uid(); stamp timestamptz:=clock_timestamp();
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.user_id<>OLD.user_id OR NEW.book_id<>OLD.book_id THEN RAISE EXCEPTION 'Ownership is immutable' USING ERRCODE='42501'; END IF;
  NEW.created_at:=OLD.created_at;
  IF TG_TABLE_NAME='book_reviews' THEN
   IF NEW.id<>OLD.id THEN RAISE EXCEPTION 'Review identity is immutable' USING ERRCODE='42501'; END IF;
   IF NEW.is_hidden IS DISTINCT FROM OLD.is_hidden THEN
    IF NOT public.has_role(uid,'admin') OR NEW.body IS DISTINCT FROM OLD.body THEN RAISE EXCEPTION 'Moderation denied' USING ERRCODE='42501'; END IF;
    NEW.updated_at:=OLD.updated_at; RETURN NEW;
   END IF;
  END IF;
 ELSE
  NEW.created_at:=stamp;
  IF TG_TABLE_NAME='book_reviews' THEN NEW.is_hidden:=false; END IF;
 END IF;
 IF uid IS NULL OR NEW.user_id<>uid THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.ebooks WHERE id=NEW.book_id AND is_published AND pdf_file_path IS NOT NULL) THEN RAISE EXCEPTION 'Book unavailable' USING ERRCODE='42501'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,42));
 SELECT * INTO lim FROM public.book_content_write_limits WHERE user_id=uid FOR UPDATE;
 IF FOUND AND stamp-lim.last_write<interval '1 second' THEN RAISE EXCEPTION 'Please wait a moment before saving again' USING ERRCODE='P0001'; END IF;
 IF FOUND AND stamp-lim.window_start<interval '1 minute' AND lim.write_count>=30 THEN RAISE EXCEPTION 'Too many changes. Try again in a minute' USING ERRCODE='P0001'; END IF;
 INSERT INTO public.book_content_write_limits VALUES(uid,stamp,1,stamp) ON CONFLICT(user_id) DO UPDATE SET window_start=CASE WHEN stamp-book_content_write_limits.window_start>=interval '1 minute' THEN stamp ELSE book_content_write_limits.window_start END,write_count=CASE WHEN stamp-book_content_write_limits.window_start>=interval '1 minute' THEN 1 ELSE book_content_write_limits.write_count+1 END,last_write=stamp;
 NEW.updated_at:=stamp;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_book_content() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_rating BEFORE INSERT OR UPDATE ON public.book_ratings FOR EACH ROW EXECUTE FUNCTION public.guard_book_content();
CREATE TRIGGER guard_review BEFORE INSERT OR UPDATE ON public.book_reviews FOR EACH ROW EXECUTE FUNCTION public.guard_book_content();
CREATE FUNCTION public.get_book_rating_summaries(_book_ids uuid[]) RETURNS TABLE(book_id uuid,average_rating numeric,rating_count bigint) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF cardinality(_book_ids)>100 THEN RAISE EXCEPTION 'Too many books'; END IF;
 RETURN QUERY SELECT e.id,avg(r.score::numeric),count(r.score) FROM public.ebooks e LEFT JOIN public.book_ratings r ON r.book_id=e.id WHERE e.id=ANY(_book_ids) AND e.is_published AND e.pdf_file_path IS NOT NULL GROUP BY e.id;
END $$;
REVOKE ALL ON FUNCTION public.get_book_rating_summaries(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_book_rating_summaries(uuid[]) TO anon,authenticated,service_role;
CREATE FUNCTION public.get_book_reviews(_book_id uuid,_offset integer DEFAULT 0,_limit integer DEFAULT 10) RETURNS TABLE(review_id uuid,display_name text,score integer,body text,created_at timestamptz,updated_at timestamptz,is_own boolean) LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT r.id,coalesce(nullif(p.display_name,''),'Reader'),s.score,r.body,r.created_at,r.updated_at,coalesce(r.user_id=auth.uid(),false)
 FROM public.book_reviews r JOIN public.book_ratings s ON s.user_id=r.user_id AND s.book_id=r.book_id LEFT JOIN public.profiles p ON p.id=r.user_id
 WHERE r.book_id=_book_id AND NOT r.is_hidden AND EXISTS(SELECT 1 FROM public.ebooks e WHERE e.id=r.book_id AND e.is_published AND e.pdf_file_path IS NOT NULL)
 ORDER BY r.created_at DESC,r.id LIMIT greatest(1,least(coalesce(_limit,10),20)) OFFSET greatest(0,least(coalesce(_offset,0),10000));
$$;
REVOKE ALL ON FUNCTION public.get_book_reviews(uuid,integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_book_reviews(uuid,integer,integer) TO anon,authenticated,service_role;
CREATE FUNCTION public.admin_book_reviews(_book_id uuid DEFAULT NULL,_status text DEFAULT 'all',_offset integer DEFAULT 0) RETURNS TABLE(review_id uuid,book_id uuid,title text,display_name text,score integer,body text,is_hidden boolean,created_at timestamptz,updated_at timestamptz) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
 IF _status NOT IN ('all','visible','hidden') THEN RAISE EXCEPTION 'Invalid status'; END IF;
 RETURN QUERY SELECT r.id,r.book_id,e.title,coalesce(nullif(p.display_name,''),'Reader'),s.score,r.body,r.is_hidden,r.created_at,r.updated_at FROM public.book_reviews r JOIN public.book_ratings s ON s.user_id=r.user_id AND s.book_id=r.book_id JOIN public.ebooks e ON e.id=r.book_id LEFT JOIN public.profiles p ON p.id=r.user_id WHERE (_book_id IS NULL OR r.book_id=_book_id) AND (_status='all' OR r.is_hidden=(_status='hidden')) ORDER BY r.created_at DESC,r.id LIMIT 20 OFFSET greatest(0,least(coalesce(_offset,0),10000));
END $$;
REVOKE ALL ON FUNCTION public.admin_book_reviews(uuid,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_book_reviews(uuid,text,integer) TO authenticated,service_role;
CREATE FUNCTION public.moderate_book_review(_review_id uuid,_action text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501'; END IF;
 IF _action='delete' THEN DELETE FROM public.book_reviews WHERE id=_review_id;
 ELSIF _action IN ('hide','restore') THEN UPDATE public.book_reviews SET is_hidden=(_action='hide') WHERE id=_review_id AND is_hidden IS DISTINCT FROM (_action='hide');
 ELSE RAISE EXCEPTION 'Invalid moderation action'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.moderate_book_review(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.moderate_book_review(uuid,text) TO authenticated,service_role;