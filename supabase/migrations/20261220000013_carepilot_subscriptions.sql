do $$
begin
  create type public.carepilot_subscription_status as enum (
    'trialing',
    'active',
    'past_due',
    'cancelled',
    'paused'
  );
exception
  when duplicate_object then null;
end $$;

create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  code text not null unique,
  description text,
  monthly_price numeric(12,2) not null default 0,
  currency text not null default 'INR',
  max_staff integer check (max_staff is null or max_staff >= 0),
  max_patients integer check (max_patients is null or max_patients >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organization_subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id),
  status public.carepilot_subscription_status not null default 'trialing',
  trial_ends_at timestamptz,
  current_period_ends_at timestamptz,
  provider text,
  provider_subscription_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id)
);

alter table public.subscription_plans enable row level security;
alter table public.organization_subscriptions enable row level security;

create policy "Anyone authenticated can view active plans"
  on public.subscription_plans for select
  using (is_active = true);

create policy "Super admins can manage plans"
  on public.subscription_plans for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy "Members can view their organization subscription"
  on public.organization_subscriptions for select
  using (public.is_organization_member(organization_id));

create policy "Super admins can manage organization subscriptions"
  on public.organization_subscriptions for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

revoke all on table public.subscription_plans from anon, authenticated;
revoke all on table public.organization_subscriptions from anon, authenticated;
grant select on table public.subscription_plans to authenticated;
grant select on table public.organization_subscriptions to authenticated;

insert into public.subscription_plans (
  name,
  code,
  description,
  monthly_price,
  currency,
  max_staff,
  max_patients
)
values
  ('Starter', 'starter', 'Core patient and appointment operations', 0, 'INR', 10, 500),
  ('Professional', 'professional', 'Advanced clinical and team operations', 4999, 'INR', 50, 5000),
  ('Enterprise', 'enterprise', 'Large healthcare organization operations', 14999, 'INR', null, null)
on conflict (code) do nothing;
