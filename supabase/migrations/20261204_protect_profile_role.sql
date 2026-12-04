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
