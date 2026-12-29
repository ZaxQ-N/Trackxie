-- Run after V1, once. All changes roll back on error.
begin;
create table public.books (
 user_id uuid primary key references auth.users on delete cascade,
 version bigint not null default 0,
 updated_at timestamptz not null default now()
);
create table public.sync_operations (
 user_id uuid references auth.users on delete cascade,
 id uuid, created_at timestamptz not null default now(), primary key(user_id,id)
);
create table public.wallets (
 user_id uuid references auth.users on delete cascade, id uuid,
 name text not null check(length(btrim(name)) between 1 and 40),
 kind text not null check(kind in ('Cash','Bank','E-Wallet','Custom')),
 icon text not null check(icon in ('cash','bank','wallet','book','food','bus','bag','phone','gopay','bni')),
 color text not null check(color ~ '^#[a-fA-F0-9]{6}$'),
 archived boolean not null, main boolean not null check(not (main and archived)),
 created_at timestamptz not null default now(), primary key(user_id,id)
);
create table public.categories (
 user_id uuid references auth.users on delete cascade, id uuid,
 name text not null check(length(btrim(name)) between 1 and 40),
 kind text not null check(kind in ('income','expense')),
 icon text not null check(icon in ('cash','bank','wallet','book','food','bus','bag','phone')),
 color text not null check(color ~ '^#[a-fA-F0-9]{6}$'),
 archived boolean not null, created_at timestamptz not null default now(), primary key(user_id,id)
);
create table public.budgets (
 user_id uuid primary key references auth.users on delete cascade, id uuid not null,
 period text not null check(period in ('week','month','custom')),
 payday date not null check(payday between '1900-01-01' and '9999-12-31'),
 reserve bigint not null check(reserve between 0 and 999999999999),
 include_income boolean not null, created_at timestamptz not null default now()
);
insert into public.wallets(user_id,id,name,kind,icon,color,archived,main)
select distinct user_id,'00000000-0000-4000-8000-000000000001'::uuid,'Tunai','Cash','cash','#1c322d',false,true from public.entries;
alter table public.entries
 drop constraint entries_kind_check,
 add column wallet uuid not null default '00000000-0000-4000-8000-000000000001',
 add column destination uuid,
 add column category uuid,
 add column fee bigint not null default 0,
 add column stamp bigint,
 add check(kind in ('opening','income','expense','gopay','transfer')),
 add check(fee between 0 and 999999999999),
 add check(case when kind='transfer' then destination is not null and destination<>wallet and category is null
                else destination is null and fee=0 end),
 add check(kind<>'opening' or category is null),
 add foreign key(user_id,wallet) references public.wallets deferrable initially deferred,
 add foreign key(user_id,destination) references public.wallets deferrable initially deferred,
 add foreign key(user_id,category) references public.categories deferrable initially deferred;
alter table public.entries disable trigger bump_entry_revision;
update public.entries set stamp=floor(extract(epoch from created_at)*1000);
alter table public.entries enable trigger bump_entry_revision;
alter table public.entries alter column stamp set not null, alter column stamp set default floor(extract(epoch from now())*1000),
 add check(stamp between 0 and 9007199254740991);
drop index public.one_opening;
create unique index one_wallet_opening on public.entries(user_id,wallet) where kind='opening';
create index entries_wallet on public.entries(user_id,wallet);
create index entries_destination on public.entries(user_id,destination) where destination is not null;
create index entries_category on public.entries(user_id,category) where category is not null;

-- Writes only through the RPC. Remove V1's column-level grants too.
revoke insert(id,user_id,kind,amount,day,memo), update(amount,day,memo), delete on public.entries from authenticated;
do $$
declare t text;
begin
 foreach t in array array['wallets','categories','budgets','books','sync_operations'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('create policy owner_read on public.%I for select to authenticated using ((select auth.uid())=user_id)',t);
 end loop;
end $$;
grant select on public.books to authenticated;
alter publication supabase_realtime add table public.books;

create function public.trackxie_read(owner_id uuid, known bigint default -1)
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
  'entries',coalesce((select jsonb_agg(to_jsonb(e)-'user_id'-'revision'-'created_at' order by day desc,stamp desc,id desc) from public.entries e where user_id=u),'[]'),
  'wallets',coalesce((select jsonb_agg(to_jsonb(w)-'user_id'-'created_at' order by created_at,id) from public.wallets w where user_id=u),'[]'),
  'categories',coalesce((select jsonb_agg(to_jsonb(c)-'user_id'-'created_at' order by name,id) from public.categories c where user_id=u),'[]'),
  'budgets',coalesce((select jsonb_agg(to_jsonb(b)-'user_id'-'created_at') from public.budgets b where user_id=u),'[]')));
end $$;

create function public.trackxie_apply(owner_id uuid, operation_id uuid, expected bigint, changes jsonb)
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
   insert into public.entries(user_id,id,kind,day,memo,amount,wallet,destination,category,fee,stamp)
   values(u,key_id,r->>'kind',(r->>'day')::date,r->>'memo',(r->>'amount')::bigint,(r->>'wallet')::uuid,
          (r->>'destination')::uuid,(r->>'category')::uuid,(r->>'fee')::bigint,(r->>'stamp')::bigint)
   on conflict(id) do update set kind=excluded.kind,day=excluded.day,memo=excluded.memo,amount=excluded.amount,
    wallet=excluded.wallet,destination=excluded.destination,category=excluded.category,fee=excluded.fee,stamp=excluded.stamp
    where public.entries.user_id=u;
   if not found then raise exception 'invalid'; end if;
  end if;
 end loop;
 if (select count(*) from public.wallets where user_id=u and main)<>1 then raise exception 'wallet'; end if;
 if exists(select 1 from public.entries e join public.categories c on e.user_id=c.user_id and e.category=c.id
  where e.user_id=u and c.kind<>case when e.kind='income' then 'income' else 'expense' end) then raise exception 'category'; end if;
 insert into public.sync_operations(user_id,id) values(u,operation_id);
 update public.books set version=v+1,updated_at=now() where user_id=u;
 return 'ok';
end $$;
revoke all on function public.trackxie_read(uuid,bigint), public.trackxie_apply(uuid,uuid,bigint,jsonb) from public,anon;
grant execute on function public.trackxie_read(uuid,bigint), public.trackxie_apply(uuid,uuid,bigint,jsonb) to authenticated;
commit;
