do $$
begin
  alter type public.carepilot_organization_status add value if not exists 'rejected';
  alter type public.carepilot_organization_status add value if not exists 'archived';
exception
  when duplicate_object then null;
end $$;

create or replace function public.create_hospital_by_super_admin(
  p_name text,
  p_slug text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_organization_id uuid;
begin
  if not public.is_super_admin() then
    raise exception 'Super administrator access required';
  end if;

  if char_length(trim(p_name)) not between 2 and 200 then
    raise exception 'Organization name must contain 2 to 200 characters';
  end if;
  if p_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then
    raise exception 'Slug must contain lowercase letters, numbers, and hyphens';
  end if;

  insert into public.organizations (name, slug, status)
  values (trim(p_name), lower(trim(p_slug)), 'approved')
  returning id into v_organization_id;

  insert into public.organization_settings (
    organization_id,
    timezone,
    locale
  )
  values (v_organization_id, 'Asia/Kolkata', 'en-IN');

  insert into public.organization_memberships (
    organization_id,
    user_id,
    role,
    status
  )
  values (
    v_organization_id,
    auth.uid(),
    'hospital_owner',
    'active'
  );

  return v_organization_id;
end;
$$;

revoke all on function public.create_hospital_by_super_admin(text, text) from public;
grant execute on function public.create_hospital_by_super_admin(text, text) to authenticated;

drop policy if exists "Users can view their own profile"
  on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select
  using (id = auth.uid() or public.is_super_admin());

create or replace function public.is_organization_member(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_memberships membership
    join public.organizations organization on organization.id = membership.organization_id
    where membership.organization_id = p_organization_id
      and membership.user_id = auth.uid()
      and membership.status = 'active'
      and organization.status = 'approved'
  );
$$;

drop policy if exists "Members can view memberships for their organization"
  on public.organization_memberships;
create policy "Users can view their own memberships"
  on public.organization_memberships for select
  using (user_id = auth.uid());

drop policy if exists "Active members and super admins can view organizations"
  on public.organizations;
create policy "Active members and super admins can view organizations"
  on public.organizations for select
  using (
    public.is_super_admin()
    or public.is_organization_member(id)
    or exists (
      select 1
      from public.organization_memberships membership
      where membership.organization_id = id
        and membership.user_id = auth.uid()
    )
  );
