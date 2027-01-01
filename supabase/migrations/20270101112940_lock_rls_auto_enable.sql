-- Supabase adds public.rls_auto_enable() to hosted projects as the ensure_rls event trigger.
-- It never needs to be callable through the API. The event trigger keeps working without these grants.
-- Local and disposable databases do not have the function, so the change is conditional.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end
$$;
