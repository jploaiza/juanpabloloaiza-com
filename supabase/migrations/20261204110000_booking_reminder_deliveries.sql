-- Track provider acceptance per channel, including bookings by guests without a profile.
create table public.booking_reminder_deliveries (
  booking_id uuid not null references public.bookings(id) on delete cascade,
  trigger text not null check (trigger in ('reminder_24h', 'reminder_1h', 'followup_24h', 'followup_72h')),
  channel text not null check (channel in ('email', 'whatsapp')),
  attempted_at timestamptz not null,
  state text not null check (state in ('sending', 'sent', 'failed')),
  error text,
  primary key (booking_id, trigger, channel)
);

alter table public.booking_reminder_deliveries enable row level security;
revoke all on public.booking_reminder_deliveries from public, anonymous;
grant select, insert, update on public.booking_reminder_deliveries to authenticated;
create policy admin_booking_reminder_deliveries on public.booking_reminder_deliveries
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
