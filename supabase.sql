-- Jalankan satu kali di SQL Editor proyek Supabase.
begin;
create table public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  revision bigint not null default 1,
  kind text not null check (kind in ('opening','income','expense','gopay')),
  amount bigint not null check (amount between 0 and 999999999999 and (amount > 0 or kind='opening')),
  day date not null check (day between date '1900-01-01' and (now() at time zone 'Asia/Jayapura')::date),
  memo text not null check (length(btrim(memo)) between 1 and 80)
);
create function public.bump_entry_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  return new;
end;
$$;
create trigger bump_entry_revision before update on public.entries
  for each row execute function public.bump_entry_revision();
create unique index one_opening on public.entries(user_id) where kind='opening';
create index entries_by_user on public.entries(user_id,day desc,created_at desc,id desc);
alter table public.entries enable row level security;
revoke all on public.entries from public, anon, authenticated;
grant select, delete on public.entries to authenticated;
grant insert (id,user_id,kind,amount,day,memo), update(amount,day,memo) on public.entries to authenticated;
create policy own_entries on public.entries for all to authenticated
  using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
alter publication supabase_realtime add table public.entries;
commit;
