-- -----------------------------
-- Owner access needs two-step login.
-- is_owner() is now true only for an owner whose session passed the
-- second step (an authenticator-app code, Supabase "aal2"). Every owner
-- policy, the product-photo bucket and the dashboard read through it, so
-- the database itself refuses owner data to a password-only session,
-- whatever client asks.
-- has_owner_role() is the plain role check: the dashboard uses it to
-- decide whether to show two-step setup, the code screen, or nothing.
-- Safe to run again.
--
-- Lost the authenticator app? In the Supabase dashboard, open
-- Authentication > Users > the owner > delete the MFA factor, then set
-- up two-step again on the next dashboard visit.
-- -----------------------------

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
     and exists (
       select 1 from public.profiles
       where id = (select auth.uid()) and role = 'owner'
     );
$$;

create or replace function public.has_owner_role()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'owner'
  );
$$;

revoke execute on function public.has_owner_role() from anon;
