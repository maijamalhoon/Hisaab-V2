-- Additive migration. The legacy hisaab_data table and its RPC remain untouched.
-- Each record keeps its complete source JSON for lossless backup compatibility;
-- generated columns provide typed, constrained and indexed financial relationships.

create function public.hisaab_valid_date(value text) returns boolean
language plpgsql immutable security invoker set search_path = '' as $$
declare y integer; m integer; d integer; days integer;
begin
  if value is null or value !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return false; end if;
  y := substring(value,1,4)::integer; m := substring(value,6,2)::integer; d := substring(value,9,2)::integer;
  if m < 1 or m > 12 then return false; end if;
  days := (array[31,28,31,30,31,30,31,31,30,31,30,31])[m];
  if m = 2 and y % 4 = 0 and (y % 100 <> 0 or y % 400 = 0) then days := 29; end if;
  return d >= 1 and d <= days;
end $$;

create function public.hisaab_valid_record(kind text, record jsonb) returns boolean
language plpgsql immutable security invoker set search_path = '' as $$
declare amount numeric; field text;
begin
  if jsonb_typeof(record) is distinct from 'object'
    or jsonb_typeof(record->'id') is distinct from 'string'
    or (record->>'id') !~ '^[A-Za-z0-9_-]{1,128}$' then return false; end if;
  if kind in ('person','account') then
    if jsonb_typeof(record->'name') is distinct from 'string' or btrim(record->>'name') = '' then return false; end if;
  end if;
  if kind = 'person' then
    if record ? 'rel' and jsonb_typeof(record->'rel') is distinct from 'string' then return false; end if;
    if record ? 'seed' and (jsonb_typeof(record->'seed') is distinct from 'number' or abs((record->>'seed')::numeric) > 1.7976931348623157e308) then return false; end if;
    return true;
  end if;
  field := case when kind = 'account' then 'open' else 'a' end;
  if jsonb_typeof(record->field) is distinct from 'number' then return false; end if;
  amount := (record->>field)::numeric;
  if amount <> trunc(amount) or amount > 9007199254740991 or amount < (case when kind = 'account' then 0 else 1 end) then return false; end if;
  if kind = 'account' then return coalesce(record->>'type' in ('cash','bank','wallet','other'),false); end if;
  if jsonb_typeof(record->'d') is distinct from 'string' or not public.hisaab_valid_date(record->>'d') then return false; end if;
  if record ? 'n' and jsonb_typeof(record->'n') is distinct from 'string' then return false; end if;
  if record ? 'ac' and jsonb_typeof(record->'ac') is distinct from 'string' then return false; end if;
  if kind = 'entry' then
    if jsonb_typeof(record->'pid') is distinct from 'string' or not coalesce(record->>'k' in ('lent','borrowed','received','paid'),false) then return false; end if;
    if record ? 'due' and (jsonb_typeof(record->'due') is distinct from 'string' or (record->>'due' <> '' and not public.hisaab_valid_date(record->>'due'))) then return false; end if;
    return true;
  elsif kind = 'spending' then
    return coalesce(record->>'c' in ('food','shopping','home','health','transport','bills','other'),false);
  elsif kind = 'transfer' then
    return jsonb_typeof(record->'f') = 'string' and jsonb_typeof(record->'t') = 'string' and record->>'f' <> record->>'t';
  end if;
  return false;
exception when invalid_text_representation or numeric_value_out_of_range then return false;
end $$;

create table public.hisaab_ledger_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 0 check (revision between 0 and 9007199254740991),
  metadata jsonb not null default '{}' check (jsonb_typeof(metadata) = 'object'),
  collections text[] not null default array['people','tx','accts','xf','sp'],
  legacy_revision integer,
  updated_at timestamptz not null default now()
);
create table public.hisaab_people (
  user_id uuid not null references auth.users(id) on delete cascade,
  record jsonb not null check (public.hisaab_valid_record('person',record)),
  id text generated always as (record->>'id') stored not null,
  name text generated always as (record->>'name') stored not null,
  position integer not null check (position > 0),
  primary key (user_id,id)
);
create table public.hisaab_accounts (
  user_id uuid not null references auth.users(id) on delete cascade,
  record jsonb not null check (public.hisaab_valid_record('account',record)),
  id text generated always as (record->>'id') stored not null,
  name text generated always as (record->>'name') stored not null,
  opening_paisa bigint generated always as (((record->>'open')::numeric)::bigint) stored not null,
  position integer not null check (position > 0),
  primary key (user_id,id)
);
create table public.hisaab_entries (
  user_id uuid not null references auth.users(id) on delete cascade,
  record jsonb not null check (public.hisaab_valid_record('entry',record)),
  id text generated always as (record->>'id') stored not null,
  person_id text generated always as (record->>'pid') stored not null,
  account_id text generated always as (nullif(record->>'ac','')) stored,
  kind text generated always as (record->>'k') stored not null,
  amount_paisa bigint generated always as (((record->>'a')::numeric)::bigint) stored not null,
  recorded_on text generated always as (record->>'d') stored not null,
  position integer not null check (position > 0),
  primary key (user_id,id),
  foreign key (user_id,person_id) references public.hisaab_people(user_id,id),
  foreign key (user_id,account_id) references public.hisaab_accounts(user_id,id)
);
create table public.hisaab_transfers (
  user_id uuid not null references auth.users(id) on delete cascade,
  record jsonb not null check (public.hisaab_valid_record('transfer',record)),
  id text generated always as (record->>'id') stored not null,
  from_account text generated always as (record->>'f') stored not null,
  to_account text generated always as (record->>'t') stored not null,
  amount_paisa bigint generated always as (((record->>'a')::numeric)::bigint) stored not null,
  recorded_on text generated always as (record->>'d') stored not null,
  position integer not null check (position > 0),
  primary key (user_id,id),
  foreign key (user_id,from_account) references public.hisaab_accounts(user_id,id),
  foreign key (user_id,to_account) references public.hisaab_accounts(user_id,id)
);
create table public.hisaab_spending (
  user_id uuid not null references auth.users(id) on delete cascade,
  record jsonb not null check (public.hisaab_valid_record('spending',record)),
  id text generated always as (record->>'id') stored not null,
  account_id text generated always as (nullif(record->>'ac','')) stored,
  category text generated always as (record->>'c') stored not null,
  amount_paisa bigint generated always as (((record->>'a')::numeric)::bigint) stored not null,
  recorded_on text generated always as (record->>'d') stored not null,
  position integer not null check (position > 0),
  primary key (user_id,id),
  foreign key (user_id,account_id) references public.hisaab_accounts(user_id,id)
);
create index hisaab_entries_person_idx on public.hisaab_entries(user_id,person_id,recorded_on);
create index hisaab_entries_account_idx on public.hisaab_entries(user_id,account_id,recorded_on);
create index hisaab_transfers_from_idx on public.hisaab_transfers(user_id,from_account,recorded_on);
create index hisaab_transfers_to_idx on public.hisaab_transfers(user_id,to_account,recorded_on);
create index hisaab_spending_account_idx on public.hisaab_spending(user_id,account_id,recorded_on);
create index hisaab_spending_date_idx on public.hisaab_spending(user_id,recorded_on);

do $$ declare relation text; begin
  foreach relation in array array['hisaab_ledger_state','hisaab_people','hisaab_accounts','hisaab_entries','hisaab_transfers','hisaab_spending'] loop
    execute format('alter table public.%I enable row level security',relation);
    execute format('revoke all on public.%I from anon, authenticated',relation);
    execute format('grant select, insert, update, delete on public.%I to authenticated',relation);
    execute format('create policy owner_records on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',relation);
  end loop;
end $$;

create function public.read_hisaab_records() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare owner_id uuid := auth.uid(); state public.hisaab_ledger_state; payload jsonb; collection text; relation text; rows jsonb;
begin
  if owner_id is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  select * into state from public.hisaab_ledger_state where user_id = owner_id;
  if not found then return jsonb_build_object('payload',null,'revision',0,'updated_at',null); end if;
  payload := state.metadata;
  foreach collection in array state.collections loop
    relation := case collection when 'people' then 'hisaab_people' when 'accts' then 'hisaab_accounts' when 'tx' then 'hisaab_entries' when 'xf' then 'hisaab_transfers' when 'sp' then 'hisaab_spending' end;
    if relation is null then raise exception 'invalid_collection' using errcode = '22023'; end if;
    execute format('select coalesce(jsonb_agg(record order by position,id),''[]''::jsonb) from public.%I where user_id = $1',relation) into rows using owner_id;
    payload := payload || jsonb_build_object(collection,rows);
  end loop;
  return jsonb_build_object('payload',payload,'revision',state.revision,'updated_at',state.updated_at);
end $$;

create function public.save_hisaab_records(p_payload jsonb,p_expected_revision bigint) returns bigint
language plpgsql security invoker set search_path = '' as $$
declare owner_id uuid := auth.uid(); current_revision bigint; collection text; relation text; present text[]; field text;
begin
  if owner_id is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  if p_expected_revision is null or p_expected_revision < 0 or p_expected_revision >= 9007199254740991
    or jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text) > 4000000
    or jsonb_typeof(p_payload->'people') is distinct from 'array' or jsonb_typeof(p_payload->'tx') is distinct from 'array'
    then raise exception 'invalid_hisaab_payload' using errcode = '22023'; end if;
  foreach collection in array array['accts','xf','sp'] loop
    if p_payload ? collection and jsonb_typeof(p_payload->collection) is distinct from 'array' then raise exception 'invalid_hisaab_payload' using errcode = '22023'; end if;
  end loop;
  if p_payload ? 'theme' and not coalesce(p_payload->>'theme' in ('auto','light','dark'),false) then raise exception 'invalid_theme' using errcode = '22023'; end if;
  if p_payload ? 'v' and (jsonb_typeof(p_payload->'v') <> 'number' or (p_payload->>'v')::numeric not in (1,2)) then raise exception 'invalid_version' using errcode = '22023'; end if;
  if p_payload ? 'onboarded' and jsonb_typeof(p_payload->'onboarded') <> 'boolean' then raise exception 'invalid_welcome' using errcode = '22023'; end if;
  foreach field in array array['pin','ps','bk','la'] loop
    if p_payload ? field and jsonb_typeof(p_payload->field) <> 'string' then raise exception 'invalid_settings' using errcode = '22023'; end if;
  end loop;
  if coalesce(p_payload->>'pin','') <> '' and (p_payload->>'pin') !~ '^[0-9a-f]{64}$' then raise exception 'invalid_pin_setting' using errcode = '22023'; end if;
  if coalesce(p_payload->>'bk','') <> '' and not public.hisaab_valid_date(p_payload->>'bk') then raise exception 'invalid_backup_date' using errcode = '22023'; end if;
  -- Serialize the owner's import/save even before their state row exists.
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text,7196));
  select revision into current_revision from public.hisaab_ledger_state where user_id = owner_id for update;
  if coalesce(current_revision,0) <> p_expected_revision then raise exception 'revision_conflict' using errcode = 'PT409'; end if;
  delete from public.hisaab_entries where user_id = owner_id;
  delete from public.hisaab_transfers where user_id = owner_id;
  delete from public.hisaab_spending where user_id = owner_id;
  delete from public.hisaab_people where user_id = owner_id;
  delete from public.hisaab_accounts where user_id = owner_id;
  foreach collection in array array['people','accts','tx','xf','sp'] loop
    relation := case collection when 'people' then 'hisaab_people' when 'accts' then 'hisaab_accounts' when 'tx' then 'hisaab_entries' when 'xf' then 'hisaab_transfers' when 'sp' then 'hisaab_spending' end;
    execute format('insert into public.%I(user_id,record,position) select $1,item,ordinality::integer from jsonb_array_elements($2) with ordinality as source(item,ordinality)',relation)
      using owner_id,coalesce(p_payload->collection,'[]'::jsonb);
  end loop;
  if coalesce(p_payload->>'la','') <> '' and not exists (select 1 from public.hisaab_accounts where user_id = owner_id and id = p_payload->>'la') then raise exception 'missing_last_account' using errcode = '23503'; end if;
  select array_agg(key) into present from unnest(array['people','tx','accts','xf','sp']) as key where p_payload ? key;
  insert into public.hisaab_ledger_state(user_id,revision,metadata,collections,updated_at)
    values(owner_id,1,p_payload - array['people','tx','accts','xf','sp'],present,now())
    on conflict(user_id) do update set revision = public.hisaab_ledger_state.revision + 1, metadata = excluded.metadata, collections = excluded.collections, updated_at = now()
    returning revision into current_revision;
  return current_revision;
exception when serialization_failure then
  raise exception 'revision_conflict' using errcode = 'PT409';
end $$;

create function public.import_hisaab_legacy() returns bigint
language plpgsql security invoker set search_path = '' as $$
declare owner_id uuid := auth.uid(); old public.hisaab_data; current_revision bigint;
begin
  if owner_id is null then raise exception 'authentication_required' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text,7196));
  select revision into current_revision from public.hisaab_ledger_state where user_id = owner_id;
  if found then return current_revision; end if; -- Idempotent: never replace newer normalized records.
  select * into old from public.hisaab_data where user_id = owner_id for update;
  if not found then return 0; end if;
  current_revision := public.save_hisaab_records(old.payload,0);
  update public.hisaab_ledger_state set legacy_revision = old.revision where user_id = owner_id;
  return current_revision;
exception when serialization_failure then
  raise exception 'revision_conflict' using errcode = 'PT409';
end $$;

revoke all on function public.hisaab_valid_date(text),public.hisaab_valid_record(text,jsonb),public.read_hisaab_records(),public.save_hisaab_records(jsonb,bigint),public.import_hisaab_legacy() from public, anon;
grant execute on function public.hisaab_valid_date(text),public.hisaab_valid_record(text,jsonb),public.read_hisaab_records(),public.save_hisaab_records(jsonb,bigint),public.import_hisaab_legacy() to authenticated;
