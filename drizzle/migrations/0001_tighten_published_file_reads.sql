drop policy if exists "Read files of published ebooks" on storage.objects;
create policy "Read files of published ebooks" on storage.objects for select to anon, authenticated
  using (
    (bucket_id = 'ebook-files' and exists (
      select 1 from public.ebooks e where e.is_published and e.pdf_file_path = storage.objects.name))
    or
    (bucket_id = 'ebook-covers' and exists (
      select 1 from public.ebooks e where e.is_published and e.cover_image_path = storage.objects.name))
  );