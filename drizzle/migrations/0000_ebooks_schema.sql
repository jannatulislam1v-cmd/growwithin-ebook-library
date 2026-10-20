create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles" on public.user_roles for select to authenticated using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- First signed-in account becomes admin only while no admin exists.
create or replace function public.claim_first_admin()
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  perform pg_advisory_xact_lock(424242);
  if exists (select 1 from public.user_roles where role = 'admin') then
    return public.has_role(auth.uid(), 'admin');
  end if;
  insert into public.user_roles (user_id, role) values (auth.uid(), 'admin');
  return true;
end $$;
revoke execute on function public.claim_first_admin() from public, anon;
grant execute on function public.claim_first_admin() to authenticated;

create or replace function public.admin_exists()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where role = 'admin')
$$;
grant execute on function public.admin_exists() to anon, authenticated;

create table public.ebooks (
  id uuid primary key default gen_random_uuid(),
  title text,
  slug text not null unique,
  author text,
  description text,
  category text,
  tags text[] not null default '{}',
  language text default 'English',
  cover_image_path text,
  pdf_file_path text,
  original_filename text,
  file_size bigint,
  page_count integer,
  is_published boolean not null default false,
  is_featured boolean not null default false,
  allow_download boolean not null default false,
  access_type text not null default 'free',
  price_cents integer,
  view_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
create index ebooks_published_idx on public.ebooks (is_published, created_at desc);
create index ebooks_category_idx on public.ebooks (category);
create index ebooks_featured_idx on public.ebooks (is_featured) where is_featured;

grant select on public.ebooks to anon;
grant select, insert, update, delete on public.ebooks to authenticated;
grant all on public.ebooks to service_role;
alter table public.ebooks enable row level security;

create policy "Public reads published ebooks" on public.ebooks for select to anon, authenticated
  using (is_published = true and pdf_file_path is not null);
create policy "Admins read all ebooks" on public.ebooks for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));
create policy "Admins insert ebooks" on public.ebooks for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins update ebooks" on public.ebooks for update to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create policy "Admins delete ebooks" on public.ebooks for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create or replace function public.ebooks_touch()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  if new.is_published and new.published_at is null then new.published_at := now(); end if;
  return new;
end $$;
create trigger ebooks_touch before insert or update on public.ebooks
  for each row execute function public.ebooks_touch();

create or replace function public.record_ebook_view(_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.ebooks set view_count = view_count + 1 where id = _id and is_published;
$$;
grant execute on function public.record_ebook_view(uuid) to anon, authenticated;

-- Storage policies
create policy "Read files of published ebooks" on storage.objects for select to anon, authenticated
  using (
    bucket_id in ('ebook-files', 'ebook-covers') and exists (
      select 1 from public.ebooks e where e.is_published
        and (e.pdf_file_path = storage.objects.name or e.cover_image_path = storage.objects.name)
    )
  );
create policy "Admins read ebook storage" on storage.objects for select to authenticated
  using (bucket_id in ('ebook-files', 'ebook-covers') and public.has_role(auth.uid(), 'admin'));
create policy "Admins upload ebook storage" on storage.objects for insert to authenticated
  with check (bucket_id in ('ebook-files', 'ebook-covers') and public.has_role(auth.uid(), 'admin'));
create policy "Admins update ebook storage" on storage.objects for update to authenticated
  using (bucket_id in ('ebook-files', 'ebook-covers') and public.has_role(auth.uid(), 'admin'));
create policy "Admins delete ebook storage" on storage.objects for delete to authenticated
  using (bucket_id in ('ebook-files', 'ebook-covers') and public.has_role(auth.uid(), 'admin'));