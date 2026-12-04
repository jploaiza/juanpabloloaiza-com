-- PostgREST uses the same database role for students and administrators.
-- The profile's own-row UPDATE policy must not allow a student to change roles.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated'
     and new.role is distinct from old.role
     and not coalesce(public.is_admin(), false) then
    raise exception 'Only an administrator can change profile roles'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before update on public.profiles
  for each row
  execute function public.protect_profile_role();

-- A Data API client must not bypass the admin checks in the application's routes.
alter table public.booking_alert_templates enable row level security;
drop policy if exists data_api_admin_templates on public.booking_alert_templates;
create policy data_api_admin_templates on public.booking_alert_templates
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

alter table public.calendar_blackouts enable row level security;
drop policy if exists data_api_admin_blackouts on public.calendar_blackouts;
create policy data_api_admin_blackouts on public.calendar_blackouts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

alter table public.event_types enable row level security;
drop policy if exists data_api_admin_event_types on public.event_types;
create policy data_api_admin_event_types on public.event_types
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists data_api_read_active_event_types on public.event_types;
create policy data_api_read_active_event_types on public.event_types
  for select to anonymous, authenticated using (is_active);

-- Use the caller's RLS policies on enrollments and lesson progress.
alter view public.course_progress_summary set (security_invoker = true);
