create extension if not exists "pgcrypto";

do $$
begin
  create type public.carepilot_member_role as enum (
    'super_admin',
    'hospital_owner',
    'admin',
    'doctor',
    'nurse',
    'receptionist',
    'accountant'
  );
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.carepilot_member_status as enum (
    'invited',
    'active',
    'inactive'
  );
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.carepilot_organization_status as enum (
    'pending',
    'approved',
    'suspended'
  );
exception
  when duplicate_object then null;
end $$;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 200),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  status public.carepilot_organization_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organization_memberships (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.carepilot_member_role not null,
  status public.carepilot_member_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create index if not exists organization_memberships_user_id_idx
  on public.organization_memberships(user_id);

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
    where membership.organization_id = p_organization_id
      and membership.user_id = auth.uid()
      and membership.status = 'active'
  );
$$;

create or replace function public.has_organization_role(
  p_organization_id uuid,
  p_roles public.carepilot_member_role[]
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_memberships membership
    where membership.organization_id = p_organization_id
      and membership.user_id = auth.uid()
      and membership.status = 'active'
      and membership.role = any(p_roles)
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do update
    set email = excluded.email,
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.create_organization(
  p_name text,
  p_slug text
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_organization_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if char_length(trim(p_name)) not between 2 and 200 then
    raise exception 'Organization name must contain 2 to 200 characters';
  end if;

  if p_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then
    raise exception 'Slug must contain lowercase letters, numbers, and hyphens';
  end if;

  insert into public.organizations (name, slug)
  values (trim(p_name), lower(trim(p_slug)))
  returning id into v_organization_id;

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

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.organization_memberships enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (id = auth.uid());

create policy "Users can update their own profile"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "Active members can view organizations"
  on public.organizations for select
  using (public.is_organization_member(id));

create policy "Hospital owners can update organizations"
  on public.organizations for update
  using (
    public.has_organization_role(
      id,
      array['hospital_owner'::public.carepilot_member_role]
    )
  )
  with check (
    public.has_organization_role(
      id,
      array['hospital_owner'::public.carepilot_member_role]
    )
  );

create policy "Members can view memberships for their organization"
  on public.organization_memberships for select
  using (public.is_organization_member(organization_id));

create policy "Organization administrators can manage memberships"
  on public.organization_memberships for all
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
