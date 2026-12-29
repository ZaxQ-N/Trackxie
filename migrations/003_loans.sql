-- Apply once after 002. Existing entries retain their original shape in the read RPC.
begin;
alter table public.entries
 drop constraint entries_kind_check,
 add constraint entries_kind_check check(kind in ('opening','income','expense','gopay','transfer','borrow','lend','repay','collect')),
 add column person text,
 add column due date,
 add column historical boolean,
 add column loan_id uuid,
 add unique(user_id,id),
 add foreign key(user_id,loan_id) references public.entries(user_id,id) deferrable initially deferred,
 add constraint loan_fields check (
   case when kind in ('borrow','lend') then
     category is null and person is not null and length(btrim(person)) between 1 and 60
     and (due is null or due between day and date '9999-12-31') and historical is not null and loan_id is null
   else person is null and due is null and historical is null and
     case when kind in ('repay','collect') then category is null and loan_id is not null else loan_id is null end
   end
 );
create index entries_loan on public.entries(user_id,loan_id) where loan_id is not null;

create or replace function public.trackxie_read(owner_id uuid, known bigint default -1)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); v bigint;
begin
 if u is null or owner_id is distinct from u then raise exception 'unauthorized'; end if;
 insert into public.books(user_id) values(u) on conflict do nothing;
 if found then
  insert into public.wallets values(u,'00000000-0000-4000-8000-000000000001','Tunai','Cash','cash','#1c322d',false,true,now()) on conflict do nothing;
  insert into public.categories(user_id,id,name,kind,icon,color,archived)
  select u,gen_random_uuid(),n,k,i,c,false from (values
    ('Makanan','expense','food','#ab5229'),('Transportasi','expense','bus','#216756'),
    ('Pendidikan','expense','book','#75497a'),('Pulsa','expense','phone','#38589b'),
    ('Belanja','expense','bag','#a12f50'),('Uang saku','income','cash','#216756'),
    ('Gaji','income','bank','#38589b')) as defaults(n,k,i,c);
 end if;
 select version into v from public.books where user_id=u for share;
 if v=known then return null; end if;
 return jsonb_build_object('version',v,'data',jsonb_build_object(
  'entries',coalesce((select jsonb_agg(to_jsonb(e)-'user_id'-'revision'-'created_at'-
     (case when e.kind in ('borrow','lend') then array['loan_id']
           when e.kind in ('repay','collect') then array['person','due','historical']
           else array['person','due','historical','loan_id'] end) order by day desc,stamp desc,id desc) from public.entries e where user_id=u),'[]'),
  'wallets',coalesce((select jsonb_agg(to_jsonb(w)-'user_id'-'created_at' order by created_at,id) from public.wallets w where user_id=u),'[]'),
  'categories',coalesce((select jsonb_agg(to_jsonb(c)-'user_id'-'created_at' order by name,id) from public.categories c where user_id=u),'[]'),
  'budgets',coalesce((select jsonb_agg(to_jsonb(b)-'user_id'-'created_at') from public.budgets b where user_id=u),'[]')));
end $$;

create or replace function public.trackxie_apply(owner_id uuid, operation_id uuid, expected bigint, changes jsonb)
returns text language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); v bigint; change jsonb; t text; r jsonb; key_id uuid;
begin
 if u is null or owner_id is distinct from u then raise exception 'unauthorized'; end if;
 select version into v from public.books where user_id=u for update;
 if not found then raise exception 'read_first'; end if;
 if exists(select 1 from public.sync_operations where user_id=u and id=operation_id) then return 'duplicate'; end if;
 if v is distinct from expected then return 'conflict'; end if;
 if changes is null or jsonb_typeof(changes)<>'array' or jsonb_array_length(changes)=0 then raise exception 'invalid'; end if;
 for change in select value from jsonb_array_elements(changes) loop
  t:=change->>'table'; r:=change->'next'; key_id:=(change->>'id')::uuid;
  if key_id is null or t is null or t not in ('wallets','categories','entries','budgets') then raise exception 'invalid'; end if;
  if r='null'::jsonb then
   execute format('delete from public.%I where user_id=$1 and id=$2',t) using u,key_id;
  elsif t='wallets' then
   insert into public.wallets(user_id,id,name,kind,icon,color,archived,main)
   values(u,key_id,r->>'name',r->>'kind',r->>'icon',r->>'color',(r->>'archived')::boolean,(r->>'main')::boolean)
   on conflict(user_id,id) do update set name=excluded.name,kind=excluded.kind,icon=excluded.icon,color=excluded.color,archived=excluded.archived,main=excluded.main;
  elsif t='categories' then
   insert into public.categories(user_id,id,name,kind,icon,color,archived)
   values(u,key_id,r->>'name',r->>'kind',r->>'icon',r->>'color',(r->>'archived')::boolean)
   on conflict(user_id,id) do update set name=excluded.name,kind=excluded.kind,icon=excluded.icon,color=excluded.color,archived=excluded.archived;
  elsif t='budgets' then
   insert into public.budgets(user_id,id,period,payday,reserve,include_income)
   values(u,key_id,r->>'period',(r->>'payday')::date,(r->>'reserve')::bigint,(r->>'include_income')::boolean)
   on conflict(user_id) do update set id=excluded.id,period=excluded.period,payday=excluded.payday,reserve=excluded.reserve,include_income=excluded.include_income;
  else
   if (r->>'day')::date>(now() at time zone 'Asia/Jakarta')::date then raise exception 'future_date'; end if;
   insert into public.entries(user_id,id,kind,day,memo,amount,wallet,destination,category,fee,stamp,person,due,historical,loan_id)
   values(u,key_id,r->>'kind',(r->>'day')::date,r->>'memo',(r->>'amount')::bigint,(r->>'wallet')::uuid,
          (r->>'destination')::uuid,(r->>'category')::uuid,(r->>'fee')::bigint,(r->>'stamp')::bigint,
          r->>'person',(r->>'due')::date,(r->>'historical')::boolean,(r->>'loan_id')::uuid)
   on conflict(id) do update set kind=excluded.kind,day=excluded.day,memo=excluded.memo,amount=excluded.amount,
    wallet=excluded.wallet,destination=excluded.destination,category=excluded.category,fee=excluded.fee,stamp=excluded.stamp,
    person=excluded.person,due=excluded.due,historical=excluded.historical,loan_id=excluded.loan_id
    where public.entries.user_id=u;
   if not found then raise exception 'invalid'; end if;
  end if;
 end loop;
 if (select count(*) from public.wallets where user_id=u and main)<>1 then raise exception 'wallet'; end if;
 if exists(select 1 from public.entries e join public.categories c on e.user_id=c.user_id and e.category=c.id
  where e.user_id=u and c.kind<>case when e.kind='income' then 'income' else 'expense' end) then raise exception 'category'; end if;
 -- The book lock serializes installments from different devices.
 if exists(
   select 1 from public.entries p left join public.entries l on l.id=p.loan_id and l.user_id=p.user_id
   where p.user_id=u and p.loan_id is not null
   group by p.loan_id,l.id,l.kind,l.day,l.amount
   having l.id is null or l.kind not in ('borrow','lend') or min(p.day)<l.day
     or bool_or(p.kind<>case when l.kind='borrow' then 'repay' else 'collect' end)
     or sum(p.amount)>l.amount
 ) then raise exception 'invalid_loan_payment'; end if;
 insert into public.sync_operations(user_id,id) values(u,operation_id);
 update public.books set version=v+1,updated_at=now() where user_id=u;
 return 'ok';
end $$;
revoke all on function public.trackxie_read(uuid,bigint), public.trackxie_apply(uuid,uuid,bigint,jsonb) from public,anon;
grant execute on function public.trackxie_read(uuid,bigint), public.trackxie_apply(uuid,uuid,bigint,jsonb) to authenticated;
commit;
