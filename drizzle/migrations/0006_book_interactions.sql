CREATE TABLE public.book_interactions (
  user_id uuid NOT NULL DEFAULT auth.uid(),
  book_id uuid NOT NULL REFERENCES public.ebooks(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('like', 'love', 'favorite')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, book_id, kind)
);
GRANT SELECT, INSERT, DELETE ON public.book_interactions TO authenticated;
GRANT ALL ON public.book_interactions TO service_role;
ALTER TABLE public.book_interactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Readers read own interactions" ON public.book_interactions FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Readers add own published book interactions" ON public.book_interactions FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.ebooks e WHERE e.id = book_id AND e.is_published AND e.pdf_file_path IS NOT NULL));
CREATE POLICY "Readers remove own interactions" ON public.book_interactions FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE INDEX book_interactions_book_kind ON public.book_interactions (book_id, kind);
CREATE FUNCTION public.get_book_reaction_counts(_book_id uuid)
RETURNS TABLE (likes bigint, loves bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
 SELECT count(*) FILTER (WHERE i.kind = 'like'), count(*) FILTER (WHERE i.kind = 'love')
 FROM public.book_interactions i
 WHERE i.book_id = _book_id AND i.kind IN ('like', 'love')
 AND EXISTS (SELECT 1 FROM public.ebooks e WHERE e.id = _book_id AND e.is_published AND e.pdf_file_path IS NOT NULL)
 HAVING EXISTS (SELECT 1 FROM public.ebooks e WHERE e.id = _book_id AND e.is_published AND e.pdf_file_path IS NOT NULL);
$$;
REVOKE ALL ON FUNCTION public.get_book_reaction_counts(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_book_reaction_counts(uuid) TO anon, authenticated, service_role;