create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_memberships membership
    where membership.user_id = auth.uid()
      and membership.role = 'super_admin'
      and membership.status = 'active'
  );
$$;

drop policy if exists "Active members can view organizations" on public.organizations;

create policy "Active members and super admins can view organizations"
  on public.organizations for select
  using (
    public.is_organization_member(id)
    or public.is_super_admin()
  );

create or replace function public.set_organization_status(
  p_organization_id uuid,
  p_status public.carepilot_organization_status
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Super administrator access required';
  end if;

  update public.organizations
  set status = p_status,
      updated_at = now()
  where id = p_organization_id;

  if not found then
    raise exception 'Organization not found';
  end if;
end;
$$;

revoke all on function public.is_super_admin() from public;
revoke all on function public.set_organization_status(uuid, public.carepilot_organization_status) from public;
grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.set_organization_status(uuid, public.carepilot_organization_status) to authenticated;
