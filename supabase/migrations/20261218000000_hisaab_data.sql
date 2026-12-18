create table if not exists public.hisaab_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  payload jsonb not null,
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  constraint hisaab_payload_is_object check (jsonb_typeof(payload) = 'object')
);

alter table public.hisaab_data enable row level security;

drop policy if exists "Users manage their own Hisaab data" on public.hisaab_data;
create policy "Users manage their own Hisaab data"
  on public.hisaab_data
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update on public.hisaab_data to authenticated;

create or replace function public.save_hisaab_data(p_payload jsonb, p_expected_revision integer)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_revision integer;
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if p_expected_revision is null
    or p_expected_revision < 0
    or jsonb_typeof(p_payload) is distinct from 'object'
    or jsonb_typeof(p_payload -> 'people') is distinct from 'array'
    or jsonb_typeof(p_payload -> 'tx') is distinct from 'array'
    or jsonb_typeof(p_payload -> 'accts') is distinct from 'array'
    or jsonb_typeof(p_payload -> 'xf') is distinct from 'array'
    or jsonb_typeof(p_payload -> 'sp') is distinct from 'array'
  then
    raise exception 'invalid_hisaab_payload' using errcode = '22023';
  end if;

  if p_expected_revision > 0
    and not exists (select 1 from public.hisaab_data where user_id = auth.uid())
  then
    raise exception 'revision_conflict' using errcode = '40001';
  end if;

  insert into public.hisaab_data as current_data (user_id, payload, revision, updated_at)
  values (auth.uid(), p_payload, 1, now())
  on conflict (user_id) do update
    set payload = excluded.payload,
        revision = current_data.revision + 1,
        updated_at = now()
    where current_data.revision = p_expected_revision
  returning revision into saved_revision;

  if saved_revision is null then
    raise exception 'revision_conflict' using errcode = '40001';
  end if;

  return saved_revision;
end;
$$;

revoke all on function public.save_hisaab_data(jsonb, integer) from public;
grant execute on function public.save_hisaab_data(jsonb, integer) to authenticated;
