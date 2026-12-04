-- Google credentials belong to application profiles, whose IDs now match Neon Auth.
alter table public.google_calendar_tokens
  drop constraint google_calendar_tokens_user_id_fkey;

update public.google_calendar_tokens as token
set user_id = profile.id
from auth.users as legacy
join (
  select lower(email) as email, (array_agg(id))[1] as id
  from public.profiles
  group by lower(email)
  having count(*) = 1
) as profile on profile.email = lower(legacy.email)
where token.user_id = legacy.id and token.user_id <> profile.id;

alter table public.google_calendar_tokens
  add constraint google_calendar_tokens_user_id_fkey
  foreign key (user_id) references public.profiles(id)
  on update cascade on delete cascade;

-- Only the server credential reads or refreshes Google tokens. Administration
-- routes verify the signed-in app user before they call the service client.
-- Register the configured service account's profile here when applying this migration.
create schema calendar_private;
create table calendar_private.service_account (
  user_id uuid primary key references public.profiles(id)
    on update cascade on delete cascade
);

create function calendar_private.is_service_account()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from calendar_private.service_account where user_id = auth.uid()
  );
$$;

revoke execute on function calendar_private.is_service_account() from public;
grant execute on function calendar_private.is_service_account() to authenticated;

drop policy "Users manage own calendar tokens" on public.google_calendar_tokens;
create policy calendar_service_access on public.google_calendar_tokens
  for all to authenticated
  using (calendar_private.is_service_account())
  with check (calendar_private.is_service_account());
