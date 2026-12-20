create table if not exists public.hospital_branches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  code text,
  address text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name),
  unique (organization_id, code)
);

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  branch_id uuid references public.hospital_branches(id) on delete cascade,
  name text not null,
  code text,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, branch_id, name)
);

create table if not exists public.doctor_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  department_id uuid references public.departments(id) on delete set null,
  registration_number text,
  qualification text,
  specialization text,
  consultation_duration_minutes integer not null default 30,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, registration_number)
);

create table if not exists public.doctor_schedules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  doctor_id uuid not null references public.profiles(id) on delete cascade,
  branch_id uuid references public.hospital_branches(id) on delete cascade,
  department_id uuid references public.departments(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  starts_at time not null,
  ends_at time not null,
  slot_duration_minutes integer not null default 30,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

alter table public.hospital_branches enable row level security;
alter table public.departments enable row level security;
alter table public.doctor_profiles enable row level security;
alter table public.doctor_schedules enable row level security;

create policy "Members can view branches"
  on public.hospital_branches for select
  using (public.is_organization_member(organization_id));

create policy "Administrators can manage branches"
  on public.hospital_branches for all
  using (public.has_organization_role(organization_id, array['hospital_owner'::public.carepilot_member_role,'admin'::public.carepilot_member_role]))
  with check (public.has_organization_role(organization_id, array['hospital_owner'::public.carepilot_member_role,'admin'::public.carepilot_member_role]));

create policy "Members can view departments"
  on public.departments for select
  using (public.is_organization_member(organization_id));

create policy "Administrators can manage departments"
  on public.departments for all
  using (public.has_organization_role(organization_id, array['hospital_owner'::public.carepilot_member_role,'admin'::public.carepilot_member_role]))
  with check (public.has_organization_role(organization_id, array['hospital_owner'::public.carepilot_member_role,'admin'::public.carepilot_member_role]));

create policy "Members can view doctor profiles"
  on public.doctor_profiles for select
  using (public.is_organization_member(organization_id));

create policy "Doctors can update own profile"
  on public.doctor_profiles for update
  using (id = auth.uid() and public.is_organization_member(organization_id))
  with check (id = auth.uid() and public.is_organization_member(organization_id));

create policy "Administrators can manage doctor profiles"
  on public.doctor_profiles for all
  using (public.has_organization_role(organization_id, array['hospital_owner'::public.carepilot_member_role,'admin'::public.carepilot_member_role]))
  with check (public.has_organization_role(organization_id, array['hospital_owner'::public.carepilot_member_role,'admin'::public.carepilot_member_role]));

create policy "Members can view doctor schedules"
  on public.doctor_schedules for select
  using (public.is_organization_member(organization_id));

create policy "Administrators and doctors can manage schedules"
  on public.doctor_schedules for all
  using (
    public.has_organization_role(organization_id, array['hospital_owner'::public.carepilot_member_role,'admin'::public.carepilot_member_role,'doctor'::public.carepilot_member_role])
  )
  with check (
    public.has_organization_role(organization_id, array['hospital_owner'::public.carepilot_member_role,'admin'::public.carepilot_member_role,'doctor'::public.carepilot_member_role])
  );

revoke all on public.hospital_branches, public.departments, public.doctor_profiles, public.doctor_schedules
  from anon, authenticated;
grant select, insert, update, delete on public.hospital_branches, public.departments, public.doctor_profiles, public.doctor_schedules
  to authenticated;
