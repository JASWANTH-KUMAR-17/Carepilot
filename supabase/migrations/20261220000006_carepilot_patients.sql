do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'patients'
  ) and not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'patients'
      and column_name = 'organization_id'
  ) then
    alter table public.patients rename to carepilot_legacy_patients;
  end if;
end $$;

do $$
begin
  create type public.carepilot_patient_status as enum (
    'active',
    'inactive',
    'deceased'
  );
exception
  when duplicate_object then null;
end $$;

create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 2 and 200),
  email text check (email is null or email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  phone text not null check (char_length(trim(phone)) between 5 and 30),
  date_of_birth date check (date_of_birth is null or date_of_birth <= current_date),
  sex text check (sex is null or sex in ('female', 'male', 'intersex', 'prefer_not_to_say')),
  status public.carepilot_patient_status not null default 'active',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, email)
);

create index if not exists patients_organization_id_idx
  on public.patients(organization_id);

create index if not exists patients_search_idx
  on public.patients(organization_id, full_name, phone);

alter table public.patients enable row level security;

create policy "Organization staff can view patients"
  on public.patients for select
  using (public.is_organization_member(organization_id));

create policy "Authorized staff can create patients"
  on public.patients for insert
  with check (
    public.has_organization_role(
      organization_id,
      array[
        'hospital_owner'::public.carepilot_member_role,
        'admin'::public.carepilot_member_role,
        'doctor'::public.carepilot_member_role,
        'nurse'::public.carepilot_member_role,
        'receptionist'::public.carepilot_member_role
      ]
    )
  );

create policy "Authorized staff can update patients"
  on public.patients for update
  using (
    public.has_organization_role(
      organization_id,
      array[
        'hospital_owner'::public.carepilot_member_role,
        'admin'::public.carepilot_member_role,
        'doctor'::public.carepilot_member_role,
        'nurse'::public.carepilot_member_role,
        'receptionist'::public.carepilot_member_role
      ]
    )
  )
  with check (
    public.has_organization_role(
      organization_id,
      array[
        'hospital_owner'::public.carepilot_member_role,
        'admin'::public.carepilot_member_role,
        'doctor'::public.carepilot_member_role,
        'nurse'::public.carepilot_member_role,
        'receptionist'::public.carepilot_member_role
      ]
    )
  );

revoke all on table public.patients from anon, authenticated;
grant select, insert, update on table public.patients to authenticated;
