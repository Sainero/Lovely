-- Выполни один раз в SQL Editor отдельного проекта Supabase.
create table if not exists public.lovely_events (
  id uuid primary key,
  visit uuid not null,
  seq integer not null check (seq > 0),
  happened_at timestamptz not null,
  received_at timestamptz not null default now(),
  kind text not null,
  a integer,
  b integer,
  unique (visit, seq)
);
create index if not exists lovely_events_time on public.lovely_events (received_at desc, seq desc);
alter table public.lovely_events enable row level security;
revoke all on public.lovely_events from public, anon, authenticated;
grant select, insert on public.lovely_events to service_role;
notify pgrst, 'reload schema';
