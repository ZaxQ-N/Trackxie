-- Emergency return to V1 only before the first V2 write. Stop traffic first.
begin;
lock table public.books,public.entries,public.sync_operations,public.wallets,public.categories,
 public.budgets in access exclusive mode;
do $$
begin
 if exists(select from public.sync_operations) or exists(select from public.books where version<>0)
   or exists(select from public.budgets)
   or exists(select from public.entries where kind='transfer' or category is not null)
   or exists(select from public.wallets where id<>'00000000-0000-4000-8000-000000000001')
 then raise exception 'V2 writes detected. Keep V2 and recover from a verified backup.';
 end if;
end $$;
drop function public.trackxie_apply(uuid,uuid,bigint,jsonb),public.trackxie_read(uuid,bigint);
alter publication supabase_realtime drop table public.books;
alter table public.entries drop constraint entries_kind_check,
 drop column wallet,drop column destination,drop column category,drop column fee,drop column stamp,
 add constraint entries_kind_check check(kind in ('opening','income','expense','gopay'));
create unique index one_opening on public.entries(user_id) where kind='opening';
grant delete,insert(id,user_id,kind,amount,day,memo),update(amount,day,memo) on public.entries to authenticated;
drop table public.budgets,public.wallets,public.categories,public.sync_operations,public.books;
commit;
