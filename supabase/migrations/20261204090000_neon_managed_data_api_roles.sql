-- Apply after provisioning Neon Data API without default grants. Before
-- provisioning, rename the imported anonymous and authenticated roles to
-- neon_import_anonymous and neon_import_authenticated to retain their OIDs.
grant neon_import_anonymous to anonymous with inherit true, set false;
grant neon_import_authenticated to authenticated with inherit true, set false;

-- Neon Auth anonymous tokens have a non-UUID subject. Treat it as having no
-- application user, as the imported policies expect for signed-out visitors.
create or replace function auth.uid()
returns uuid
language sql stable
set search_path = ''
as $$
  select case when pg_catalog.pg_input_is_valid(subject, 'uuid') then subject::uuid end
  from (
    select coalesce(
      nullif(pg_catalog.current_setting('request.jwt.claim.sub', true), ''),
      nullif(pg_catalog.current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
    ) as subject
  ) as claims;
$$;

-- These administrative policies read profiles. Apply them only to authenticated
-- users so the public policies work without granting visitors profile access.
alter policy admin_write_blog on public.blog_posts to authenticated;
alter policy "Admins can manage certificates" on public.certificates to authenticated;
alter policy "Admins can manage courses" on public.courses to authenticated;
alter policy "Admin full access to forms" on public.forms to authenticated;
alter policy "Admins can manage lessons" on public.lessons to authenticated;
alter policy "Admins can manage sections" on public.sections to authenticated;
