create table if not exists public.organization_settings (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  timezone text not null default 'Asia/Kolkata',
  locale text not null default 'en-IN',
  allow_patient_self_registration boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.platform_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  audience text not null default 'all',
  is_active boolean not null default true,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.organization_settings enable row level security;
alter table public.platform_announcements enable row level security;

create policy "Organization members can view settings"
  on public.organization_settings for select
  using (public.is_organization_member(organization_id));

create policy "Organization owners and admins can update settings"
  on public.organization_settings for all
  using (
    public.has_organization_role(
      organization_id,
      array[
        'hospital_owner'::public.carepilot_member_role,
        'admin'::public.carepilot_member_role
      ]
    )
  )
  with check (
    public.has_organization_role(
      organization_id,
      array[
        'hospital_owner'::public.carepilot_member_role,
        'admin'::public.carepilot_member_role
      ]
    )
  );

create policy "Authenticated users can view active announcements"
  on public.platform_announcements for select
  using (
    auth.uid() is not null
    and is_active = true
    and starts_at <= now()
    and (ends_at is null or ends_at > now())
  );

create policy "Super admins can manage announcements"
  on public.platform_announcements for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

revoke all on table public.organization_settings from anon, authenticated;
revoke all on table public.platform_announcements from anon, authenticated;
grant select, insert, update on table public.organization_settings to authenticated;
grant select on table public.platform_announcements to authenticated;

create or replace function public.check_organization_patient_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer;
  v_count integer;
begin
  select plan.max_patients
  into v_limit
  from public.organization_subscriptions subscription
  join public.subscription_plans plan on plan.id = subscription.plan_id
  where subscription.organization_id = new.organization_id
    and subscription.status in ('trialing', 'active');

  if v_limit is null then
    select plan.max_patients
    into v_limit
    from public.subscription_plans plan
    where plan.code = 'starter';
  end if;

  if v_limit is not null then
    select count(*)
    into v_count
    from public.patients
    where organization_id = new.organization_id;

    if v_count >= v_limit then
      raise exception 'Organization patient limit reached';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_patient_limit on public.patients;
create trigger enforce_patient_limit
  before insert on public.patients
  for each row execute function public.check_organization_patient_limit();

create or replace function public.check_organization_staff_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer;
  v_count integer;
begin
  select plan.max_staff
  into v_limit
  from public.organization_subscriptions subscription
  join public.subscription_plans plan on plan.id = subscription.plan_id
  where subscription.organization_id = new.organization_id
    and subscription.status in ('trialing', 'active');

  if v_limit is null then
    select plan.max_staff
    into v_limit
    from public.subscription_plans plan
    where plan.code = 'starter';
  end if;

  if v_limit is not null then
    select count(*)
    into v_count
    from public.organization_memberships
    where organization_id = new.organization_id
      and status = 'active';

    if v_count >= v_limit then
      raise exception 'Organization staff limit reached';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_staff_limit on public.organization_memberships;
create trigger enforce_staff_limit
  before insert or update on public.organization_memberships
  for each row execute function public.check_organization_staff_limit();
